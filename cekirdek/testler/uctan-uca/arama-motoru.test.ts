// Panelin "Arama motoru" bölümü gerçek tarayıcıda ve gerçek veritabanıyla (kart 0470, karar 0266). Mağaza sahibi
// ürün ekranında arama başlığını yalnız klavyeyle yazar: 60 harften sonra sayaç uyarır, önizleme yazdıkça değişir;
// 120 harfi aşan başlıkla kaydedince hata alanın altında ve odak alanda; geçerli başlık ve açıklamayla kaydeder,
// vitrinde ürünün sekme başlığı ve açıklaması onlardır. Kategori penceresinde de klavyeyle yazar, Enter kaydeder,
// vitrinde kategorinin sekme başlığı odur. Bölüm ve pencere iki renkte ve üç genişlikte taramadan geçer, yana
// kaymaz, konsolda hata yoktur.
//
// Ürünler ve kategoriler sitenin paylaşılan verisidir: test kendi kayıtlarını ("Deneme <6 onaltılık> …") açar ve
// sonunda siler.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { kategoriEkle, kategoriSil, kategoriyiOku } from "../../moduller/kategori/servis";
import { calisanSiteninUrunServisi } from "../../moduller/urun/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri } from "../../vitrin/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, type DenemeYoneticisi, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const yapan = { tur: "yonetici", kimlik: randomUUID() } as const;

const genislikler = [
  { ad: "telefon", width: 375, height: 800 },
  { ad: "tablet", width: 768, height: 1000 },
  { ad: "masaüstü", width: 1280, height: 900 },
] as const;

let yonetici: DenemeYoneticisi;
test.beforeEach(({ page }) => {
  yonetici = yoneticiAc();
  return ayriBaglanti(page);
});
test.afterAll(async () => {
  await vt.$client.end();
});

const yanaKayma = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// Hatalı formun yanıtı (doğrulama, 400) tarayıcının konsoluna yazılır; beklenen hatadır. Ortak yerel veritabanında
// kategori görsellerinin dosyaları olmayabilir (panel önizlemesi 404, kategoriler-ve-ozellikler.test.ts ile aynı).
const beklenenHata = (ileti: string) =>
  ileti.includes("status of 400") || ileti.includes("status of 404");

const baslikAlani = (kap: Page | ReturnType<Page["getByRole"]>) =>
  kap.getByRole("textbox", { name: new RegExp(`^${metin("yonetim.aramaMotoru.aramaBasligi")}`) });
const aciklamaAlani = (kap: Page | ReturnType<Page["getByRole"]>) =>
  kap.getByRole("textbox", {
    name: new RegExp(`^${metin("yonetim.aramaMotoru.aramaAciklamasi")}`),
  });
const aciklamaMetni = (page: Page) =>
  page.evaluate(() => document.querySelector('meta[name="description"]')?.getAttribute("content"));

const urunAc = async (ek: string) => {
  const servis = calisanSiteninUrunServisi();
  const kimlik = await servis.urunEkle(vt, yapan, {
    ad: `Deneme ${ek} Matara`,
    adresAdi: `deneme-${ek}-matara`,
    vergiSinifi: null,
    durum: "yayinda",
  });
  return {
    kimlik,
    sil: () => servis.urunSil(vt, yapan, kimlik).catch(() => undefined),
  };
};

test("mağaza sahibi ürünün arama başlığını ve açıklamasını klavyeyle yazar, vitrinde görür", async ({
  page,
}) => {
  const ek = randomBytes(3).toString("hex");
  const urun = await urunAc(ek);
  const konsol = konsoluDinle(page, { haric: beklenenHata });
  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await paneleGir(page, yonetici);
    await page.goto(`/yonetim/urunler/urun?kimlik=${urun.kimlik}`);
    await sayfaHazir(page);
    const bolum = page.getByRole("region", { name: metin("yonetim.aramaMotoru.baslik") });
    const baslik = baslikAlani(bolum);
    const sayacKimligi = (await baslik.getAttribute("aria-describedby"))?.split(" ")[0] ?? "";
    const sayac = page.locator(`[id="${sayacKimligi}"]`);
    // Sayaç arama sonucunda görüneni sayar: boşken "<ad> | <mağaza>".
    const ilkBaslik =
      (await bolum.getByRole("figure").locator(".text-baslik-4").textContent()) ?? "";
    await expect(sayac).toContainText(`${Array.from(ilkBaslik).length} / 60`);

    // 61 harf: uyarı yazar, kayıt durmaz.
    await baslik.focus();
    await page.keyboard.type("u".repeat(61));
    await expect(baslik).toBeFocused();
    await expect(baslik).toHaveValue("u".repeat(61));
    const magazaEki = ilkBaslik.slice(ilkBaslik.lastIndexOf(" | "));
    await expect(sayac).toContainText(`${61 + Array.from(magazaEki).length} / 60`);
    await expect(sayac).toContainText(
      doldur(metin("yonetim.aramaMotoru.uzun"), { uyari: "60", sinir: "120" }),
    );

    // 121 harf: kayıtta alanın hatası, odak alanda.
    await page.keyboard.type("u".repeat(60));
    await expect(sayac).toContainText(
      doldur(metin("yonetim.aramaMotoru.sinirAsildi"), { sinir: "120" }),
    );
    await page.keyboard.press("Enter");
    await expect(baslik).toHaveAttribute("aria-invalid", "true");
    await expect(baslik).toBeFocused();

    // Geçerli başlık ve açıklama: önizleme yazdıkça değişir.
    await page.keyboard.press("ControlOrMeta+A");
    const yeniBaslik = `Deneme ${ek} Alüminyum matara 1 l`;
    await page.keyboard.type(yeniBaslik);
    await page.keyboard.press("Tab");
    await expect(aciklamaAlani(bolum)).toBeFocused();
    const yeniAciklama = "Çift cidarlı paslanmaz çelik, sızdırmaz kapak.";
    await page.keyboard.type(yeniAciklama);
    await expect(bolum.getByRole("figure").getByText(yeniAciklama)).toBeVisible();
    await expect(bolum.getByRole("figure")).toContainText(yeniBaslik);
    await baslik.focus();
    await page.keyboard.press("Enter");
    await expect(baslik).not.toHaveAttribute("aria-invalid");
    await expect
      .poll(async () => (await calisanSiteninUrunServisi().urunuOku(vt, urun.kimlik))?.aramaBasligi)
      .toBe(yeniBaslik);

    // Vitrin: sekme başlığı ve açıklama mağaza sahibinin yazdığıdır.
    await page.goto(kayitAdresleri.urun(`deneme-${ek}-matara`));
    await sayfaHazir(page);
    await expect(page).toHaveTitle(new RegExp(`^${yeniBaslik} \\| `));
    expect(await aciklamaMetni(page)).toBe(yeniAciklama);
    expect(konsol).toEqual([]);
  } finally {
    await urun.sil();
  }
});

