// Kayıtların arama motoru başlığı ve açıklaması gerçek veritabanıyla (kart 0470, karar 0266). Altı türün her biri
// servisleriyle: eklemede ve değişiklikte yazılması, vitrinin adres çözümünde (sayfa bilgisinin kaynağı) okunması,
// null ve boş yazının alanı boşaltması, satır sonu ve ardışık boşluğun tek boşluğa inmesi, sınırın harf sayısıyla
// (120 ve 320) alanın yolu ve koduyla reddedilip hiçbir şeyin yazılmaması, kayda yazılamayan değer, değişiklik
// kaydına girmesi, silinen kaydın adresinin açılmaması, iki sitenin ayrı kalması; veritabanının sınırının kayıtla
// aynı olması. Sabit sayfanın açıklaması kendi "aciklama" alanıdır.
import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { type AdresliKayitTuru, adresliKayitTurleri } from "../../../kayitlar/adres.ts";
import { aramaMotoruSinirlari } from "../../../kayitlar/arama-motoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { degisiklikKayitlari } from "../../degisiklik-kaydi/model.ts";
import { etiketServisi } from "../../etiket/servis.ts";
import { sabitSayfaServisi } from "../../icerik/sayfa.ts";
import { icerikServisi } from "../../icerik/servis.ts";
import { kategoriDegistir, kategoriEkle, kategoriSil } from "../../kategori/servis.ts";
import { markaServisi } from "../../marka/servis.ts";
import { urunServisi } from "../../urun/servis.ts";
import { kayitAdresiniCoz } from "../adres.ts";

const urunSrv = urunServisi(() => "Europe/Istanbul");
const icerikSrv = icerikServisi(() => "Europe/Istanbul");
const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

const silinecekler: (() => Promise<void>)[] = [];
const siteAc = async (): Promise<Veritabani> => {
  const site = await denemeSitesiAc("arama");
  silinecekler.push(site.sil);
  return site.vt;
};
afterEach(async () => {
  await Promise.all(silinecekler.splice(0).map((sil) => sil()));
});

type Alanlar = { aramaBasligi?: string | null; aramaAciklamasi?: string | null };
// Sabit sayfanın arama açıklaması kendi "aciklama" alanıdır.
const sayfaAlanlari = ({ aramaBasligi, aramaAciklamasi }: Alanlar) => ({
  ...(aramaBasligi === undefined ? {} : { aramaBasligi }),
  ...(aramaAciklamasi === undefined ? {} : { aciklama: aramaAciklamasi }),
});

type Islemler = {
  ekle: (vt: Veritabani, ad: string, alanlar: Alanlar) => Promise<string>;
  degistir: (vt: Veritabani, kimlik: string, alanlar: Alanlar) => Promise<unknown>;
  sil: (vt: Veritabani, kimlik: string) => Promise<unknown>;
};
const turler: Record<AdresliKayitTuru, Islemler & { kayitTuru: string; tablo: string }> = {
  kategori: {
    kayitTuru: "kategori",
    tablo: "kategoriler",
    ekle: (vt, ad, alanlar) => kategoriEkle(vt, yonetici(), { ad, ...alanlar }),
    degistir: (vt, kimlik, alanlar) => kategoriDegistir(vt, yonetici(), kimlik, alanlar),
    sil: (vt, kimlik) => kategoriSil(vt, yonetici(), kimlik),
  },
  marka: {
    kayitTuru: "marka",
    tablo: "markalar",
    ekle: (vt, ad, alanlar) => markaServisi.ekle(vt, yonetici(), { ad, ...alanlar }),
    degistir: (vt, kimlik, alanlar) => markaServisi.degistir(vt, yonetici(), kimlik, alanlar),
    sil: (vt, kimlik) => markaServisi.sil(vt, yonetici(), kimlik),
  },
  etiket: {
    kayitTuru: "etiket",
    tablo: "etiketler",
    ekle: (vt, ad, alanlar) => etiketServisi.ekle(vt, yonetici(), { ad, ...alanlar }),
    degistir: (vt, kimlik, alanlar) => etiketServisi.degistir(vt, yonetici(), kimlik, alanlar),
    sil: (vt, kimlik) => etiketServisi.sil(vt, yonetici(), kimlik),
  },
  urun: {
    kayitTuru: "urun",
    tablo: "urunler",
    ekle: (vt, ad, alanlar) =>
      urunSrv.urunEkle(vt, yonetici(), { ad, vergiSinifi: null, durum: "yayinda", ...alanlar }),
    degistir: (vt, kimlik, alanlar) => urunSrv.urunDegistir(vt, yonetici(), kimlik, alanlar),
    sil: (vt, kimlik) => urunSrv.urunSil(vt, yonetici(), kimlik),
  },
  "blog-yazisi": {
    kayitTuru: "blog-yazisi",
    tablo: "blog_yazilari",
    ekle: async (vt, baslik, alanlar) =>
      (await icerikSrv.yaziEkle(vt, yonetici(), { baslik, durum: "yayinda", ...alanlar })).kimlik,
    degistir: (vt, kimlik, alanlar) => icerikSrv.yaziDegistir(vt, yonetici(), kimlik, alanlar),
    sil: (vt, kimlik) => icerikSrv.yaziSil(vt, yonetici(), kimlik),
  },
  sayfa: {
    kayitTuru: "sabit-sayfa",
    tablo: "sabit_sayfalar",
    ekle: async (vt, baslik, alanlar) =>
      (
        await sabitSayfaServisi.sayfaEkle(vt, yonetici(), {
          baslik,
          durum: "yayinda",
          ...sayfaAlanlari(alanlar),
        })
      ).kimlik,
    degistir: (vt, kimlik, alanlar) =>
      sabitSayfaServisi.sayfaDegistir(vt, yonetici(), kimlik, sayfaAlanlari(alanlar)),
    sil: (vt, kimlik) => sabitSayfaServisi.sayfaSil(vt, yonetici(), kimlik),
  },
};

