// Yasal metinler paneli tarayıcıda (kart 0368, karar 0217):
// - Mağaza sahibi menüden klavyeyle Yasal metinler'e gelir; liste yedi metni gösterir, iki renkte ve üç genişlikte
//   taramadan geçer, yana kaymaz.
// - İade koşullarını klavyeyle açar: bilgiler düzenleyicide kutudur; ekran iki renkte ve üç genişlikte taranır. Metnin
//   tamamı silinip yayınlanınca alanın hatası yazar ve odak metne gider (hiçbir şey yazılmaz).
// - Metnin sonuna yazı ekler, araç çubuğunun "Bilgi ekle"siyle klavyeyle telefon kutusunu koyar, not yazar, yeni
//   sürümü yayınlar: veritabanında yeni sürüm bilgi işaretiyle ve notla, vitrinin sayfasında yeni yazı.
// - Sürüm geçmişinde bir önceki sürümü "Oku" ile pencerede açar (pencere taranır), Escape ile kapatır, odak düğmeye döner.
// - Hatalı form, açık "Bilgi ekle" menüsü, sürüm geçmişi (iki renk, üç genişlik) ve şablona dönüşün onayı taranır.
// - Şablona klavyeyle döner (onay penceresiyle): son sürüm şablondur, vitrin şablonun metnini gösterir.
// - Konsolda hata yok (bilerek gönderilen boş metnin 400'ü dışında).
//
// Vitrinin yasal sayfalarını okuyan testle aynı anda çalışmasın diye düzen kilidini alır (yasal-sayfalar.test.ts da alır).
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri";
import { metin } from "../../metinler/site-metni";
import { yasalMetniSablonaDondur } from "../../moduller/yasal-metinler/panel";
import { gecerliYasalSurum, sonYasalSurum } from "../../moduller/yasal-metinler/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { yasalAdresi } from "../../vitrin/adresler";
import { yasalMetinAdresi, yasalMetinlerAdresi } from "../../yonetim-paneli/adresler";
import { duzenKilidiniAl } from "./duzen-kilidi";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const kod = "iade-kosullari";
const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;

// Metni şablona döndürür (yarıda kalan eski çalışmanın değişikliği de).
const sablonaDondur = async () => {
  const son = await gecerliYasalSurum(vt, calisanSite(), kod);
  if (son === undefined || son.kaynak === "sablon") return;
  await yasalMetniSablonaDondur(vt, calisanSite(), sistemIslemi("tarayici-testi"), {
    kod,
    gorulen: son.kimlik,
  });
};

