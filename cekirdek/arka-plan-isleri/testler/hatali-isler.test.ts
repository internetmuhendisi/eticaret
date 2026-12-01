// Hatalı işler (kart 0059, karar 0228, 0230) gerçek veritabanıyla: panelin listesi ve toplu işlemleri, saklama
// süresi, kuyruğun bildirimi (panel hemen, e-posta saatte en çok bir, toplu) ve e-postanın içeriği.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { asc, eq, sql } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { type Site, siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { hataIzlemeAraciniBagla, type IzlenenHata } from "../../izleme/hata-katmani.ts";
import { hataliIsListesiSiniri, isDurumu, kuyrukAyari } from "../../kayitlar/arka-plan.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { yoneticiBildirimSinirlari } from "../../kayitlar/yonetici-bildirimi.ts";
import { degisiklikKayitlari } from "../../moduller/degisiklik-kaydi/model.ts";
import { tamYetkiliYoneticiAc } from "../../moduller/ekip/servis.ts";
import type { EpostaIletisi } from "../../moduller/eposta/gonderici.ts";
import { epostaKaydiniGonder } from "../../moduller/eposta/gonderim.ts";
import { epostaKayitlari } from "../../moduller/eposta/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { siparisAyarlari } from "../../moduller/siparis/ayarlar.ts";
import { hataliIsleriGonder } from "../../moduller/yonetici-bildirimi/hatali-is.ts";
import { hataliIsUyarisiIsi } from "../../moduller/yonetici-bildirimi/isler.ts";
import { panelBildirimleri } from "../../moduller/yonetici-bildirimi/model.ts";
import { hataliIsBildirimiYaz } from "../../moduller/yonetici-bildirimi/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../veritabani/testler/kilit-bekleyen.ts";
import { calistiriciKur } from "../calistirici.ts";
import { hataliIsListesi, hataliIsSayisi, hataliIsTopluIslem } from "../hatali-isler.ts";
import { bitenIsleriSil, isEkle, isTanimla, KaliciIsHatasi } from "../kuyruk.ts";
import { arkaPlanIsleri } from "../model.ts";

vi.setConfig({ testTimeout: 120_000 });

const klasor = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler/vergi-dolu"),
);
const site: Site = {
  ...klasor,
  ayarlar: { ...klasor.ayarlar, epostaGonderenAdresi: "bildirim@ornek.test" },
};

