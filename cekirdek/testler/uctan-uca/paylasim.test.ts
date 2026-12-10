// Paylaşım önizlemesi gerçek sayfanın HTML'inde (kart 0471, karar 0266): ürün, kategori ve ana sayfa Open Graph
// etiketlerini taşır; başlık ve açıklama arama motoru alanlarından, adres sayfanın mutlak kanonik adresiyle aynıdır
// (sitenin asıl adresi), görselsiz kayıtta mağaza logosu logo ucundan ve uç görseli verir; tırnak ve "&" içeren ad
// etiketi bozmaz.
//
// Ürünler ve kategoriler sitenin paylaşılan verisidir: test kendi kayıtlarını ("Deneme <6 onaltılık> …") açar ve
// sonunda siler.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { kategoriEkle, kategoriSil } from "../../moduller/kategori/servis";
import { logoUcuYolu } from "../../moduller/magaza-ayarlari/logo";
import { calisanSiteninUrunServisi } from "../../moduller/urun/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri } from "../../vitrin/adresler";
import { sayfaHazir } from "./sayfa-hazir";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const yapan = { tur: "yonetici", kimlik: randomUUID() } as const;

test.afterAll(async () => {
  await vt.$client.end();
});

// Sayfanın paylaşım etiketleri ve kanonik adresi.
const etiketler = (page: Page) =>
  page.evaluate(() => {
    const deger = (secici: string) =>
      document.head.querySelector(secici)?.getAttribute("content") ?? null;
    return {
      baslik: deger('meta[property="og:title"]'),
      aciklama: deger('meta[property="og:description"]'),
      adres: deger('meta[property="og:url"]'),
      tur: deger('meta[property="og:type"]'),
      magaza: deger('meta[property="og:site_name"]'),
      yerel: deger('meta[property="og:locale"]'),
      gorsel: deger('meta[property="og:image"]'),
      kart: deger('meta[name="twitter:card"]'),
      kanonik: document.head.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
    };
  });

test("ürün, kategori ve ana sayfa paylaşım etiketlerini taşır; adres asıl adres, görsel logo ucundan", async ({
  page,
}) => {
  const ek = randomBytes(3).toString("hex");
  const ad = `Deneme ${ek} "Mavi" kupa & tabak`;
  const servis = calisanSiteninUrunServisi();
  const urun = await servis.urunEkle(vt, yapan, {
    ad,
    adresAdi: `deneme-${ek}-kupa`,
    vergiSinifi: null,
    durum: "yayinda",
    aramaAciklamasi: `Seramik "el yapımı" kupa & tabak.`,
  });
  const kategori = await kategoriEkle(vt, yapan, {
    ad: `Deneme ${ek} Kupalar`,
    adresAdi: `deneme-${ek}-kupalar`,
  });
  try {
    await page.goto(kayitAdresleri.urun(`deneme-${ek}-kupa`));
    await sayfaHazir(page);
    const urununki = await etiketler(page);
    expect(urununki).toMatchObject({
      baslik: ad,
      aciklama: `Seramik "el yapımı" kupa & tabak.`,
      tur: "website",
      yerel: "tr_TR",
      // Görselsiz ürün logoyla, küçük kartla paylaşılır.
      kart: "summary",
    });
    // Adres sayfanın mutlak kanonik adresidir (sitenin asıl adresi, metadataBase).
    expect(urununki.kanonik).toMatch(/^https?:\/\//);
    expect(urununki.adres).toBe(urununki.kanonik);
    expect(urununki.magaza).not.toBeNull();
    // Görselsiz ürün: mağaza logosu logo ucundan, mutlak adresle; uç görseli verir.
    const logo = new URL(urununki.gorsel ?? "");
    expect(logo.pathname).toBe(logoUcuYolu);
    expect(logo.origin).toBe(new URL(urununki.kanonik ?? "").origin);
    const yanit = await page.request.get(`${logo.pathname}${logo.search}`);
    expect(yanit.status()).toBe(200);
    expect(yanit.headers()["content-type"]).toMatch(/^image\//);

    await page.goto(kayitAdresleri.kategori(`deneme-${ek}-kupalar`));
    await sayfaHazir(page);
    const kategorininki = await etiketler(page);
    expect(kategorininki).toMatchObject({ baslik: `Deneme ${ek} Kupalar`, tur: "website" });
    expect(kategorininki.adres).toBe(kategorininki.kanonik);

    await page.goto("/");
    await sayfaHazir(page);
    const anaSayfanin = await etiketler(page);
    expect(anaSayfanin.tur).toBe("website");
    expect(new URL(anaSayfanin.adres ?? "").pathname).toBe("/");
    expect(anaSayfanin.baslik).toBe(await page.title());
  } finally {
    await servis.urunSil(vt, yapan, urun).catch(() => undefined);
    await kategoriSil(vt, yapan, kategori).catch(() => undefined);
  }
});
