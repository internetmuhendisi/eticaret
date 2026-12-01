// Trendyol eşleştirmesi gerçek veritabanı ve sahte Trendyol'la (kart 0386, karar 0228, 0231): Trendyol'un verisinin
// tazelenmesi (kategori ağacı, özellikler ve değerleri, markalar), Trendyol'da kalkan kayıt, kategori, özellik ve
// marka eşleştirmesi, ürünün gönderilememe nedenleri, değişiklik kaydı, kapalı eklenti, iki site.
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { calistiriciKur } from "../../../arka-plan-isleri/calistirici.ts";
import { kayitliIsler, zamanliIsler } from "../../../arka-plan-isleri/isler.ts";
import { isEkle } from "../../../arka-plan-isleri/kuyruk.ts";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { calisanSite } from "../../../ayar-semasi/calisan-site.ts";
import type { Site } from "../../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { trendyolOzellikKaynaklari } from "../../../kayitlar/eklentiler.ts";
import { degisiklikKayitlari } from "../../../moduller/degisiklik-kaydi/model.ts";
import { kategoriler, urunKategorileri } from "../../../moduller/kategori/model.ts";
import { markalar, urunMarkalari } from "../../../moduller/marka/model.ts";
import {
  ozellikler,
  ozellikSecenekleri,
  urunOzellikDegerleri,
} from "../../../moduller/ozellik/model.ts";
import { urunler, urunSecenekDegerleri, urunSecenekleri } from "../../../moduller/urun/model.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { trendyolEslestirmeServisi } from "../eslestirme.ts";
import { kategoriTazelemeIlani, markaTazelemeIlani, ozellikAlmaIlani } from "../ilanlar.ts";
import {
  trendyolKategoriTazelemeIsi,
  trendyolMarkaTazelemeIsi,
  trendyolOzellikAlmaIsi,
} from "../isler.ts";
import {
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkalari,
  trendyolOzellikDegerleri,
  trendyolOzellikleri,
} from "../model.ts";
import { trendyolSureciniSifirla } from "../trendyol.ts";
import { type SahteTrendyol, sahteTrendyolAc } from "./sahte-trendyol.ts";

vi.setConfig({ testTimeout: 60_000 });

const hesap = {
  saticiNumarasi: "4821",
  anahtar: `anahtar-${randomBytes(6).toString("hex")}`,
  gizli: `gizli-${randomBytes(6).toString("hex")}`,
};

let sahte: SahteTrendyol;
let a: Awaited<ReturnType<typeof denemeSitesiAc>>;
let b: Awaited<ReturnType<typeof denemeSitesiAc>>;
const calisanAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as { [calisanAnahtari]?: Site };
let oncekiSite: Site | undefined;
let temelSite: Site;

const siteKur = (eklentiAcik: boolean): Site => ({
  ...temelSite,
  ayarlar: {
    ...temelSite.ayarlar,
    eklentiler: eklentiAcik ? ["trendyol-baglantisi"] : [],
    trendyolOrtami: "deneme",
  },
});
const siteyiCalistir = (site: Site) => {
  ortak[calisanAnahtari] = site;
};
const kim = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

beforeAll(async () => {
  [sahte, a, b] = await Promise.all([
    sahteTrendyolAc(hesap),
    denemeSitesiAc("trendyol-eslestirme"),
    denemeSitesiAc("trendyol-eslestirme-b"),
  ]);
  oncekiSite = ortak[calisanAnahtari];
  vi.stubEnv("SITE_KLASORU", "cekirdek/ayar-semasi/testler/ornek-siteler/gecerli");
  delete ortak[calisanAnahtari];
  temelSite = calisanSite();
});

afterAll(async () => {
  if (oncekiSite === undefined) delete ortak[calisanAnahtari];
  else ortak[calisanAnahtari] = oncekiSite;
  vi.unstubAllEnvs();
  await Promise.all([sahte.kapat(), a.sil(), b.sil()]);
});

beforeEach(async () => {
  sahte.sifirla();
  trendyolSureciniSifirla();
  vi.stubEnv("TRENDYOL_DENEME_ADRESI", sahte.adres);
  vi.stubEnv("TRENDYOL_SATICI_NUMARASI", hesap.saticiNumarasi);
  vi.stubEnv("TRENDYOL_API_ANAHTARI", hesap.anahtar);
  vi.stubEnv("TRENDYOL_API_GIZLI_ANAHTARI", hesap.gizli);
  siteyiCalistir(siteKur(true));
  for (const vt of [a.vt, b.vt]) {
    await vt.execute(sql`truncate trendyol_kategori_eslesmeleri, trendyol_urun_kategorileri,
      trendyol_ozellik_eslesmeleri, trendyol_deger_eslesmeleri, trendyol_marka_eslesmeleri,
      trendyol_ozellik_degerleri, trendyol_ozellikleri, trendyol_kategoriler, trendyol_markalar,
      arka_plan_isleri cascade`);
    // Mağazanın verisi silinme işaretiyle kalkar (geçmiş tabloları boşaltılamaz): her test kendi adlarını kullanır.
    for (const tablo of ["kategoriler", "urunler", "markalar", "ozellikler"]) {
      await vt.execute(
        sql`update ${sql.identifier(tablo)} set silinme_zamani = now() where silinme_zamani is null`,
      );
    }
  }
});