test.afterAll(async () => {
  await sablonaDondur();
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

test("yasal metin: mağaza sahibi klavyeyle değiştirir, bilgi ekler, yayınlar, eski sürümü okur ve şablona döner", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const kilidiBirak = await duzenKilidiniAl(vt);
  const ek = randomBytes(3).toString("hex");
  const konsol = konsoluDinle(page, { haric: (ileti) => ileti.includes("status of 400") });
  try {
    await sablonaDondur();
    await ayriBaglanti(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    await paneleGir(page, yoneticiAc());

    const menu = page.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
    await menu
      .getByRole("link", { name: metin("yonetim.sayfa.yasalMetinler.ad"), exact: true })
      .focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${yasalMetinlerAdresi}$`));
    await sayfaHazir(page);
    const liste = page.getByRole("list", { name: metin("yonetim.sayfa.yasalMetinler.ad") });
    await expect(liste.getByRole("listitem")).toHaveCount(7);
    await ikiRenkUcGenislik(page, "yasal metinler listesi");

    await liste.getByRole("link", { name: metin(`vitrin.yasal.metin.${kod}`) }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${yasalMetinAdresi(kod).replace("?", "\\?")}$`));
    await sayfaHazir(page);
    const alan = page.getByRole("textbox", {
      name: metin("yonetim.yasalMetin.metin"),
      exact: true,
    });
    await expect(alan.locator("[data-bilgi]").first()).toBeVisible();
    await ikiRenkUcGenislik(page, "yasal metin ekranı");

    // Boş metin: alanın hatası ve odak; hiçbir şey yazılmaz.
    const once = await sonYasalSurum(vt, kod);
    await alan.click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Delete");
    const yayinla = page.getByRole("button", { name: metin("yonetim.yasalMetin.yayinla") });
    await yayinla.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(metin("yonetim.yasalMetin.hata.bos"))).toBeVisible();
    await expect(alan).toBeFocused();
    await ikiRenkUcGenislik(page, "hatalı yasal metin formu");
    expect((await sonYasalSurum(vt, kod))?.kimlik).toBe(once?.kimlik);
    await page.getByRole("button", { name: metin("ortak.islem.vazgec") }).click();
    await expect(alan.locator("[data-bilgi]").first()).toBeVisible();

    // Yazı ve bilgi: metnin sonuna yazılır, "Bilgi ekle" klavyeyle telefonu koyar.
    await alan.click();
    await page.keyboard.press("ControlOrMeta+End");
    await page.keyboard.type(` Deneme ${ek} için arayın: `);
    const cubuk = page.getByRole("toolbar", {
      name: new RegExp(metin("yonetim.yasalMetin.metin")),
    });
    await cubuk.getByRole("button").first().focus();
    await page.keyboard.press("End");
    await expect(
      cubuk.getByRole("button", { name: metin("yonetim.yasalMetin.bilgiEkle") }),
    ).toBeFocused();
    await page.keyboard.press("Enter");
    const secenek = page.getByRole("menuitem", { name: metin("yonetim.yasalMetin.bilgi.telefon") });
    await expect(page.getByRole("menu")).toBeVisible();
    await tara(page, "bilgi ekle menüsü");
    // Menü ok tuşlarıyla gezilir: telefona kadar inilir.
    for (let adim = 0; adim < 20; adim++) {
      if (await secenek.evaluate((o) => o === document.activeElement)) break;
      await page.keyboard.press("ArrowDown");
    }
    await expect(secenek).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(alan).toBeFocused();
    await page.keyboard.type(".");
    await page.getByRole("textbox", { name: metin("yonetim.yasalMetin.not") }).fill(`Deneme ${ek}`);
    await yayinla.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(metin("yonetim.yasalMetin.yayinlandi"))).toBeVisible();
    const yeni = await sonYasalSurum(vt, kod);
    expect(yeni).toMatchObject({
      kaynak: "magaza",
      sira: (once?.sira ?? 0) + 1,
      not: `Deneme ${ek}`,
    });
    expect(yeni?.sablon).toContain(`Deneme ${ek} için arayın: {telefon}.`);
    const vitrin = await page.context().newPage();
    await vitrin.goto(yasalAdresi(kod));
    await sayfaHazir(vitrin);
    await expect(vitrin.getByText(new RegExp(`Deneme ${ek} için arayın`))).toBeVisible();

    // Sürüm geçmişi: bir önceki sürüm pencerede okunur, Escape kapatır, odak düğmeye döner.
    await page.getByRole("link", { name: metin("yonetim.eylem.surumGecmisi") }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/surumler/);
    await sayfaHazir(page);
    await ikiRenkUcGenislik(page, "sürüm geçmişi");
    const oku = page.getByRole("button", { name: new RegExp(`Sürüm ${once?.sira} metnini oku`) });
    await oku.focus();
    await page.keyboard.press("Enter");
    const pencere = page.getByRole("dialog");
    await expect(pencere.locator('[data-slot="bicimli-metin"]')).toBeVisible();
    await expect(pencere).not.toContainText(`Deneme ${ek}`);
    await tara(page, "eski sürüm penceresi");
    await page.keyboard.press("Escape");
    await expect(oku).toBeFocused();

    // Şablona dönüş: onay penceresiyle; vitrin şablonun metnini gösterir.
    await page.goto(yasalMetinAdresi(kod));
    await sayfaHazir(page);
    await page.getByRole("button", { name: metin("yonetim.yasalMetin.sablonaDon") }).focus();
    await page.keyboard.press("Enter");
    const onay = page.getByRole("alertdialog");
    await expect(onay).toBeVisible();
    await tara(page, "şablona dönüş onayı");
    await onay.getByRole("button", { name: metin("yonetim.yasalMetin.sablonaDon") }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(metin("yonetim.yasalMetin.sablonaDonuldu"))).toBeVisible();
    expect((await sonYasalSurum(vt, kod))?.kaynak).toBe("sablon");
    await vitrin.reload();
    await sayfaHazir(vitrin);
    await expect(vitrin.getByText(new RegExp(`Deneme ${ek}`))).toHaveCount(0);
    expect(konsol).toEqual([]);
  } finally {
    await kilidiBirak();
  }
});
