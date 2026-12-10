// Yapılandırılmış verinin kuralı elle hesaplanmış örneklerle (kart 0379, karar 0268):
// - Tutarın makinece okunan yazılışı (nokta ondalıklı, binliksiz, kayan nokta yuvarlaması yok).
// - Betiğe yazılan metin betiği kapatamaz, JSON olarak aynı değeri verir.
// - Ürün: tek fiyatlı Offer, varyantlı AggregateOffer, stok durumunun adresi, fiyatın geçerli olduğu son gün sitenin
//   saat diliminde, puan yalnız yorum varken, fiyat ve puan yoksa nesne yok, barkod yalnız GTIN olarak.
// - Google'ın ürün zengin sonucunun biçimi (alanlar ve türleri) aşağıdaki şemayla denetlenir; sayfa yolu ve mağaza
//   da kendi şemasıyla.
import { describe, expect, it } from "vitest";
import { makineTutari } from "../../../metinler/bicimleyici.ts";
import {
  jsonLdMetni,
  magazaVerisi,
  sayfaYoluVerisi,
  stokDurumuAdresi,
  type UrunVerisiGirdisi,
  urunVerisi,
} from "../yapilandirilmis-veri.ts";
import { googleMagazaSemasi, googleSayfaYoluSemasi, googleUrunSemasi } from "./google-semalari.ts";

const kok = "https://magaza.example";
const temel: UrunVerisiGirdisi = {
  kok,
  ad: "Kupa",
  aciklama: "Seramik kupa.",
  adres: "/urun/kupa",
  gorseller: ["/kapi/herkese-acik/urun-gorseli?o=1&b=tam"],
  magaza: "Deneme Dükkânı",
  ondalikSayisi: 2,
  saatDilimi: "Europe/Istanbul",
};

describe("tutarın makinece yazılışı", () => {
  it("nokta ondalıklı, binliksiz, ondalık sayısı kadar hane", () => {
    expect(makineTutari(0, 2)).toBe("0.00");
    expect(makineTutari(5, 2)).toBe("0.05");
    expect(makineTutari(123_456, 2)).toBe("1234.56");
    expect(makineTutari(150_000, 2)).toBe("1500.00");
    expect(makineTutari(1234, 0)).toBe("1234");
    expect(makineTutari(7, 3)).toBe("0.007");
    expect(makineTutari(-250, 2)).toBe("-2.50");
    // Kayan nokta bölmesiyle yuvarlanan en büyük güvenli tam sayı.
    expect(makineTutari(Number.MAX_SAFE_INTEGER, 2)).toBe("90071992547409.91");
    // Kayan nokta bölmesiyle yanlış yuvarlanan tutar ("77974115126287.48" olurdu).
    expect(makineTutari(7_797_411_512_628_749, 2)).toBe("77974115126287.49");
  });
});

describe("betiğe yazılan metin", () => {
  it("betiği kapatamaz, aynı değeri verir", () => {
    const nesne = { ad: '</script><script>alert("x")</script> & <!-- \u2028\u2029' };
    const metin = jsonLdMetni(nesne);
    expect(metin).not.toMatch(/[<>&\u2028\u2029]/);
    expect(JSON.parse(metin)).toEqual(nesne);
  });
});