// Kuyruktaki işleri bitene kadar çalıştırır (arka plan sürecinin yaptığı).
const isleriCalistir = async (vt: Veritabani) => {
  const calistirici = calistiriciKur({
    vt,
    isler: [trendyolKategoriTazelemeIsi, trendyolOzellikAlmaIsi, trendyolMarkaTazelemeIsi],
  });
  for (let i = 0; i < 50 && (await calistirici.birIsCalistir()); i += 1) {}
};
// Tazelemeyi kuyruğa koyup çalıştırır (ilanın dakikalık tekilliği olmadan: testler art arda tazeler).
const tazele = async (vt: Veritabani) => {
  await isEkle(vt, kategoriTazelemeIlani.tanim, {});
  await isEkle(vt, markaTazelemeIlani.tanim, {});
  await isleriCalistir(vt);
};
const ozellikleriAl = async (vt: Veritabani, kategori: number) => {
  await isEkle(vt, ozellikAlmaIlani.tanim, { kategori });
  await isleriCalistir(vt);
};
const servis = () => trendyolEslestirmeServisi(calisanSite());

const ekle = async <T>(sorgu: Promise<T[]>): Promise<T> => {
  const [satir] = await sorgu;
  if (satir === undefined) throw new Error("satır yazılmadı");
  return satir;
};
const kategoriAc = async (vt: Veritabani, ad: string, ust: string | null = null) =>
  (
    await ekle(
      vt
        .insert(kategoriler)
        .values({
          ad,
          adres_adi: `${ad.toLowerCase()}-${randomBytes(3).toString("hex")}`,
          ust_kimligi: ust,
        })
        .returning({ kimlik: kategoriler.kimlik }),
    )
  ).kimlik;
const markaAc = async (vt: Veritabani, ad: string) =>
  (
    await ekle(
      vt
        .insert(markalar)
        .values({ ad, adres_adi: `m-${randomBytes(3).toString("hex")}` })
        .returning({ kimlik: markalar.kimlik }),
    )
  ).kimlik;
const urunAc = async (
  vt: Veritabani,
  g: {
    kategoriler?: string[];
    marka?: string;
    secenekler?: Record<string, string[]>;
  } = {},
) => {
  const { kimlik } = await ekle(
    vt
      .insert(urunler)
      .values({ ad: "Deneme Tişört", adres_adi: `u-${randomBytes(4).toString("hex")}` })
      .returning({ kimlik: urunler.kimlik }),
  );
  for (const k of g.kategoriler ?? []) {
    await vt.insert(urunKategorileri).values({ urun_kimligi: kimlik, kategori_kimligi: k });
  }
  if (g.marka !== undefined) {
    await vt.insert(urunMarkalari).values({ urun_kimligi: kimlik, grup_kimligi: g.marka });
  }
  for (const [ad, degerler] of Object.entries(g.secenekler ?? {})) {
    const secenek = await ekle(
      vt
        .insert(urunSecenekleri)
        .values({ urun_kimligi: kimlik, ad })
        .returning({ kimlik: urunSecenekleri.kimlik }),
    );
    for (const deger of degerler) {
      await vt.insert(urunSecenekDegerleri).values({ secenek_kimligi: secenek.kimlik, ad: deger });
    }
  }
  return kimlik;
};
const listeOzelligiAc = async (vt: Veritabani, ad: string, secenekler: string[]) => {
  const { kimlik } = await ekle(
    vt.insert(ozellikler).values({ ad, tur: "liste" }).returning({ kimlik: ozellikler.kimlik }),
  );
  const kimlikler = new Map<string, string>();
  for (const s of secenekler) {
    const satir = await ekle(
      vt
        .insert(ozellikSecenekleri)
        .values({ ozellik_kimligi: kimlik, ad: s })
        .returning({ kimlik: ozellikSecenekleri.kimlik }),
    );
    kimlikler.set(s, satir.kimlik);
  }
  return { kimlik, secenekler: kimlikler };
};

// Tişört'ün (600) özellik eşleştirmesinin kayıtları: kategorinin kayıt kimliğiyle (her test ağacı baştan yazar).
const ozellikKaydi600 = and(
  eq(degisiklikKayitlari.islem, "trendyol.ozellikler-eslestirildi"),
  sql`${degisiklikKayitlari.kayit_kimligi} = (select kayit_kimligi from trendyol_kategoriler where kimlik = 600)`,
);

const istenenYollar = () => sahte.istekler.map((i) => `${i.yontem} ${i.yol.split("?")[0]}`);