const temizlenecekler: (() => Promise<void>)[] = [];
let izlenenler: IzlenenHata[] = [];
afterEach(async () => {
  hataIzlemeAraciniBagla(undefined);
  vi.unstubAllEnvs();
  await baglantiyiKapat();
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const yonetici = (): DegisikligiYapan & { tur: "yonetici" } => ({
  tur: "yonetici",
  kimlik: randomUUID(),
});

const hazirla = async () => {
  vi.stubEnv("SITE_ADRESI", "");
  izlenenler = [];
  hataIzlemeAraciniBagla((kayit) => izlenenler.push(kayit));
  const deneme = await denemeSitesiAc("hatali-isler");
  temizlenecekler.push(deneme.sil);
  return deneme.vt;
};

// Müşterinin e-postasını taşıyan girdili bir iş: girdi hiçbir yerde görünmemeli.
const gizliEposta = "gizli-musteri@ornek.test";
const girdiliIs = isTanimla({
  tur: "eposta-gonder",
  sema: z.object({ alici: z.string() }),
  calistir: async () => {
    throw new KaliciIsHatasi("Sunucu reddetti.");
  },
});

// Kuyruğa girip hemen hatalı işlere düşmüş iş (bitiş zamanı verilerek).
const hataliIsAc = async (
  vt: Veritabani,
  g: { tur?: string; bitis?: string; durum?: string } = {},
): Promise<string> => {
  const kimlik = await isEkle(vt, girdiliIs, { alici: gizliEposta });
  await vt
    .update(arkaPlanIsleri)
    .set({
      tur: g.tur ?? "eposta-gonder",
      durum: g.durum ?? isDurumu.hata,
      deneme_sayisi: 3,
      son_hata: "Sunucu reddetti.",
      bitis_zamani: sql`now() - ${g.bitis ?? "0 seconds"}::interval`,
    })
    .where(eq(arkaPlanIsleri.kimlik, kimlik as string));
  return kimlik as string;
};

const isSatiri = async (vt: Veritabani, kimlik: string) =>
  (await vt.select().from(arkaPlanIsleri).where(eq(arkaPlanIsleri.kimlik, kimlik)))[0];

describe("liste ve toplu işlemler", () => {
  it("liste yalnız hatalı işleri en yeni önce verir, işin girdisini vermez", async () => {
    const vt = await hazirla();
    const eski = await hataliIsAc(vt, { bitis: "2 hours" });
    const yeni = await hataliIsAc(vt, { tur: "trendyol-baglanti-yoklamasi" });
    await hataliIsAc(vt, { durum: isDurumu.bitti });
    await hataliIsAc(vt, { durum: isDurumu.bekliyor });
    const liste = await hataliIsListesi(vt);
    expect(liste.map((is) => is.kimlik)).toEqual([yeni, eski]);
    // Menüdeki sayı yalnız hatalı işleri sayar.
    expect(await hataliIsSayisi(vt)).toBe(2);
    expect(liste[0]).toMatchObject({
      tur: "trendyol-baglanti-yoklamasi",
      sonHata: "Sunucu reddetti.",
      deneme: 3,
    });
    expect(JSON.stringify(liste)).not.toContain(gizliEposta);
    expect(Object.keys(liste[0] ?? {}).sort()).toEqual(
      [
        "bitis",
        "deneme",
        "enCokDeneme",
        "kimlik",
        "olusturulma",
        "sonHata",
        "tur",
        "yenidenDenenebilir",
      ].sort(),
    );
  });

  it("liste sınırı kadar iş verir", async () => {
    const vt = await hazirla();
    await vt.execute(
      sql`insert into arka_plan_isleri (tur, girdi, durum, deneme_sayisi, en_cok_deneme, bitis_zamani) select 'eposta-gonder', '{}'::jsonb, 'hata', 3, 3, now() from generate_series(1, ${hataliIsListesiSiniri + 5})`,
    );
    expect(await hataliIsListesi(vt)).toHaveLength(hataliIsListesiSiniri);
  });

  it("yeniden dene işi deneme hakkı yenilenmiş olarak hemen kuyruğa alır; kayıtta tür ve deneme, girdi yok", async () => {
    const vt = await hazirla();
    const kim = yonetici();
    const is = await hataliIsAc(vt, { tur: "trendyol-baglanti-yoklamasi" });
    await vt
      .update(arkaPlanIsleri)
      .set({ bildirim_zamani: sql`now()` })
      .where(eq(arkaPlanIsleri.kimlik, is));
    const biten = await hataliIsAc(vt, { durum: isDurumu.bitti });
    const sonuc = await hataliIsTopluIslem(vt, kim, {
      islem: "yeniden-dene",
      isler: [is, is.toUpperCase(), biten, randomUUID()].map((k) => k.toLowerCase()),
    });
    expect(sonuc.islenen).toEqual([is]);
    expect(sonuc.islenemeyen.map((s) => s.kod)).toEqual(["is-yok", "is-yok"]);
    const satir = await isSatiri(vt, is);
    expect(satir).toMatchObject({
      durum: isDurumu.bekliyor,
      deneme_sayisi: 0,
      son_hata: null,
      bitis_zamani: null,
      bildirim_zamani: null,
    });
    expect(satir?.calisma_zamani.getTime()).toBeLessThanOrEqual(Date.now() + 1000);
    expect((await isSatiri(vt, biten))?.durum).toBe(isDurumu.bitti);
    const kayitlar = await vt
      .select()
      .from(degisiklikKayitlari)
      .where(eq(degisiklikKayitlari.kayit_turu, "arka-plan-isi"));
    expect(kayitlar).toMatchObject([
      {
        islem: "arka-plan-isi.yeniden-kuyruga-alindi",
        kayit_kimligi: is,
        kim_kimligi: kim.kimlik,
        eski_deger: { tur: "trendyol-baglanti-yoklamasi", durum: "hata", deneme: 3 },
        yeni_deger: { durum: "bekliyor", deneme: 0 },
      },
    ]);
    expect(JSON.stringify(kayitlar)).not.toContain(gizliEposta);
    // Yeniden kuyruğa alınan iş artık hatalı değildir: ikinci kez işlenmez.
    expect(
      (await hataliIsTopluIslem(vt, kim, { islem: "yeniden-dene", isler: [is] })).islenemeyen,
    ).toEqual([{ anahtar: is, kod: "is-yok" }]);
  });

  it("son hatada kaydını kapatan ve kayıttan kalkmış türün işi yeniden denenmez, silinebilir; listede işaretli", async () => {
    const vt = await hazirla();
    const kim = yonetici();
    const eposta = await hataliIsAc(vt, { tur: "eposta-gonder" });
    const kalkmis = await hataliIsAc(vt, { tur: "kalkmis-is" });
    const yoklama = await hataliIsAc(vt, { tur: "trendyol-baglanti-yoklamasi" });
    const sonuc = await hataliIsTopluIslem(vt, kim, {
      islem: "yeniden-dene",
      isler: [eposta, kalkmis, yoklama],
    });
    expect(sonuc).toEqual({
      islenen: [yoklama],
      islenemeyen: [
        { anahtar: eposta, kod: "yeniden-denenemez" },
        { anahtar: kalkmis, kod: "yeniden-denenemez" },
      ],
    });
    expect((await isSatiri(vt, eposta))?.durum).toBe(isDurumu.hata);
    expect((await isSatiri(vt, kalkmis))?.durum).toBe(isDurumu.hata);
    expect(
      Object.fromEntries((await hataliIsListesi(vt)).map((is) => [is.tur, is.yenidenDenenebilir])),
    ).toEqual({ "eposta-gonder": false, "kalkmis-is": false });
    expect(
      (await hataliIsTopluIslem(vt, kim, { islem: "sil", isler: [eposta, kalkmis] })).islenen,
    ).toEqual([eposta, kalkmis]);
  });

  it("sil yalnız hatalı işi siler, kayda girer", async () => {
    const vt = await hazirla();
    const kim = yonetici();
    const is = await hataliIsAc(vt);
    const bekleyen = await hataliIsAc(vt, { durum: isDurumu.bekliyor });
    const sonuc = await hataliIsTopluIslem(vt, kim, { islem: "sil", isler: [is, bekleyen] });
    expect(sonuc).toEqual({ islenen: [is], islenemeyen: [{ anahtar: bekleyen, kod: "is-yok" }] });
    expect(await isSatiri(vt, is)).toBeUndefined();
    expect((await isSatiri(vt, bekleyen))?.durum).toBe(isDurumu.bekliyor);
    expect(
      await vt
        .select({ islem: degisiklikKayitlari.islem, yeni: degisiklikKayitlari.yeni_deger })
        .from(degisiklikKayitlari)
        .where(eq(degisiklikKayitlari.kayit_turu, "arka-plan-isi")),
    ).toEqual([{ islem: "arka-plan-isi.silindi", yeni: null }]);
  });

  it("hatalı iş saklama süresi dolunca silinir, yenisi kalır", async () => {
    const vt = await hazirla();
    const gun = kuyrukAyari.hataliSaklamaGun;
    const eski = await hataliIsAc(vt, { bitis: `${gun} days 1 hour` });
    const yeni = await hataliIsAc(vt, { bitis: `${gun - 1} days` });
    await bitenIsleriSil(vt);
    expect(await isSatiri(vt, eski)).toBeUndefined();
    expect(await isSatiri(vt, yeni)).toBeDefined();
  });
});

describe("bildirim", () => {
  it("hatalı işlere düşen iş mağaza sahibine panelde hemen bildirilir ve e-posta işi kuyruğa girer; bildirimin hatası kuyruğu durdurmaz", async () => {
    const vt = await hazirla();
    await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre: "uzun-bir-sifre-123" },
      yonetici(),
    );
    // Rolsüz yönetici (izni yok) bildirim almaz.
    await hesapAc(vt, "yonetici", { eposta: "rolsuz@ornek.test", sifre: "uzun-bir-sifre-123" });
    const is = await isEkle(vt, girdiliIs, { alici: gizliEposta });
    const calistirici = calistiriciKur({
      vt,
      isler: [girdiliIs, hataliIsUyarisiIsi],
      hataBildir: hataliIsBildirimiYaz,
    });
    expect(await calistirici.birIsCalistir()).toBe(true);
    expect((await isSatiri(vt, is as string))?.durum).toBe(isDurumu.hata);
    const bildirimler = await vt.select().from(panelBildirimleri);
    expect(bildirimler).toMatchObject([
      { bildirim: "hatali-is", kayit_kimligi: is, ozet: { tur: "eposta-gonder" } },
    ]);
    expect(JSON.stringify(bildirimler)).not.toContain(gizliEposta);
    expect(
      await vt
        .select({ tur: arkaPlanIsleri.tur })
        .from(arkaPlanIsleri)
        .where(eq(arkaPlanIsleri.tur, hataliIsUyarisiIsi.tur)),
    ).toHaveLength(1);

    // Bildirim yazılamazsa iş yine hatalı işlere düşer, hata kaydedilir.
    const ikinci = await isEkle(vt, girdiliIs, { alici: gizliEposta });
    const bozuk = calistiriciKur({
      vt,
      isler: [girdiliIs],
      hataBildir: async () => {
        throw new Error("bildirim düştü");
      },
    });
    await vt.delete(arkaPlanIsleri).where(eq(arkaPlanIsleri.tur, hataliIsUyarisiIsi.tur));
    expect(await bozuk.birIsCalistir()).toBe(true);
    expect((await isSatiri(vt, ikinci as string))?.durum).toBe(isDurumu.hata);
    expect(
      izlenenler.some((k) => JSON.stringify(k.baglam).includes("arka-plan-hata-bildirimi")),
    ).toBe(true);
  });

  it("e-posta işinin kendi hatası bildirim yazmaz (döngü yok)", async () => {
    const vt = await hazirla();
    await hataliIsBildirimiYaz(vt, { kimlik: randomUUID(), tur: hataliIsUyarisiIsi.tur });
    expect(await vt.select().from(panelBildirimleri)).toEqual([]);
    expect(await vt.select().from(arkaPlanIsleri)).toEqual([]);
  });

  it("aynı iş yeniden denenip yine düşerse yeni bir bildirimdir", async () => {
    const vt = await hazirla();
    await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre: "uzun-bir-sifre-123" },
      yonetici(),
    );
    const kimlik = randomUUID();
    await hataliIsBildirimiYaz(vt, { kimlik, tur: "eposta-gonder" });
    await hataliIsBildirimiYaz(vt, { kimlik, tur: "eposta-gonder" });
    expect(await vt.select().from(panelBildirimleri)).toHaveLength(2);
  });
});

