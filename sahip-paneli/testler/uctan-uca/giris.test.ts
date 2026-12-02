// Sahip panelinin girişi tarayıcıda (kart 0398, karar 0237): girişsiz panel girişe yönlenir; giriş, kurulum ve panel
// iki renkte ve üç genişlikte taramadan geçer, yana kaymaz, konsolda hata yoktur; altyapı sahibi şifre ve kurulumla
// girer, çıkar; yalnız şifreyle panele geçemez, kodla girer. Hesap hazırlıkta açılır (hazirlik.ts); sahip panelinde tek
// hesap olduğu için testler sırayla aynı hesabı kullanır.
import { expect, type Page, test } from "@playwright/test";
import { kodAdimi, zamanliKod } from "../../../cekirdek/moduller/oturum/iki-asama";
import { konsoluDinle } from "../../../cekirdek/testler/uctan-uca/konsol";
import { sayfaHazir } from "../../../cekirdek/testler/uctan-uca/sayfa-hazir";
import { tara } from "../../../cekirdek/testler/uctan-uca/tarama";
import { metin } from "../../metin";

test.describe.configure({ mode: "serial" });

const eposta = process.env["SAHIP_TARAYICI_EPOSTA"] ?? "";
const sifre = process.env["SAHIP_TARAYICI_HESAP_SIFRESI"] ?? "";
const genislikler = [
  ["telefon", 390],
  ["tablet", 768],
  ["masaustu", 1280],
] as const;
const renkler = ["light", "dark"] as const;
let gizli = "";
let kullanilanAdim = 0;

const yanaKaymaz = async (page: Page, ne: string) => {
  const { kaydirma, genislik } = await page.evaluate(() => ({
    kaydirma: document.documentElement.scrollWidth,
    genislik: document.documentElement.clientWidth,
  }));
  expect(kaydirma, `${ne} yana kaymaz`).toBeLessThanOrEqual(genislik);
};

const sifreyleGir = async (page: Page) => {
  await page.goto("/giris");
  await sayfaHazir(page);
  await page.getByLabel(metin("yonetim.giris.eposta")).fill(eposta);
  await page.getByLabel(metin("yonetim.giris.sifre")).fill(sifre);
  await page.getByRole("button", { name: metin("yonetim.giris.gonder") }).click();
};

test("girişsiz panel giriş sayfasına yönlenir, sayfalar arama motorlarına kapalıdır", async ({
  page,
}) => {
  const yanit = await page.goto("/");
  await expect(page).toHaveURL(/\/giris$/);
  expect(yanit?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  const robots = await page.request.get("/robots.txt", { maxRedirects: 0 });
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toBe("User-agent: *\nDisallow: /\n");
  // Kayıt ve şifremi unuttum yoktur.
  await expect(page.getByRole("link")).toHaveCount(0);
});

for (const renk of renkler) {
  for (const [ad, en] of genislikler) {
    test(`giriş sayfası ${ad} genişliğinde ve ${renk === "light" ? "açık" : "koyu"} temada`, async ({
      page,
    }) => {
      const hatalar = konsoluDinle(page);
      await page.emulateMedia({ colorScheme: renk });
      await page.setViewportSize({ width: en, height: 900 });
      await page.goto("/giris");
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(metin("sahip.ad"));
      await tara(page, `giriş ${ad} ${renk}`);
      await yanaKaymaz(page, `giriş ${ad} ${renk}`);
      expect(hatalar).toEqual([]);
    });
  }
}

test("altyapı sahibi şifre ve kurulumla girer; panel taranır; çıkınca panele giremez", async ({
  page,
}) => {
  const hatalar = konsoluDinle(page);
  await sifreyleGir(page);
  await expect(page).toHaveURL(/\/giris\/kurulum/);
  await sayfaHazir(page);
  await tara(page, "kurulum");
  gizli =
    (
      await page
        .getByText(metin("yonetim.kurulum.metinAnahtar"), { exact: true })
        .locator("+ p")
        .textContent()
    )?.trim() ?? "";
  kullanilanAdim = kodAdimi();
  await page.getByLabel(metin("yonetim.kurulum.alan")).fill(zamanliKod(gizli, kullanilanAdim));
  await page.getByRole("button", { name: metin("yonetim.kurulum.gonder") }).click();
  await page.getByRole("button", { name: metin("yonetim.kurulum.devam") }).click();
  await expect(page).toHaveURL(/\/$/);
  await sayfaHazir(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(metin("sahip.siteler.baslik"));
  // Mağaza paneline götüren "Vitrine git" sahip panelinde yoktur.
  await expect(
    page.getByRole("link", { name: new RegExp(metin("yonetim.eylem.vitrineGit")) }),
  ).toHaveCount(0);

  for (const renk of renkler) {
    for (const [ad, en] of genislikler) {
      await page.emulateMedia({ colorScheme: renk });
      await page.setViewportSize({ width: en, height: 900 });
      await tara(page, `panel ${ad} ${renk}`);
      await yanaKaymaz(page, `panel ${ad} ${renk}`);
    }
  }

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: metin("yonetim.cikis.dugme") }).click();
  await expect(page).toHaveURL(/\/giris$/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/giris$/);
  expect(hatalar).toEqual([]);
});

test("yalnız şifreyle panele geçilmez; kodla girilir", async ({ page }) => {
  await sifreyleGir(page);
  await expect(page).toHaveURL(/\/giris\/kod/);
  await page.goto("/");
  await expect(page).toHaveURL(/\/giris\/kod/);
  await sayfaHazir(page);
  await tara(page, "kod");
  // Kurulumda kullanılan kod ikinci kez geçmez: bir sonraki adımın kodu girilir.
  await page.getByLabel(metin("yonetim.kod.alan")).fill(zamanliKod(gizli, kullanilanAdim + 1));
  await page.getByRole("button", { name: metin("yonetim.kod.gonder") }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(metin("sahip.siteler.baslik"));
});
