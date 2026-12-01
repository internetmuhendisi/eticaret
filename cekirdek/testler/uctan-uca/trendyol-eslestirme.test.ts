// Trendyol eşleştirmesi tarayıcıda (kart 0386): mağaza sahibi menüden klavyeyle Trendyol'a gelir, Durum sekmesinde
// bağlantıyı, stok ve fiyat eşitlemesini (kart 0388) ve Trendyol'un verisini görür; Kategori eşleştirme sekmesinde testin kategorisine klavyeyle Trendyol
// kategorisi arar ve seçer, özellik penceresinde zorunlu özelliğe sabit değer verir; Marka eşleştirme sekmesinde
// testin markasını eşleştirir; Ayarlar sekmesi açılır. Ekranlar ve pencereler iki renkte ve üç genişlikte taranır, yana
// kaymaz, konsolda hata yok. Testlerde arka plan süreci yoktur: Trendyol'un verisini (tazelenmiş gibi) test kendisi
// yazar, sonunda siler. Kimlikler testin kendi aralığındadır, paylaşılan veritabanında başka teste karışmaz.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { eq, inArray, sql } from "drizzle-orm";
import {
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkaEslesmeleri,
  trendyolMarkalari,
  trendyolOzellikDegerleri,
  trendyolOzellikEslesmeleri,
  trendyolOzellikleri,
} from "../../eklentiler/trendyol-baglantisi/model";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { kategoriler } from "../../moduller/kategori/model";
import { markalar } from "../../moduller/marka/model";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { trendyolAdresi } from "../../yonetim-paneli/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;

// Testin Trendyol kimlikleri: gerçek Trendyol'unkilerle çakışmayacak kadar büyük.
const ust = 9_870_001;
const yaprak = 9_870_002;
const ozellik = 9_870_003;
const deger = 9_870_004;
const trMarka = 9_870_005;
const ek = randomBytes(3).toString("hex");
const kategoriAdi = `Deneme Trendyol ${ek}`;
const markaAdi = `Deneme Ses ${ek}`;
let kategori = "";
let marka = "";

test.beforeAll(async () => {
  await vt.insert(trendyolKategorileri).values([
    {
      kimlik: ust,
      ad: `Dnm Giyim ${ek}`,
      ust_kimligi: null,
      yaprak: false,
      yol: `Dnm Giyim ${ek}`,
      arama_anahtari: `dnm giyim ${ek}`,
    },
    {
      kimlik: yaprak,
      ad: "Tişört",
      ust_kimligi: ust,
      yaprak: true,
      yol: `Dnm Giyim ${ek} › Tişört`,
      arama_anahtari: `dnm giyim ${ek} › tisort`,
      ozellik_alinma_zamani: new Date(),
    },
  ]);
  await vt.insert(trendyolOzellikleri).values({
    kategori: yaprak,
    ozellik,
    ad: "Kalıp",
    zorunlu: true,
    varyant: false,
    ozel_deger: false,
    coklu: false,
    sira: 0,
  });
  await vt.insert(trendyolOzellikDegerleri).values({
    kategori: yaprak,
    ozellik,
    deger,
    ad: "Regular",
    arama_anahtari: "regular",
  });
  await vt
    .insert(trendyolMarkalari)
    .values({ kimlik: trMarka, ad: `Dnm Marka ${ek}`, arama_anahtari: `dnm marka ${ek}` });
  const [k] = await vt
    .insert(kategoriler)
    .values({ ad: kategoriAdi, adres_adi: `deneme-trendyol-${ek}` })
    .returning({ kimlik: kategoriler.kimlik });
  const [m] = await vt
    .insert(markalar)
    .values({ ad: markaAdi, adres_adi: `deneme-ses-${ek}` })
    .returning({ kimlik: markalar.kimlik });
  kategori = k?.kimlik ?? "";
  marka = m?.kimlik ?? "";
});