describe("ürün", () => {
  it("tek fiyatlı ürün: Offer, fiyat, stok, satıcı; Google'ın biçimi", () => {
    const veri = urunVerisi({
      ...temel,
      marka: "Atölye",
      stokKodu: "KP-1",
      barkod: "8690000000012",
      teklif: {
        tur: "tek",
        tutar: 123_456,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
      },
    });
    expect(veri).toEqual({
      "@context": "https://schema.org",
      "@type": "Product",
      name: "Kupa",
      description: "Seramik kupa.",
      url: "https://magaza.example/urun/kupa",
      image: ["https://magaza.example/kapi/herkese-acik/urun-gorseli?o=1&b=tam"],
      brand: { "@type": "Brand", name: "Atölye" },
      sku: "KP-1",
      gtin: "8690000000012",
      offers: {
        "@type": "Offer",
        url: "https://magaza.example/urun/kupa",
        price: "1234.56",
        priceCurrency: "XTS",
        availability: "https://schema.org/InStock",
        seller: { "@type": "Organization", name: "Deneme Dükkânı" },
      },
    });
    expect(googleUrunSemasi.safeParse(veri).success).toBe(true);
  });

  it("indirimin bitişi: fiyatın geçerli olduğu son gün sitenin saat diliminde", () => {
    // İstanbul'da 21 Aralık 00.00'da biter: son gün 20 Aralık.
    const istanbul = urunVerisi({
      ...temel,
      teklif: {
        tur: "tek",
        tutar: 9900,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
        indirimBitisi: new Date("2026-12-20T21:00:00Z"),
      },
    });
    expect(istanbul?.["offers"]).toMatchObject({ priceValidUntil: "2026-12-20" });
    // Aynı an New York'ta 20 Aralık 16.00: o gün de geçerlidir.
    const newYork = urunVerisi({
      ...temel,
      saatDilimi: "America/New_York",
      teklif: {
        tur: "tek",
        tutar: 9900,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
        indirimBitisi: new Date("2026-12-20T21:00:00Z"),
      },
    });
    expect(newYork?.["offers"]).toMatchObject({ priceValidUntil: "2026-12-20" });
    // New York'ta gece yarısı biten indirim: son gün bir önceki gün.
    const geceYarisi = urunVerisi({
      ...temel,
      saatDilimi: "America/New_York",
      teklif: {
        tur: "tek",
        tutar: 9900,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
        indirimBitisi: new Date("2026-12-21T05:00:00Z"),
      },
    });
    expect(geceYarisi?.["offers"]).toMatchObject({ priceValidUntil: "2026-12-20" });
    expect(googleUrunSemasi.safeParse(istanbul).success).toBe(true);
  });

  it("stok durumunun adresi: tükenmiş, son adet, satılamayan (fiyatsız) birim", () => {
    expect(stokDurumuAdresi({ tur: "stokta", satilabilir: true })).toBe(
      "https://schema.org/InStock",
    );
    expect(stokDurumuAdresi({ tur: "son-adet", satilabilir: true })).toBe(
      "https://schema.org/LimitedAvailability",
    );
    expect(stokDurumuAdresi({ tur: "tukendi", satilabilir: false })).toBe(
      "https://schema.org/OutOfStock",
    );
    // Stok yazısı "stokta" olsa da satılamayan birim stokta sayılmaz.
    expect(stokDurumuAdresi({ tur: "stokta", satilabilir: false })).toBe(
      "https://schema.org/OutOfStock",
    );
  });

  it("varyantlı ürün: AggregateOffer, aralık ve teklif sayısı", () => {
    const veri = urunVerisi({
      ...temel,
      teklif: {
        tur: "aralik",
        enDusuk: 29_990,
        enYuksek: 32_990,
        paraBirimi: "XTS",
        teklifSayisi: 3,
        stok: { tur: "son-adet", satilabilir: true },
      },
    });
    expect(veri?.["offers"]).toEqual({
      "@type": "AggregateOffer",
      lowPrice: "299.90",
      highPrice: "329.90",
      priceCurrency: "XTS",
      offerCount: 3,
      availability: "https://schema.org/LimitedAvailability",
    });
    expect(googleUrunSemasi.safeParse(veri).success).toBe(true);
  });

  it("puan yalnız yorum varken; fiyat ve puan yoksa nesne yok", () => {
    const puanli = urunVerisi({ ...temel, puan: { ortalama: 4.333_333, sayi: 3 } });
    expect(puanli?.["aggregateRating"]).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.3,
      reviewCount: 3,
      bestRating: 5,
      worstRating: 1,
    });
    expect(puanli).not.toHaveProperty("offers");
    expect(googleUrunSemasi.safeParse(puanli).success).toBe(true);
    // Fiyatsız ve yorumsuz ürün zengin sonuç almaz: nesne yazılmaz.
    expect(urunVerisi(temel)).toBeUndefined();
    expect(urunVerisi({ ...temel, puan: { ortalama: 0, sayi: 0 } })).toBeUndefined();
    // Yorumsuz ürün puan taşımaz.
    const yorumsuz = urunVerisi({
      ...temel,
      puan: { ortalama: 0, sayi: 0 },
      teklif: {
        tur: "tek",
        tutar: 100,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
      },
    });
    expect(yorumsuz).not.toHaveProperty("aggregateRating");
  });

  it("tutar sitenin ondalık sayısıyla: ondalıksız para biriminde kuruş yok", () => {
    const veri = urunVerisi({
      ...temel,
      ondalikSayisi: 0,
      teklif: {
        tur: "tek",
        tutar: 1234,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
      },
    });
    expect(veri?.["offers"]).toMatchObject({ price: "1234" });
  });

  it("barkod yalnız GTIN olarak; görselsiz ürün görsel alanı taşımaz", () => {
    const teklif = {
      tur: "tek",
      tutar: 100,
      paraBirimi: "XTS",
      stok: { tur: "stokta", satilabilir: true },
    } as const;
    // ISBN-10 GTIN değildir.
    expect(urunVerisi({ ...temel, barkod: "0306406152", teklif })).not.toHaveProperty("gtin");
    expect(urunVerisi({ ...temel, barkod: "12345670", teklif })).toMatchObject({
      gtin: "12345670",
    });
    expect(urunVerisi({ ...temel, gorseller: [], teklif })).not.toHaveProperty("image");
  });

  it("şema bozuk örnekleri yakalar", () => {
    const iyi = urunVerisi({
      ...temel,
      teklif: {
        tur: "tek",
        tutar: 100,
        paraBirimi: "XTS",
        stok: { tur: "stokta", satilabilir: true },
      },
    });
    const bozuklar = [
      { ...iyi, offers: { ...(iyi?.["offers"] as object), price: "1.234,56" } },
      { ...iyi, offers: { ...(iyi?.["offers"] as object), price: 1234.56 } },
      { ...iyi, url: "/urun/kupa" },
      { ...iyi, offers: { ...(iyi?.["offers"] as object), availability: "stokta" } },
      { ...iyi, offers: undefined },
    ];
    for (const bozuk of bozuklar) expect(googleUrunSemasi.safeParse(bozuk).success).toBe(false);
  });
});

