// Demolar ekranı gerçek tarayıcıda ve gerçek veritabanıyla (kart 0348, karar 0204, 0208, 0209):
// - Mağaza sahibi menüden klavyeyle Demolar'a gelir; ekran iki renkte ve üç genişlikte taramadan geçer, yana kaymaz.
// - "Önizlemeye bak" klavyeyle açılır: demonun üç görseli yüklenir; pencere taranır, Escape kapatır, odak düğmeye döner.
// - "İçe aktar" yan penceresi klavyeyle açılır ve taranır; örnek verilerle içe aktarılır. Ekran sonuç adresine geçer,
//   ilerleme görünür ve taranır, odak ilerlemenin başlığındadır.
// - Tarayıcı testlerinde arka plan süreci yoktur: kuyruğa giren işi test kendisi çalıştırır (servisin calistir'i).
//   Ekran kendiliğinden yenilenip sonucu gösterir; sonuç taranır. Mağaza sahibine panel bildirimi yazılmıştır.
// - Vitrinde kategori sayfasında "(örnek)" ekli ürün görünür; mağazanın adı değişmez.
// - "Önceki hâline dön" onay penceresiyle (önce Vazgeç) geri alır; vitrinde örnek ürün kalmaz.
// - Konsolda hata yok.
//
// İçe aktarma bütün vitrini değiştirir (düzen, menüler, ürünler): dosya öteki tarayıcı testlerinden sonra kendi
// aşamasında çalışır (playwright.config.ts, "demo-ice-aktarma") ve düzen kilidini alır. Sonunda testin içe aktarması
// tamamlanmış kaldıysa servisle geri alınır.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { and, eq } from "drizzle-orm";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { demoKlasoru } from "../../ayar-semasi/site-klasoru";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { demoIceAktarmalari } from "../../moduller/demo/model";
import { demoServisi } from "../../moduller/demo/servis";
import { duzenServisi } from "../../moduller/duzen/servis";
import { yoneticiler } from "../../moduller/ekip/model";
import { magazaninAdi } from "../../moduller/magaza-ayarlari/servis";
import { temaServisi } from "../../moduller/tema/servis";
import { panelBildirimleri } from "../../moduller/yonetici-bildirimi/model";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri } from "../../vitrin/adresler";
import { demolarAdresi, demoSonucuParametresi } from "../../yonetim-paneli/adresler";
import { duzenKilidiniAl } from "./duzen-kilidi";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";
import { ayriBaglanti, paneleGir, yoneticiAc } from "./yonetici";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const servis = () => demoServisi(calisanSite, () => resolve(process.env["SITE_KLASORU"] ?? "."));
// Başlangıç demosu "Bu mağazada kurulu" görünür, içe aktarılmaz (kart 0351): test sunulan öteki demoyu içe aktarır.
const baslangicDemosu = calisanSite().ayarlar.baslangicDemosu;

const genislikler = [
  { ad: "telefon", width: 375, height: 800 },
  { ad: "tablet", width: 768, height: 1000 },
  { ad: "masaüstü", width: 1280, height: 900 },
] as const;

const yanaKaymaz = async (page: Page, ne: string) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    `${ne} yana kaymaz`,
  ).toBe(true);

const ikiRenk = async (page: Page, ne: string) => {
  for (const renk of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: renk });
    await tara(page, `${ne} ${renk}`);
    await yanaKaymaz(page, `${ne} ${renk}`);
  }
  await page.emulateMedia({ colorScheme: "light" });
};

const ikiRenkUcGenislik = async (page: Page, ne: string) => {
  for (const genislik of genislikler) {
    await page.setViewportSize(genislik);
    await ikiRenk(page, `${ne} ${genislik.ad}`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
};

let iceAktarma: string | undefined;
let sahip: string | undefined;
let birak: (() => Promise<void>) | undefined;

test.afterAll(async () => {
  // Testin içe aktarması geri alınmadan kaldıysa (test yarıda düştüyse) geri alınır.
  if (iceAktarma !== undefined) {
    const [satir] = await vt
      .select({ durum: demoIceAktarmalari.durum })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, iceAktarma));
    if (satir?.durum === "tamamlandi") {
      await servis()
        .geriAl(vt, { tur: "yonetici", kimlik: sahip ?? "" }, iceAktarma)
        .catch(() => undefined);
    }
  }
  await birak?.();
  await vt.$client.end();
});

