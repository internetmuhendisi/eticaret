// Sunucuda yönetici açan parça, gerçek süreç ve gerçek veritabanıyla (kart 0048, karar 0054).
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { degisiklikKayitlari } from "../../degisiklik-kaydi/model.ts";
import { demoIceAktarmalari } from "../../demo/model.ts";
import { bilinenKayitsizDosyalar } from "../../dosya/model.ts";
import { duzenServisi } from "../../duzen/servis.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { hesapSifresiniDogrula } from "../../oturum/servis.ts";
import { panelBildirimleri } from "../../yonetici-bildirimi/model.ts";
import {
  yoneticiDavetleri,
  yoneticiIkiAsama,
  yoneticiler,
  yoneticiYedekKodlari,
} from "../model.ts";
import { yoneticininIzniVarMi } from "../servis.ts";

let vt: Veritabani;
let adres: string;
let sil: () => Promise<void>;
let kodAdi: string;
// Sitenin klasörü: başlangıç demosu demo1 olan proje sitesi (çekirdekte site adı geçmez, kart 0010).
const sitelerKlasoru = join(import.meta.dirname, "..", "..", "..", "..", "siteler");
const siteKlasoru = join(
  sitelerKlasoru,
  readdirSync(sitelerKlasoru)
    .sort()
    .find((kod) => {
      const dosya = join(sitelerKlasoru, kod, "ayarlar.json");
      return (
        existsSync(dosya) &&
        (JSON.parse(readFileSync(dosya, "utf8")) as { baslangicDemosu?: string })
          .baslangicDemosu === "demo1"
      );
    }) ?? "",
);

const calistir = (kod: string, ...kalan: string[]) =>
  spawnSync(
    process.execPath,
    [join(import.meta.dirname, "..", "sunucuda-yonetici.ts"), kod, ...kalan],
    { encoding: "utf8", env: { ...process.env, VERITABANI_ADRESI: adres } },
  );

beforeAll(async () => {
  const site = await denemeSitesiAc("yonetici");
  vt = site.vt;
  sil = site.sil;
  adres = site.baglantiAdresi;
  kodAdi = decodeURIComponent(new URL(adres).username)
    .replace(/^site_/, "")
    .replaceAll("_", "-");
}, 60_000);
afterAll(() => sil(), 60_000);

// Her adım parçayı ayrı bir süreçte çalıştırır: testin denediği şey gerçek süreçtir. Bir sürecin açılışı ölçüldü
// (kart 0088, 2026-11-10): yalnız modüllerin yüklenmesi yaklaşık 280 ms, veritabanı işi ve şifre özeti onun
// yanında küçük (özet 20 ms). Yükleme işlemciye bağlıdır, makine yüklüyken uzar: dört ya da beş süreç açan
// testler boşta 1,5–3 saniye sürerken yük ortalaması 27,8'de (32 çekirdek) 5 saniyelik varsayılan sınırı aştı.
// Sınır bu yüzden yükseltildi; süreç asılı kalırsa test yine düşer.
const surecliTestSiniri = 30_000;

