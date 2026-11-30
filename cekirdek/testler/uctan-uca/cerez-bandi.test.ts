// Ölçüm kodları ve çerez bandı gerçek tarayıcıda (kart 0370, karar 0215, karar 0219). Bant ölçüm kodu girilince
// bütün vitrinde görünür: test vergi testinden sonra kendi aşamasında çalışır (playwright.config.ts, cerez-bandi) ve
// sonunda mağazanın ölçüm kodlarını eski hâline döndürür. Ölçüm araçlarının adreslerine giden istekler sahte boş
// yanıtla karşılanır ve sayılır.
// - Panel: mağaza sahibi "Çerezler ve ölçüm"e menüden klavyeyle gelir; kalıba uymayan kimlik alanın altında hata ve
//   odak alır; geçerli kimlikler kaydedilir. Ekran ve hatalı form iki renkte ve üç genişlikte taramadan geçer.
// - Kod yokken vitrinde bant yoktur, araç adresine istek gitmez.
// - Kod varken ilk ziyarette bant görünür, izin verilmeden araç adresine hiç istek gitmez; bant iki renkte ve üç
//   genişlikte taramadan geçer, sayfayı yana kaydırmaz, sayfanın sonunda alt kısmın içeriğini örtmez.
// - "Reddet" klavyeyle: bant kalkar, odak alt kısımdaki "Çerez tercihleri"ne geçer; sonraki sayfada bant ve istek yok.
// - "Çerez tercihleri" ayarlar penceresini açar (taranır); yalnız ölçüme izin: Google Analytics'e istek gider, Meta'ya
//   gitmez; sonraki sayfada da. İzin geri alınınca sonraki sayfada istek yok.
// - Seçim politikanın başka bir sürümüne aitse bant yeniden çıkar.
import { existsSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { cerezTercihi, olcumAraclari } from "../../kayitlar/cerezler";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri";
import { metin } from "../../metinler/site-metni";
import { siteninServisi } from "../../moduller/magaza-ayarlari/servis";
import { gecerliYasalSurum } from "../../moduller/yasal-metinler/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri, vitrinAdresleri } from "../../vitrin/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const yapan = sistemIslemi("uctan-uca-cerez");
const ayarlar = () => siteninServisi(calisanSite());
const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;
const ga = "G-TEST0370AB";
const meta = "123456789012345";
const temizlik: (() => Promise<unknown>)[] = [];

test.afterAll(async () => {
  for (const is of temizlik.reverse()) await is();
  await vt.$client.end();
});

const ikiRenkUcGenislik = async (page: Page, ne: string) => {
  for (const renk of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: renk });
    for (const boyut of genislikler) {
      await page.setViewportSize(boyut);
      await tara(page, `${ne} ${renk} ${boyut.width}`);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        `${ne} ${renk} ${boyut.width} yana kaymaz`,
      ).toBe(true);
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.setViewportSize({ width: 1280, height: 900 });
};

// Ziyaretçinin sayfası: araçların adreslerine giden istekler boş yanıtla karşılanır ve araca göre sayılır.
const ziyaretci = async (browser: Browser) => {
  const baglam = await browser.newContext();
  const page = await baglam.newPage();
  // Bant tembel yüklenir (React lazy): sunucunun çizdiğiyle uyuşmazlık uyarısı da hata sayılır.
  const hatalar = konsoluDinle(page, { haric: (m) => m.includes("401") });
  const istekler = { "google-analytics": 0, "meta-piksel": 0 };
  for (const arac of ["google-analytics", "meta-piksel"] as const) {
    for (const adres of olcumAraclari[arac].adresler) {
      await page.route(`${adres}**`, async (yol) => {
        istekler[arac] += 1;
        await yol.fulfill({ status: 200, contentType: "text/javascript", body: "" });
      });
    }
  }
  const sifirla = () => {
    istekler["google-analytics"] = 0;
    istekler["meta-piksel"] = 0;
  };
  const ac = async (adres: string) => {
    await page.goto(adres);
    await sayfaHazir(page);
  };
  return { baglam, page, istekler, sifirla, ac, hatalar };
};

