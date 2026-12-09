// Ürün sayfasının yapılandırılmış verisi gerçek veritabanıyla (kart 0379, karar 0268): değerler sayfanın gösterdiği
// değerlerle (urunSayfasiVerisi: gosterilecekFiyatlar, stokDurumlari, puanOzetleri) birebir aynı ve elle hesaplanmış
// beklentiyle aynıdır; her nesne Google'ın biçiminden geçer.
// - İndirimli basit ürün: indirimli fiyat, fiyatın geçerli olduğu son gün, stok kodu ve barkod.
// - Tükenmiş ürün: fiyat kalır, stok OutOfStock.
// - Fiyatsız ürün: yorumsuzsa nesne yok, yorumluysa yalnız puan.
// - Varyantlı ürün: satılabilir birleşimlerin aralığı ve sayısı (tükenmiş birleşim sayılmaz).
// - Puan yalnız yayındaki yorumlardan; onay bekleyen sayılmaz.
// - Satışa açılmamış mağazada fiyat ve stok yazılmaz.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { makineTutari } from "../../../metinler/bicimleyici.ts";
import { siteninFiyatServisi } from "../../../moduller/fiyat/servis.ts";
import { googleUrunSemasi } from "../../../moduller/gorunurluk/testler/google-semalari.ts";
import { stokServisi } from "../../../moduller/stok/servis.ts";
import { urunServisi } from "../../../moduller/urun/servis.ts";
import { donusenBirimiSil } from "../../../moduller/urun/testler/donusen-birim.ts";
import { siteninVergiServisi } from "../../../moduller/vergi/servis.ts";
import { yorumlar } from "../../../moduller/yorum/model.ts";
import { baglantiyiKapat } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kayitAdresleri } from "../../adresler.ts";
import { urunSayfasiVerisi } from "../veri.ts";
import { urunSayfasininYapilandirilmisVerisi } from "../yapilandirilmis-veri.ts";

const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

const site: Site = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/vergi-dolu"),
);
const urunler = urunServisi(() => site.ayarlar.saatDilimi);
const fiyat = siteninFiyatServisi(site);
const stok = stokServisi();

const temizlenecekler: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  await baglantiyiKapat();
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const kok = "https://magaza.example";
const ortam = {
  kok,
  aciklama: "Açıklama",
  magaza: "Deneme Dükkânı",
  siparisAlinir: true,
  ondalikSayisi: site.ayarlar.paraBicimi.ondalikSayisi,
  saatDilimi: site.ayarlar.saatDilimi,
};

const hazirla = async () => {
  const deneme = await denemeSitesiAc("yapilandirilmis-veri");
  temizlenecekler.push(deneme.sil);
  const vt = deneme.vt;
  const stokYaz = (birim: string, yeniMiktar: number, gorulenMiktar = 0) =>
    stok.stokDuzelt(vt, yonetici(), birim, { yeniMiktar, gorulenMiktar, sebep: "sayim" });
  const basitUrun = async (
    satisFiyati: number | undefined,
    miktar: number,
    ek: Record<string, unknown> = {},
  ) => {
    const urun = await urunler.urunEkle(vt, yonetici(), {
      ad: `Ürün ${randomUUID().slice(0, 8)}`,
      vergiSinifi: null,
      durum: "yayinda",
      ...ek,
    });
    const birim = (await urunler.urunuOku(vt, urun))?.birimler[0]?.kimlik ?? "";
    if (satisFiyati !== undefined) await fiyat.fiyatYaz(vt, yonetici(), birim, { satisFiyati });
    await stokYaz(birim, miktar);
    return { urun, birim };
  };
  const nesne = async (urun: string, ek: Partial<typeof ortam> = {}) => {
    const veri = await urunSayfasiVerisi(vt, site, urun);
    if (veri === undefined) throw new Error("ürün yok");
    return {
      veri,
      nesne: urunSayfasininYapilandirilmisVerisi(veri, kayitAdresleri.urun(veri.adresAdi), {
        ...ortam,
        ...ek,
      }),
    };
  };
  return { vt, stokYaz, basitUrun, nesne };
};

