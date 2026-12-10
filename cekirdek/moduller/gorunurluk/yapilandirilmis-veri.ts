// Yapılandırılmış veri (kart 0379, karar 0268): arama motorunun sonuçta fiyatı, stok durumunu, puanı ve sayfa yolunu
// gösterdiği schema.org nesneleri (application/ld+json). Kural yalnız burada; sayfa nesneyi buradan alır, değer
// hesaplamaz.
//
// - Değerler sayfanın gösterdiği değerlerdir: fiyat gösterim biçiminde (vergi dahil ya da hariç, sitenin ayarı),
//   stok durumu stokDurumlari'ndan, puan puanOzetleri'nden. Burada yeniden hesaplanmaz.
// - Adresler mutlaktır (sitenin asıl adresi kök).
// - Nesneyi betiğe yazan tek işlev jsonLdMetni'dir: "<", ">", "&" ve satır ayırıcılar kaçırılır, betik kapanamaz.
//
// Bu dosya sunucu kodu almaz.
import { makineTutari, takvimGunu } from "../../metinler/bicimleyici.ts";

const baglam = "https://schema.org";

export type JsonLd = Readonly<Record<string, unknown>>;

// Nesneyi <script type="application/ld+json"> içine yazılacak metne çevirir. JSON kaçışıyla aynı değeri verir ama
// HTML'in betiği bitiren ya da bölen hiçbir dizisini taşımaz.
export const jsonLdMetni = (nesne: JsonLd): string =>
  JSON.stringify(nesne)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");

// Göreli adresi sitenin köküyle mutlak yapar.
export const mutlakAdres = (kok: string, adres: string): string =>
  new URL(adres, `${kok.replace(/\/+$/, "")}/`).toString();

// --- Sayfa yolu ---

export const sayfaYoluVerisi = (
  kok: string,
  adimlar: readonly { ad: string; adres: string }[],
): JsonLd => ({
  "@context": baglam,
  "@type": "BreadcrumbList",
  itemListElement: adimlar.map((adim, sira) => ({
    "@type": "ListItem",
    position: sira + 1,
    name: adim.ad,
    item: mutlakAdres(kok, adim.adres),
  })),
});

// --- Mağaza ---

export type MagazaBilgisi = {
  ad: string;
  logo?: string;
  // Uluslararası biçimde (mağaza bilgileri öyle saklar, kart 0278).
  telefon?: string;
  eposta?: string;
  adres?: {
    sokak: string;
    ilce?: string;
    il?: string;
    postaKodu?: string;
    ulke: string;
  };
  sosyalHesaplar: readonly string[];
};

export const magazaVerisi = (kok: string, magaza: MagazaBilgisi): JsonLd => ({
  "@context": baglam,
  "@type": "Organization",
  name: magaza.ad,
  url: mutlakAdres(kok, "/"),
  ...(magaza.logo === undefined ? {} : { logo: mutlakAdres(kok, magaza.logo) }),
  ...(magaza.telefon === undefined ? {} : { telephone: magaza.telefon }),
  ...(magaza.eposta === undefined ? {} : { email: magaza.eposta }),
  ...(magaza.adres === undefined
    ? {}
    : {
        address: {
          "@type": "PostalAddress",
          streetAddress: magaza.adres.sokak,
          ...(magaza.adres.ilce === undefined ? {} : { addressLocality: magaza.adres.ilce }),
          ...(magaza.adres.il === undefined ? {} : { addressRegion: magaza.adres.il }),
          ...(magaza.adres.postaKodu === undefined ? {} : { postalCode: magaza.adres.postaKodu }),
          addressCountry: magaza.adres.ulke,
        },
      }),
  ...(magaza.sosyalHesaplar.length === 0 ? {} : { sameAs: [...magaza.sosyalHesaplar] }),
});

// --- Ürün ---

// Sayfada gösterilen stok durumu (stokDurumlari'nın gösterimi) ve birimin satılabilirliği.
export type UrunStoku = { tur: "stokta" | "son-adet" | "tukendi"; satilabilir: boolean };

export const stokDurumuAdresi = (stok: UrunStoku): string =>
  !stok.satilabilir || stok.tur === "tukendi"
    ? `${baglam}/OutOfStock`
    : stok.tur === "son-adet"
      ? `${baglam}/LimitedAvailability`
      : `${baglam}/InStock`;

