// Yasal metin sayfaları gerçek tarayıcıda (kart 0063, karar 0216): her metin kendi adresinde başlığı, sekme başlığı,
// sayfa yolu ve son güncelleme tarihiyle açılır; metin sitenin bilgileriyle dolu ve biçimlidir. Uzun metinde masaüstünde
// içindekiler vardır, bağlantısı bölüme götürür; telefonda ve tablette yoktur. Olmayan metin 404 alır. İki renkte ve
// üç genişlikte taramadan geçer, yana kaymaz. Alt kısımdaki yasal bağlantılar kendi sayfasını açar.
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { yasalMetinKodlari } from "../../kayitlar/yasal-metinler";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { magazaninAdi } from "../../moduller/magaza-ayarlari/servis";
import { yasalMetniOku } from "../../moduller/yasal-metinler/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { vitrinAdresleri, yasalAdresi } from "../../vitrin/adresler";
import { duzenKilidiniAl } from "./duzen-kilidi";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";

if (existsSync(".env")) process.loadEnvFile(".env");

const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;

const yanaKayma = (page: import("@playwright/test").Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("her yasal metin kendi adresinde başlık, sekme başlığı, sayfa yolu ve sitenin bilgileriyle açılır", async ({
  page,
}) => {
  const vt = baglan(veritabaniAdresi());
  // Panelin yasal metin testi metni değiştirir (kart 0368): metinler okunup sayfalar açılırken değişmesin.
  const kilidiBirak = await duzenKilidiniAl(vt);
  try {
    const site = calisanSite();
    const [magaza, metinler] = await Promise.all([
      magazaninAdi(vt, site),
      Promise.all(yasalMetinKodlari.map((kod) => yasalMetniOku(vt, site, kod))),
    ]);
    const hatalar = konsoluDinle(page, { haric: (ileti) => ileti.includes("401") });
    for (const yasal of metinler) {
      if (yasal === null) throw new Error("Sitenin ülkesinin yasal metin şablonu yok.");
      const yanit = await page.goto(yasalAdresi(yasal.kod));
      await sayfaHazir(page);
      expect(yanit?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(yasal.baslik);
      await expect(page).toHaveTitle(
        doldur(metin("vitrin.sayfaBilgisi.kalip"), { baslik: yasal.baslik, magaza }),
      );
      const yol = page.getByRole("navigation", { name: metin("ortak.parca.sayfaYolu") });
      await expect(yol.getByRole("link")).toHaveText([metin("vitrin.sayfa.anasayfa")]);
      await expect(yol.locator('[aria-current="page"]')).toHaveText(yasal.baslik);
      // Metnin bölüm başlıkları h2, sırasıyla (alt kısmın başlıkları sayılmaz).
      await expect(page.locator("main").getByRole("heading", { level: 2 })).toHaveText(
        yasal.basliklar.map((b) => b.baslik),
      );
    }
    expect(hatalar).toEqual([]);
  } finally {
    await kilidiBirak();
    await vt.$client.end();
  }
});

test("uzun metinde içindekiler yalnız masaüstünde; bağlantı klavyeyle bölüme götürür", async ({
  page,
}) => {
  const icindekiler = page.getByRole("navigation", { name: metin("vitrin.yasal.icindekiler") });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(yasalAdresi("mesafeli-satis"));
  await sayfaHazir(page);
  await expect(icindekiler).toBeVisible();
  // İçindekiler metnin solunda, başlığın hizasında ya da altında durur (üstünde değil).
  const [kutu, baslik] = await Promise.all([
    icindekiler.boundingBox(),
    page.getByRole("heading", { level: 1 }).boundingBox(),
  ]);
  expect((kutu?.x ?? 0) + (kutu?.width ?? 0)).toBeLessThanOrEqual(baslik?.x ?? 0);
  expect(kutu?.y ?? 0).toBeGreaterThanOrEqual(baslik?.y ?? 0);
  const ucuncu = icindekiler.getByRole("link").nth(2);
  const hedef = (await ucuncu.getAttribute("href")) ?? "";
  await ucuncu.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${hedef}$`));
  await expect(page.locator(hedef)).toBeInViewport();
  // Kısa metinde (ticari ileti izni, iki bölüm) içindekiler yoktur.
  await page.goto(yasalAdresi("ticari-ileti"));
  await sayfaHazir(page);
  await expect(icindekiler).toHaveCount(0);
  for (const genislik of [375, 768]) {
    await page.setViewportSize({ width: genislik, height: 900 });
    await page.goto(yasalAdresi("mesafeli-satis"));
    await sayfaHazir(page);
    await expect(icindekiler).toBeHidden();
  }
});

test("yasal sayfa iki renkte ve üç genişlikte taramadan geçer, yana kaymaz", async ({ page }) => {
  for (const renk of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: renk });
    for (const genislik of genislikler) {
      await page.setViewportSize(genislik);
      await page.goto(yasalAdresi("mesafeli-satis"));
      await sayfaHazir(page);
      expect(await yanaKayma(page)).toBe(0);
      await tara(page, `mesafeli satış, ${renk}, ${genislik.width}`);
    }
  }
});

test("olmayan yasal metin 404 alır", async ({ request }) => {
  for (const adres of ["/yasal/olmayan-metin", "/yasal/mesafeli-satis", "/yasal/constructor"]) {
    expect((await request.get(adres)).status(), adres).toBe(404);
  }
});

test("alt kısımdaki yasal bağlantılar metnin sayfasını açar", async ({ page }) => {
  await page.goto(vitrinAdresleri.anasayfa);
  await sayfaHazir(page);
  const baglantilar = page.locator('footer a[href^="/yasal/"]');
  const adresler = await baglantilar.evaluateAll((ogeler) =>
    ogeler.map((oge) => oge.getAttribute("href") ?? ""),
  );
  expect(adresler.length, "alt kısımda yasal bağlantı yok").toBeGreaterThan(0);
  const bilinenler = new Set(yasalMetinKodlari.map(yasalAdresi));
  for (const adres of adresler) {
    expect(bilinenler.has(adres), adres).toBe(true);
    expect((await page.request.get(adres)).status(), adres).toBe(200);
  }
});
