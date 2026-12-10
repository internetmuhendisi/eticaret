// Google'ın zengin sonuç biçimi (kart 0379): ürün, sayfa yolu ve mağaza nesnelerinin zorunlu alanları ve türleri;
// önerilen alanlar varsa türleri; ayrıca uygulamanın kendi seçimleri (açıklama zorunlu, alan fazlası yok). Google'ın
// uyarı verebileceği her durum (sıfır fiyat, geçmiş tarihli son gün) burada denetlenmez. Kaynak: developers.google.com/search/docs/appearance/structured-data/
// (product-snippet, breadcrumb, organization). Kural, veritabanı ve tarayıcı testleri aynı şemayı kullanır.
import { z } from "zod";

const mutlak = z.url({ protocol: /^https?$/ });
const tutar = z.string().regex(/^\d+(?:\.\d+)?$/);
const paraBirimi = z.string().regex(/^[A-Z]{3}$/);
const stokAdresleri = [
  "https://schema.org/InStock",
  "https://schema.org/LimitedAvailability",
  "https://schema.org/OutOfStock",
] as const;
const teklifSemasi = z.discriminatedUnion("@type", [
  z.strictObject({
    "@type": z.literal("Offer"),
    url: mutlak,
    price: tutar,
    priceCurrency: paraBirimi,
    availability: z.enum(stokAdresleri),
    priceValidUntil: z.iso.date().optional(),
    seller: z.strictObject({ "@type": z.literal("Organization"), name: z.string().min(1) }),
  }),
  z.strictObject({
    "@type": z.literal("AggregateOffer"),
    lowPrice: tutar,
    highPrice: tutar,
    priceCurrency: paraBirimi,
    offerCount: z.int().positive(),
    availability: z.enum(stokAdresleri),
  }),
]);
export const googleUrunSemasi = z
  .strictObject({
    "@context": z.literal("https://schema.org"),
    "@type": z.literal("Product"),
    name: z.string().min(1),
    description: z.string().min(1),
    url: mutlak,
    image: z.array(mutlak).min(1).optional(),
    brand: z.strictObject({ "@type": z.literal("Brand"), name: z.string().min(1) }).optional(),
    sku: z.string().min(1).optional(),
    gtin: z
      .string()
      .regex(/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/)
      .optional(),
    offers: teklifSemasi.optional(),
    aggregateRating: z
      .strictObject({
        "@type": z.literal("AggregateRating"),
        ratingValue: z.number().min(1).max(5),
        reviewCount: z.int().positive(),
        bestRating: z.literal(5),
        worstRating: z.literal(1),
      })
      .optional(),
  })
  // Zengin sonuç için en az biri: teklif, puan.
  .refine((urun) => urun.offers !== undefined || urun.aggregateRating !== undefined);
export const googleSayfaYoluSemasi = z.strictObject({
  "@context": z.literal("https://schema.org"),
  "@type": z.literal("BreadcrumbList"),
  itemListElement: z
    .array(
      z.strictObject({
        "@type": z.literal("ListItem"),
        position: z.int().positive(),
        name: z.string().min(1),
        item: mutlak,
      }),
    )
    .min(1),
});
export const googleMagazaSemasi = z.strictObject({
  "@context": z.literal("https://schema.org"),
  "@type": z.literal("Organization"),
  name: z.string().min(1),
  url: mutlak,
  logo: mutlak.optional(),
  telephone: z
    .string()
    .regex(/^\+\d[\d ]+$/)
    .optional(),
  email: z.email().optional(),
  address: z
    .strictObject({
      "@type": z.literal("PostalAddress"),
      streetAddress: z.string().min(1),
      addressLocality: z.string().optional(),
      addressRegion: z.string().optional(),
      postalCode: z.string().optional(),
      addressCountry: z.string().regex(/^[A-Z]{2}$/),
    })
    .optional(),
  sameAs: z.array(mutlak).min(1).optional(),
});