describe("Trendyol'un verisinin tazelenmesi", () => {
  it("kategori ağacı yolları ve yapraklarıyla, markalar sayfa sayfa yazılır; eşleştirilen kategorinin özellikleri ve değerleri alınır", async () => {
    const vt = a.vt;
    sahte.veri.markalar = Array.from({ length: 1500 }, (_, i) => ({
      id: i + 1,
      name: `Marka ${i + 1}`,
    }));
    await tazele(vt);
    const tisort = await ekle(
      vt.select().from(trendyolKategorileri).where(eq(trendyolKategorileri.kimlik, 600)),
    );
    expect(tisort).toMatchObject({
      yol: "Giyim › Üst Giyim › Tişört",
      yaprak: true,
      ust_kimligi: 412,
    });
    expect(
      (await vt.select().from(trendyolKategorileri).where(eq(trendyolKategorileri.kimlik, 412)))[0]
        ?.yaprak,
    ).toBe(false);
    expect(await vt.select().from(trendyolMarkalari)).toHaveLength(1500);
    // İki sayfa (1000 ve 500): son sayfa istenenden az.
    expect(istenenYollar().filter((y) => y === "GET /integration/product/brands")).toHaveLength(2);
    // Eşleştirme yokken özellik istenmez.
    expect(istenenYollar().some((y) => y.includes("/attributes"))).toBe(false);

    const kategori = await kategoriAc(vt, "Giyim");
    const sonuc = await servis().kategoriEslestir(vt, kim(), { kategori, trendyolKategori: 600 });
    expect(sonuc.ozellikAlinacak).toBe(600);
    await ozellikleriAl(vt, 600);
    const oz = await vt
      .select()
      .from(trendyolOzellikleri)
      .where(eq(trendyolOzellikleri.kategori, 600))
      .orderBy(trendyolOzellikleri.sira);
    expect(oz.map((o) => [o.ad, o.zorunlu, o.varyant, o.ozel_deger])).toEqual([
      ["Renk", true, true, false],
      ["Beden", true, true, false],
      ["Materyal", true, false, true],
      ["Kalıp", true, false, false],
      ["Yaka Tipi", false, false, false],
    ]);
    expect(
      (
        await vt
          .select()
          .from(trendyolOzellikDegerleri)
          .where(
            and(
              eq(trendyolOzellikDegerleri.kategori, 600),
              eq(trendyolOzellikDegerleri.ozellik, 47),
            ),
          )
      ).map((d) => d.ad),
    ).toEqual(expect.arrayContaining(["Siyah", "Lacivert", "Gri", "Beyaz"]));
    expect(
      (await vt.select().from(trendyolKategorileri).where(eq(trendyolKategorileri.kimlik, 600)))[0]
        ?.ozellik_alinma_zamani,
    ).not.toBeNull();
  });

  it("özellik değerleri sayfa sayfa alınır", async () => {
    const vt = a.vt;
    sahte.veri.degerler.set(
      "600:47",
      Array.from({ length: 2300 }, (_, i) => ({ id: 10_000 + i, name: `Renk ${i}` })),
    );
    await tazele(vt);
    const kategori = await kategoriAc(vt, "Giyim");
    await servis().kategoriEslestir(vt, kim(), { kategori, trendyolKategori: 600 });
    await ozellikleriAl(vt, 600);
    expect(
      await vt
        .select()
        .from(trendyolOzellikDegerleri)
        .where(
          and(eq(trendyolOzellikDegerleri.kategori, 600), eq(trendyolOzellikDegerleri.ozellik, 47)),
        ),
    ).toHaveLength(2300);
    expect(istenenYollar().filter((y) => y.endsWith("/attributes/47/values"))).toHaveLength(3);
  });

  it("Trendyol'da kalkan kategori, özellik, değer ve marka silinmez, işaretlenir; eşleştirmesi korunur, uyarı olur; geri gelince işaret kalkar", async () => {
    const vt = a.vt;
    await tazele(vt);
    const kategori = await kategoriAc(vt, "Giyim");
    const marka = await markaAc(vt, "Deneme Ses");
    await servis().kategoriEslestir(vt, kim(), { kategori, trendyolKategori: 600 });
    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    await servis().kategoriEslestir(vt, kim(), {
      kategori: await kategoriAc(vt, "Gömlek"),
      trendyolKategori: 601,
    });
    await ozellikleriAl(vt, 600);
    await ozellikleriAl(vt, 601);

    // Tişört ağaçtan, Kalıp 601'in özelliklerinden, Gri 601'in renklerinden, Deneme Ses markalardan kalkar.
    const ust = sahte.veri.kategoriAgaci[1]?.subCategories[0];
    if (ust === undefined) throw new Error("ağaç yok");
    ust.subCategories = ust.subCategories.filter((k) => k.id !== 600);
    sahte.veri.ozellikler.set(
      601,
      (sahte.veri.ozellikler.get(601) ?? []).filter((o) => o.attribute.id !== 22),
    );
    sahte.veri.degerler.set(
      "601:47",
      (sahte.veri.degerler.get("601:47") ?? []).filter((d) => d.id !== 1003),
    );
    sahte.veri.markalar = sahte.veri.markalar.filter((m) => m.id !== 10);
    await tazele(vt);
    await ozellikleriAl(vt, 601);
    // Kalkan kategorinin özellikleri istenmez.
    sahte.istekler.length = 0;
    await ozellikleriAl(vt, 600);
    expect(sahte.istekler).toEqual([]);

    const kalkanlar = await vt
      .select({ kimlik: trendyolKategorileri.kimlik })
      .from(trendyolKategorileri)
      .where(sql`${trendyolKategorileri.kalkma_zamani} is not null`);
    expect(kalkanlar.map((k) => k.kimlik)).toEqual([600]);
    const satir = (await servis().kategoriListesi(vt)).find((k) => k.kimlik === kategori);
    expect(satir?.trendyol).toMatchObject({ kimlik: 600, kalkti: true, ozellikDurumu: "kalkti" });
    // Kalkan kategori seçilemez, aramada yoktur.
    expect((await servis().kategoriAra(vt, "tisort")).map((k) => k.kimlik)).toEqual([]);
    await expect(
      servis().kategoriEslestir(vt, kim(), {
        kategori: await kategoriAc(vt, "Yeni"),
        trendyolKategori: 600,
      }),
    ).rejects.toMatchObject({ kod: "dogrulama" });
    const kalip = await ekle(
      vt
        .select()
        .from(trendyolOzellikleri)
        .where(and(eq(trendyolOzellikleri.kategori, 601), eq(trendyolOzellikleri.ozellik, 22))),
    );
    expect(kalip.kalkma_zamani).not.toBeNull();
    const gri = await ekle(
      vt
        .select()
        .from(trendyolOzellikDegerleri)
        .where(
          and(
            eq(trendyolOzellikDegerleri.kategori, 601),
            eq(trendyolOzellikDegerleri.ozellik, 47),
            eq(trendyolOzellikDegerleri.deger, 1003),
          ),
        ),
    );
    expect(gri.kalkma_zamani).not.toBeNull();
    const markalarim = await servis().markaListesi(vt);
    expect(markalarim.markalar.find((m) => m.kimlik === marka)?.trendyol).toMatchObject({
      kimlik: 10,
      kalkti: true,
    });

    // Geri gelince işaret kalkar.
    sahte.sifirla();
    await tazele(vt);
    expect(
      (await vt.select().from(trendyolKategorileri).where(eq(trendyolKategorileri.kimlik, 600)))[0]
        ?.kalkma_zamani,
    ).toBeNull();
  });

  it("boş ağaç ya da boş marka listesi hiçbir şeyi kalkmış saymaz, iş hata verir", async () => {
    const vt = a.vt;
    await tazele(vt);
    sahte.veri.kategoriAgaci = [];
    sahte.veri.markalar = [];
    await tazele(vt);
    expect(
      await vt
        .select()
        .from(trendyolKategorileri)
        .where(sql`${trendyolKategorileri.kalkma_zamani} is not null`),
    ).toEqual([]);
    expect(
      await vt
        .select()
        .from(trendyolMarkalari)
        .where(sql`${trendyolMarkalari.kalkma_zamani} is not null`),
    ).toEqual([]);
    // İşler yeniden denenmek üzere bekler (beklenmeyen yanıt kalıcı değildir).
    const isler = await vt.select().from(arkaPlanIsleri);
    expect(isler.filter((i) => i.son_hata !== null).length).toBeGreaterThan(0);
  });

  it("eklenti kapalıyken ya da bağlı değilken tazeleme Trendyol'a istek göndermez", async () => {
    const vt = a.vt;
    siteyiCalistir(siteKur(false));
    await tazele(vt);
    siteyiCalistir(siteKur(true));
    vi.stubEnv("TRENDYOL_API_ANAHTARI", "");
    await tazele(vt);
    expect(sahte.istekler).toEqual([]);
    expect(await vt.select().from(trendyolKategorileri)).toEqual([]);
  });

  it("tazeleme işleri kayıtlı, zamanlı ve ilanlarla aynı", () => {
    for (const ilan of [kategoriTazelemeIlani, markaTazelemeIlani, ozellikAlmaIlani]) {
      const kayitli = kayitliIsler.find((is) => is.tur === ilan.tur);
      expect(kayitli?.enCokDeneme, ilan.tur).toBe(ilan.tanim.enCokDeneme);
    }
    expect(zamanliIsler.map((z) => z.is.tur)).toEqual(
      expect.arrayContaining([kategoriTazelemeIlani.tur, markaTazelemeIlani.tur]),
    );
  });
});

