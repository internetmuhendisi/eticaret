// Yönlendirmeler tarayıcıda (kart 0472, karar 0269):
// - Mağaza sahibi menüden klavyeyle Yönlendirmeler'e gelir; liste iki renkte ve üç genişlikte taramadan geçer.
// - "Yönlendirme ekle": bugün açılan ürünün adresi eski adres olarak reddedilir, hata ürünün adıyla alanın altında
//   ve odak alandadır (hatalı pencere taranır). Eski adres ve kategori klavyeyle seçilip kaydedilir; satır listede
//   "Elle" ile görünür.
// - Vitrinde eski adres (büyük harfle, sorguyla) kategorinin sayfasına sorgusuyla yönlenir.
// - Satır onay penceresiyle kaldırılır (önce Vazgeç); eski adres artık yönlenmez.
// - Kaldırılan ürünün adresi 410 ile "artık satılmıyor" der, kategorisine bağlantı verir, arama motorlarına kapalıdır;
//   sayfa iki renkte ve üç genişlikte taramadan geçer.
// - Konsolda hata yok (bilerek gönderilen hatalı formun 409'u ve 410 dışında).
//
// Testin kayıtları "<ek>" taşır; sonunda kaldırılır.
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { like, sql } from "drizzle-orm";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { yonlendirmeler } from "../../moduller/gorunurluk/model";
import { kategoriEkle, kategoriSil } from "../../moduller/kategori/servis";
import { calisanSiteninUrunServisi } from "../../moduller/urun/servis";
import { baglan, type Veritabani, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri } from "../../vitrin/adresler";
import { yonlendirmelerAdresi } from "../../yonetim-paneli/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const yapan = sistemIslemi("tarayici-testi");
const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;
const ek = randomBytes(3).toString("hex");
const kategoriAdi = `Yönlendirme ${ek}`;
const kategoriAdresi = `yonlendirme-${ek}`;
const acikUrun = `acik-urun-${ek}`;
const kaldirilan = `kaldirilan-urun-${ek}`;
const kaynak = `/eski-site-${ek}/termos.html`;
let vt: Veritabani;
const temizlik: (() => Promise<unknown>)[] = [];