test.afterAll(async () => {
  await vt
    .delete(trendyolKategoriEslesmeleri)
    .where(eq(trendyolKategoriEslesmeleri.kategori_kimligi, kategori));
  await vt
    .delete(trendyolMarkaEslesmeleri)
    .where(eq(trendyolMarkaEslesmeleri.marka_kimligi, marka));
  await vt
    .delete(trendyolOzellikEslesmeleri)
    .where(eq(trendyolOzellikEslesmeleri.kategori, yaprak));
  await vt.delete(trendyolOzellikDegerleri).where(eq(trendyolOzellikDegerleri.kategori, yaprak));
  await vt.delete(trendyolOzellikleri).where(eq(trendyolOzellikleri.kategori, yaprak));
  await vt.delete(trendyolKategorileri).where(inArray(trendyolKategorileri.kimlik, [ust, yaprak]));
  await vt.delete(trendyolMarkalari).where(eq(trendyolMarkalari.kimlik, trMarka));
  await vt
    .update(kategoriler)
    .set({ silinme_zamani: sql`now()` })
    .where(eq(kategoriler.kimlik, kategori));
  await vt.update(markalar).set({ silinme_zamani: sql`now()` }).where(eq(markalar.kimlik, marka));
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

const sekmeyeGit = async (page: Page, sekme: "durum" | "kategoriler" | "markalar" | "ayarlar") => {
  const serit = page.getByRole("navigation", { name: metin("yonetim.trendyol.sekmeler") });
  await serit.getByRole("link", { name: metin(`yonetim.trendyol.sekme.${sekme}`) }).focus();
  await page.keyboard.press("Enter");
  await expect(
    serit.getByRole("link", { name: metin(`yonetim.trendyol.sekme.${sekme}`) }),
  ).toHaveAttribute("aria-current", "page");
  await sayfaHazir(page);
};

test("Trendyol: menüden klavyeyle, durum, kategori ve özellik eşleştirme, marka eşleştirme, ayarlar; tarama", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const hatalar = konsoluDinle(page);
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());

  // Menüden klavyeyle (Satış grubunda).
  const menu = page.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
  await menu.getByRole("link", { name: metin("yonetim.sayfa.trendyol.ad"), exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${trendyolAdresi}$`));
  await sayfaHazir(page);
  await expect(
    page.getByRole("region", { name: metin("yonetim.trendyol.durum.veri") }),
  ).toBeVisible();
  // Stok ve fiyat eşitlemesinin kartı (kart 0388): taramaya girer.
  await expect(
    page.getByRole("region", { name: metin("yonetim.trendyol.esitleme.baslik") }),
  ).toBeVisible();
  await ikiRenkUcGenislik(page, "trendyol durum");

  // Kategori eşleştirme: testin kategorisi eşleşmemiş; klavyeyle Trendyol kategorisi aranır ve seçilir.
  await sekmeyeGit(page, "kategoriler");
  const satir = page.getByRole("row").filter({ hasText: kategoriAdi });
  await expect(satir).toContainText(metin("yonetim.trendyol.kategori.eslesmedi"));
  await ikiRenkUcGenislik(page, "trendyol kategoriler");
  const secDugmesi = satir.getByRole("button", {
    name: doldur(metin("yonetim.trendyol.kategori.secAdli"), { ad: kategoriAdi }),
  });
  await secDugmesi.focus();
  await page.keyboard.press("Enter");
  const pencere = page.getByRole("dialog");
  await expect(pencere).toContainText(metin("yonetim.trendyol.kategoriSec.baslik"));
  const kutu = pencere.getByRole("combobox", { name: metin("yonetim.trendyol.kategoriSec.ara") });
  await kutu.focus();
  await page.keyboard.type(`dnm giyim ${ek}`);
  await expect(pencere.getByRole("option", { name: `Dnm Giyim ${ek} › Tişört` })).toBeVisible();
  await tara(page, "kategori seç penceresi");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(kutu).toHaveValue(`Dnm Giyim ${ek} › Tişört`);
  await pencere
    .getByRole("button", { name: metin("yonetim.trendyol.kategoriSec.kaydet") })
    .press("Enter");

  // Özellik penceresi açılır: zorunlu Kalıp eşleşmemiş; sabit değer seçilir.
  const ozellikPenceresi = page.getByRole("dialog");
  await expect(ozellikPenceresi).toContainText(
    doldur(metin("yonetim.trendyol.ozellik.baslik"), { ad: kategoriAdi }),
  );
  await expect(ozellikPenceresi).toContainText(
    doldur(metin("yonetim.trendyol.ozellik.eksikUyari"), { sayi: "1" }),
  );
  await ikiRenkUcGenislik(page, "özellik penceresi");
  const karsilik = ozellikPenceresi.getByRole("combobox", {
    name: doldur(metin("yonetim.trendyol.ozellik.karsilik"), { ad: "Kalıp" }),
  });
  await karsilik.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("option", { name: metin("yonetim.trendyol.ozellik.sabit") }).focus();
  await page.keyboard.press("Enter");
  const degerKutusu = ozellikPenceresi.getByRole("combobox", {
    name: doldur(metin("yonetim.trendyol.ozellik.sabitDeger"), { ad: "Kalıp" }),
  });
  await degerKutusu.focus();
  await page.keyboard.type("reg");
  await expect(ozellikPenceresi.getByRole("option", { name: "Regular" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(ozellikPenceresi).not.toContainText(
    doldur(metin("yonetim.trendyol.ozellik.eksikUyari"), { sayi: "1" }),
  );
  await ozellikPenceresi.getByRole("button", { name: metin("ortak.islem.kaydet") }).press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(satir).toContainText(`Dnm Giyim ${ek} › Tişört`);
  await expect(satir).toContainText(metin("yonetim.trendyol.ozellikDurumu.tamam"));
  expect(
    await vt
      .select({ k: trendyolKategoriEslesmeleri.trendyol_kategori })
      .from(trendyolKategoriEslesmeleri)
      .where(eq(trendyolKategoriEslesmeleri.kategori_kimligi, kategori)),
  ).toEqual([{ k: yaprak }]);
  expect(
    await vt
      .select({ d: trendyolOzellikEslesmeleri.sabit_deger })
      .from(trendyolOzellikEslesmeleri)
      .where(eq(trendyolOzellikEslesmeleri.kategori, yaprak)),
  ).toEqual([{ d: deger }]);

  // Marka eşleştirme.
  await sekmeyeGit(page, "markalar");
  const markaSatiri = page.getByRole("row").filter({ hasText: markaAdi });
  await expect(markaSatiri).toContainText(metin("yonetim.trendyol.kategori.eslesmedi"));
  await ikiRenkUcGenislik(page, "trendyol markalar");
  await markaSatiri.getByRole("button").focus();
  await page.keyboard.press("Enter");
  const markaPenceresi = page.getByRole("dialog");
  const markaKutusu = markaPenceresi.getByRole("combobox", {
    name: metin("yonetim.trendyol.marka.ara"),
  });
  await markaKutusu.focus();
  await page.keyboard.type(`dnm marka ${ek}`);
  await expect(markaPenceresi.getByRole("option", { name: `Dnm Marka ${ek}` })).toBeVisible();
  await tara(page, "marka seç penceresi");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await markaPenceresi
    .getByRole("button", { name: metin("yonetim.trendyol.marka.kaydet"), exact: true })
    .press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(markaSatiri).toContainText(`Dnm Marka ${ek}`);

  // Ayarlar sekmesi.
  await sekmeyeGit(page, "ayarlar");
  await expect(
    page.getByRole("combobox", { name: metin("yonetim.trendyol.ayarlar.varsayilanMarka") }),
  ).toBeVisible();
  await ikiRenkUcGenislik(page, "trendyol ayarlar");
  expect(hatalar).toEqual([]);
});