const hatasi = (soz: Promise<unknown>) =>
  soz.then(
    () => "hata yok",
    (hata: { kod?: unknown; ayrinti?: unknown }) => ({ kod: hata.kod, ayrinti: hata.ayrinti }),
  );

const adresAdi = async (vt: Veritabani, tur: AdresliKayitTuru, kimlik: string) => {
  const satirlar = await vt.execute<{ adres_adi: string }>(
    sql`select adres_adi from ${sql.identifier(turler[tur].tablo)} where kimlik = ${kimlik}`,
  );
  const satir = satirlar.rows[0];
  if (satir === undefined) throw new Error("Kayıt yok.");
  return satir.adres_adi;
};
const okunan = async (vt: Veritabani, tur: AdresliKayitTuru, kimlik: string) => {
  const sonuc = await kayitAdresiniCoz(vt, tur, await adresAdi(vt, tur, kimlik));
  if (sonuc.sonuc !== "kayit") throw new Error(`Kayıt açılmadı: ${sonuc.sonuc}`);
  return { aramaBasligi: sonuc.kayit.aramaBasligi, aramaAciklamasi: sonuc.kayit.aramaAciklamasi };
};

// Emoji iki UTF-16 birimidir: sınır harf sayısıyla ölçülür.
const harf = (sayi: number) => "🍵".repeat(sayi);