describe("ürün sayfasının yapılandırılmış verisi", () => {
  it("indirimli basit ürün: sayfanın fiyatı, son gün, stok kodu, barkod", async () => {
    const h = await hazirla();
    const { urun, birim } = await h.basitUrun(10_000, 50, {
      stokKodu: "YV-1",
      barkod: "8690000000012",
    });
    // İstanbul'da 10 Ocak 2030 00.00'da biter: fiyat 9 Ocak'a kadar geçerlidir.
    await fiyat.fiyatYaz(h.vt, yonetici(), birim, {
      satisFiyati: 10_000,
      indirimliFiyat: 7500,
      indirimBitisi: "2030-01-10T00:00",
    });
    const { veri, nesne } = await h.nesne(urun);
    const sayfaninFiyati = veri.birimler[0]?.fiyat?.enDusuk.tutar;
    expect(sayfaninFiyati).toBe(7500);
    expect(veri.birimler[0]?.stok.tur).toBe("stokta");
    expect(nesne).toMatchObject({
      name: veri.ad,
      url: `${kok}${kayitAdresleri.urun(veri.adresAdi)}`,
      sku: "YV-1",
      gtin: "8690000000012",
      offers: {
        "@type": "Offer",
        price: "75.00",
        priceCurrency: veri.birimler[0]?.fiyat?.enDusuk.paraBirimi,
        availability: "https://schema.org/InStock",
        priceValidUntil: "2030-01-09",
      },
    });
    expect(nesne).not.toHaveProperty("aggregateRating");
    expect(googleUrunSemasi.safeParse(nesne).success).toBe(true);
    // Sayfanın "son X ürün" yazısı LimitedAvailability'dir.
    await h.stokYaz(birim, 2, 50);
    const azalan = await h.nesne(urun);
    expect(azalan.veri.birimler[0]?.stok.tur).toBe("son-adet");
    expect(azalan.nesne?.offers).toMatchObject({
      availability: "https://schema.org/LimitedAvailability",
    });
    // Satışa açılmamış mağaza: fiyat ve stok iddia edilmez; yorumsuz ürünün nesnesi de yoktur.
    expect((await h.nesne(urun, { siparisAlinir: false })).nesne).toBeUndefined();
  });

  it("tükenmiş ürün: fiyat kalır, stok OutOfStock", async () => {
    const h = await hazirla();
    const { urun } = await h.basitUrun(4990, 0);
    const { veri, nesne } = await h.nesne(urun);
    expect(veri.birimler[0]?.stok.tur).toBe("tukendi");
    expect(nesne?.offers).toMatchObject({
      price: "49.90",
      availability: "https://schema.org/OutOfStock",
    });
    expect(googleUrunSemasi.safeParse(nesne).success).toBe(true);
  });

  it("fiyatsız ürün: yorumsuzsa nesne yok, yorumluysa yalnız puan; onay bekleyen sayılmaz", async () => {
    const h = await hazirla();
    const { urun } = await h.basitUrun(undefined, 4);
    expect((await h.nesne(urun)).nesne).toBeUndefined();
    await h.vt.insert(yorumlar).values([
      { urun_kimligi: urun, puan: 5, metin: "İyi", ad: "A B.", durum: "yayinda" },
      { urun_kimligi: urun, puan: 4, metin: "Güzel", ad: "C D.", durum: "yayinda" },
      { urun_kimligi: urun, puan: 1, metin: "Kötü", ad: "E F.", durum: "onay-bekliyor" },
    ]);
    const { veri, nesne } = await h.nesne(urun);
    expect(veri.puan).toMatchObject({ ortalama: 4.5, sayi: 2 });
    expect(nesne).not.toHaveProperty("offers");
    expect(nesne?.aggregateRating).toEqual({
      "@type": "AggregateRating",
      ratingValue: 4.5,
      reviewCount: 2,
      bestRating: 5,
      worstRating: 1,
    });
    expect(googleUrunSemasi.safeParse(nesne).success).toBe(true);
  });

  it("varyantlı ürün: satılabilir birleşimlerin aralığı ve sayısı", async () => {
    const h = await hazirla();
    const urun = await urunler.urunEkle(h.vt, yonetici(), {
      ad: `Tişört ${randomUUID().slice(0, 8)}`,
      vergiSinifi: null,
      durum: "yayinda",
    });
    await urunler.secenekEkle(h.vt, yonetici(), urun, {
      ad: "Beden",
      degerler: ["S", "M", "L", "XL"],
    });
    await donusenBirimiSil(urunler, h.vt, urun);
    const okunan = await urunler.urunuOku(h.vt, urun);
    const d = Object.fromEntries(
      (okunan?.secenekler[0]?.degerler ?? []).map((x) => [x.ad, x.kimlik] as const),
    ) as Record<"S" | "M" | "L" | "XL", string>;
    // S 100,00 stoklu; M 120,00 stoklu; L 150,00 tükenmiş (aralığa ve sayıya girmez); XL fiyatsız ama stoklu
    // (satılamaz, hiç sayılmaz).
    const birimler: Record<string, string> = {};
    for (const [deger, tutar, miktar] of [
      [d.S, 10_000, 4],
      [d.M, 12_000, 6],
      [d.L, 15_000, 0],
      [d.XL, undefined, 9],
    ] as const) {
      const birim = await urunler.birlesimEkle(h.vt, yonetici(), urun, {
        degerler: [deger],
        stokKodu: `YV-${randomUUID().slice(0, 8)}`,
      });
      birimler[deger] = birim;
      if (tutar !== undefined)
        await fiyat.fiyatYaz(h.vt, yonetici(), birim, { satisFiyati: tutar });
      await h.stokYaz(birim, miktar);
    }
    const { veri, nesne } = await h.nesne(urun);
    expect(veri.genel.fiyat?.enDusuk.tutar).toBe(10_000);
    expect(veri.genel.fiyat?.enYuksek.tutar).toBe(12_000);
    expect(nesne?.offers).toEqual({
      "@type": "AggregateOffer",
      lowPrice: "100.00",
      highPrice: "120.00",
      priceCurrency: veri.genel.fiyat?.enDusuk.paraBirimi,
      offerCount: 2,
      availability: "https://schema.org/InStock",
    });
    // Varyantlı ürünün stok kodu ve barkodu birleşimdedir: ürün düzeyinde yazılmaz.
    expect(nesne).not.toHaveProperty("sku");
    expect(googleUrunSemasi.safeParse(nesne).success).toBe(true);

    // Hiçbir birleşim satılamıyor: aralık ve sayı fiyatlı birleşimlerden (sayfanın aralığı gibi), stok OutOfStock;
    // fiyatsız birleşim yine sayılmaz.
    await h.stokYaz(birimler[d.S] ?? "", 0, 4);
    await h.stokYaz(birimler[d.M] ?? "", 0, 6);
    const tukenen = await h.nesne(urun);
    expect(tukenen.veri.genel.satilabilir).toBe(false);
    expect(tukenen.veri.genel.fiyat?.enYuksek.tutar).toBe(15_000);
    expect(tukenen.nesne?.offers).toMatchObject({
      lowPrice: "100.00",
      highPrice: "150.00",
      offerCount: 3,
      availability: "https://schema.org/OutOfStock",
    });
    expect(googleUrunSemasi.safeParse(tukenen.nesne).success).toBe(true);
  });

  it("vergili ürün: fiyat sayfanın gösterdiği vergili tutardır", async () => {
    const h = await hazirla();
    const siniflar = await siteninVergiServisi(site).tabloyuOku(h.vt);
    const genel = siniflar.find((sinif) => sinif.ad === "Genel");
    if (genel === undefined) throw new Error("Genel sınıfı yok.");
    const { urun } = await h.basitUrun(10_000, 30, { vergiSinifi: genel.kimlik });
    const { veri, nesne } = await h.nesne(urun);
    const sayfaninFiyati = veri.birimler[0]?.fiyat?.enDusuk;
    expect(sayfaninFiyati?.vergi).not.toBe("yok");
    expect(nesne?.offers).toMatchObject({
      price: makineTutari(sayfaninFiyati?.tutar ?? -1, ortam.ondalikSayisi),
    });
  });
});
