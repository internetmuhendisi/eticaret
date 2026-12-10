// Vitrin adresinin çözülmesi (kart 0135, karar 0103). Kategori, marka, etiket, ürün, blog yazısı ve sabit sayfa adresteki
// adres adını yalnız bununla kayda çevirir.
//
// Sıra:
// 1. Adres adı kalıba uymuyorsa sorgu atılmaz, kayıt yoktur.
// 2. Adı bu olan silinmemiş kayıt varsa karar onundur: sayfası açılıyorsa odur, açılmıyorsa kayıt yoktur. Ürün
//    yayın durumuyla (vitrinKosulu, sayfa yeri) süzülür; kategori, marka ve etiket silinmemişse açılır.
// 3. Yoksa eski adreslerde aranır: adı en son bırakan kayıt hâlâ açılıyorsa onun bugünkü adına yönlendirilir.
//    Silinen kayıt da adını bırakmış sayılır (değişiklik 0032); silinmiş kayda yönlendirilmez. Zincir yoktur,
//    yönlendirme tek adımdır.
// 4. Hiçbiri değilse kayıt yoktur, sayfa "bulunamadı"dır.
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import { adresAdiKalibi, adresAdiUzunlugu } from "../../metinler/adres-adi.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { etiketler } from "../etiket/model.ts";
import { blogYazilari, sabitSayfalar } from "../icerik/model.ts";
import { sabitSayfaVitrinde } from "../icerik/sayfa.ts";
import { blogYazisiVitrinde } from "../icerik/vitrin.ts";
import { kategoriler } from "../kategori/model.ts";
import { markalar } from "../marka/model.ts";
import { urunler } from "../urun/model.ts";
import { vitrinKosulu } from "../urun/vitrin.ts";
import { eskiAdresler } from "./model.ts";

export type AdresliKayit = {
  kimlik: string;
  ad: string;
  adresAdi: string;
  aciklama: string | null;
  // Arama motoru başlığı ve açıklaması (kart 0470); boşsa vitrin addan ve açıklamadan üretir (sayfa-bilgisi.ts).
  aramaBasligi: string | null;
  aramaAciklamasi: string | null;
};

export type AdresSonucu =
  | { sonuc: "kayit"; kayit: AdresliKayit }
  | { sonuc: "yonlendir"; adresAdi: string }
  | { sonuc: "yok" };

// Her türün tablosu, açıklama alanı ve vitrinde açılma koşulu. Ürünün sayfası tükenmiş olsa da açılır
// (karar 0069); tükenen ürün ayarı yalnız listeleri etkiler, bu yüzden burada "goster" verilir.
const kaynaklar = (an: Date | undefined) =>
  ({
    kategori: {
      tablo: kategoriler,
      ad: kategoriler.ad,
      aramaBasligi: kategoriler.arama_basligi,
      aramaAciklamasi: kategoriler.arama_aciklamasi,
      aciklama: kategoriler.aciklama,
      acik: isNull(kategoriler.silinme_zamani),
    },
    marka: {
      tablo: markalar,
      ad: markalar.ad,
      aramaBasligi: markalar.arama_basligi,
      aramaAciklamasi: markalar.arama_aciklamasi,
      aciklama: markalar.aciklama,
      acik: isNull(markalar.silinme_zamani),
    },
    etiket: {
      tablo: etiketler,
      ad: etiketler.ad,
      aramaBasligi: etiketler.arama_basligi,
      aramaAciklamasi: etiketler.arama_aciklamasi,
      aciklama: etiketler.aciklama,
      acik: isNull(etiketler.silinme_zamani),
    },
    urun: {
      tablo: urunler,
      ad: urunler.ad,
      aramaBasligi: urunler.arama_basligi,
      aramaAciklamasi: urunler.arama_aciklamasi,
      aciklama: urunler.kisa_aciklama,
      acik: vitrinKosulu("sayfa", { ...(an === undefined ? {} : { an }), tukenenUrun: "goster" }),
    },
    // Kart 0272: blog yazısı; adı başlığıdır, açıklaması özetidir. Blogun açıklığı sayfada ayrıca okunur.
    "blog-yazisi": {
      tablo: blogYazilari,
      ad: blogYazilari.baslik,
      aramaBasligi: blogYazilari.arama_basligi,
      aramaAciklamasi: blogYazilari.arama_aciklamasi,
      aciklama: blogYazilari.ozet,
      acik: blogYazisiVitrinde(an),
    },
    // Kart 0273: sabit sayfa; adı başlığıdır. Açıklaması arama motoru açıklamasıdır (kart 0470: aramaAciklamasi).
    sayfa: {
      tablo: sabitSayfalar,
      ad: sabitSayfalar.baslik,
      // Sabit sayfanın kendi açıklaması arama motoru açıklamasıdır; boşsa sayfa içerikten üretir.
      aciklama: sql<string | null>`null`,
      aramaBasligi: sabitSayfalar.arama_basligi,
      aramaAciklamasi: sabitSayfalar.aciklama,
      acik: sabitSayfaVitrinde(),
    },
  }) as const satisfies Record<AdresliKayitTuru, unknown>;

export const adresAdiGecerliMi = (adresAdi: string): boolean =>
  adresAdi.length <= adresAdiUzunlugu && adresAdiKalibi.test(adresAdi);