describe("sayfa yolu ve mağaza", () => {
  it("sayfa yolu: sıra 1'den, adresler mutlak", () => {
    const veri = sayfaYoluVerisi(kok, [
      { ad: "Ana sayfa", adres: "/" },
      { ad: "Kupalar", adres: "/kategori/kupalar" },
      { ad: "Kupa", adres: "/urun/kupa" },
    ]);
    expect(veri["itemListElement"]).toEqual([
      { "@type": "ListItem", position: 1, name: "Ana sayfa", item: "https://magaza.example/" },
      {
        "@type": "ListItem",
        position: 2,
        name: "Kupalar",
        item: "https://magaza.example/kategori/kupalar",
      },
      { "@type": "ListItem", position: 3, name: "Kupa", item: "https://magaza.example/urun/kupa" },
    ]);
    expect(googleSayfaYoluSemasi.safeParse(veri).success).toBe(true);
  });

  it("mağaza: ad, adres, logo, iletişim, adres ve sosyal hesaplar; boş bilgi yazılmaz", () => {
    const tam = magazaVerisi(kok, {
      ad: "Deneme Dükkânı",
      logo: "/kapi/herkese-acik/logo?v=1",
      telefon: "+90 555 000 00 00",
      eposta: "iletisim@magaza.example",
      adres: {
        sokak: "Deneme Sokak No: 1",
        ilce: "Çankaya",
        il: "Ankara",
        postaKodu: "06000",
        ulke: "TR",
      },
      sosyalHesaplar: ["https://www.instagram.com/deneme"],
    });
    expect(tam).toMatchObject({
      url: "https://magaza.example/",
      logo: "https://magaza.example/kapi/herkese-acik/logo?v=1",
      address: { addressLocality: "Çankaya", addressRegion: "Ankara", addressCountry: "TR" },
    });
    expect(googleMagazaSemasi.safeParse(tam).success).toBe(true);
    const yalinAd = magazaVerisi(kok, { ad: "Deneme Dükkânı", sosyalHesaplar: [] });
    expect(yalinAd).toEqual({
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "Deneme Dükkânı",
      url: "https://magaza.example/",
    });
    expect(googleMagazaSemasi.safeParse(yalinAd).success).toBe(true);
  });
});
