// Paylaşım önizlemesi (kart 0471, karar 0266): bağlantı WhatsApp'ta ya da sosyal ağda paylaşılınca görünen başlık,
// açıklama, görsel ve adres (Open Graph). Başlık ve açıklama arama sonucuyla aynı kuraldan gelir (arama-metni.ts);
// burada yeniden üretilmez. Sayfa bilgisi (sayfa-bilgisi.ts) bu işlevle yazar.
//
// - Başlık sayfanın kendi başlığıdır (mağaza adı eklenmez, o og:site_name'dedir); ana sayfada mağaza sahibinin
//   başlığı ya da mağaza adı.
// - Görsel kaydın kendi görselidir, yoksa mağaza logosu, o da yoksa yazılmaz (paylasim-gorseli.ts). Adres göreli
//   verilir, vitrin çerçevesinin metadataBase'i asıl adrese çevirir: deneme adresinden açılan sayfa da asıl adresi
//   gösterir.
// - Tür ürün dahil "website"tır, blog yazısında "article". Next.js'in sayfa bilgisi "product" türünü taşımaz.
// - Arama motorlarına kapalı sitede de yazılır (karar 0266): noindex dizine girmeyi durdurur, önizlemeyi değil. Kapalı
//   sitenin robots.txt'si (kapaliRobotsMetni) ise bütün siteyi kapatır; robots.txt'ye uyan paylaşım tarayıcıları
//   (en azından X) etiketleri okumayabilir. Etkisi yayından sonra ölçülür (kart 0471), testte yok.
// - Mağaza logosu yedek görseldir: küçük kartla gider (geniş logo büyük kartta kırpılır), ölçüsü yazılmaz.
import type { Metadata } from "next";
import { type GorselBoyutu, gorselBoyutAdlari, gorselBoyutlari } from "../../kayitlar/gorsel.ts";
import type { GorselBoyutDosyasi } from "../dosya/servis.ts";

export type PaylasimGorseli = {
  // Sitenin kendi yolu (görsel ucu).
  adres: string;
  alt: string;
  genislik?: number;
  yukseklik?: number;
  tur?: string;
  // Logo gibi büyük kartta kırpılabilecek görsel: küçük kartla gider.
  kucukKart?: boolean;
};

export type PaylasimBilgisi = {
  baslik: string;
  aciklama: string;
  // Sayfanın göreli adresi (kanonik adres).
  adres: string;
  magaza: string;
  // "tr_TR" biçiminde.
  yerel: string;
  makale?: boolean;
  gorsel: PaylasimGorseli | undefined;
};

// Paylaşımda önerilen genişlik yaklaşık 1200 pikseldir: kayıttaki boyutların en büyüğü seçilir, yeni boyut üretilmez.
export const paylasimBoyutu = (
  boyutlar: Partial<Record<GorselBoyutu, GorselBoyutDosyasi>> | undefined,
): { boyut: GorselBoyutu; genislik: number; yukseklik: number } | undefined => {
  if (boyutlar === undefined) return undefined;
  const sirali = gorselBoyutAdlari.toSorted((a, b) => gorselBoyutlari[b] - gorselBoyutlari[a]);
  for (const boyut of sirali) {
    const dosya = boyutlar[boyut];
    if (dosya !== undefined) return { boyut, genislik: dosya.genislik, yukseklik: dosya.yukseklik };
  }
  return undefined;
};

// Sitenin dili ve ilk satış ülkesinden Open Graph'ın yerel kodu ("tr" ve "TR": "tr_TR").
export const paylasimYereli = (dil: string, ulke: string | undefined): string =>
  ulke === undefined ? dil : `${dil}_${ulke}`;

export const paylasimEtiketleri = (
  bilgi: PaylasimBilgisi,
): Pick<Metadata, "openGraph" | "twitter"> => {
  const { gorsel } = bilgi;
  return {
    openGraph: {
      type: bilgi.makale === true ? "article" : "website",
      url: bilgi.adres,
      title: bilgi.baslik,
      description: bilgi.aciklama,
      siteName: bilgi.magaza,
      locale: bilgi.yerel,
      ...(gorsel === undefined
        ? {}
        : {
            images: [
              {
                url: gorsel.adres,
                alt: gorsel.alt,
                ...(gorsel.genislik === undefined ? {} : { width: gorsel.genislik }),
                ...(gorsel.yukseklik === undefined ? {} : { height: gorsel.yukseklik }),
                ...(gorsel.tur === undefined ? {} : { type: gorsel.tur }),
              },
            ],
          }),
    },
    twitter: {
      card: gorsel === undefined || gorsel.kucukKart === true ? "summary" : "summary_large_image",
    },
  };
};