// Eşleştirmeye hazır bir site: Trendyol'un verisi alınmış, Giyim → Tişört eşleşmiş.
const hazirla = async (vt: Veritabani) => {
  await tazele(vt);
  const giyim = await kategoriAc(vt, "Giyim");
  await servis().kategoriEslestir(vt, kim(), { kategori: giyim, trendyolKategori: 600 });
  await ozellikleriAl(vt, 600);
  return { giyim };
};

describe("kategori eşleştirmesi", () => {
  it("liste ağaç sırasında, yolu, eşleşmesi, özellik durumu ve ürün sayılarıyla; kayıt; aynısı yazılmaz", async () => {
    const vt = a.vt;
    await tazele(vt);
    const giyim = await kategoriAc(vt, "Giyim");
    const kadin = await kategoriAc(vt, "Kadın", giyim);
    await urunAc(vt, { kategoriler: [giyim] });
    await urunAc(vt, { kategoriler: [giyim] });
    const kisi = kim();
    await servis().kategoriEslestir(vt, kisi, { kategori: giyim, trendyolKategori: 600 });
    await servis().kategoriEslestir(vt, kisi, { kategori: giyim, trendyolKategori: 600 });
    const liste = await servis().kategoriListesi(vt);
    expect(liste.map((k) => k.yol)).toEqual(["Giyim", "Giyim › Kadın"]);
    expect(liste[0]).toMatchObject({
      kimlik: giyim,
      urunSayisi: 2,
      trendyol: { kimlik: 600, yol: "Giyim › Üst Giyim › Tişört", ozellikDurumu: "aliniyor" },
    });
    expect(liste[1]).toMatchObject({ kimlik: kadin, trendyol: null, urunSayisi: 0 });
    const kayitlari = () =>
      vt.select().from(degisiklikKayitlari).where(eq(degisiklikKayitlari.kayit_kimligi, giyim));
    const kayitlar = await kayitlari();
    expect(kayitlar).toMatchObject([
      {
        islem: "trendyol.kategori-eslestirildi",
        kayit_turu: "kategori",
        kayit_kimligi: giyim,
        eski_deger: null,
        yeni_deger: { trendyolKategori: 600 },
      },
    ]);
    // Bağı kaldırmak.
    await servis().kategoriEslestir(vt, kisi, { kategori: giyim, trendyolKategori: null });
    expect(await vt.select().from(trendyolKategoriEslesmeleri)).toEqual([]);
    expect(await kayitlari()).toHaveLength(2);
  });

  it("yalnız en alt, kalkmamış Trendyol kategorisi ve silinmemiş mağaza kategorisi", async () => {
    const vt = a.vt;
    await tazele(vt);
    const giyim = await kategoriAc(vt, "Giyim");
    for (const trendyolKategori of [412, 999_999]) {
      await expect(
        servis().kategoriEslestir(vt, kim(), { kategori: giyim, trendyolKategori }),
      ).rejects.toMatchObject({
        kod: "dogrulama",
        ayrinti: [{ alan: "trendyolKategori", kod: "trendyol-kategori-yok" }],
      });
    }
    await vt
      .update(kategoriler)
      .set({ silinme_zamani: new Date() })
      .where(eq(kategoriler.kimlik, giyim));
    await expect(
      servis().kategoriEslestir(vt, kim(), { kategori: giyim, trendyolKategori: 600 }),
    ).rejects.toMatchObject({ kod: "bulunamadi" });
    expect(await vt.select().from(trendyolKategoriEslesmeleri)).toEqual([]);
  });

  it("arama yolda, Türkçe harfsiz ve büyük harfle; yalnız en alt kategoriler", async () => {
    const vt = a.vt;
    await tazele(vt);
    expect((await servis().kategoriAra(vt, "UST GIYIM")).map((k) => k.yol)).toEqual([
      "Giyim › Üst Giyim › Gömlek",
      "Giyim › Üst Giyim › Tişört",
    ]);
    // "Atkı" kategorinin ve üstünün adında: ikisi de yol üzerinden bulunur, üstün kendisi (yaprak değil) gelmez.
    expect((await servis().kategoriAra(vt, "atki")).map((k) => k.kimlik)).toEqual([382, 384]);
  });

  it("ürünün Trendyol kategorisi: ürüne özel seçim önce, sonra kategorisi ya da en yakın eşleşmiş üstü; iki farklı sonuç belirsiz", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    const kadin = await kategoriAc(vt, "Kadın", giyim);
    const aksesuar = await kategoriAc(vt, "Aksesuar");
    await servis().kategoriEslestir(vt, kim(), { kategori: aksesuar, trendyolKategori: 382 });
    const altta = await urunAc(vt, { kategoriler: [kadin] });
    const iki = await urunAc(vt, { kategoriler: [kadin, aksesuar] });
    const ozel = await urunAc(vt, { kategoriler: [kadin, aksesuar] });
    const yok = await urunAc(vt);
    await servis().urunKategorisiSec(vt, kim(), { urun: ozel, trendyolKategori: 601 });
    const h = await servis().urunHazirligi(vt, [altta, iki, ozel, yok]);
    expect(h.get(altta)?.trendyolKategori).toBe(600);
    expect(h.get(iki)).toMatchObject({ trendyolKategori: null });
    expect(h.get(iki)?.eksikler).toContainEqual({ kod: "kategori-belirsiz" });
    expect(h.get(ozel)?.trendyolKategori).toBe(601);
    // Özelliği alınmamış kategori.
    expect(h.get(ozel)?.eksikler).toContainEqual({ kod: "ozellikler-alinmadi" });
    expect(h.get(yok)?.eksikler).toContainEqual({ kod: "kategori-yok" });
    const liste = await servis().kategoriListesi(vt);
    expect(liste.find((k) => k.kimlik === aksesuar)).toMatchObject({
      urunSayisi: 2,
      ozelKategorili: 1,
    });
  });
});