test.beforeAll(async () => {
  vt = baglan(veritabaniAdresi());
  const servis = calisanSiteninUrunServisi();
  const kategori = await kategoriEkle(vt, yapan, { ad: kategoriAdi, adresAdi: kategoriAdresi });
  temizlik.push(() => kategoriSil(vt, yapan, kategori));
  const acik = await servis.urunEkle(vt, yapan, {
    ad: `Açık ürün ${ek}`,
    adresAdi: acikUrun,
    vergiSinifi: null,
    durum: "yayinda",
    kategoriler: [kategori],
  });
  temizlik.push(() => servis.urunSil(vt, yapan, acik));
  const silinen = await servis.urunEkle(vt, yapan, {
    ad: `Eski ürün ${ek}`,
    adresAdi: kaldirilan,
    vergiSinifi: null,
    durum: "yayinda",
    kategoriler: [kategori],
  });
  await vt.execute(
    sql`update urunler set ilk_yayin_zamani = now() - interval '1 day' where kimlik = ${silinen}`,
  );
  await servis.urunSil(vt, yapan, silinen);
  temizlik.push(() => vt.delete(yonlendirmeler).where(like(yonlendirmeler.kaynak_yolu, `%${ek}%`)));
});
test.afterAll(async () => {
  for (const adim of temizlik.reverse()) await adim().catch(() => undefined);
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

test("yönlendirmeler: mağaza sahibi klavyeyle ekler, vitrinde yönlenir, kaldırır; tarama", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const konsol = konsoluDinle(page, {
    haric: (ileti) => ileti.includes("status of 409") || ileti.includes("401"),
  });
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());

  const menu = page.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
  await menu
    .getByRole("link", { name: metin("yonetim.sayfa.yonlendirmeler.ad"), exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${yonlendirmelerAdresi}$`));
  await sayfaHazir(page);
  await ikiRenkUcGenislik(page, "yönlendirmeler");

  const ekle = page.getByRole("button", { name: metin("yonetim.eylem.yonlendirmeEkle") }).first();
  await ekle.focus();
  await page.keyboard.press("Enter");
  const pencere = page.getByRole("dialog", { name: metin("yonetim.yonlendirme.form.yeni") });
  await expect(pencere).toBeVisible();
  const kaynakAlani = pencere.getByRole("textbox", {
    name: new RegExp(`^${metin("yonetim.yonlendirme.form.kaynak")}`),
  });
  await kaynakAlani.focus();
  await page.keyboard.type(kayitAdresleri.urun(acikUrun));
  // Hedef: kategori, klavyeyle seçilir.
  await pencere.getByRole("radio", { name: metin("yonetim.yonlendirme.tur.kategori") }).focus();
  await page.keyboard.press("Space");
  const arama = pencere.getByRole("combobox", { name: metin("yonetim.yonlendirme.tur.kategori") });
  await arama.focus();
  await page.keyboard.type(ek);
  await expect(pencere.getByRole("option").first()).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(arama).toHaveValue(new RegExp(kategoriAdi));
  const kaydet = pencere.getByRole("button", { name: metin("ortak.islem.kaydet"), exact: true });
  await kaydet.focus();
  await page.keyboard.press("Enter");
  await expect(kaynakAlani).toBeFocused();
  await expect(kaynakAlani).toHaveAttribute("aria-invalid", "true");
  await expect(kaynakAlani).toHaveAccessibleDescription(
    new RegExp(
      doldur(metin("yonetim.yonlendirme.hata.kaynak-kayit.urun"), {
        ad: `Açık ürün ${ek}`,
      }).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    ),
  );
  await ikiRenkUcGenislik(page, "hatalı yönlendirme penceresi");

  await kaynakAlani.focus();
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type(kaynak);
  await kaydet.focus();
  await page.keyboard.press("Enter");
  await expect(pencere).toBeHidden();
  const satir = page.getByRole("row", { name: new RegExp(kaynak.replace(/[.]/g, "\\.")) });
  await expect(satir).toBeVisible();
  await expect(satir).toContainText(metin("yonetim.yonlendirme.nasil.elle"));
  await expect(satir).toContainText(kategoriAdi);

  // Vitrinde: eski adres büyük harfle ve sorguyla kategoriye yönlenir.
  const vitrin = await page.context().newPage();
  await vitrin.goto(`${kaynak.toUpperCase()}?utm=1`);
  await expect(vitrin).toHaveURL(new RegExp(`${kayitAdresleri.kategori(kategoriAdresi)}\\?utm=1$`));

  // Kaldırma: önce Vazgeç, sonra Kaldır.
  const kaldir = satir.getByRole("button", {
    name: doldur(metin("yonetim.yonlendirme.sil"), { kaynak }),
  });
  await kaldir.focus();
  await page.keyboard.press("Enter");
  const onay = page.getByRole("alertdialog", { name: metin("yonetim.yonlendirme.silOnay.baslik") });
  await expect(onay).toBeVisible();
  await tara(page, "kaldırma onayı");
  await page.keyboard.press("Escape");
  await expect(onay).toBeHidden();
  await expect(satir).toBeVisible();
  await kaldir.focus();
  await page.keyboard.press("Enter");
  await onay.getByRole("button", { name: metin("yonetim.yonlendirme.silOnay.onay") }).click();
  await expect(satir).toBeHidden();
  await expect(
    page.getByRole("button", { name: metin("yonetim.eylem.yonlendirmeEkle") }).first(),
  ).toBeFocused();
  const yanit = await vitrin.goto(kaynak);
  expect(yanit?.status()).toBe(404);
  await vitrin.close();
  expect(konsol).toEqual([]);
});

test("kaldırılan ürün: 410, artık satılmıyor, kategorisi ve noindex; tarama", async ({ page }) => {
  test.setTimeout(240_000);
  const konsol = konsoluDinle(page, { haric: (ileti) => ileti.includes("410") });
  const yanit = await page.goto(kayitAdresleri.urun(kaldirilan));
  expect(yanit?.status()).toBe(410);
  await sayfaHazir(page);
  await expect(
    page.getByRole("heading", { level: 1, name: metin("vitrin.kaldirilanUrun.ust") }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", {
      name: doldur(metin("vitrin.kaldirilanUrun.kategori"), { kategori: kategoriAdi }),
    }),
  ).toHaveAttribute("href", kayitAdresleri.kategori(kategoriAdresi));
  await expect(page.locator('meta[name="robots"]')).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page).toHaveTitle(
    new RegExp(doldur(metin("vitrin.kaldirilanUrun.baslik"), { ad: `Eski ürün ${ek}` })),
  );
  await ikiRenkUcGenislik(page, "kaldırılan ürün");
  // Büyük harfli adres de aynı sayfayı açar (ara katman ve sayfa küçük harfle eşleştirir).
  expect((await page.goto(kayitAdresleri.urun(kaldirilan.toUpperCase())))?.status()).toBe(410);
  await sayfaHazir(page);
  await expect(
    page.getByRole("heading", { level: 1, name: metin("vitrin.kaldirilanUrun.ust") }),
  ).toBeVisible();
  expect(konsol).toEqual([]);
});