describe.each(adresliKayitTurleri)("%s", (tur) => {
  const islem = turler[tur];

  it("eklemede ve değişiklikte yazılır, vitrinin çözümünde okunur; null ve boş yazı boşaltır", async () => {
    const vt = await siteAc();
    const kimlik = await islem.ekle(vt, "Kış Çayı", {
      aramaBasligi: "Kış çayı  ve\nbitki çayları",
      aramaAciklamasi: "Ihlamur, adaçayı ve kuşburnu.",
    });
    expect(await okunan(vt, tur, kimlik)).toEqual({
      aramaBasligi: "Kış çayı ve bitki çayları",
      aramaAciklamasi: "Ihlamur, adaçayı ve kuşburnu.",
    });
    await islem.degistir(vt, kimlik, { aramaBasligi: "Yeni başlık" });
    expect(await okunan(vt, tur, kimlik)).toEqual({
      aramaBasligi: "Yeni başlık",
      aramaAciklamasi: "Ihlamur, adaçayı ve kuşburnu.",
    });
    await islem.degistir(vt, kimlik, { aramaBasligi: null, aramaAciklamasi: "   " });
    expect(await okunan(vt, tur, kimlik)).toEqual({ aramaBasligi: null, aramaAciklamasi: null });
  });

  it("sınır harf sayısıyla: tam sınır geçer, bir fazlası alanın yoluyla reddedilir ve hiçbir şey yazılmaz", async () => {
    const vt = await siteAc();
    const kimlik = await islem.ekle(vt, "Sınır", {
      aramaBasligi: harf(aramaMotoruSinirlari.baslik),
      aramaAciklamasi: harf(aramaMotoruSinirlari.aciklama),
    });
    const alanAdi = tur === "sayfa" ? "aciklama" : "aramaAciklamasi";
    const hata = await hatasi(
      islem.degistir(vt, kimlik, {
        aramaBasligi: harf(aramaMotoruSinirlari.baslik + 1),
        aramaAciklamasi: harf(aramaMotoruSinirlari.aciklama + 1),
      }),
    );
    expect(hata).toMatchObject({ kod: "dogrulama" });
    expect((hata as { ayrinti: unknown[] }).ayrinti).toEqual(
      expect.arrayContaining([
        { alan: "aramaBasligi", kod: "too_big" },
        { alan: alanAdi, kod: "too_big" },
      ]),
    );
    expect((hata as { ayrinti: unknown[] }).ayrinti).toHaveLength(2);
    expect(await okunan(vt, tur, kimlik)).toEqual({
      aramaBasligi: harf(aramaMotoruSinirlari.baslik),
      aramaAciklamasi: harf(aramaMotoruSinirlari.aciklama),
    });
  });

  it("kayda yazılamayan ve denetim karakterli değer reddedilir", async () => {
    const vt = await siteAc();
    const kimlik = await islem.ekle(vt, "Kayıt", {});
    for (const deger of ["satis@ornek.test", "Bearer abcdefghijklmnop", "Kış\u0007çayı"]) {
      expect(await hatasi(islem.degistir(vt, kimlik, { aramaBasligi: deger }))).toEqual({
        kod: "dogrulama",
        ayrinti: [{ alan: "aramaBasligi", kod: "kayda-uygun-degil" }],
      });
    }
    expect(await okunan(vt, tur, kimlik)).toEqual({ aramaBasligi: null, aramaAciklamasi: null });
  });

  it("değişiklik kaydına başlık değeriyle girer; aynı değer ikinci kez yazılmaz", async () => {
    const vt = await siteAc();
    const kimlik = await islem.ekle(vt, "Kayıt", {});
    await islem.degistir(vt, kimlik, { aramaBasligi: "Arama başlığı" });
    await islem.degistir(vt, kimlik, { aramaBasligi: "Arama başlığı" });
    const satirlar = await vt
      .select({ yeni: degisiklikKayitlari.yeni_deger })
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.kayit_kimligi, kimlik),
          eq(degisiklikKayitlari.kayit_turu, islem.kayitTuru),
        ),
      )
      .orderBy(degisiklikKayitlari.zaman);
    const basliklar = satirlar.map(
      (satir) => (satir.yeni as { aramaBasligi?: string } | null)?.aramaBasligi,
    );
    expect(basliklar.filter((b) => b === "Arama başlığı")).toHaveLength(1);
  });

  it("değişiklik kaydına açıklama değeriyle girer (sabit sayfada da, karar 0267)", async () => {
    const vt = await siteAc();
    const kimlik = await islem.ekle(vt, "Kayıt", {});
    await islem.degistir(vt, kimlik, { aramaAciklamasi: "Kısa arama açıklaması." });
    const alanAdi = tur === "sayfa" ? "aciklama" : "aramaAciklamasi";
    const satirlar = await vt
      .select({ yeni: degisiklikKayitlari.yeni_deger })
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.kayit_kimligi, kimlik),
          eq(degisiklikKayitlari.kayit_turu, islem.kayitTuru),
        ),
      );
    expect(
      satirlar.map((satir) => (satir.yeni as Record<string, unknown> | null)?.[alanAdi]),
    ).toContain("Kısa arama açıklaması.");
  });

  it("silinen kaydın adresi açılmaz; başka site kaydı görmez", async () => {
    const vt = await siteAc();
    const oteki = await siteAc();
    const kimlik = await islem.ekle(vt, "Silinecek", { aramaBasligi: "Başlık" });
    const ad = await adresAdi(vt, tur, kimlik);
    expect((await kayitAdresiniCoz(oteki, tur, ad)).sonuc).toBe("yok");
    await islem.sil(vt, kimlik);
    expect((await kayitAdresiniCoz(vt, tur, ad)).sonuc).toBe("yok");
  });
});

describe("veritabanı", () => {
  it("sınırı kayıttaki sınırla aynıdır: servisi atlayan yazı da aşamaz", async () => {
    const vt = await siteAc();
    for (const tur of adresliKayitTurleri) {
      const kimlik = await turler[tur].ekle(vt, `Doğrudan ${tur}`, {});
      const tablo = sql.identifier(turler[tur].tablo);
      const aciklama = sql.identifier(tur === "sayfa" ? "aciklama" : "arama_aciklamasi");
      await vt.execute(
        sql`update ${tablo} set arama_basligi = ${harf(aramaMotoruSinirlari.baslik)}, ${aciklama} = ${harf(aramaMotoruSinirlari.aciklama)} where kimlik = ${kimlik}`,
      );
      await expect(
        vt.execute(
          sql`update ${tablo} set arama_basligi = ${harf(aramaMotoruSinirlari.baslik + 1)} where kimlik = ${kimlik}`,
        ),
      ).rejects.toThrow();
      await expect(
        vt.execute(
          sql`update ${tablo} set ${aciklama} = ${harf(aramaMotoruSinirlari.aciklama + 1)} where kimlik = ${kimlik}`,
        ),
      ).rejects.toThrow();
    }
  });
});
