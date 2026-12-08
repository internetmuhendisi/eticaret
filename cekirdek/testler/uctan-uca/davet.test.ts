// Ekibe davet tarayıcıda baştan sona (kart 0275, karar 0179):
// - Mağaza sahibi Ekip'te "Davet et"i klavyeyle açar; boş gönderimde e-postanın hatası ve odak; e-postayı yazar, rolü
//   boşlukla seçer, Enter'la gönderir. "Davet hazır" penceresinde odak bağlantıda, "Kopyala" panoya yazar, "Tamam"
//   kapatır ve odak "Davet et"e döner. Listede "Davet bekliyor" ve son geçerli an.
// - İkinci davet onayla geri alınır; satır kalkar, odak "Davet et"e geçer.
// - Kurulumdan sonra panoda karşılama (kart 0459): taranır, klavyeyle kapanır, yenilemede yoktur, Yardım menüsünden
//   yeniden açılır.
// - Davet edilen kişi kendi tarayıcısında bağlantıyı açar: e-posta yazılı ve değiştirilemez; boş adla gönderimde adın
//   hatası ve odak; adını ve şifresini koyar, kurulum ekranında telefonunu bağlar, panele girer. Sipariş görevlisi
//   olarak Ekip'i göremez.
// - Girişli tarayıcıda bağlantı form yerine çıkış yapmayı söyleyen uyarıyı gösterir.
// - Mağaza sahibinin listesinde yeni kullanıcı adıyla, davet satırı yok. Kullanılmış bağlantı "Bu davet geçerli değil".
// - Davet penceresi, "Davet hazır", davetli liste, kabul formu ve geçersiz sayfa iki renkte ve üç genişlikte taramadan
//   geçer, yana kaymaz; konsolda beklenmeyen hata yok.
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { ekipAdresi } from "../../yonetim-paneli/adresler";
import { panoIcerigiKimligi } from "../../yonetim-paneli/pano/karsilama-tanim";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, kurulumuBitir, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;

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

const yeniEposta = () =>
  `davetli-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@ornek.test`;

