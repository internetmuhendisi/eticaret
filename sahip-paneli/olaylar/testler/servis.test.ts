// Olay notları gerçek veritabanıyla (kart 0441, karar 0257): uyarıdan olayın açılması ve bağlanması, aynı anda iki
// uyarıda tek olay (sıra kurularak), elle olay, sürüm, adımlar, kapanış notunun kuralları, kapanmış olayın ve
// kayıtların veritabanında korunması, haberin kaydı. Yerel veritabanı kutusu açık olmalı.
import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BilinenHata } from "../../../cekirdek/kapi/zarf";
import { baglan, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { kilitBekleyeniGor } from "../../../cekirdek/veritabani/testler/kilit-bekleyen";
import type { KontrolKodu } from "../../bekci/kontroller";
import { bekciUyarilari } from "../../bekci/model";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import {
  acikOlaylar,
  aractanHaberGonder,
  aractanOlayKapat,
  haberGirdisiniOku,
  kapanisNotunuOku,
  olayGirdisiniOku,
} from "../arac";
import type { HaberBaglami } from "../haber";
import { haberKanallari, haberTurleri, olayKapatanlari, olayOnemleri, olayTurleri } from "../kayit";
import { olayHaberleri, olaylar, olayUyarilari } from "../model";
import {
  haberiKaydet,
  type KapanisNotu,
  olayAc,
  olayAyrintisi,
  olayiDegistir,
  olayiKapat,
  olayListesi,
  uyaridanOlay,
} from "../servis";

const ad = `sahip_olay_${randomBytes(4).toString("hex")}`;
const sifre = randomBytes(24).toString("base64url");
let vt: Veritabani;
const bas = new Date("2026-12-07T10:00:00Z");
const dakika = (n: number) => new Date(bas.getTime() + n * 60_000);

beforeAll(async () => {
  await denemeVeritabaniAc(ad, sifre);
  vt = baglan(adres(ad, sifre, ad));
  await sahipVeritabaniniGuncelle(vt);
});
afterAll(async () => {
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

// Her test kendi yerini kullanır: olaylar silinmez, testler birbirinin olayına bağlanmaz.
const yeniYer = () => `deneme/site-${randomBytes(3).toString("hex")}`;
const uyariAc = async (kontrol: KontrolKodu, yer: string, an = bas) => {
  const [u] = await vt
    .insert(bekciUyarilari)
    .values({ kontrol, yer, ilk_neden: `${kontrol} kırmızı`, son_neden: "", acilma: an })
    .returning();
  return u as typeof bekciUyarilari.$inferSelect;
};
const bagla = (u: typeof bekciUyarilari.$inferSelect, satista = false) =>
  vt.transaction((islem) =>
    uyaridanOlay(islem, {
      uyari: { ...u, kontrol: u.kontrol as KontrolKodu },
      baslik: `${u.yer}: ${u.kontrol}`,
      satista,
    }),
  );
const olayiOku = async (kimlik: string) =>
  (
    await vt.select().from(olaylar).where(eq(olaylar.kimlik, kimlik))
  )[0] as typeof olaylar.$inferSelect;
const hataKodu = async (is: Promise<unknown>) => {
  try {
    await is;
  } catch (hata) {
    if (hata instanceof BilinenHata) return { kod: hata.kod, ayrinti: hata.ayrinti };
    // Veritabanının iletisi sorgu hatasının nedenindedir.
    return { kod: "beklenmeyen", ayrinti: String((hata as { cause?: unknown }).cause ?? hata) };
  }
  return null;
};
const tamNot: KapanisNotu = {
  neOldu: "Deneme sitesinde kutu düştü.",
  neden: "Bulunamadı",
  yapilanlar: "Kutu yeniden başlatıldı.",
  etkisi: "12 dk erişilemedi; veri kaybı yok.",
  acilanKartlar: "0450",
};

describe("uyarıdan olay", () => {
  it("ilk uyarı olayı açar; aynı tür ve yerdeki uyarı ona bağlanır, başka tür ve yer ayrı olaydır", async () => {
    const yer = yeniYer();
    const ilk = await bagla(await uyariAc("site-acik", yer), true);
    expect(ilk.yeni).toBe(true);
    const olay = await olayiOku(ilk.olay);
    expect(olay).toMatchObject({
      tur: "site-erisilemez",
      onem: "kritik",
      siteler: [yer],
      anahtar: `site-erisilemez ${yer}`,
      acan: "bekci",
      fark: bas,
      adimlar: { "fark-et": bas.toISOString() },
      kapanma: null,
      surum: 1,
    });
    const ikinci = await bagla(await uyariAc("kutular", yer, dakika(5)));
    expect(ikinci).toEqual({ olay: ilk.olay, yeni: false });
    expect((await olayiOku(ilk.olay)).surum).toBe(2);
    const yedek = await bagla(await uyariAc("yedek", yer));
    expect(yedek.yeni).toBe(true);
    const baska = await bagla(await uyariAc("site-acik", yeniYer()));
    expect(baska.yeni).toBe(true);
    const ayrinti = await olayAyrintisi(vt, ilk.olay);
    expect(ayrinti?.uyarilar.map((u) => u.kontrol)).toEqual(["site-acik", "kutular"]);
    expect(ayrinti?.uyarilar.every((u) => u.kapanma === null)).toBe(true);
  });

  it("önem önerisi tür ve satıştan: demo sitede erişilemezlik yüksek, yedek düşük; satışta yedek yüksek", async () => {
    const onem = async (kontrol: KontrolKodu, satista: boolean) =>
      (await olayiOku((await bagla(await uyariAc(kontrol, yeniYer()), satista)).olay)).onem;
    expect(await onem("site-acik", false)).toBe("yuksek");
    expect(await onem("yedek", false)).toBe("dusuk");
    expect(await onem("yedek", true)).toBe("yuksek");
    expect(await onem("hata-artisi", true)).toBe("kritik");
    expect(await onem("eposta-teslimi", true)).toBe("yuksek");
  });

  it("aynı anda iki uyarı tek olay açar: ikinci, birincinin kilidinde bekler ve onun olayına bağlanır", async () => {
    const yer = yeniYer();
    const [a, b] = [await uyariAc("site-acik", yer), await uyariAc("kutular", yer)];
    let birak = () => {};
    const tutuldu = new Promise<void>((r) => {
      birak = r;
    });
    let kilitAlindi = () => {};
    const alindi = new Promise<void>((r) => {
      kilitAlindi = r;
    });
    const ilk = vt.transaction(async (islem) => {
      const sonuc = await uyaridanOlay(islem, {
        uyari: { ...a, kontrol: "site-acik" },
        baslik: "a",
        satista: false,
      });
      kilitAlindi();
      await tutuldu;
      return sonuc;
    });
    await alindi;
    const ikinci = bagla(b);
    await kilitBekleyeniGor(vt);
    birak();
    const [s1, s2] = await Promise.all([ilk, ikinci]);
    expect(s2).toEqual({ olay: s1.olay, yeni: false });
    const acik = await vt
      .select()
      .from(olaylar)
      .where(eq(olaylar.anahtar, `site-erisilemez ${yer}`));
    expect(acik).toHaveLength(1);
  });

  it("kapanmış olaydan sonra gelen uyarı yeni olay açar; uyarı silinince bağ kopyasıyla kalır", async () => {
    const yer = yeniYer();
    const u = await uyariAc("disk", yer);
    const { olay } = await bagla(u);
    await olayiKapat(vt, olay, 1, tamNot, dakika(30), "panel");
    await vt
      .update(bekciUyarilari)
      .set({ kapanma: dakika(20), kapanma_nedeni: "duzeldi", kapanis_bildirimi: "bekliyor" })
      .where(eq(bekciUyarilari.kimlik, u.kimlik));
    const yeni = await bagla(await uyariAc("disk", yer, dakika(40)));
    expect(yeni.yeni).toBe(true);
    expect(yeni.olay).not.toBe(olay);
    await vt.delete(bekciUyarilari).where(eq(bekciUyarilari.kimlik, u.kimlik));
    const [bag] = await vt.select().from(olayUyarilari).where(eq(olayUyarilari.olay, olay));
    expect(bag).toMatchObject({ uyari: null, kontrol: "disk", yer, ilk_neden: "disk kırmızı" });
  });
});

describe("elle olay ve değişiklik", () => {
  it("elle açılan olayın anahtarı yoktur; başlıkta kişisel veri ve gelecekteki başlangıç reddedilir", async () => {
    const kimlik = await olayAc(
      vt,
      {
        baslik: "Anahtar bir kayda girdi",
        tur: "gizli-bilgi",
        onem: "kritik",
        siteler: ["sunucu", "sunucu"],
        baslangic: null,
      },
      bas,
    );
    expect(await olayiOku(kimlik)).toMatchObject({
      anahtar: null,
      acan: "elle",
      siteler: ["sunucu"],
    });
    const girdi = {
      tur: "gizli-bilgi" as const,
      onem: "kritik" as const,
      siteler: [],
      baslangic: null,
    };
    expect(await hataKodu(olayAc(vt, { ...girdi, baslik: "  " }, bas))).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "baslik", kod: "too_small" }],
    });
    expect(
      await hataKodu(olayAc(vt, { ...girdi, baslik: "ali@ornek.com yazdı" }, bas)),
    ).toMatchObject({
      ayrinti: [{ alan: "baslik", kod: "kisisel-veri" }],
    });
    expect(
      await hataKodu(olayAc(vt, { ...girdi, baslik: "x", baslangic: dakika(1) }, bas)),
    ).toMatchObject({ ayrinti: [{ alan: "baslangic", kod: "gelecekte" }] });
  });

  it("değişiklik görülen sürümü ister; adım işaretlenir ve kaldırılır, kapat adımı yalnız notla", async () => {
    const { olay } = await bagla(await uyariAc("kuyruk", yeniYer()));
    const surum = await olayiDegistir(
      vt,
      olay,
      1,
      { adim: { kod: "kapsam", isaretli: true }, onem: "yuksek", durma: dakika(10) },
      dakika(20),
    );
    expect(surum).toBe(2);
    expect(await olayiOku(olay)).toMatchObject({
      onem: "yuksek",
      durma: dakika(10),
      adimlar: { "fark-et": bas.toISOString(), kapsam: dakika(20).toISOString() },
    });
    expect(await hataKodu(olayiDegistir(vt, olay, 1, { onem: "dusuk" }, dakika(21)))).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "", kod: "olay-degisti" }],
    });
    expect((await olayiOku(olay)).onem).toBe("yuksek");
    await olayiDegistir(vt, olay, 2, { adim: { kod: "kapsam", isaretli: false } }, dakika(22));
    expect((await olayiOku(olay)).adimlar).toEqual({ "fark-et": bas.toISOString() });
    expect(
      await hataKodu(
        olayiDegistir(vt, olay, 3, { adim: { kod: "kapat", isaretli: true } }, dakika(23)),
      ),
    ).toEqual({ kod: "is-kurali", ayrinti: [{ alan: "", kod: "kapanis-notuyla" }] });
    expect(
      await hataKodu(olayiDegistir(vt, olay, 3, { durma: dakika(60) }, dakika(23))),
    ).toMatchObject({
      kod: "dogrulama",
      ayrinti: [{ alan: "durma", kod: "gelecekte" }],
    });
    expect(
      await hataKodu(olayiDegistir(vt, "00000000-0000-4000-8000-000000000000", 1, {}, bas)),
    ).toMatchObject({ kod: "bulunamadi" });
  });
});