describe("e-posta: saatte en çok bir, toplu", () => {
  const ertelemeler: { gecikme: number; anahtar: string }[] = [];
  const gonder = (vt: Veritabani) =>
    hataliIsleriGonder(vt, site, async (_islem, gecikme, anahtar) => {
      ertelemeler.push({ gecikme, anahtar });
    });
  const epostalar = (vt: Veritabani) =>
    vt
      .select()
      .from(epostaKayitlari)
      .where(eq(epostaKayitlari.sablon, "yonetici-hatali-is"))
      .orderBy(asc(epostaKayitlari.olusturulma_zamani));
  const iletisi = async (vt: Veritabani, kimlik: string) => {
    let ileti: EpostaIletisi | undefined;
    await epostaKaydiniGonder(vt, kimlik, {
      site,
      gonderici: async (giden) => {
        ileti = giden;
      },
    });
    if (ileti === undefined) throw new Error("E-posta gitmedi.");
    return ileti;
  };

  it("bekleyen hatalı işler türlerine göre tek e-postada; bir saat dolmadan ertelenir; kapalıyken işlenir, gitmez", async () => {
    const vt = await hazirla();
    await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre: "uzun-bir-sifre-123" },
      yonetici(),
    );
    const a = await hataliIsAc(vt);
    const b = await hataliIsAc(vt);
    const c = await hataliIsAc(vt, { tur: "trendyol-baglanti-yoklamasi" });
    await hataliIsAc(vt, { durum: isDurumu.bitti });
    ertelemeler.length = 0;
    expect(await gonder(vt)).toBe(3);
    const [ilk] = await epostalar(vt);
    expect(ilk?.alici).toBe("sahip@ornek.test");
    const ileti = await iletisi(vt, ilk?.kimlik ?? "");
    expect(ileti.konu).toBe("3 arka plan işi yapılamadı");
    expect(ileti.metin).toContain("E-posta gönderimi");
    expect(ileti.metin).toContain("Trendyol bağlantı yoklaması");
    expect(ileti.metin).toContain("/yonetim/hatali-isler");
    expect(ileti.metin).not.toContain(gizliEposta);
    expect(ileti.html).not.toContain(gizliEposta);
    for (const k of [a, b, c]) expect((await isSatiri(vt, k))?.bildirim_zamani).not.toBeNull();
    // Bekleyen yokken bir şey yapmaz.
    expect(await gonder(vt)).toBe(0);

    // Bir saat dolmadan düşen iş ertelenir, e-posta gitmez.
    const d = await hataliIsAc(vt);
    expect(await gonder(vt)).toBe(0);
    expect(await epostalar(vt)).toHaveLength(1);
    expect(ertelemeler).toHaveLength(1);
    const { hataliIsAraligiSaniye: aralik, stokErtelemePayiSaniye: pay } =
      yoneticiBildirimSinirlari;
    expect(ertelemeler[0]?.gecikme).toBeGreaterThan(aralik - 60 + pay);
    expect(ertelemeler[0]?.gecikme).toBeLessThanOrEqual(aralik + pay);
    expect((await isSatiri(vt, d))?.bildirim_zamani).toBeNull();
    // Gönderilmiş işleri yeniden denemek ve silmek aralığı sıfırlamaz.
    await hataliIsTopluIslem(vt, yonetici(), { islem: "sil", isler: [a, b, c] });
    expect(await gonder(vt)).toBe(0);
    expect(await epostalar(vt)).toHaveLength(1);
    // Bir saat geçince gider; yalnız yeni iş girer.
    await vt.execute(
      sql`update eposta_kayitlari set olusturulma_zamani = olusturulma_zamani - make_interval(secs => ${aralik + 1})`,
    );
    expect(await gonder(vt)).toBe(1);
    const ikinci = (await epostalar(vt))[1];
    expect((await iletisi(vt, ikinci?.kimlik ?? "")).konu).toBe("1 arka plan işi yapılamadı");

    // Kapalıyken bekleyenler işlenir, e-posta gitmez.
    await siparisAyarlari(site).yoneticiBildirimleriniKaydet(vt, yonetici(), {
      alicilar: "",
      kapalilar: ["hatali-is"],
    });
    const e = await hataliIsAc(vt);
    expect(await gonder(vt)).toBe(0);
    expect(await epostalar(vt)).toHaveLength(2);
    expect((await isSatiri(vt, e))?.bildirim_zamani).not.toBeNull();
  });

  it("gönderim okuduktan sonra yeniden kuyruğa alınan iş işaretlenmez (sıra kurularak)", async () => {
    const vt = await hazirla();
    await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre: "uzun-bir-sifre-123" },
      yonetici(),
    );
    const x = await hataliIsAc(vt, { tur: "trendyol-baglanti-yoklamasi" });
    let kilitAlindi: () => void = () => {};
    const kilitte = new Promise<void>((tamam) => {
      kilitAlindi = tamam;
    });
    let birak: () => void = () => {};
    const bekle = new Promise<void>((tamam) => {
      birak = tamam;
    });
    // Mağaza sahibinin yeniden denemesi: satırı kilitler, gönderim okuyup güncellemede bekler, sonra iş kuyruğa döner.
    const deneme = vt.transaction(async (islem) => {
      await islem.execute(sql`select 1 from arka_plan_isleri where kimlik = ${x} for update`);
      kilitAlindi();
      await bekle;
      await islem.execute(
        sql`update arka_plan_isleri set durum = 'bekliyor', deneme_sayisi = 0, bildirim_zamani = null where kimlik = ${x}`,
      );
    });
    await Promise.race([kilitte, deneme]);
    const gonderim = gonder(vt);
    await kilitBekleyeniGor(vt);
    birak();
    await deneme;
    await gonderim;
    expect(await isSatiri(vt, x)).toMatchObject({ durum: "bekliyor", bildirim_zamani: null });
  });

  it("açık duran gönderimin arkasındaki gönderim kilitte bekler, onun işlediği işleri ikinci kez göndermez (sıra kurularak)", async () => {
    const vt = await hazirla();
    await tamYetkiliYoneticiAc(
      vt,
      { eposta: "sahip@ornek.test", sifre: "uzun-bir-sifre-123" },
      yonetici(),
    );
    await hataliIsAc(vt);
    await hataliIsAc(vt);
    let kilitAlindi: () => void = () => {};
    const kilitte = new Promise<void>((tamam) => {
      kilitAlindi = tamam;
    });
    let birak: () => void = () => {};
    const bekle = new Promise<void>((tamam) => {
      birak = tamam;
    });
    // İlk gönderimin yerine: kilidi alır, bekleyenleri işler, kilidi tutarak bekler.
    const ilk = vt.transaction(async (islem) => {
      await islem.execute(sql`select pg_advisory_xact_lock(hashtext('hatali_is_bildirimi'))`);
      await islem.execute(
        sql`update arka_plan_isleri set bildirim_zamani = now() where durum = 'hata' and bildirim_zamani is null`,
      );
      kilitAlindi();
      await bekle;
    });
    await Promise.race([kilitte, ilk]);
    const ikinci = gonder(vt);
    await kilitBekleyeniGor(vt);
    birak();
    await ilk;
    expect(await ikinci).toBe(0);
    expect(await epostalar(vt)).toEqual([]);
  });
});