export const kayitAdresiniCoz = async (
  vt: Veritabani | VeritabaniIslemi,
  tur: AdresliKayitTuru,
  adresAdi: string,
  { an }: { an?: Date } = {},
): Promise<AdresSonucu> => {
  if (!adresAdiGecerliMi(adresAdi)) return { sonuc: "yok" };
  const { tablo, ad, aciklama, aramaBasligi, aramaAciklamasi, acik } = kaynaklar(an)[tur];
  // Adı şu an silinmemiş bir kayıt taşıyorsa o adın en yeni sahibidir (ad silinmemişler arasında tekildir;
  // eski sahibi adı ondan önce bırakmıştır). Sayfası açılıyorsa odur, açılmıyorsa (taslak ürün) adres bulunamaz:
  // adın eski sahibine yönlendirilmez.
  const [sahip] = await vt
    .select({
      kimlik: tablo.kimlik,
      ad,
      adresAdi: tablo.adres_adi,
      aciklama,
      aramaBasligi,
      aramaAciklamasi,
      acik: sql<boolean>`${acik}`,
    })
    .from(tablo)
    .where(and(eq(tablo.adres_adi, adresAdi), isNull(tablo.silinme_zamani)))
    .limit(1);
  if (sahip !== undefined) {
    const { acik: acilir, ...kayit } = sahip;
    return acilir ? { sonuc: "kayit", kayit } : { sonuc: "yok" };
  }
  // Eski ad türün tablosuna kimlikle bağlanır; kimlikler tablolar arasında da tekil olduğu için başka türün
  // satırı eşleşmez. Tür koşulu doğruluk için değil, aramanın (kayit_turu, adres_adi) indeksini kullanması içindir.
  const [eski] = await vt
    .select({ adresAdi: tablo.adres_adi })
    .from(eskiAdresler)
    .innerJoin(tablo, eq(tablo.kimlik, eskiAdresler.kayit_kimligi))
    .where(and(eq(eskiAdresler.kayit_turu, tur), eq(eskiAdresler.adres_adi, adresAdi), acik))
    .limit(1);
  return eski === undefined ? { sonuc: "yok" } : { sonuc: "yonlendir", adresAdi: eski.adresAdi };
};

// Kimlikleri verilen kayıtlardan bugün vitrinde açılanların adı ve adres adı (kart 0472: elle yönlendirmenin hedefi
// kaydın kimliğiyle saklanır, ad değişse de bugünkü adrese gider). Açılmayan ya da olmayan kayıt haritada yoktur.
export const kayitlarinAdresleri = async (
  vt: Veritabani | VeritabaniIslemi,
  tur: AdresliKayitTuru,
  kimlikler: readonly string[],
  { an }: { an?: Date } = {},
): Promise<Map<string, { ad: string; adresAdi: string }>> => {
  if (kimlikler.length === 0) return new Map();
  const { tablo, ad, acik } = kaynaklar(an)[tur];
  const satirlar = await vt
    .select({ kimlik: tablo.kimlik, ad, adresAdi: tablo.adres_adi })
    .from(tablo)
    .where(and(inArray(tablo.kimlik, [...kimlikler]), isNull(tablo.silinme_zamani), acik));
  return new Map(satirlar.map((s) => [s.kimlik, { ad: s.ad, adresAdi: s.adresAdi }]));
};

// Bugün yönlenen eski adresler (kart 0472: panelin Yönlendirmeler listesindeki "Ad değişince" satırları): sahibi
// vitrinde açılan kayıtların eski adları, kaydın bugünkü adı ve adres adıyla. Adı bugün yaşayan başka bir kayıt
// taşıyorsa (yalnız doğrudan yazıyla olur) yaşayan kayıt kazanır, satır gelmez.
export type YonlenenEskiAdres = {
  kimlik: string;
  tur: AdresliKayitTuru;
  eskiAdresAdi: string;
  kayitKimligi: string;
  ad: string;
  adresAdi: string;
  zaman: Date;
};
export const yonlenenEskiAdresler = async (
  vt: Veritabani | VeritabaniIslemi,
  { an }: { an?: Date } = {},
): Promise<YonlenenEskiAdres[]> => {
  const turler = Object.keys(kaynaklar(an)) as AdresliKayitTuru[];
  const parcalar = await Promise.all(
    turler.map(async (tur) => {
      const { tablo, ad, acik } = kaynaklar(an)[tur];
      const satirlar = await vt
        .select({
          kimlik: eskiAdresler.kimlik,
          eskiAdresAdi: eskiAdresler.adres_adi,
          kayitKimligi: tablo.kimlik,
          ad,
          adresAdi: tablo.adres_adi,
          zaman: eskiAdresler.olusturma_zamani,
        })
        .from(eskiAdresler)
        .innerJoin(tablo, eq(tablo.kimlik, eskiAdresler.kayit_kimligi))
        .where(
          and(
            eq(eskiAdresler.kayit_turu, tur),
            acik,
            sql`not exists (select 1 from ${tablo} as yasayan where yasayan.adres_adi = ${eskiAdresler.adres_adi} and yasayan.silinme_zamani is null)`,
          ),
        );
      return satirlar.map((s) => ({ ...s, tur }));
    }),
  );
  return parcalar.flat();
};

// Adres adları verilen kayıtlardan bugün vitrinde açılanların adı (kart 0472: panelde kaynağı açılan bir kaydın adresi
// olan elle yönlendirme etkisizdir). Tür başına tek sorgu.
export const acikKayitlarinAdlari = async (
  vt: Veritabani | VeritabaniIslemi,
  tur: AdresliKayitTuru,
  adresAdlari: readonly string[],
  { an }: { an?: Date } = {},
): Promise<Map<string, string>> => {
  const gecerli = adresAdlari.filter(adresAdiGecerliMi);
  if (gecerli.length === 0) return new Map();
  const { tablo, ad, acik } = kaynaklar(an)[tur];
  const satirlar = await vt
    .select({ adresAdi: tablo.adres_adi, ad })
    .from(tablo)
    .where(and(inArray(tablo.adres_adi, gecerli), isNull(tablo.silinme_zamani), acik));
  return new Map(satirlar.map((s) => [s.adresAdi, s.ad]));
};