describe("kapanış", () => {
  it("beş alan zorunlu, sınırlı ve kişisel verisiz; hatada hiçbir şey yazılmaz", async () => {
    const { olay } = await bagla(await uyariAc("eposta", yeniYer()));
    const sonuc = await hataKodu(
      olayiKapat(
        vt,
        olay,
        1,
        {
          neOldu: "",
          neden: "  ",
          yapilanlar: "Müşteri 0532 123 45 67 arandı",
          etkisi: "x".repeat(4001),
          acilanKartlar: "ayse@ornek.com",
        },
        dakika(10),
        "panel",
      ),
    );
    expect(sonuc).toEqual({
      kod: "dogrulama",
      ayrinti: [
        { alan: "neOldu", kod: "too_small" },
        { alan: "neden", kod: "too_small" },
        { alan: "yapilanlar", kod: "kisisel-veri" },
        { alan: "etkisi", kod: "too_big" },
        { alan: "acilanKartlar", kod: "kisisel-veri" },
      ],
    });
    expect(await olayiOku(olay)).toMatchObject({ kapanma: null, ne_oldu: null, surum: 1 });
  });

  it("not yazılınca kapanır, kapat adımı işaretlenir; kapanmış olay değişmez, silinmez", async () => {
    const { olay } = await bagla(await uyariAc("disk", yeniYer()));
    await olayiKapat(vt, olay, 1, { ...tamNot, neden: "  Bulunamadı " }, dakika(30), "panel");
    expect(await olayiOku(olay)).toMatchObject({
      kapanma: dakika(30),
      neden: "Bulunamadı",
      acilan_kartlar: "0450",
      adimlar: { "fark-et": bas.toISOString(), kapat: dakika(30).toISOString() },
      surum: 2,
    });
    expect(await hataKodu(olayiDegistir(vt, olay, 2, { onem: "dusuk" }, dakika(31)))).toEqual({
      kod: "is-kurali",
      ayrinti: [{ alan: "", kod: "olay-kapandi" }],
    });
    expect(await hataKodu(olayiKapat(vt, olay, 2, tamNot, dakika(31), "panel"))).toMatchObject({
      kod: "is-kurali",
    });
    // Veritabanı servisi atlayan yazıyı da reddeder.
    expect(
      await hataKodu(vt.execute(sql`update olaylar set onem = 'dusuk' where kimlik = ${olay}`)),
    ).toMatchObject({
      ayrinti: expect.stringContaining("kapanmis olay degismez"),
    });
    expect(
      await hataKodu(vt.execute(sql`delete from olaylar where kimlik = ${olay}`)),
    ).toMatchObject({
      ayrinti: expect.stringContaining("silinmez"),
    });
    expect(
      await hataKodu(vt.execute(sql`delete from olay_uyarilari where olay = ${olay}`)),
    ).toMatchObject({
      ayrinti: expect.stringContaining("silinmez"),
    });
    expect(await hataKodu(vt.execute(sql`truncate olaylar cascade`))).toMatchObject({
      ayrinti: expect.stringContaining("silinmez"),
    });
    // Notsuz kapanış veritabanında da olmaz.
    const acik = (await bagla(await uyariAc("disk", yeniYer()))).olay;
    expect(
      await hataKodu(vt.execute(sql`update olaylar set kapanma = now() where kimlik = ${acik}`)),
    ).toMatchObject({ ayrinti: expect.stringContaining("olaylar_kapanis_notu") });
  });
});