const bant = (page: Page) => page.getByRole("region", { name: metin("cerez.baslik") });

test("ölçüm kodları ve çerez bandı: izin verilmeden ölçüm aracına istek gitmez (kart 0370)", async ({
  page,
  browser,
}) => {
  test.setTimeout(240_000);
  const hatalar = konsoluDinle(page, {
    // Kalıba uymayan kimlik bilerek gönderilir: uç 400 döner.
    haric: (m) => m.includes("401") || m.includes("status of 400"),
  });
  const ilk = (await ayarlar().oku(vt)).olcumKodlari;
  temizlik.push(() => ayarlar().degistir(vt, yapan, { olcumKodlari: ilk }));
  await ayarlar().degistir(vt, yapan, { olcumKodlari: {} });

  // Kod yokken vitrinde bant yok, istek yok.
  const z = await ziyaretci(browser);
  temizlik.push(() => z.baglam.close());
  await z.ac(vitrinAdresleri.anasayfa);
  await expect(bant(z.page)).toHaveCount(0);
  expect(z.istekler).toEqual({ "google-analytics": 0, "meta-piksel": 0 });

  // Panel: menüden klavyeyle, hatalı kimlikte alanın hatası ve odak, sonra kayıt.
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());
  const menu = page
    .getByRole("navigation", { name: metin("yonetim.cerceve.menu") })
    .getByRole("link", { name: metin("yonetim.sayfa.cerezler.ad") });
  await menu.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/yonetim\/cerezler$/);
  await sayfaHazir(page);
  await expect(page.getByText(metin("yonetim.cerezler.bant.gorunmuyor"))).toBeVisible();
  await ikiRenkUcGenislik(page, "çerezler ekranı");
  const gaAlani = page.getByLabel(metin("yonetim.cerezler.googleAnalytics"));
  await gaAlani.fill("G-12");
  await gaAlani.press("Enter");
  await expect(gaAlani).toHaveAttribute("aria-invalid", "true");
  await expect(gaAlani).toBeFocused();
  await expect(page.getByText(metin("yonetim.cerezler.hata.googleAnalytics"))).toBeVisible();
  await ikiRenkUcGenislik(page, "çerezler hatalı form");
  await gaAlani.fill(ga.toLowerCase());
  await page.getByLabel(metin("yonetim.cerezler.metaPiksel")).fill(meta);
  await gaAlani.press("Enter");
  await expect(page.getByText(metin("yonetim.cerezler.bant.gorunuyor"))).toBeVisible();
  expect((await ayarlar().oku(vt)).olcumKodlari).toEqual({ googleAnalytics: ga, metaPiksel: meta });
  // Çerez politikası ölçüm bölümünü taşımıyorsa ekran söyler ve yasal metnin ekranına götürür.
  const politika = await gecerliYasalSurum(vt, calisanSite(), "cerez-politikasi");
  const politikaGit = page.getByRole("link", { name: metin("yonetim.cerezler.politikayaGit") });
  if (politika?.sablon.includes("{olcumAraclari}") === true)
    await expect(politikaGit).toHaveCount(0);
  else {
    await expect(page.getByText(metin("yonetim.cerezler.politikaEski"))).toBeVisible();
    await expect(politikaGit).toHaveAttribute(
      "href",
      /\/yonetim\/yasal-metinler\/metin\?kod=cerez-politikasi$/,
    );
  }

  // İlk ziyaret: bant var, izin yokken istek yok; bant taranır, sayfayı kaydırmaz.
  z.sifirla();
  await z.ac(vitrinAdresleri.anasayfa);
  await expect(bant(z.page)).toBeVisible();
  await ikiRenkUcGenislik(z.page, "çerez bandı");
  expect(z.istekler).toEqual({ "google-analytics": 0, "meta-piksel": 0 });
  // Bant alt kısmın içeriğini örtmez: sayfanın sonunda "Çerez tercihleri"nin ortası bandın değil kendisinindir.
  for (const boyut of genislikler) {
    await z.page.setViewportSize(boyut);
    await z.page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const ustteki = await z.page
      .getByRole("button", { name: metin("cerez.tercihler") })
      .evaluate((dugme) => {
        const { x, y, width, height } = dugme.getBoundingClientRect();
        return document.elementFromPoint(x + width / 2, y + height / 2) === dugme;
      });
    expect(ustteki, `${boyut.width}: bant alt kısmı örtmez`).toBe(true);
  }
  await z.page.setViewportSize({ width: 1280, height: 900 });

  // Reddet klavyeyle: bant kalkar, odak "Çerez tercihleri"nde; sonraki sayfada bant ve istek yok.
  const reddet = bant(z.page).getByRole("button", { name: metin("cerez.reddet") });
  await reddet.focus();
  await z.page.keyboard.press("Enter");
  await expect(bant(z.page)).toHaveCount(0);
  const tercihler = z.page.getByRole("button", { name: metin("cerez.tercihler") });
  await expect(tercihler).toBeFocused();
  await z.ac(vitrinAdresleri.arama);
  await expect(bant(z.page)).toHaveCount(0);
  expect(z.istekler).toEqual({ "google-analytics": 0, "meta-piksel": 0 });

  // Çerez tercihleri: yalnız ölçüme izin; Google Analytics'e istek gider, Meta'ya gitmez.
  await tercihler.focus();
  await z.page.keyboard.press("Enter");
  const pencere = z.page.getByRole("dialog", { name: metin("cerez.ayarlarBasligi") });
  await expect(pencere).toBeVisible();
  await ikiRenkUcGenislik(z.page, "çerez ayarları");
  const olcum = pencere.getByRole("switch", { name: metin("cerez.grup.olcum") });
  await olcum.focus();
  await z.page.keyboard.press("Space");
  await expect(olcum).toHaveAttribute("aria-checked", "true");
  await pencere.getByRole("button", { name: metin("cerez.kaydet") }).focus();
  await z.page.keyboard.press("Enter");
  await expect(pencere).toBeHidden();
  await expect(tercihler).toBeFocused();
  await expect.poll(() => z.istekler["google-analytics"]).toBeGreaterThan(0);
  expect(z.istekler["meta-piksel"]).toBe(0);
  z.sifirla();
  await z.ac(kayitAdresleri.kategori("yok-boyle-bir-kategori"));
  await expect.poll(() => z.istekler["google-analytics"]).toBeGreaterThan(0);
  expect(z.istekler["meta-piksel"]).toBe(0);

  // İzin geri alınır: sonraki sayfada istek yok.
  await tercihler.focus();
  await z.page.keyboard.press("Enter");
  await expect(pencere).toBeVisible();
  await olcum.focus();
  await z.page.keyboard.press("Space");
  await expect(olcum).toHaveAttribute("aria-checked", "false");
  await pencere.getByRole("button", { name: metin("cerez.kaydet") }).click();
  await expect(pencere).toBeHidden();
  z.sifirla();
  await z.ac(vitrinAdresleri.anasayfa);
  await expect(bant(z.page)).toHaveCount(0);
  expect(z.istekler).toEqual({ "google-analytics": 0, "meta-piksel": 0 });

  // Seçim politikanın başka bir sürümüne aitse bant yeniden çıkar.
  const surum = (await gecerliYasalSurum(vt, calisanSite(), "cerez-politikasi"))?.sira ?? 0;
  await z.baglam.addCookies([
    {
      name: cerezTercihi.ad,
      value: `${cerezTercihi.bicim}.${surum + 1}.11`,
      url: "http://localhost:3000",
    },
  ]);
  await z.ac(vitrinAdresleri.anasayfa);
  await expect(bant(z.page)).toBeVisible();
  expect(z.istekler).toEqual({ "google-analytics": 0, "meta-piksel": 0 });
  expect(hatalar).toEqual([]);
  // Bulunamadı sayfası bilerek açıldı (404).
  expect(z.hatalar.filter((m) => !m.includes("404"))).toEqual([]);
});