test("mağaza sahibi kategori penceresinde arama başlığını klavyeyle yazar, vitrinde görür", async ({
  page,
}) => {
  const ek = randomBytes(3).toString("hex");
  const ad = `Deneme ${ek} Kupalar`;
  const kategori = await kategoriEkle(vt, yapan, { ad, adresAdi: `deneme-${ek}-kupalar` });
  const konsol = konsoluDinle(page, { haric: beklenenHata });
  try {
    await page.setViewportSize({ width: 1280, height: 900 });
    await paneleGir(page, yonetici);
    await page.goto("/yonetim/kategoriler");
    await sayfaHazir(page);
    await page
      .getByRole("button", { name: doldur(metin("yonetim.kategori.duzenle"), { ad }) })
      .focus();
    await page.keyboard.press("Enter");
    const form = page.getByRole("dialog", { name: metin("yonetim.kategori.form.duzenle") });
    await expect(form).toBeVisible();
    await baslikAlani(form).focus();
    const yeniBaslik = `Deneme ${ek} Seramik kupalar`;
    await page.keyboard.type(yeniBaslik);
    await expect(form.getByRole("figure")).toContainText(yeniBaslik);
    await page.keyboard.press("Enter");
    await expect(form).toHaveCount(0);
    await expect
      .poll(async () => (await kategoriyiOku(kategori, vt))?.aramaBasligi)
      .toBe(yeniBaslik);
    await page.goto(kayitAdresleri.kategori(`deneme-${ek}-kupalar`));
    await sayfaHazir(page);
    await expect(page).toHaveTitle(new RegExp(`^${yeniBaslik} \\| `));
    expect(konsol).toEqual([]);
  } finally {
    await kategoriSil(vt, yapan, kategori).catch(() => undefined);
  }
});

for (const renk of ["light", "dark"] as const) {
  for (const { ad, width, height } of genislikler) {
    test(`${renk} ${ad}: arama motoru bölümü ve kategori penceresi taramadan geçer, yana kaymaz`, async ({
      page,
    }) => {
      const ek = randomBytes(3).toString("hex");
      const urun = await urunAc(ek);
      const kategoriAdi = `Deneme ${ek} Tarama`;
      const kategori = await kategoriEkle(vt, yapan, { ad: kategoriAdi });
      const konsol = konsoluDinle(page, { haric: beklenenHata });
      try {
        await page.emulateMedia({ colorScheme: renk });
        await page.setViewportSize({ width, height });
        await paneleGir(page, yonetici);
        await page.goto(`/yonetim/urunler/urun?kimlik=${urun.kimlik}`);
        await sayfaHazir(page);
        const bolum = page.getByRole("region", { name: metin("yonetim.aramaMotoru.baslik") });
        await baslikAlani(bolum).fill("u".repeat(70));
        await tara(page, `${renk} ${ad} arama motoru bölümü`);
        expect(await yanaKayma(page)).toBe(0);
        await page.goto("/yonetim/kategoriler");
        await sayfaHazir(page);
        await page
          .getByRole("button", {
            name: doldur(metin("yonetim.kategori.duzenle"), { ad: kategoriAdi }),
          })
          .click();
        await expect(
          page.getByRole("dialog", { name: metin("yonetim.kategori.form.duzenle") }),
        ).toBeVisible();
        await tara(page, `${renk} ${ad} kategori penceresi`);
        expect(await yanaKayma(page)).toBe(0);
        expect(konsol).toEqual([]);
      } finally {
        await urun.sil();
        await kategoriSil(vt, yapan, kategori).catch(() => undefined);
      }
    });
  }
}