describe(
  "sunucuda yönetici",
  () => {
    it("açar, şifre yalnız çıktıda bir kez, geçer, tam yetkilidir, kayda şifre girmez", async () => {
      const eposta = "ilk@ornek.test";
      const sonuc = calistir(kodAdi, "ac", eposta);
      expect(sonuc.status).toBe(0);
      expect(sonuc.stderr).toBe("");
      const sifre = /^sifre (\S+)$/m.exec(sonuc.stdout)?.[1] ?? "";
      expect(sifre.length).toBeGreaterThan(20);
      const dogrulanan = await hesapSifresiniDogrula(vt, "yonetici", { eposta, sifre });
      if (dogrulanan === null) throw new Error("şifre geçmedi");
      expect(await yoneticininIzniVarMi(vt, dogrulanan.hesapKimligi, "ekip.rol-ata")).toBe(true);
      const kayit = await vt
        .select()
        .from(degisiklikKayitlari)
        .where(eq(degisiklikKayitlari.kayit_kimligi, dogrulanan.hesapKimligi));
      expect(kayit[0]?.kim_adi).toBe("sunucu-yonetici");
      expect(JSON.stringify(kayit)).not.toContain(sifre);
    });

    it("destek erişimi kapalıyken hesap açılmaz, açılınca açılır (kart 0461)", async () => {
      const eposta = "kapali@ornek.test";
      const site = siteKlasorunuOku(siteKlasoru);
      const sahip = { tur: "sistem" as const, ad: "deneme" };
      await siteninServisi(site).degistir(
        vt,
        sahip,
        { destekErisimi: false },
        { kendiIslevi: true },
      );
      const kapali = calistir(kodAdi, "ac", eposta);
      expect(kapali.status).toBe(1);
      expect(kapali.stderr).toContain("Destek erişimi kapalı");
      expect(kapali.stdout).not.toContain("sifre");
      expect(await vt.select().from(yoneticiler).where(eq(yoneticiler.eposta, eposta))).toEqual([]);
      await siteninServisi(site).degistir(
        vt,
        sahip,
        { destekErisimi: true },
        { kendiIslevi: true },
      );
      expect(calistir(kodAdi, "ac", eposta).status).toBe(0);
      // Sonraki testin "son tam yetkili" kuralı için hesap kapatılır.
      expect(calistir(kodAdi, "kapat", eposta).status).toBe(0);
    });

    it("aynı e-posta ikinci kez açılmaz, şifre üretilmez", () => {
      const sonuc = calistir(kodAdi, "ac", "ilk@ornek.test");
      expect(sonuc.status).toBe(1);
      expect(sonuc.stderr).toContain("zaten var");
      expect(sonuc.stdout).not.toContain("sifre");
    });

    it("başka sitenin kod adıyla hiçbir şey yapmaz", async () => {
      const eposta = "baska@ornek.test";
      const sonuc = calistir("baska-site", "ac", eposta);
      expect(sonuc.status).toBe(1);
      expect(sonuc.stderr).toContain("hiçbir şey yapılmadı");
      expect(await vt.select().from(yoneticiler).where(eq(yoneticiler.eposta, eposta))).toEqual([]);
    });

    it.each([
      ["geçersiz e-posta", ["ac", "gecersiz"]],
      ["e-posta yok", ["ac"]],
      ["bilinmeyen işlem", ["sil", "x@ornek.test"]],
    ])("%s reddedilir", (_ad, argumanlar) => {
      expect(calistir("kod", ...argumanlar).status).toBe(1);
    });

    it("bozuk adres şifreyi yazmaz, hiçbir şey yapmaz", () => {
      const sonuc = spawnSync(
        process.execPath,
        [join(import.meta.dirname, "..", "sunucuda-yonetici.ts"), kodAdi, "ac", "bozuk@ornek.test"],
        {
          encoding: "utf8",
          env: {
            ...process.env,
            VERITABANI_ADRESI: ["postgres://k:", "gizli-deger", "@[bozuk"].join(""),
          },
        },
      );
      expect(sonuc.status).toBe(1);
      expect(`${sonuc.stdout}${sonuc.stderr}`).not.toContain("gizli-deger");
    });

    it("tam yetkili yöneticileri sayar", async () => {
      const once = /^sahip (\d+)$/m.exec(calistir(kodAdi, "sahip-sayisi").stdout)?.[1];
      calistir(kodAdi, "ac", "sayilan@ornek.test");
      const sonra = /^sahip (\d+)$/m.exec(calistir(kodAdi, "sahip-sayisi").stdout)?.[1];
      expect(Number(sonra)).toBe(Number(once) + 1);
      calistir(kodAdi, "kapat", "sayilan@ornek.test");
      expect(calistir("baska-site", "sahip-sayisi").status).toBe(1);
    });

    it("son tam yetkili kapatılamaz, başka sahip varken kapatılır, kapanan giremez", async () => {
      const son = calistir(kodAdi, "kapat", "ilk@ornek.test");
      expect(son.status).toBe(1);
      expect(son.stderr).toContain("Son tam yetkili");

      const ikinci = "ikinci@ornek.test";
      const sifre = /^sifre (\S+)$/m.exec(calistir(kodAdi, "ac", ikinci).stdout)?.[1] ?? "";
      const kapat = calistir(kodAdi, "kapat", ikinci);
      expect(kapat.status).toBe(0);
      expect(kapat.stdout).toContain("kapatildi");
      expect(await hesapSifresiniDogrula(vt, "yonetici", { eposta: ikinci, sifre })).toBeNull();
      expect(calistir(kodAdi, "kapat", "yok@ornek.test").status).toBe(1);
    });

    it("iki aşamalı girişi sıfırlar: kurulum ve yedek kodlar silinir, kayda sunucu adıyla girer (kart 0053)", async () => {
      const eposta = "telefonsuz@ornek.test";
      const ilkSifre = /^sifre (\S+)$/m.exec(calistir(kodAdi, "ac", eposta).stdout)?.[1] ?? "";
      expect(
        await hesapSifresiniDogrula(vt, "yonetici", { eposta, sifre: ilkSifre }),
      ).not.toBeNull();
      const [hesap] = await vt
        .select({ kimlik: yoneticiler.kimlik })
        .from(yoneticiler)
        .where(eq(yoneticiler.eposta, eposta));
      if (hesap === undefined) throw new Error("Hesap açılmadı.");
      // Kurulumu yoksa sıfırlanacak bir şey yok.
      const kurulmamis = calistir(kodAdi, "iki-asama-sifirla", eposta);
      expect(kurulmamis.status).toBe(1);
      expect(kurulmamis.stderr).toContain("kurulu değil");
      await vt.insert(yoneticiIkiAsama).values({
        yonetici_kimligi: hesap.kimlik,
        sifreli_gizli: "deneme",
        son_kod_adimi: 0,
        onay_zamani: new Date(),
      });
      await vt
        .insert(yoneticiYedekKodlari)
        .values({ yonetici_kimligi: hesap.kimlik, kod_ozeti: "ozet" });
      // Başka sitenin kod adıyla kurulumlu hesaba dokunulmaz (kurulum yerinde kalır).
      expect(calistir("baska-site", "iki-asama-sifirla", eposta).status).toBe(1);
      expect(
        await vt
          .select()
          .from(yoneticiIkiAsama)
          .where(eq(yoneticiIkiAsama.yonetici_kimligi, hesap.kimlik)),
      ).toHaveLength(1);
      const sonuc = calistir(kodAdi, "iki-asama-sifirla", eposta);
      expect(sonuc.status).toBe(0);
      expect(sonuc.stdout).toContain("sifirlandi");
      // Şifre de sıfırlandı: "ac"ın verdiği şifre artık geçmez.
      expect(await hesapSifresiniDogrula(vt, "yonetici", { eposta, sifre: ilkSifre })).toBeNull();
      expect(
        await vt
          .select()
          .from(yoneticiIkiAsama)
          .where(eq(yoneticiIkiAsama.yonetici_kimligi, hesap.kimlik)),
      ).toEqual([]);
      expect(
        await vt
          .select()
          .from(yoneticiYedekKodlari)
          .where(eq(yoneticiYedekKodlari.yonetici_kimligi, hesap.kimlik)),
      ).toEqual([]);
      const [kayit] = await vt
        .select()
        .from(degisiklikKayitlari)
        .where(eq(degisiklikKayitlari.islem, "yonetici.iki-asama-sifirlandi"));
      expect(kayit).toMatchObject({
        kim_turu: "sistem",
        kim_adi: "sunucu-yonetici",
        kayit_kimligi: hesap.kimlik,
      });
      expect(calistir(kodAdi, "iki-asama-sifirla", "yok@ornek.test").status).toBe(1);
    });

    // Kart 0350, karar 0212: sitenin klasörüyle (komut yayının site klasörünü bağlar).
    const siteli = (...kalan: string[]) =>
      spawnSync(
        process.execPath,
        [join(import.meta.dirname, "..", "sunucuda-yonetici.ts"), kodAdi, ...kalan],
        {
          encoding: "utf8",
          env: { ...process.env, VERITABANI_ADRESI: adres, SITE_KLASORU: siteKlasoru },
        },
      );
    const ad64 = (ad: string) => Buffer.from(ad, "utf8").toString("base64url");

    it("mağaza sahibinin davetini hazırlar, bağlantıyı bir kez yazar, yeniler; açık gönderen ister", async () => {
      const gonderen = "davet-eden@ornek.test";
      calistir(kodAdi, "ac", gonderen);
      const sahip = "magaza-sahibi-davet@ornek.test";
      const ilk = siteli("sahip-davet", gonderen, sahip, ad64("Ayşe 'Yılmaz'"));
      expect(ilk.status).toBe(0);
      expect(ilk.stdout).toMatch(/^davet hazir$/m);
      expect(ilk.stdout.match(/^baglanti https:\/\/\S+#anahtar=\S+$/gm)).toHaveLength(1);
      const [davet] = await vt
        .select()
        .from(yoneticiDavetleri)
        .where(eq(yoneticiDavetleri.eposta, sahip));
      expect(davet?.ad).toBe("Ayşe 'Yılmaz'");
      const ikinci = siteli("sahip-davet", gonderen, sahip, ad64("Ayşe"));
      expect(ikinci.stdout).toMatch(/^davet yenilendi$/m);
      const yok = siteli("sahip-davet", "yok@ornek.test", sahip, ad64("Ayşe"));
      expect(yok.status).toBe(1);
      expect(yok.stdout).not.toContain("baglanti");
    });

    it("destek hesabını açar: şifre yazılmaz, şifreyle girilmez, ikincisi açılmaz, davetini gönderir (kart 0461)", async () => {
      const eposta = "destek@ornek.test";
      const sonuc = calistir(kodAdi, "destek-ac", eposta);
      expect(sonuc.status).toBe(0);
      expect(sonuc.stderr).toBe("");
      expect(sonuc.stdout).not.toMatch(/sifre/);
      const kimlik = /^destek ([0-9a-f-]{36})$/m.exec(sonuc.stdout)?.[1];
      const [satir] = await vt
        .select({ kimlik: yoneticiler.kimlik, yol: yoneticiler.acilis_yolu })
        .from(yoneticiler)
        .where(eq(yoneticiler.eposta, eposta));
      expect(satir).toEqual({ kimlik, yol: "destek" });
      expect(await yoneticininIzniVarMi(vt, kimlik ?? "", "ekip.davet-et")).toBe(true);
      const ikinci = calistir(kodAdi, "destek-ac", "ikinci-destek@ornek.test");
      expect(ikinci.status).toBe(1);
      expect(ikinci.stderr).toContain("destek hesabı var");
      // Kurulumun yolu: mağaza sahibinin davetini destek hesabı gönderir.
      const davet = siteli("sahip-davet", eposta, "kurulum-sahibi@ornek.test", ad64("Deniz"));
      expect(davet.status).toBe(0);
      expect(davet.stdout).toMatch(/^davet hazir$/m);
    });

    it("açılış durumunu tek satır JSON olarak yazar, e-posta istemez, salt okunurdur (kart 0374)", async () => {
      // Açılışını bitirmemiş site (başlangıç kayıtları yok) ölçülmez; hiçbir şey yazılmaz.
      const site = siteKlasorunuOku(siteKlasoru);
      const ayarSayisi = async () =>
        (await vt.execute<{ sayi: number }>(sql`select count(*)::int as sayi from magaza_ayarlari`))
          .rows[0]?.sayi;
      const once = await ayarSayisi();
      if (once === 0) {
        const kurulmamis = siteli("acilis-durumu");
        expect(kurulmamis.stderr).toMatch(/yazılmamış bir başlangıç kaydına rastladı/);
        expect(await ayarSayisi()).toBe(0);
      }
      await siteninServisi(site).oku(vt);
      await duzenServisi(() => site).cizilecekBolumler(vt, "alt-kisim");
      const sonuc = siteli("acilis-durumu");
      expect(sonuc.stderr).toBe("");
      expect(sonuc.status).toBe(0);
      const satir = /^acilis (\{.*\})$/m.exec(sonuc.stdout)?.[1];
      const olcum = JSON.parse(satir ?? "null") as {
        yasalMetinler: unknown[];
        magazaSahipleri: unknown[];
      };
      expect(olcum.yasalMetinler.length).toBeGreaterThan(0);
      expect(Array.isArray(olcum.magazaSahipleri)).toBe(true);
    });

    it("sürüm bildirimini mağaza sahibine bir kez yazar; bozuk sürüm reddedilir (kart 0403)", async () => {
      const sahip = "surum-sahibi@ornek.test";
      calistir(kodAdi, "ac", sahip);
      // 0.86.0 mağaza sahibine görünür (Trendyol): 0.85.0'dan bu çekirdeğe geçişte bildirim yazılır.
      const ilk = siteli("surum-bildirimi", "0.85.0");
      expect(ilk.stderr).toBe("");
      expect(ilk.stdout).toMatch(/^surum yazildi$/m);
      expect(siteli("surum-bildirimi", "0.85.0").stdout).toMatch(/^surum zaten-yazildi$/m);
      const satirlar = await vt
        .select()
        .from(panelBildirimleri)
        .where(eq(panelBildirimleri.bildirim, "surum"));
      const [hesap] = await vt.select().from(yoneticiler).where(eq(yoneticiler.eposta, sahip));
      expect(satirlar.filter((s) => s.yonetici_kimligi === hesap?.kimlik)).toHaveLength(1);
      const bozuk = siteli("surum-bildirimi", "0.85.0;rm");
      expect(bozuk.status).toBe(1);
      expect(bozuk.stdout).not.toContain("surum ");
    });

    // Kart 0416, karar 0247: dosya klasörü salt okunur bağlanır (DOSYA_KLASORU).
    it("kayıtsız dosyaları sayar; görülen sayı tutunca bilinen yapar, tutmazsa hiçbir şey yazmaz", async () => {
      const dosyaKlasoru = mkdtempSync(join(tmpdir(), "yonetici-kayitsiz-"));
      try {
        const once = (Date.now() - 2 * 3_600_000) / 1000;
        for (const ad of [
          "dddddddd-dddd-4ddd-8ddd-dddddddddddd.webp",
          "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.jpg",
        ]) {
          writeFileSync(join(dosyaKlasoru, ad), "x");
          utimesSync(join(dosyaKlasoru, ad), once, once);
        }
        const dosyali = (...kalan: string[]) =>
          spawnSync(
            process.execPath,
            [join(import.meta.dirname, "..", "sunucuda-yonetici.ts"), kodAdi, ...kalan],
            {
              encoding: "utf8",
              env: { ...process.env, VERITABANI_ADRESI: adres, DOSYA_KLASORU: dosyaKlasoru },
            },
          );
        const neden = Buffer.from("demo sıfırlaması 'eski' $(id)", "utf8").toString("base64url");
        expect(dosyali("kayitsiz-durum").stdout).toMatch(/^kayitsiz 2 bilinen 0$/m);
        const tutmayan = dosyali("kayitsiz-bilinen", "1", neden);
        expect(tutmayan.stdout).toMatch(/^kayitsiz-tutmadi 2$/m);
        expect(await vt.select().from(bilinenKayitsizDosyalar)).toEqual([]);
        const tutan = dosyali("kayitsiz-bilinen", "2", neden);
        expect(tutan.stderr).toBe("");
        expect(tutan.stdout).toMatch(/^bilinen 2$/m);
        const satirlar = await vt.select().from(bilinenKayitsizDosyalar);
        expect(satirlar.map((s) => s.neden)).toEqual([
          "demo sıfırlaması 'eski' $(id)",
          "demo sıfırlaması 'eski' $(id)",
        ]);
        expect(dosyali("kayitsiz-durum").stdout).toMatch(/^kayitsiz 0 bilinen 2$/m);
        expect(dosyali("kayitsiz-bilinen", "2;rm", neden).status).toBe(1);
        // Dosya klasörü bağlanmadıysa iş yapılmaz.
        expect(siteli("kayitsiz-durum").status).toBe(1);
      } finally {
        rmSync(dosyaKlasoru, { recursive: true, force: true });
      }
    });

    it("demo içe aktarmayı ister ve sorar; işi kuyrukta, satır bekliyor", async () => {
      const isteyen = "demo-isteyen@ornek.test";
      calistir(kodAdi, "ac", isteyen);
      const istek = siteli("demo-iste", isteyen, "demo1", "orneksiz");
      expect(istek.stderr).toBe("");
      const kimlik = /^ice-aktarma (\S+)$/m.exec(istek.stdout)?.[1] ?? "";
      const [satir] = await vt
        .select()
        .from(demoIceAktarmalari)
        .where(eq(demoIceAktarmalari.kimlik, kimlik));
      expect(satir).toMatchObject({ demo: "demo1", ornek_veri: false, durum: "bekliyor" });
      const [is] = await vt
        .select()
        .from(arkaPlanIsleri)
        .where(eq(arkaPlanIsleri.tur, "demo-ice-aktarma"));
      expect(is?.girdi).toEqual({ kimlik });
      expect(siteli("demo-durum", kimlik).stdout).toMatch(/^demo bekliyor$/m);
      // Süren iş varken ikinci istek reddedilir, kimlik yazılmaz.
      const ikinci = siteli("demo-iste", isteyen, "demo1", "ornekli");
      expect(ikinci.status).toBe(1);
      expect(ikinci.stdout).not.toContain("ice-aktarma");
      expect(siteli("demo-durum", "00000000-0000-4000-8000-000000000000").stdout).toMatch(
        /^demo yok$/m,
      );
    });
  },
  surecliTestSiniri,
);