describe("haber ve liste", () => {
  it("haberin kaydı haber adımını ilk haberle işaretler; haber silinmez", async () => {
    const { olay } = await bagla(await uyariAc("site-acik", yeniYer()), true);
    await vt.transaction((islem) =>
      haberiKaydet(islem, olay, {
        kimlik: randomUUID(),
        tur: "acilis",
        kanal: "panel-ve-eposta",
        an: dakika(5),
        yer: "deneme/ornek",
        konu: "Konu",
        metin: "Metin",
        panel: "yazildi" as const,
        eposta: "site" as const,
      }),
    );
    await vt.transaction((islem) =>
      haberiKaydet(islem, olay, {
        kimlik: randomUUID(),
        tur: "guncelleme",
        kanal: "eposta",
        an: dakika(9),
        yer: "deneme/ornek",
        konu: "Konu",
        metin: "Metin",
        panel: "yazildi" as const,
        eposta: "site" as const,
      }),
    );
    const kayit = await olayiOku(olay);
    expect(kayit.adimlar.haber).toBe(dakika(5).toISOString());
    expect(kayit.surum).toBe(3);
    expect((await olayAyrintisi(vt, olay))?.haberler.map((h) => h.tur)).toEqual([
      "acilis",
      "guncelleme",
    ]);
    expect(
      await hataKodu(vt.execute(sql`delete from ${olayHaberleri} where olay = ${olay}`)),
    ).toMatchObject({ ayrinti: expect.stringContaining("silinmez") });
  });

  it("panel kapatanı panel, sunucu aracı kapatanı sunucu-araci yazar; veritabanı tanınmayan kapatanı reddeder", async () => {
    const { olay: panelden } = await bagla(await uyariAc("disk", yeniYer()));
    await olayiKapat(vt, panelden, 1, tamNot, dakika(30), "panel");
    expect((await olayiOku(panelden)).kapatan).toBe("panel");
    const { olay: araclan } = await bagla(await uyariAc("disk", yeniYer()));
    expect((await acikOlaylar(vt)).map((o) => o.kimlik)).toContain(araclan);
    await aractanOlayKapat(vt, araclan.toUpperCase(), tamNot, dakika(31));
    const kapanan = await olayiOku(araclan);
    expect(kapanan).toMatchObject({ kapatan: "sunucu-araci", ne_oldu: tamNot.neOldu });
    expect(kapanan.kapanma?.toISOString()).toBe(dakika(31).toISOString());
    expect((await acikOlaylar(vt)).map((o) => o.kimlik)).not.toContain(araclan);
    const { olay: baska } = await bagla(await uyariAc("disk", yeniYer()));
    expect(
      await hataKodu(vt.execute(sql`update olaylar set kapatan = 'elle' where kimlik = ${baska}`)),
    ).toMatchObject({ ayrinti: expect.stringContaining("olaylar_kapatan") });
  });

  it("sunucu aracının kapanışı: bozuk not, kişisel veri, olmayan ve kapanmış olay hiçbir şey yazmaz", async () => {
    expect(await hataKodu(Promise.resolve().then(() => kapanisNotunuOku("{bozuk")))).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "", kod: "json-degil" }],
    });
    const { neden: _yok, ...eksik } = tamNot;
    expect(
      await hataKodu(Promise.resolve().then(() => kapanisNotunuOku(JSON.stringify(eksik)))),
    ).toMatchObject({ kod: "dogrulama", ayrinti: [{ alan: "neden" }] });
    expect(
      await hataKodu(
        Promise.resolve().then(() => kapanisNotunuOku(JSON.stringify({ ...tamNot, fazla: "x" }))),
      ),
    ).toMatchObject({ kod: "dogrulama" });
    expect(kapanisNotunuOku(JSON.stringify(tamNot))).toEqual(tamNot);

    const { olay } = await bagla(await uyariAc("disk", yeniYer()));
    expect(
      await hataKodu(
        aractanOlayKapat(vt, olay, { ...tamNot, etkisi: "Arayan 0532 123 45 67" }, dakika(30)),
      ),
    ).toMatchObject({ kod: "dogrulama", ayrinti: [{ alan: "etkisi", kod: "kisisel-veri" }] });
    expect(await olayiOku(olay)).toMatchObject({ kapanma: null, kapatan: null });
    expect(await hataKodu(aractanOlayKapat(vt, "kimlik-degil", tamNot, dakika(30)))).toMatchObject({
      kod: "bulunamadi",
    });
    expect(await hataKodu(aractanOlayKapat(vt, randomUUID(), tamNot, dakika(30)))).toMatchObject({
      kod: "bulunamadi",
    });
    await aractanOlayKapat(vt, olay, tamNot, dakika(30));
    expect(await hataKodu(aractanOlayKapat(vt, olay, tamNot, dakika(31)))).toMatchObject({
      kod: "is-kurali",
    });
    expect((await olayiOku(olay)).kapanma?.toISOString()).toBe(dakika(30).toISOString());
  });

  it("liste açıkları en yeni önce, kapananları en yeni kapanan önce ve sınırla verir", async () => {
    // Habersiz açık olay: sayı yalnız kendi haberlerini sayar.
    const habersiz = await olayAc(
      vt,
      { baslik: "habersiz", tur: "koruma", onem: "dusuk", siteler: [], baslangic: null },
      dakika(1),
    );
    const liste = await olayListesi(vt, { kapananEnCok: 2 });
    expect(liste.aciklar.find((o) => o.kimlik === habersiz)?.haberSayisi).toBe(0);
    expect(liste.aciklar.every((o) => o.kapanma === null)).toBe(true);
    expect(liste.kapananlar).toHaveLength(2);
    expect(liste.kapananSayisi).toBeGreaterThanOrEqual(2);
    const anlar = liste.aciklar.map((o) => o.fark.getTime());
    expect(anlar).toEqual(anlar.toSorted((a, b) => b - a));
    const haberli = liste.aciklar.find((o) => o.adimlar.haber !== undefined);
    expect(haberli?.haberSayisi).toBe(2);
  });

  it("veritabanının tür, önem, haber türü ve kanal denetimleri kayıtla aynıdır", async () => {
    const tanim = async (ad: string) =>
      (
        await vt.execute<{ tanim: string }>(
          sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = ${ad}`,
        )
      ).rows[0]?.tanim ?? "";
    const degerler = (yazi: string) => [...yazi.matchAll(/'([^']+)'/g)].map((e) => e[1]);
    expect(degerler(await tanim("olaylar_tur"))).toEqual([...olayTurleri]);
    expect(degerler(await tanim("olaylar_onem"))).toEqual([...olayOnemleri]);
    expect(degerler(await tanim("olay_haberleri_tur"))).toEqual([...haberTurleri]);
    expect(degerler(await tanim("olay_haberleri_kanal"))).toEqual([...haberKanallari]);
    expect(degerler(await tanim("olaylar_kapatan"))).toEqual([...olayKapatanlari]);
  });
});

// Kullanıcı kararı (2026-12-08): bekçinin görmediği olay ve haberi panele girmeden sunucu aracıyla.
describe("sunucu aracıyla olay açma ve haber", () => {
  const olayGirdisi = {
    baslik: "Test sürecinden ön kapı kesintisi",
    tur: "site-erisilemez",
    onem: "yuksek",
    siteler: ["deneme/ornek-magaza", "deneme/toprak-atolye"],
    baslangic: "2026-12-07T22:51:15Z",
  };

  it("girdi panelin alanlarıdır; bozuk girdi alanın koduyla reddedilir", async () => {
    expect(olayGirdisiniOku(JSON.stringify(olayGirdisi))).toEqual({
      ...olayGirdisi,
      baslangic: new Date("2026-12-07T22:51:15Z"),
    });
    expect(
      olayGirdisiniOku(JSON.stringify({ ...olayGirdisi, siteler: [], baslangic: null })),
    ).toMatchObject({
      siteler: [],
      baslangic: null,
    });
    for (const [bozuk, alan] of [
      [{ ...olayGirdisi, tur: "bilinmeyen" }, "tur"],
      [{ ...olayGirdisi, onem: "orta" }, "onem"],
      [{ ...olayGirdisi, siteler: ["ornek-magaza"] }, "siteler"],
      [{ ...olayGirdisi, baslangic: "dün" }, "baslangic"],
      [{ ...olayGirdisi, fazla: 1 }, ""],
    ] as const) {
      expect(
        await hataKodu(Promise.resolve().then(() => olayGirdisiniOku(JSON.stringify(bozuk)))),
        JSON.stringify(bozuk),
      ).toMatchObject({ kod: "dogrulama", ayrinti: [expect.objectContaining({ alan })] });
    }
    expect(await hataKodu(Promise.resolve().then(() => olayGirdisiniOku("{")))).toMatchObject({
      kod: "dogrulama",
      ayrinti: [{ alan: "", kod: "json-degil" }],
    });
  });

  it("araçla açılan olay panelin servisiyle açılır, başlangıcı ve siteleriyle", async () => {
    const girdi = olayGirdisiniOku(JSON.stringify(olayGirdisi));
    // Başlangıç gelecekteyse servis reddeder (kural servistedir).
    expect(await hataKodu(olayAc(vt, girdi, new Date("2026-12-07T22:50:00Z")))).toMatchObject({
      kod: "dogrulama",
      ayrinti: [{ alan: "baslangic", kod: "gelecekte" }],
    });
    const kimlik = await olayAc(vt, girdi, new Date("2026-12-07T23:10:00Z"));
    expect(await olayiOku(kimlik)).toMatchObject({
      acan: "elle",
      tur: "site-erisilemez",
      onem: "yuksek",
      siteler: olayGirdisi.siteler,
      kapanma: null,
    });
    expect((await olayiOku(kimlik)).baslangic?.toISOString()).toBe("2026-12-07T22:51:15.000Z");
  });

  it("haber olayın o anki sürümüyle, büyük harfli kimlikle gider; kuralları servistedir", async () => {
    const kimlik = await olayAc(
      vt,
      {
        baslik: "haber",
        tur: "site-erisilemez",
        onem: "dusuk",
        siteler: ["deneme/a"],
        baslangic: null,
      },
      dakika(41),
    );
    // Sürüm değişse de araç o anki sürümü gönderir: hata sürüm çakışması değil, yerin hatasıdır.
    await vt
      .update(olaylar)
      .set({ surum: sql`${olaylar.surum} + 1` })
      .where(eq(olaylar.kimlik, kimlik));
    const haber = haberGirdisiniOku(
      JSON.stringify({ yer: "deneme/b", tur: "kapanis", konu: "Konu", metin: "Metin" }),
    );
    const baglam = {} as HaberBaglami;
    expect(
      await hataKodu(aractanHaberGonder(vt, baglam, kimlik.toUpperCase(), haber, dakika(42))),
    ).toMatchObject({ kod: "dogrulama", ayrinti: [{ alan: "yer", kod: "olayin-sitesi-degil" }] });
    expect(
      await hataKodu(
        aractanHaberGonder(
          vt,
          baglam,
          kimlik,
          { ...haber, yer: "deneme/a", metin: "Arayın: 0532 123 45 67" },
          dakika(42),
        ),
      ),
    ).toMatchObject({ kod: "dogrulama", ayrinti: [{ alan: "metin", kod: "kisisel-veri" }] });
    expect(
      await hataKodu(aractanHaberGonder(vt, baglam, "kimlik-degil", haber, dakika(42))),
    ).toMatchObject({
      kod: "bulunamadi",
    });
    expect(
      await hataKodu(aractanHaberGonder(vt, baglam, randomUUID(), haber, dakika(42))),
    ).toMatchObject({
      kod: "bulunamadi",
    });
    expect(
      await hataKodu(
        Promise.resolve().then(() => haberGirdisiniOku(JSON.stringify({ ...haber, tur: "acil" }))),
      ),
    ).toMatchObject({
      kod: "dogrulama",
      ayrinti: [{ alan: "tur" }],
    });
  });
});