describe("özellik eşleştirmesi ve ürünün hazırlığı", () => {
  it("eksik zorunlu eşleştirmeyle kaydedilir, ürün gönderilemez ve nedeni yazılı; tamamlanınca eksik kalmaz", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    const kumas = await listeOzelligiAc(vt, "Kumaş", ["Pamuklu", "Keten"]);
    const marka = await markaAc(vt, "Deneme Ses");
    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    const urun = await urunAc(vt, {
      kategoriler: [giyim],
      marka,
      secenekler: { renk: ["Siyah", "Antrasit"], Beden: ["M", "L"] },
    });
    await vt.insert(urunOzellikDegerleri).values({
      urun_kimligi: urun,
      ozellik_kimligi: kumas.kimlik,
      tur: "liste",
      secenek_kimligi: kumas.secenekler.get("Pamuklu") ?? "",
    });
    const kisi = kim();
    // Yalnız Renk ve Beden eşleşir: Materyal ve Kalıp eksik.
    await servis().ozellikleriEslestir(vt, kisi, {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
      ],
      degerler: [],
    });
    let h = (await servis().urunHazirligi(vt, [urun])).get(urun);
    expect(h?.eksikler).toEqual([
      { kod: "deger-eslesmedi", ozellik: "Renk", deger: "Antrasit" },
      { kod: "ozellik-eslesmedi", ozellik: "Materyal" },
      { kod: "ozellik-eslesmedi", ozellik: "Kalıp" },
    ]);
    expect(servis().eksikYazisi({ kod: "ozellik-eslesmedi", ozellik: "Kalıp" })).toContain("Kalıp");
    let satir = (await servis().kategoriListesi(vt)).find((k) => k.kimlik === giyim);
    expect(satir?.trendyol).toMatchObject({ ozellikDurumu: "eksik", eksikOzellik: 2 });
    const veri = await servis().ozellikVerisi(vt, 600);
    expect(veri.secenekAdlari).toEqual(["Beden", "renk"]);
    expect(veri.ozellikler.find((o) => o.ozellik === 47)?.eslesmeyenler).toEqual(["Antrasit"]);

    // Tamamlanır: Materyal mağazanın özelliği (özel değere izin var), Kalıp sabit, Antrasit elle.
    await servis().ozellikleriEslestir(vt, kisi, {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
        { ozellik: 14, kaynak: "ozellik", ozellikKimligi: kumas.kimlik },
        { ozellik: 22, kaynak: "sabit", sabitDeger: 4001 },
      ],
      degerler: [{ ozellik: 47, magazaDegeri: "antrasit", trendyolDeger: 1003 }],
    });
    h = (await servis().urunHazirligi(vt, [urun])).get(urun);
    expect(h).toEqual({ trendyolKategori: 600, eksikler: [] });
    satir = (await servis().kategoriListesi(vt)).find((k) => k.kimlik === giyim);
    expect(satir?.trendyol).toMatchObject({ ozellikDurumu: "tamam", eksikOzellik: 0 });
    const kayitlar = await vt.select().from(degisiklikKayitlari).where(ozellikKaydi600);
    expect(kayitlar).toHaveLength(2);
    // Aynı eşleştirme ikinci kez kayda girmez.
    await servis().ozellikleriEslestir(vt, kisi, {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
        { ozellik: 14, kaynak: "ozellik", ozellikKimligi: kumas.kimlik },
        { ozellik: 22, kaynak: "sabit", sabitDeger: 4001 },
      ],
      degerler: [{ ozellik: 47, magazaDegeri: "antrasit", trendyolDeger: 1003 }],
    });
    expect(await vt.select().from(degisiklikKayitlari).where(ozellikKaydi600)).toHaveLength(2);
  });

  it("ürünün değeri yoksa ya da özel değere izin vermeyen özellikte eşleşmiyorsa nedeni; özel değere izin varsa geçer", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    const kumas = await listeOzelligiAc(vt, "Kumaş", ["Yün"]);
    const marka = await markaAc(vt, "Deneme Ses");
    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    const urun = await urunAc(vt, { kategoriler: [giyim], marka, secenekler: { Renk: ["Siyah"] } });
    await servis().ozellikleriEslestir(vt, kim(), {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
        { ozellik: 14, kaynak: "ozellik", ozellikKimligi: kumas.kimlik },
        { ozellik: 22, kaynak: "ozellik", ozellikKimligi: kumas.kimlik },
      ],
      degerler: [],
    });
    let h = (await servis().urunHazirligi(vt, [urun])).get(urun);
    expect(h?.eksikler).toEqual([
      { kod: "ozellik-degeri-yok", ozellik: "Beden" },
      { kod: "ozellik-degeri-yok", ozellik: "Materyal" },
      { kod: "ozellik-degeri-yok", ozellik: "Kalıp" },
    ]);
    await vt.insert(urunOzellikDegerleri).values({
      urun_kimligi: urun,
      ozellik_kimligi: kumas.kimlik,
      tur: "liste",
      secenek_kimligi: kumas.secenekler.get("Yün") ?? "",
    });
    h = (await servis().urunHazirligi(vt, [urun])).get(urun);
    // Materyal özel değere izin verir ("Yün" kendi adıyla gider); Kalıp vermez.
    expect(h?.eksikler).toEqual([
      { kod: "ozellik-degeri-yok", ozellik: "Beden" },
      { kod: "deger-eslesmedi", ozellik: "Kalıp", deger: "Yün" },
    ]);
  });

  it("kural hataları alanın yoluyla birlikte döner, hiçbir şey yazılmaz", async () => {
    const vt = a.vt;
    await hazirla(vt);
    const hata = await servis()
      .ozellikleriEslestir(vt, kim(), {
        kategori: 600,
        ozellikler: [
          { ozellik: 9999, kaynak: "sabit", sabitDeger: 1 },
          { ozellik: 47, kaynak: "secenek", secenekAdi: " " },
          { ozellik: 338, kaynak: "ozellik", ozellikKimligi: randomUUID() },
          { ozellik: 22, kaynak: "sabit", sabitMetin: "Bol" },
          { ozellik: 31, kaynak: "sabit", sabitDeger: 4001 },
          { ozellik: 14, kaynak: "sabit" },
        ],
        degerler: [{ ozellik: 47, magazaDegeri: "Antrasit", trendyolDeger: 2001 }],
      })
      .catch((h: unknown) => h);
    expect(hata).toBeInstanceOf(BilinenHata);
    expect((hata as BilinenHata).ayrinti).toEqual([
      { alan: "ozellikler.0", kod: "ozellik-yok" },
      { alan: "ozellikler.1.secenekAdi", kod: "secenek-gerekli" },
      { alan: "ozellikler.2.ozellikKimligi", kod: "magaza-ozelligi-yok" },
      { alan: "ozellikler.3.sabitMetin", kod: "ozel-deger-kapali" },
      { alan: "ozellikler.4.sabitDeger", kod: "trendyol-degeri-yok" },
      { alan: "ozellikler.5.sabitDeger", kod: "sabit-gerekli" },
      { alan: "degerler.0", kod: "trendyol-degeri-yok" },
    ]);
    expect(await vt.execute(sql`select * from trendyol_ozellik_eslesmeleri`)).toMatchObject({
      rows: [],
    });
    expect(await vt.select().from(degisiklikKayitlari).where(ozellikKaydi600)).toEqual([]);
  });

  it("veritabanının kaynak denetimi kayıtla aynı", async () => {
    const vt = a.vt;
    const { rows } = await vt.execute<{ tanim: string }>(
      sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'trendyol_ozellik_eslesmeleri_kaynak'`,
    );
    const tanim = rows[0]?.tanim ?? "";
    for (const kaynak of trendyolOzellikKaynaklari) expect(tanim).toContain(`'${kaynak}'`);
    expect(tanim.match(/kaynak = '/g)?.length).toBe(trendyolOzellikKaynaklari.length);
  });
});

describe("bağımsız kontrolün bulguları", () => {
  it("Trendyol'da kalkan sabit değer ürünü gönderilemez yapar, ekranda işaretlidir", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    const marka = await markaAc(vt, "Deneme Ses");
    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    const urun = await urunAc(vt, {
      kategoriler: [giyim],
      marka,
      secenekler: { Renk: ["Siyah"], Beden: ["M"] },
    });
    await servis().ozellikleriEslestir(vt, kim(), {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
        { ozellik: 14, kaynak: "sabit", sabitMetin: "Pamuklu" },
        { ozellik: 22, kaynak: "sabit", sabitDeger: 4001 },
      ],
      degerler: [],
    });
    expect((await servis().urunHazirligi(vt, [urun])).get(urun)?.eksikler).toEqual([]);
    sahte.veri.degerler.set("600:22", [{ id: 4002, name: "Oversize" }]);
    await ozellikleriAl(vt, 600);
    expect((await servis().urunHazirligi(vt, [urun])).get(urun)?.eksikler).toEqual([
      { kod: "sabit-deger-kalkti", ozellik: "Kalıp" },
    ]);
    const veri = await servis().ozellikVerisi(vt, 600);
    expect(veri.ozellikler.find((o) => o.ozellik === 22)?.eslesme?.sabitDeger).toMatchObject({
      kimlik: 4001,
      kalkti: true,
    });
  });

  it("boş özellik ya da değer listesi hiçbir şeyi kalkmış yapmaz, iş hata verir", async () => {
    const vt = a.vt;
    await hazirla(vt);
    sahte.veri.ozellikler.set(600, []);
    await ozellikleriAl(vt, 600);
    expect(
      await vt
        .select()
        .from(trendyolOzellikleri)
        .where(and(eq(trendyolOzellikleri.kategori, 600), sql`kalkma_zamani is not null`)),
    ).toEqual([]);
    sahte.sifirla();
    sahte.veri.degerler.set("600:47", []);
    await ozellikleriAl(vt, 600);
    expect(
      await vt
        .select()
        .from(trendyolOzellikDegerleri)
        .where(and(eq(trendyolOzellikDegerleri.kategori, 600), sql`kalkma_zamani is not null`)),
    ).toEqual([]);
  });

  it("beklenenden kısa marka listesi markaları kalkmış yapmaz", async () => {
    const vt = a.vt;
    sahte.veri.markalar = Array.from({ length: 1200 }, (_, i) => ({ id: i + 1, name: `M ${i}` }));
    await tazele(vt);
    // Sayfalama kesildi: ilk sayfanın yarısından az geldi.
    sahte.veri.markalar = sahte.veri.markalar.slice(0, 400);
    await tazele(vt);
    expect(await vt.select().from(trendyolMarkalari).where(sql`kalkma_zamani is not null`)).toEqual(
      [],
    );
  });

  it("sayı özelliğinin değeri sondaki sıfırlar olmadan karşılaştırılır", async () => {
    const vt = a.vt;
    sahte.veri.degerler.set("600:22", [{ id: 4006, name: "6" }]);
    const { giyim } = await hazirla(vt);
    const marka = await markaAc(vt, "Deneme Ses");
    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    const { kimlik: sayi } = await ekle(
      vt
        .insert(ozellikler)
        .values({ ad: "Boy", tur: "sayi" })
        .returning({ kimlik: ozellikler.kimlik }),
    );
    const urun = await urunAc(vt, {
      kategoriler: [giyim],
      marka,
      secenekler: { Renk: ["Siyah"], Beden: ["M"] },
    });
    await vt
      .insert(urunOzellikDegerleri)
      .values({ urun_kimligi: urun, ozellik_kimligi: sayi, tur: "sayi", sayi_degeri: "6" });
    await servis().ozellikleriEslestir(vt, kim(), {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
        { ozellik: 14, kaynak: "sabit", sabitMetin: "Pamuklu" },
        { ozellik: 22, kaynak: "ozellik", ozellikKimligi: sayi },
      ],
      degerler: [],
    });
    expect((await servis().urunHazirligi(vt, [urun])).get(urun)?.eksikler).toEqual([]);
  });

  it("Trendyol'da kalkan değere elle eşleştirme sayılmaz: değer yine eşleşmeyenlerde", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    const marka = await markaAc(vt, "Deneme Ses");
    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    const urun = await urunAc(vt, {
      kategoriler: [giyim],
      marka,
      secenekler: { Renk: ["Antrasit"], Beden: ["M"] },
    });
    await servis().ozellikleriEslestir(vt, kim(), {
      kategori: 600,
      ozellikler: [
        { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
        { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
        { ozellik: 14, kaynak: "sabit", sabitMetin: "Pamuklu" },
        { ozellik: 22, kaynak: "sabit", sabitDeger: 4001 },
      ],
      degerler: [{ ozellik: 47, magazaDegeri: "Antrasit", trendyolDeger: 1003 }],
    });
    expect((await servis().urunHazirligi(vt, [urun])).get(urun)?.eksikler).toEqual([]);
    sahte.veri.degerler.set(
      "600:47",
      (sahte.veri.degerler.get("600:47") ?? []).filter((d) => d.id !== 1003),
    );
    await ozellikleriAl(vt, 600);
    expect((await servis().urunHazirligi(vt, [urun])).get(urun)?.eksikler).toEqual([
      { kod: "deger-eslesmedi", ozellik: "Renk", deger: "Antrasit" },
    ]);
    const veri = await servis().ozellikVerisi(vt, 600);
    const renk = veri.ozellikler.find((o) => o.ozellik === 47);
    expect(renk?.elleDegerler).toEqual([]);
    expect(renk?.eslesmeyenler).toEqual(["Antrasit"]);
  });
});

describe("marka eşleştirmesi", () => {
  it("liste ürün sayılarıyla; eşleştirme ve kayıt; markasız ürünler sitenin ayarındaki markayla", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    const marka = await markaAc(vt, "Deneme Ses");
    const markali = await urunAc(vt, { kategoriler: [giyim], marka });
    const markasiz = await urunAc(vt, { kategoriler: [giyim] });
    let liste = await servis().markaListesi(vt);
    expect(liste).toMatchObject({
      markalar: [{ kimlik: marka, ad: "Deneme Ses", urunSayisi: 1, trendyol: null }],
      markasizUrun: 1,
      varsayilan: null,
    });
    let h = await servis().urunHazirligi(vt, [markali, markasiz]);
    expect(h.get(markali)?.eksikler).toContainEqual({
      kod: "marka-eslesmedi",
      marka: "Deneme Ses",
    });
    expect(h.get(markasiz)?.eksikler).toContainEqual({ kod: "marka-yok" });

    await servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 10 });
    await servis().varsayilanMarkaKaydet(vt, kim(), 19);
    liste = await servis().markaListesi(vt);
    expect(liste.markalar[0]?.trendyol).toMatchObject({
      kimlik: 10,
      ad: "Deneme Ses",
      kalkti: false,
    });
    expect(liste.varsayilan).toMatchObject({ kimlik: 19, ad: "Deneme Marka" });
    h = await servis().urunHazirligi(vt, [markali, markasiz]);
    expect(h.get(markali)?.eksikler.some((e) => e.kod.startsWith("marka"))).toBe(false);
    expect(h.get(markasiz)?.eksikler.some((e) => e.kod.startsWith("marka"))).toBe(false);
    expect(
      await vt
        .select({ islem: degisiklikKayitlari.islem })
        .from(degisiklikKayitlari)
        .where(eq(degisiklikKayitlari.kayit_kimligi, marka)),
    ).toEqual([{ islem: "trendyol.marka-eslestirildi" }]);
    // Olmayan Trendyol markası seçilemez.
    await expect(
      servis().markaEslestir(vt, kim(), { marka, trendyolMarka: 77_777 }),
    ).rejects.toMatchObject({
      kod: "dogrulama",
    });
    await expect(servis().varsayilanMarkaKaydet(vt, kim(), 77_777)).rejects.toMatchObject({
      kod: "dogrulama",
    });
    // Boşaltılır.
    await servis().varsayilanMarkaKaydet(vt, kim(), null);
    expect((await servis().markaListesi(vt)).varsayilan).toBeNull();
  });

  it("arama adda, Türkçe harfsiz; tam eşleşen önce", async () => {
    const vt = a.vt;
    sahte.veri.markalar = [
      { id: 1, name: "Deneme Ses Pro" },
      { id: 2, name: "Deneme Ses" },
      { id: 3, name: "Üçüncü Marka" },
    ];
    await tazele(vt);
    expect((await servis().markaAra(vt, "deneme ses")).map((m) => m.kimlik)).toEqual([2, 1]);
    expect((await servis().markaAra(vt, "ucuncu")).map((m) => m.kimlik)).toEqual([3]);
  });
});

describe("kapalı eklenti ve iki site", () => {
  it("eklenti kapalıyken servis bulunamadı verir, eşleştirmeler korunur", async () => {
    const vt = a.vt;
    const { giyim } = await hazirla(vt);
    siteyiCalistir(siteKur(false));
    for (const cagri of [
      () => servis().kategoriListesi(vt),
      () => servis().kategoriAra(vt, ""),
      () => servis().kategoriEslestir(vt, kim(), { kategori: giyim, trendyolKategori: null }),
      () => servis().ozellikVerisi(vt, 600),
      () => servis().markaListesi(vt),
      () => servis().markaAra(vt, ""),
      () => servis().varsayilanMarkaKaydet(vt, kim(), null),
    ]) {
      await expect(cagri()).rejects.toMatchObject({ kod: "bulunamadi" });
    }
    expect(await vt.select().from(trendyolKategoriEslesmeleri)).toHaveLength(1);
  });

  it("iki sitenin Trendyol verisi ve eşleştirmesi ayrı kalır", async () => {
    await hazirla(a.vt);
    expect(await b.vt.select().from(trendyolKategorileri)).toEqual([]);
    expect(await b.vt.select().from(trendyolKategoriEslesmeleri)).toEqual([]);
    expect(await servis().kategoriListesi(b.vt)).toEqual([]);
  });
});