test("ekibe davet: gönderme, kopyalama, geri alma, kabul ve kurulum; klavye ve tarama", async ({
  page,
  browser,
  context,
}) => {
  test.setTimeout(420_000);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const hatalar = konsoluDinle(page);
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const sahip = yoneticiAc();
  await paneleGir(page, sahip);
  await page.goto(ekipAdresi);
  await sayfaHazir(page);

  // Pencere klavyeyle açılır; boş gönderimde e-postanın hatası ve odak.
  const davetEt = page.getByRole("button", { name: metin("yonetim.eylem.davetEt") });
  await davetEt.focus();
  await page.keyboard.press("Enter");
  const pencere = page.getByRole("dialog", { name: metin("yonetim.ekip.davet.baslik") });
  await expect(pencere).toBeVisible();
  const eposta = pencere.getByRole("textbox", {
    name: new RegExp(metin("yonetim.ekip.davet.eposta")),
  });
  const gonder = pencere.getByRole("button", { name: metin("yonetim.ekip.davet.gonder") });
  await gonder.focus();
  await page.keyboard.press("Enter");
  await expect(pencere.getByText(metin("yonetim.ekip.hata.eposta-gecersiz"))).toBeVisible();
  await expect(eposta).toBeFocused();
  await ikiRenkUcGenislik(page, "davet penceresi (hatalı)");

  const davetli = yeniEposta();
  await eposta.pressSequentially(davetli);
  // Görevli seçili gelir; sipariş görevlisi de boşlukla seçilir, görevli bırakılır.
  const rol = (kod: "gorevli" | "siparis-gorevlisi") =>
    pencere.getByRole("checkbox", { name: metin(`yonetim.rol.${kod}`), exact: true });
  await expect(rol("gorevli")).toBeChecked();
  await rol("siparis-gorevlisi").focus();
  await page.keyboard.press("Space");
  await rol("gorevli").focus();
  await page.keyboard.press("Space");
  await expect(rol("gorevli")).not.toBeChecked();
  await gonder.focus();
  await page.keyboard.press("Enter");

  // Davet hazır: bağlantı bir kez, odak onda; kopyalanır.
  const hazir = page.getByRole("dialog", { name: metin("yonetim.ekip.davet.hazirBaslik") });
  await expect(hazir).toBeVisible();
  const baglantiAlani = hazir.getByRole("textbox", { name: metin("yonetim.ekip.davet.baglanti") });
  await expect(baglantiAlani).toBeFocused();
  const baglanti = await baglantiAlani.inputValue();
  expect(baglanti).toMatch(/\/yonetim\/giris\/davet#anahtar=/);
  await hazir.getByRole("button", { name: metin("yonetim.ekip.davet.kopyala") }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(baglanti);
  await ikiRenkUcGenislik(page, "davet hazır");
  await hazir.getByRole("button", { name: metin("yonetim.ekip.davet.tamam") }).focus();
  await page.keyboard.press("Enter");
  await expect(hazir).toBeHidden();
  await expect(davetEt).toBeFocused();

  const liste = page.getByRole("list", { name: metin("yonetim.ekip.liste") });
  const davetSatiri = liste.getByRole("listitem").filter({ hasText: davetli });
  await expect(davetSatiri).toContainText(metin("yonetim.ekip.davet.bekliyor"));
  await expect(davetSatiri).toContainText(metin("yonetim.rol.siparis-gorevlisi"));
  await ikiRenkUcGenislik(page, "davetli ekip listesi");

  // İkinci davet onayla geri alınır; odak "Davet et"e geçer.
  const geriAlinacak = yeniEposta();
  await davetEt.click();
  await pencere
    .getByRole("textbox", { name: new RegExp(metin("yonetim.ekip.davet.eposta")) })
    .fill(geriAlinacak);
  await gonder.click();
  await hazir.getByRole("button", { name: metin("yonetim.ekip.davet.tamam") }).click();
  const geriAl = liste
    .getByRole("listitem")
    .filter({ hasText: geriAlinacak })
    .getByRole("button", {
      name: doldur(metin("yonetim.ekip.davet.geriAlAdi"), { eposta: geriAlinacak }),
    });
  await geriAl.focus();
  await page.keyboard.press("Enter");
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: metin("yonetim.ekip.davet.geriAlOnay.onay") })
    .click();
  await expect(liste.getByRole("listitem").filter({ hasText: geriAlinacak })).toHaveCount(0);
  await expect(davetEt).toBeFocused();

  // Mağaza sahibi bağlantıyı kendi (girişli) tarayıcısında açarsa form yerine çıkış yapmasını söyleyen uyarı görür:
  // kabulden sonra kurulum ekranı açık oturumu panele gönderirdi (bağımsız kontrolün bulgusu).
  const adres = new URL(baglanti);
  await page.goto(`${adres.pathname}${adres.hash}`);
  await sayfaHazir(page);
  await expect(page.getByText(metin("yonetim.davet.oturumAcik"))).toBeVisible();
  await expect(page.getByRole("button", { name: metin("yonetim.davet.gonder") })).toHaveCount(0);
  await tara(page, "girişli tarayıcıda davet sayfası");
  await page.goto(ekipAdresi);
  await sayfaHazir(page);

  // Davet edilen kişi kendi tarayıcısında.
  const kisiBaglami = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const kisi = await kisiBaglami.newPage();
  const kisiHatalari = konsoluDinle(kisi);
  await ayriBaglanti(kisi);
  await kisi.goto(`${adres.pathname}${adres.hash}`);
  await sayfaHazir(kisi);
  await expect(kisi.getByRole("heading", { level: 1 })).toHaveText(metin("yonetim.davet.baslik"));
  expect(new URL(kisi.url()).hash).toBe("");
  const kisiEposta = kisi.getByRole("textbox", {
    name: new RegExp(`^${metin("yonetim.davet.eposta")}`),
  });
  await expect(kisiEposta).toHaveValue(davetli);
  await expect(kisiEposta).toHaveAttribute("readonly", "");
  await expect(
    kisi.getByText(metin("yonetim.rol.siparis-gorevlisi"), { exact: false }),
  ).toBeVisible();
  const devam = kisi.getByRole("button", { name: metin("yonetim.davet.gonder") });
  await devam.focus();
  await kisi.keyboard.press("Enter");
  const ad = kisi.getByRole("textbox", { name: new RegExp(`^${metin("yonetim.davet.ad")}`) });
  await expect(ad).toBeFocused();
  await expect(ad).toHaveAttribute("aria-invalid", "true");
  await ikiRenkUcGenislik(kisi, "davet kabul formu (hatalı)");
  await ad.pressSequentially("Ece Deniz");
  await kisi
    .getByLabel(new RegExp(`^${metin("yonetim.davet.sifre")}`))
    .fill("uzun-bir-deneme-sifresi");
  await devam.focus();
  await kisi.keyboard.press("Enter");
  const goruldu = kisi.waitForResponse((yanit) => yanit.url().includes("/karsilama-goruldu"));
  await kurulumuBitir(kisi);
  await expect(kisi).toHaveURL(/\/yonetim$/);
  await sayfaHazir(kisi);

  // İlk girişte karşılama (kart 0459): panonun başında, "görüldü" bir kez yazılır; klavyeyle kapanır, odak panoda.
  const karsilama = kisi.getByRole("region", { name: metin("yonetim.karsilama.baslik") });
  await expect(karsilama).toBeVisible();
  expect((await goruldu).status()).toBe(200);
  await ikiRenkUcGenislik(kisi, "karşılama");
  await karsilama.getByRole("button", { name: metin("yonetim.karsilama.kapat") }).focus();
  await kisi.keyboard.press("Enter");
  await expect(karsilama).toHaveCount(0);
  await expect(kisi.locator(`#${panoIcerigiKimligi}`)).toBeFocused();
  // Görülmüş karşılama bir daha kendiliğinden gelmez.
  await kisi.reload();
  await sayfaHazir(kisi);
  await expect(karsilama).toHaveCount(0);
  // Yardım menüsünden klavyeyle yeniden açılır; kapatınca adres temizlenir.
  await kisi.getByRole("button", { name: metin("yonetim.yardim.menu") }).focus();
  await kisi.keyboard.press("Enter");
  const yeniden = kisi.getByRole("menuitem", { name: metin("yonetim.yardim.karsilama") });
  await expect(yeniden).toBeFocused();
  await tara(kisi, "yardım menüsü");
  await kisi.keyboard.press("Enter");
  await expect(kisi).toHaveURL(/\/yonetim\?karsilama=ac$/);
  await sayfaHazir(kisi);
  await expect(karsilama).toBeVisible();
  await karsilama.getByRole("button", { name: metin("yonetim.karsilama.kapat") }).click();
  await expect(kisi).toHaveURL(/\/yonetim$/);
  await expect(karsilama).toHaveCount(0);
  const kisiMenusu = kisi.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
  await expect(
    kisiMenusu.getByRole("link", { name: metin("yonetim.sayfa.siparisler.ad") }),
  ).toBeVisible();
  await expect(kisiMenusu.getByRole("link", { name: metin("yonetim.sayfa.ekip.ad") })).toHaveCount(
    0,
  );
  expect(kisiHatalari).toEqual([]);
  await kisiBaglami.close();

  // Mağaza sahibinin listesinde adıyla; davet satırı kalktı.
  await page.reload();
  await sayfaHazir(page);
  const yeniSatir = liste.getByRole("listitem").filter({ hasText: davetli });
  await expect(yeniSatir.getByRole("link", { name: "Ece Deniz" })).toBeVisible();
  await expect(yeniSatir).not.toContainText(metin("yonetim.ekip.davet.bekliyor"));

  // Kullanılmış bağlantı geçersiz.
  const ucuncuBaglam = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const ucuncu = await ucuncuBaglam.newPage();
  const ucuncuHatalari = konsoluDinle(ucuncu, { haric: (ileti) => /status of 422/.test(ileti) });
  await ayriBaglanti(ucuncu);
  await ucuncu.goto(`${adres.pathname}${adres.hash}`);
  await sayfaHazir(ucuncu);
  await expect(ucuncu.getByRole("heading", { level: 1 })).toHaveText(
    metin("yonetim.davet.gecersizBaslik"),
  );
  await ikiRenkUcGenislik(ucuncu, "geçersiz davet");
  expect(ucuncuHatalari).toEqual([]);
  await ucuncuBaglam.close();

  expect(hatalar).toEqual([]);
});
