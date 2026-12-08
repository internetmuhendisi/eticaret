// Destek erişimi tarayıcıda (kart 0461, karar 0261): mağaza sahibi menüden klavyeyle Destek erişimi sayfasına gelir.
// Test destek girişini servisle ister (sahip panelinin yerine) ve anahtarı ikinci bir tarayıcıda giriş sayfasına verir:
// destek paneline girer, panelin her sayfasında şerit görünür. Mağaza sahibinin listesinde giriş nedeniyle görünür.
// Mağaza sahibi erişimi klavyeyle kapatır (onay penceresi): destek oturumu bir sonraki sayfada girişe düşer; sonra
// yeniden açar. Sayfa, şerit, liste ve onay penceresi iki renkte ve üç genişlikte taranır, yana kaymaz, konsolda hata
// yok. Paylaşılan veritabanında başka destek girişi olabilir: test kendi nedenini benzersiz metinle bulur ve sonunda
// erişimi açık bırakır.
// Destek girişi mağaza sahibinin açık penceresini kapatmaz: Ekip'te davet penceresi açıkken destek girer, davet
// gönderilince gelen yenilemede şerit çizilir; "Davet hazır" açık kalır (şerit sayfayı baştan kurmuyordu, kart 0461).
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru";
import { metin } from "../../metinler/site-metni";
import { destekErisiminiDegistir, destekGirisiHazirla } from "../../moduller/ekip/destek";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { destekErisimiAdresi, ekipAdresi, panelAdresi } from "../../yonetim-paneli/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const site = siteKlasorunuOku(resolve(process.env["SITE_KLASORU"] ?? ""));
const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;

test.afterAll(async () => {
  // Paylaşılan veritabanı: erişim açık kalır.
  await destekErisiminiDegistir(vt, site, { acik: true }, { tur: "sistem", ad: "tarayici-testi" });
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

test("destek erişimi: menüden klavyeyle, destek girişi ve şerit, klavyeyle kapatma; tarama", async ({
  page,
  browser,
}) => {
  test.setTimeout(300_000);
  const hatalar = konsoluDinle(page);
  const neden = `Tarayıcı denemesi ${randomBytes(4).toString("hex")}`;
  await destekErisiminiDegistir(vt, site, { acik: true }, { tur: "sistem", ad: "tarayici-testi" });

  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());
  const menu = page.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
  const baglanti = menu.getByRole("link", { name: metin("yonetim.sayfa.destekErisimi.ad") });
  await baglanti.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${destekErisimiAdresi}$`));
  await sayfaHazir(page);
  const anahtar = page.getByRole("switch", { name: metin("yonetim.destekErisimi.baslik") });
  await expect(anahtar).toBeChecked();
  await ikiRenkUcGenislik(page, "destek erişimi");

  // Mağaza sahibi Ekip'te bir davet yazarken destek girer.
  await page.goto(ekipAdresi);
  await sayfaHazir(page);
  await page.getByRole("button", { name: metin("yonetim.eylem.davetEt") }).click();
  const davetPenceresi = page.getByRole("dialog", { name: metin("yonetim.ekip.davet.baslik") });
  const davetli = `destek-davetli-${randomBytes(4).toString("hex")}@ornek.test`;
  await davetPenceresi
    .getByRole("textbox", { name: new RegExp(metin("yonetim.ekip.davet.eposta")) })
    .fill(davetli);

  // Destek girişi: anahtar yalnız # sonrasındadır; ikinci tarayıcı onu giriş sayfasına verir.
  const { adres } = await destekGirisiHazirla(vt, site, {
    neden,
    eposta: "altyapi-tarayici@ornek.test",
  });
  const destekBaglami = await browser.newContext();
  const destek = await destekBaglami.newPage();
  const destekHatalari = konsoluDinle(destek);
  await ayriBaglanti(destek);
  await destek.goto(`/yonetim/giris/destek${new URL(adres).hash}`);
  await expect(destek).toHaveURL(new RegExp(`${panelAdresi}$`), { timeout: 30_000 });
  await sayfaHazir(destek);
  await expect(destek.getByText(metin("yonetim.destekErisimi.serit.baslik"))).toBeVisible();
  await ikiRenkUcGenislik(destek, "destek şeridi");

  // Gönderimden sonraki yenileme şeridi getirir; "Davet hazır" açık kalır.
  await davetPenceresi.getByRole("button", { name: metin("yonetim.ekip.davet.gonder") }).click();
  const hazir = page.getByRole("dialog", { name: metin("yonetim.ekip.davet.hazirBaslik") });
  await expect(hazir).toBeVisible();
  await expect(page.getByText(metin("yonetim.destekErisimi.serit.baslik"))).toBeVisible();
  await expect(hazir).toBeVisible();
  await hazir.getByRole("button", { name: metin("yonetim.ekip.davet.tamam") }).click();

  // Mağaza sahibinin listesi: giriş nedeniyle, şerit ve "panelde" uyarısı.
  await page.goto(destekErisimiAdresi);
  await sayfaHazir(page);
  await expect(page.getByRole("row").filter({ hasText: neden })).toContainText(
    metin("yonetim.destekErisimi.suruyor"),
  );
  await expect(page.getByText(metin("yonetim.destekErisimi.oturumAcik"))).toBeVisible();
  await ikiRenkUcGenislik(page, "destek girişleri");

  // Klavyeyle kapatma: boşluk onay penceresini açar, odak Vazgeç'te; Tab ile Kapat, Enter.
  await anahtar.focus();
  await page.keyboard.press("Space");
  const onay = page.getByRole("alertdialog");
  await expect(onay).toContainText(metin("yonetim.destekErisimi.kapatSoru"));
  await expect(
    onay.getByRole("button", { name: metin("yonetim.destekErisimi.vazgec") }),
  ).toBeFocused();
  await tara(page, "kapatma onayı");
  await page.keyboard.press("Tab");
  await expect(
    onay.getByRole("button", { name: metin("yonetim.destekErisimi.kapat") }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(onay).toHaveCount(0);
  await expect(anahtar).not.toBeChecked();
  await expect(page.getByText(metin("yonetim.destekErisimi.oturumAcik"))).toHaveCount(0);

  // Destek oturumu kapandı: panelin bir sonraki sayfası girişe yönlenir.
  await destek.goto(panelAdresi);
  await expect(destek).toHaveURL(/\/yonetim\/giris/);
  await destekBaglami.close();

  // Yeniden açma onaysızdır.
  await anahtar.focus();
  await page.keyboard.press("Space");
  await expect(anahtar).toBeChecked();
  expect(hatalar).toEqual([]);
  expect(destekHatalari).toEqual([]);
});