// Tek fiyatlı ürün (seçeneksiz): Offer. Varyantlı ürün: AggregateOffer.
export type UrunTeklifi =
  | {
      tur: "tek";
      // Gösterim biçiminde, en küçük birimde.
      tutar: number;
      paraBirimi: string;
      stok: UrunStoku;
      // Gösterilen indirimin bittiği an (hariç); süresiz ve indirimsiz fiyatta yok.
      indirimBitisi?: Date;
    }
  | {
      tur: "aralik";
      enDusuk: number;
      enYuksek: number;
      paraBirimi: string;
      teklifSayisi: number;
      stok: UrunStoku;
    };

export type UrunVerisiGirdisi = {
  kok: string;
  ad: string;
  aciklama: string;
  adres: string;
  gorseller: readonly string[];
  marka?: string;
  stokKodu?: string;
  barkod?: string;
  // Satışa açılmamış mağazada ya da fiyatsız üründe yok: fiyat ve stok iddia edilmez.
  teklif?: UrunTeklifi;
  // Yalnız yayındaki yorumlardan; yorumsuz üründe yok.
  puan?: { ortalama: number; sayi: number };
  magaza: string;
  ondalikSayisi: number;
  saatDilimi: string;
};

// Barkodun GTIN olarak yazılabilen hâli: GTIN-8, 12, 13 ve 14 (ISBN-10 GTIN değildir, yazılmaz).
const gtin = (barkod: string | undefined): string | undefined =>
  barkod !== undefined && /^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(barkod) ? barkod : undefined;

const teklifNesnesi = (girdi: UrunVerisiGirdisi, teklif: UrunTeklifi): JsonLd =>
  teklif.tur === "tek"
    ? {
        "@type": "Offer",
        url: mutlakAdres(girdi.kok, girdi.adres),
        price: makineTutari(teklif.tutar, girdi.ondalikSayisi),
        priceCurrency: teklif.paraBirimi,
        availability: stokDurumuAdresi(teklif.stok),
        // Fiyatın geçerli olduğu son gün: indirimin bittiği andan önceki son an, sitenin saat diliminde.
        ...(teklif.indirimBitisi === undefined
          ? {}
          : {
              priceValidUntil: takvimGunu(
                new Date(teklif.indirimBitisi.getTime() - 1),
                girdi.saatDilimi,
              ),
            }),
        seller: { "@type": "Organization", name: girdi.magaza },
      }
    : {
        "@type": "AggregateOffer",
        lowPrice: makineTutari(teklif.enDusuk, girdi.ondalikSayisi),
        highPrice: makineTutari(teklif.enYuksek, girdi.ondalikSayisi),
        priceCurrency: teklif.paraBirimi,
        offerCount: teklif.teklifSayisi,
        availability: stokDurumuAdresi(teklif.stok),
      };

// Ürünün nesnesi. Arama motoru ürünü fiyatı, puanı ya da yorumu olmadan zengin sonuçta göstermez: ikisi de yoksa
// nesne yazılmaz (undefined).
export const urunVerisi = (girdi: UrunVerisiGirdisi): JsonLd | undefined => {
  const puan = girdi.puan === undefined || girdi.puan.sayi === 0 ? undefined : girdi.puan;
  if (girdi.teklif === undefined && puan === undefined) return undefined;
  const kod = gtin(girdi.barkod);
  return {
    "@context": baglam,
    "@type": "Product",
    name: girdi.ad,
    description: girdi.aciklama,
    url: mutlakAdres(girdi.kok, girdi.adres),
    ...(girdi.gorseller.length === 0
      ? {}
      : { image: girdi.gorseller.map((gorsel) => mutlakAdres(girdi.kok, gorsel)) }),
    ...(girdi.marka === undefined ? {} : { brand: { "@type": "Brand", name: girdi.marka } }),
    ...(girdi.stokKodu === undefined ? {} : { sku: girdi.stokKodu }),
    ...(kod === undefined ? {} : { gtin: kod }),
    ...(girdi.teklif === undefined ? {} : { offers: teklifNesnesi(girdi, girdi.teklif) }),
    ...(puan === undefined
      ? {}
      : {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Math.round(puan.ortalama * 10) / 10,
            reviewCount: puan.sayi,
            bestRating: 5,
            worstRating: 1,
          },
        }),
  };
};
