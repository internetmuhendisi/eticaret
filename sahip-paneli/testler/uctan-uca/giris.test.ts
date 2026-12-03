// Sahip panelinin girişi tarayıcıda (kart 0398, karar 0237): girişsiz panel girişe yönlenir; giriş, kurulum ve panel
// iki renkte ve üç genişlikte taramadan geçer, yana kaymaz, konsolda hata yoktur; altyapı sahibi şifre ve kurulumla
// girer, çıkar; yalnız şifreyle panele geçemez, kodla girer. Kart 0408: Hesabım'da şifre klavyeyle değiştirilir (boş
// formun özeti, yanlış şifrenin alanı, kayıt), yeni şifreyle girilir, eskisiyle girilmez; ekran iki renkte ve üç
// genişlikte taranır. Hesap hazırlıkta açılır (hazirlik.ts); sahip panelinde tek hesap olduğu için testler sırayla aynı
// hesabı ve kurulumun gizlisini kullanır.
import { expect, type Page, test } from "@playwright/test";
import { kodAdimi, zamanliKod } from "../../../cekirdek/moduller/oturum/iki-asama";
import { ozetOdaktaOlmali } from "../../../cekirdek/testler/uctan-uca/form-hatasi";
import { konsoluDinle } from "../../../cekirdek/testler/uctan-uca/konsol";
import { sayfaHazir } from "../../../cekirdek/testler/uctan-uca/sayfa-hazir";
import { tara } from "../../../cekirdek/testler/uctan-uca/tarama";
import { baglan } from "../../../cekirdek/veritabani/baglanti";
import { sahipSifresiniYenile } from "../../hesap";
import { metin } from "../../metin";
import { yoneticiIkiAsama } from "../../veritabani/tablolar";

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

// Bir kod adımı yalnız bir kez geçer: test, kodu girmeden önce son adımı veritabanında geri alır.
const guncelKod = async (): Promise<string> => {
  const vt = baglan(process.env["SAHIP_VERITABANI_ADRESI"] ?? "");
  try {
    await vt.update(yoneticiIkiAsama).set({ son_kod_adimi: kodAdimi() - 5 });
  } finally {
    await vt.$client.end();
  }
  return zamanliKod(gizli, kodAdimi());
};

const kodlaGir = async (page: Page, hangiSifre: string) => {
  await page.goto("/giris");
  await sayfaHazir(page);
  await page.getByLabel(metin("yonetim.giris.eposta")).fill(eposta);
  await page.getByLabel(metin("yonetim.giris.sifre")).fill(hangiSifre);
  await page.getByLabel(metin("yonetim.giris.sifre")).press("Enter");
  await expect(page).toHaveURL(/\/giris\/kod/);
  await sayfaHazir(page);
  await page.getByLabel(metin("yonetim.kod.alan")).fill(await guncelKod());
  await page.getByLabel(metin("yonetim.kod.alan")).press("Enter");
  await expect(page).toHaveURL(/\/$/);
};

// Bu test girişi ve şifre değiştirmeyi birçok kez ister: kendi istemci adresinden gelir, istek sınırının sayacı öteki
// testlerin (hız ölçümünün girişi) sayacına eklenmez (hepsi aynı bilgisayardan gelir).
test.describe("Hesabım", () => {
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.40.8.1" } });

  test("Hesabım: şifre klavyeyle değişir, yeni şifreyle girilir, eskisiyle girilmez", async ({
    page,
  }) => {
    // Test bilerek yanlış şifre gönderir: değiştirmenin alan hatası (400) ve eski şifreyle girişin reddi (401).
    const hatalar = konsoluDinle(page, { haric: (ileti) => /status of 40[01]/.test(ileti) });
    await page.setViewportSize({ width: 1280, height: 900 });
    await kodlaGir(page, sifre);
    await sayfaHazir(page);
    // Menüden klavyeyle.
    const menuBaglantisi = page.getByRole("link", { name: metin("sahip.hesabim.baslik") });
    await menuBaglantisi.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/hesabim$/);
    await sayfaHazir(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(metin("sahip.hesabim.baslik"));
    await expect(page.getByRole("definition").filter({ hasText: eposta })).toBeVisible();
    for (const renk of renkler) {
      for (const [ad, en] of genislikler) {
        await page.emulateMedia({ colorScheme: renk });
        await page.setViewportSize({ width: en, height: 900 });
        await tara(page, `hesabım ${ad} ${renk}`);
        await yanaKaymaz(page, `hesabım ${ad} ${renk}`);
      }
    }
    await page.emulateMedia({ colorScheme: "light" });
    await page.setViewportSize({ width: 1280, height: 900 });

    const mevcut = page.getByLabel(metin("sahip.hesabim.mevcutSifre"));
    const yeni = page.getByLabel(metin("sahip.hesabim.yeniSifre"));
    const kod = page.getByLabel(metin("sahip.hesabim.kod"));
    const gonder = page.getByRole("button", { name: metin("sahip.hesabim.degistir") });

    // Boş form: üç hata, odak özette, satırlar alanların sırasıyla.
    await gonder.focus();
    await page.keyboard.press("Enter");
    await ozetOdaktaOlmali(
      page,
      [
        metin("sahip.hesabim.mevcutSifre"),
        metin("sahip.hesabim.yeniSifre"),
        metin("sahip.hesabim.kod"),
      ],
      3,
    );
    await tara(page, "hesabım hatalı form");

    // Yanlış şu anki şifre: sunucunun alan hatası, odak alanda.
    await mevcut.focus();
    await page.keyboard.type("yanlis-bir-sifre-yazildi");
    await yeni.focus();
    const yeniSifre = "tarayicida-yeni-sifre-0408";
    await page.keyboard.type(yeniSifre);
    await kod.focus();
    await page.keyboard.type(await guncelKod());
    await page.keyboard.press("Enter");
    await expect(page.getByText(metin("sahip.hesabim.hata.sifreYanlis"))).toBeVisible();
    await expect(mevcut).toBeFocused();

    // Doğru şifre ve güncel kodla kayıt: bildirim, form boşalır, bu cihazın oturumu açık kalır.
    await mevcut.fill("");
    await page.keyboard.type(sifre);
    await kod.fill("");
    await kod.focus();
    await page.keyboard.type(await guncelKod());
    await page.keyboard.press("Enter");
    await expect(page.getByText(metin("sahip.hesabim.degisti"))).toBeVisible();
    await expect(mevcut).toHaveValue("");
    await page.reload();
    await expect(page).toHaveURL(/\/hesabim$/);

    // Çıkıp eski şifreyle girilmez, yenisiyle girilir.
    await page.getByRole("button", { name: metin("yonetim.cikis.dugme") }).click();
    await expect(page).toHaveURL(/\/giris$/);
    await sayfaHazir(page);
    await page.getByLabel(metin("yonetim.giris.eposta")).fill(eposta);
    await page.getByLabel(metin("yonetim.giris.sifre")).fill(sifre);
    await page.getByLabel(metin("yonetim.giris.sifre")).press("Enter");
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page).toHaveURL(/\/giris$/);
    await kodlaGir(page, yeniSifre);
    expect(hatalar).toEqual([]);

    // Sonraki testler hazırlığın şifresini bilir: şifre sunucunun yoluyla geri konur.
    const vt = baglan(process.env["SAHIP_VERITABANI_ADRESI"] ?? "");
    try {
      await sahipSifresiniYenile(vt, { sifre, ikiAsamaSifirla: false });
    } finally {
      await vt.$client.end();
    }
  });
});