test("Demolar: önizleme, örnek verilerle içe aktarma, ilerleme, sonuç, vitrin ve önceki hâline dönüş; tarama", async ({
  page,
}) => {
  test.setTimeout(400_000);
  birak = await duzenKilidiniAl(vt);
  const hatalar = konsoluDinle(page);
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const yonetici = yoneticiAc();
  await paneleGir(page, yonetici);
  const [hesap] = await vt
    .select({ kimlik: yoneticiler.kimlik })
    .from(yoneticiler)
    .where(eq(yoneticiler.eposta, yonetici.eposta));
  sahip = hesap?.kimlik;

  // Menüden klavyeyle.
  const menu = page.getByRole("navigation", { name: metin("yonetim.cerceve.menu") });
  await menu.getByRole("link", { name: metin("yonetim.sayfa.demolar.ad"), exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${demolarAdresi}$`));
  await sayfaHazir(page);
  await expect(
    page.getByRole("heading", { level: 1, name: metin("yonetim.sayfa.demolar.ad") }),
  ).toBeVisible();
  const durum = await servis().durumOku(vt);
  if (!durum.acik) throw new Error("Demolar ekranı açık olmalı.");
  const paket = durum.demolar.find((d) => d.kod !== baslangicDemosu);
  if (paket === undefined) throw new Error("Başlangıç demosundan başka bir demo sunulmalı.");
  const kart = page.getByRole("region", { name: paket.ad });
  await expect(kart).toBeVisible();
  // Başlangıç demosunun kartında "Bu mağazada kurulu", "İçe aktar" yok (kart 0351).
  const baslangic = durum.demolar.find((d) => d.kod === baslangicDemosu);
  if (baslangic !== undefined) {
    const baslangicKarti = page.getByRole("region", { name: baslangic.ad });
    await expect(baslangicKarti.getByText(metin("yonetim.demolar.kurulu"))).toBeVisible();
    await expect(
      baslangicKarti.getByRole("button", {
        name: doldur(metin("yonetim.demolar.iceAktarEtiketi"), { ad: baslangic.ad }),
      }),
    ).toHaveCount(0);
  }
  // Örnek ürünün görüneceği sayfa: paketin ilk kategorisi (mağazada aynı adlı kategori yok).
  const paketKategorisi = (
    JSON.parse(
      readFileSync(
        join(
          demoKlasoru(resolve(process.env["SITE_KLASORU"] ?? "."), paket.kod),
          "baslangic",
          "katalog.json",
        ),
        "utf8",
      ),
    ) as { kategoriler: { adresAdi: string }[] }
  ).kategoriler[0]?.adresAdi;
  if (paketKategorisi === undefined) throw new Error("Paketin kategorisi yok.");
  await ikiRenkUcGenislik(page, "Demolar");

  // Önizleme: üç görsel yüklenir; Escape kapatır, odak düğmeye döner.
  const onizle = kart.getByRole("button", {
    name: doldur(metin("yonetim.demolar.onizlemeyeBakEtiketi"), { ad: paket.ad }),
  });
  await onizle.focus();
  await page.keyboard.press("Enter");
  const onizleme = page.getByRole("dialog", {
    name: doldur(metin("yonetim.demolar.onizleme.baslik"), { ad: paket.ad }),
  });
  await expect(onizleme).toBeVisible();
  await expect(onizleme.getByRole("img")).toHaveCount(3);
  await expect
    .poll(() =>
      onizleme
        .getByRole("img")
        .evaluateAll((gorseller) =>
          gorseller.every(
            (g) => (g as HTMLImageElement).complete && (g as HTMLImageElement).naturalWidth > 0,
          ),
        ),
    )
    .toBe(true);
  await ikiRenk(page, "önizleme penceresi");
  // Pencerede odak alan tek öğe Kapat'tır; odakla açılan ipucunu ilk Escape, pencereyi ikincisi kapatır (kart 0103).
  await expect(onizleme.getByRole("button", { name: metin("ortak.parca.kapat") })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(onizleme).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(onizleme).toBeHidden();
  await expect(onizle).toBeFocused();

  // İçe aktarmadan önce: düzen ve vitrinin logosu.
  const duzenOku = async () => (await duzenServisi(calisanSite).duzenOku(vt)).duzen;
  const duzenOnce = await duzenOku();
  const temaOku = async () => (await temaServisi(() => calisanSite()).temaDurumu(vt)).tema;
  const temaOnce = await temaOku();
  const vitrin = await page.context().newPage();
  const logo = () => vitrin.getByRole("banner").getByRole("img").first();
  await vitrin.goto(kayitAdresleri.kategori("giyim"));
  await sayfaHazir(vitrin);
  const logoOnce = await logo().getAttribute("src");
  expect(logoOnce).not.toBeNull();

  // İçe aktarma penceresi klavyeyle; örnek veriler açık gelir.
  const iceAktarDugmesi = kart.getByRole("button", {
    name: doldur(metin("yonetim.demolar.iceAktarEtiketi"), { ad: paket.ad }),
  });
  await iceAktarDugmesi.focus();
  await page.keyboard.press("Enter");
  const pencere = page.getByRole("dialog", {
    name: doldur(metin("yonetim.demolar.pencere.baslik"), { ad: paket.ad }),
  });
  await expect(pencere).toBeVisible();
  await expect(pencere.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  await ikiRenkUcGenislik(page, "içe aktarma penceresi");
  await pencere
    .getByRole("button", { name: metin("yonetim.demolar.iceAktar"), exact: true })
    .focus();
  await page.keyboard.press("Enter");

  // Sonuç adresi; iş kuyrukta beklerken ilerleme, odak başlığında.
  await expect(page).toHaveURL(new RegExp(`\\?${demoSonucuParametresi}=`));
  iceAktarma = new URL(page.url()).searchParams.get(demoSonucuParametresi) ?? undefined;
  const ilerlemeBasligi = page.getByRole("heading", {
    name: doldur(metin("yonetim.demolar.ilerleme.baslik"), { ad: paket.ad }),
  });
  await expect(ilerlemeBasligi).toBeVisible();
  await expect(ilerlemeBasligi).toBeFocused();
  await expect(page.getByRole("progressbar")).toBeVisible();
  await ikiRenkUcGenislik(page, "içe aktarma sürerken");

  // Arka plan işi: test çalıştırır. Ekran iki saniyede bir yenilenir, sonucu kendisi gösterir.
  expect(await servis().calistir(vt, iceAktarma ?? "")).toBe("tamamlandi");
  const sonucBasligi = doldur(metin("yonetim.demolar.sonuc.baslik"), { ad: paket.ad });
  await expect(page.getByRole("status").filter({ hasText: sonucBasligi })).toBeVisible({
    timeout: 20_000,
  });
  await expect(ilerlemeBasligi).toBeHidden();
  // İş bitince odak sonucun kutusunda: ekran okuyucu sonucu okur.
  await expect(
    page.getByRole("status").filter({ hasText: sonucBasligi }).locator(".."),
  ).toBeFocused();
  await ikiRenkUcGenislik(page, "içe aktarmanın sonucu");
  // Mağaza sahibine panel bildirimi.
  const bildirimler = await vt
    .select({ kayit: panelBildirimleri.kayit_kimligi })
    .from(panelBildirimleri)
    .where(
      and(
        eq(panelBildirimleri.yonetici_kimligi, hesap?.kimlik ?? ""),
        eq(panelBildirimleri.bildirim, "demo"),
      ),
    );
  expect(bildirimler.map((b) => b.kayit)).toContain(iceAktarma);

  // Vitrin: düzen demonunki (menü kodları sayı aldığı için öncekinden farklı); kategori sayfasında "(örnek)" ekli
  // ürün; mağazanın adı ve logosu değişmedi. demo1'in "Giyim" kategorisi mağazanın aynı adlı kategorisine bağlanır
  // (karar 0208): örnek ürünler orada.
  expect(await duzenOku()).not.toEqual(duzenOnce);
  // Pencerede önerilen tema seçili gelir: tema demonunki olur.
  expect(await temaOku()).toBe(paket.onerilenTema);
  const ad = await magazaninAdi(vt);
  const ek = metin("yonetim.demolar.urunAdiEki").trim();
  await vitrin.reload();
  await sayfaHazir(vitrin);
  await expect(vitrin).toHaveTitle(new RegExp(ad));
  expect(await logo().getAttribute("src")).toBe(logoOnce);
  const demoSayfasi = await page.context().newPage();
  await demoSayfasi.goto(kayitAdresleri.kategori(paketKategorisi));
  await sayfaHazir(demoSayfasi);
  await expect(demoSayfasi.getByText(ek).first()).toBeVisible();

  // Önceki hâline dön: önce Vazgeç, sonra onay.
  const son = page.getByRole("region", { name: metin("yonetim.demolar.son.baslik") });
  await son.getByRole("button", { name: metin("yonetim.demolar.oncekiHaleDon") }).focus();
  await page.keyboard.press("Enter");
  const onay = page.getByRole("alertdialog");
  await expect(onay).toBeVisible();
  await ikiRenk(page, "geri dönüş onayı");
  await expect(onay.getByRole("button", { name: metin("ortak.islem.vazgec") })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(onay).toBeHidden();
  const [hala] = await vt
    .select({ durum: demoIceAktarmalari.durum })
    .from(demoIceAktarmalari)
    .where(eq(demoIceAktarmalari.kimlik, iceAktarma ?? ""));
  expect(hala?.durum).toBe("tamamlandi");
  await son.getByRole("button", { name: metin("yonetim.demolar.oncekiHaleDon") }).focus();
  await page.keyboard.press("Enter");
  // Kart 0410: sayfanın yenilemesi onay penceresi kapanana kadar tutulur. Hatta (47018721406) pencere yenilemeden önce
  // kapanıp odağı açan "Önceki hâline dön"e geri vermiş, yenileme o düğmeyi kaldırınca odak boşa düşmüştü. Sıra burada
  // her çalışmada kurulur.
  let yenilemeyiBirak: () => void = () => undefined;
  const tutulan = new Promise<void>((coz) => {
    yenilemeyiBirak = coz;
  });
  await page.route(
    (adres) => adres.pathname === "/yonetim/demolar",
    async (route) => {
      if (route.request().headers()["rsc"] === "1") await tutulan;
      await route.continue();
    },
  );
  await onay.getByRole("button", { name: metin("yonetim.demolar.geriDonus.onay") }).click();
  await expect(onay).toBeHidden();
  yenilemeyiBirak();
  await expect(page.getByRole("status").filter({ hasText: sonucBasligi })).toBeHidden();
  await expect
    .poll(async () => {
      const [satir] = await vt
        .select({ durum: demoIceAktarmalari.durum })
        .from(demoIceAktarmalari)
        .where(eq(demoIceAktarmalari.kimlik, iceAktarma ?? ""));
      return satir?.durum;
    })
    .toBe("geri-alindi");
  // Odak geri alınan demonun kartının başlığında; düzen içe aktarmadan önceki hâlinde.
  await expect(page.getByRole("heading", { level: 3, name: paket.ad })).toBeFocused();
  expect(await duzenOku()).toEqual(duzenOnce);
  expect(await temaOku()).toBe(temaOnce);
  await demoSayfasi.reload();
  await sayfaHazir(demoSayfasi);
  await expect(demoSayfasi.getByText(ek)).toHaveCount(0);
  await demoSayfasi.close();
  await vitrin.close();

  expect(hatalar).toEqual([]);
});
