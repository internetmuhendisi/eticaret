// Sahip panelinin girişi tarayıcıda (kart 0398, karar 0237): girişsiz panel girişe yönlenir; giriş, kurulum ve panel
// iki renkte ve üç genişlikte taramadan geçer, yana kaymaz, konsolda hata yoktur; altyapı sahibi şifre ve kurulumla
// girer, çıkar; yalnız şifreyle panele geçemez, kodla girer. Kart 0408: Hesabım'da şifre klavyeyle değiştirilir (boş
// formun özeti, yanlış şifrenin alanı, kayıt), yeni şifreyle girilir, eskisiyle girilmez; ekran iki renkte ve üç
// genişlikte taranır. Kart 0400: Uyarılar menüden klavyeyle açılır; raporu olmayan ekran bekçilerin çalışmadığını,
// raporlu ekran açık ve kapanan uyarıyı ve son raporu gösterir, iki renkte ve üç genişlikte taranır. Kart 0402: Sürümler menüden klavyeyle açılır; güvenlik güncellemesi bekleyen site, güvenlik süzgeci, notun sayfası ve aradaki notlar klavyeyle gezilir, üç sayfa iki renkte ve üç genişlikte taranır. Kart 0425: Denetim menüden klavyeyle açılır; boş hâl, gelmeyen haftanın uyarısı ve satırı, raporun sayfası (güvenlik bulgusu yalnız panelde, düzelenler ayrı, indirme bağlantısı) iki renkte ve üç genişlikte taranır. Kart 0441: Olaylar, bkz. testin başı. Hesap hazırlıkta açılır (hazirlik.ts); sahip panelinde tek hesap olduğu için testler sırayla aynı
// hesabı ve kurulumun gizlisini kullanır.
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { doldur } from "../../../cekirdek/metinler/doldur";
import { kodAdimi, zamanliKod } from "../../../cekirdek/moduller/oturum/iki-asama";
import { ozetOdaktaOlmali } from "../../../cekirdek/testler/uctan-uca/form-hatasi";
import { konsoluDinle } from "../../../cekirdek/testler/uctan-uca/konsol";
import { sayfaHazir } from "../../../cekirdek/testler/uctan-uca/sayfa-hazir";
import { tara } from "../../../cekirdek/testler/uctan-uca/tarama";
import { baglan } from "../../../cekirdek/veritabani/baglanti";
import { raporuKaydet } from "../../denetim/servis";
import { sahipSifresiniYenile } from "../../hesap";
import { metin } from "../../metin";
import { olayAc, uyaridanOlay } from "../../olaylar/servis";
import {
  bekciRaporlari,
  bekciUyarilari,
  denetimRaporlari,
  haberAlicilari,
  sahipEpostalari,
  yoneticiIkiAsama,
} from "../../veritabani/tablolar";
import { siteDurumlari } from "../../yoklama/model";
import {
  sahteAcilisSonucu,
  sahteBekciOlcumu,
  sahteDurumCevabi,
  sahteGeceYedekleri,
  sahteSiteKur,
  sahteYedekKaydiYaz,
} from "../sahte-sunucu-kayitlari";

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

// Giriş istekleri kendi istemci adresinden gelir: deneme sınırının sayacı hız ölçümünün girişine eklenmez.
test.describe("Uyarılar", () => {
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.40.8.2" } });

  test("Uyarılar: bekçiler çalışmadıysa söylenir; açık ve kapanan uyarı ve son rapor görünür", async ({
    page,
  }) => {
    const hatalar = konsoluDinle(page);
    const vt = baglan(process.env["SAHIP_VERITABANI_ADRESI"] ?? "");
    try {
      await vt.delete(bekciRaporlari);
      await vt.delete(bekciUyarilari);
      await page.setViewportSize({ width: 1280, height: 900 });
      await kodlaGir(page, sifre);
      await sayfaHazir(page);
      const menuBaglantisi = page.getByRole("link", { name: metin("sahip.bekci.baslik") });
      await menuBaglantisi.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/uyarilar$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(metin("sahip.bekci.baslik"));
      // Next.js'in sayfa duyurucusu da alert rolündedir: uyarı başlığıyla aranır.
      const durdu = page
        .getByRole("alert")
        .filter({ hasText: metin("sahip.bekci.ekran.durduBaslik") });
      await expect(durdu).toBeVisible();
      await expect(
        page.getByRole("heading", { name: metin("sahip.bekci.ekran.bosBaslik") }),
      ).toBeVisible();
      await tara(page, "uyarılar raporsuz");

      const simdi = new Date();
      const dakikaOnce = (n: number) => new Date(simdi.getTime() - n * 60_000);
      await vt.insert(bekciRaporlari).values([
        {
          kontrol: "disk",
          yer: "sunucu",
          sonuc: "sorun",
          neden: "disk yüzde 91 dolu",
          an: dakikaOnce(2),
          sure_ms: 40,
        },
        { kontrol: "bellek", yer: "sunucu", sonuc: "tamam", an: dakikaOnce(2), sure_ms: 40 },
      ]);
      const uyarilar = await vt
        .insert(bekciUyarilari)
        .values([
          {
            kontrol: "disk",
            yer: "sunucu",
            ilk_neden: "disk yüzde 90 dolu",
            son_neden: "<b>disk yüzde 91 dolu</b>",
            acilma: dakikaOnce(7),
            acilis_bildirimi: "gonderildi",
          },
          {
            kontrol: "site-acik",
            yer: "deneme/olmayan-site",
            ilk_neden: "deneme adresi HTTP 502",
            son_neden: "deneme adresi HTTP 502",
            acilma: dakikaOnce(120),
            kapanma: dakikaOnce(60),
            kapanma_nedeni: "duzeldi",
            acilis_bildirimi: "gonderildi",
            kapanis_bildirimi: "gidemedi",
            bildirim_hatasi: "gönderici yok",
          },
          // Kart 0430: e-posta ulaşmıyor; uyarı yalnız panelde, e-postayla bildirilmez.
          {
            kontrol: "eposta-teslimi",
            yer: "sunucu",
            ilk_neden: "Denetim raporu e-postası (06.12 03.41) geri döndü. Alıcı: a***@ornek.test.",
            son_neden: "Denetim raporu e-postası (06.12 03.41) geri döndü. Alıcı: a***@ornek.test.",
            acilma: dakikaOnce(3),
            acilis_bildirimi: "gonderilmez",
          },
        ])
        .returning({ kimlik: bekciUyarilari.kimlik, kontrol: bekciUyarilari.kontrol });
      // Kart 0430: disk uyarısının e-postası geri döndü; "Bildirildi" yanında teslim durumu yazar.
      const disk = uyarilar.find((u) => u.kontrol === "disk");
      await vt.insert(sahipEpostalari).values({
        tur: "uyari-acilis",
        kaynak: disk?.kimlik ?? randomUUID(),
        alici: "a***@ornek.test",
        hizmet_kimligi: randomUUID(),
        durum: "geri-dondu",
        durum_ani: dakikaOnce(6),
      });
      await page.reload();
      await sayfaHazir(page);
      await expect(durdu).toHaveCount(0);
      const acik = page.getByRole("region", { name: /Açık · 2/ });
      await expect(acik).toContainText("Sunucu: Disk");
      await expect(acik).toContainText(`Sunucu: ${metin("sahip.bekci.kontrol.eposta-teslimi")}`);
      await expect(acik).toContainText(metin("sahip.bekci.ekran.bildirimsiz"));
      await expect(acik).toContainText(
        doldur(metin("sahip.bekci.ekran.bildirildiTeslim"), {
          durum: metin("sahip.epostaTeslimi.durum.geri-dondu"),
        }),
      );
      // Neden yazı olarak çizilir.
      await expect(acik).toContainText("<b>disk yüzde 91 dolu</b>");
      const kapanan = page.getByRole("region", { name: /Son 7 günde kapananlar · 1/ });
      await expect(kapanan).toContainText("deneme/olmayan-site: Site açık");
      await expect(kapanan).toContainText("Bildirilemedi: gönderici yok");
      const rapor = page.getByRole("table", { name: metin("sahip.bekci.ekran.raporBaslik") });
      // Kırmızı önce.
      await expect(rapor.getByRole("row").nth(1)).toContainText("Kırmızı");
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `uyarılar ${ad} ${renk}`);
          await yanaKaymaz(page, `uyarılar ${ad} ${renk}`);
        }
      }
      expect(hatalar).toEqual([]);
    } finally {
      await vt.delete(sahipEpostalari);
      await vt.delete(bekciRaporlari);
      await vt.delete(bekciUyarilari);
      await vt.$client.end();
    }
  });
});

// Siteler ekranı ve site ayrıntısı (kart 0401): sahte sunucu kayıtları ve yoklama satırlarıyla. Kendi istemci
// adresinden gelir (deneme sınırının sayacı).
test.describe("Siteler", () => {
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.40.8.3" } });
  const kok = process.env["SUNUCU_KAYITLARI"] ?? "";

  test("Siteler: sorunlular önce, klavyeyle süzgeç ve arama, ayrıntıya gidiş; iki renk ve üç genişlik", async ({
    page,
  }) => {
    const hatalar = konsoluDinle(page);
    const vt = baglan(process.env["SAHIP_VERITABANI_ADRESI"] ?? "");
    const simdi = new Date();
    try {
      rmSync(kok, { recursive: true, force: true });
      sahteSiteKur(kok, "ornek", { tur: "demo", gorunenAd: "Örnek Mağaza" });
      sahteSiteKur(kok, "kapali", { gorunenAd: "Kapalı Çiçekçi", teslimTarihi: "2026-11-30" });
      sahteSiteKur(kok, "eski", { gorunenAd: "Eski Bal", kimlikte: "0.85.0" });
      sahteYedekKaydiYaz(kok, [
        ...sahteGeceYedekleri("ornek", new Date(simdi.getTime() - 3_600_000)),
        ...sahteGeceYedekleri("kapali", new Date(simdi.getTime() - 3_600_000)),
        ...sahteGeceYedekleri("eski", new Date(simdi.getTime() - 3_600_000)),
      ]);
      sahteAcilisSonucu(kok, "kapali", {
        zaman: simdi.toISOString(),
        maddeler: [{ kod: "a", ad: "Madde A", gecti: true, uygulanmaz: false, neden: "" }],
      });
      sahteBekciOlcumu(kok, simdi);
      const durumu = (site: string, sonuc: string, cevap: unknown) => ({
        site: `deneme/${site}`,
        sonuc,
        deneme_zamani: simdi,
        sure_ms: 10,
        cevap,
        cevap_zamani: cevap === null ? null : new Date(simdi.getTime() - 18 * 60_000),
      });
      await vt.delete(siteDurumlari);
      await vt
        .insert(siteDurumlari)
        .values([
          durumu("ornek", "tamam", sahteDurumCevabi()),
          durumu(
            "kapali",
            "ulasilamadi",
            sahteDurumCevabi({ satis: { satista: true, siparisAliyor: true } }),
          ),
          durumu("eski", "durum-ucu-yok", null),
        ]);

      await page.setViewportSize({ width: 1280, height: 900 });
      await kodlaGir(page, sifre);
      await sayfaHazir(page);
      const tablo = page.getByRole("table", { name: metin("sahip.siteler.ad") });
      // Cevap vermeyen site sorunludur, önce gelir; eski sürümlü site güncelleme bekler ama sorunlu değildir.
      await expect(tablo.getByRole("row").nth(1)).toContainText("Kapalı Çiçekçi");
      await expect(tablo.getByRole("row").nth(1)).toContainText(
        metin("sahip.siteler.canli.ulasilamadi"),
      );
      await expect(tablo).toContainText(metin("sahip.siteler.surum.durumUcuYok"));
      await expect(
        page.getByRole("group", { name: metin("sahip.siteler.kutu.sorunlu") }),
      ).toContainText("1");
      // Telefonda her site bir kart: sorunlu önce, durumu yazıyla.
      await page.setViewportSize({ width: 390, height: 900 });
      const kartlar = page.getByRole("list", { name: metin("sahip.siteler.ad") });
      await expect(kartlar.getByRole("listitem").first()).toContainText("Kapalı Çiçekçi");
      await expect(kartlar.getByRole("listitem").first()).toContainText(
        metin("sahip.siteler.canli.ulasilamadi"),
      );
      await page.setViewportSize({ width: 1280, height: 900 });

      // Süzgeç klavyeyle: Durum menüsünde Sorunlu.
      await page.getByRole("button", { name: metin("sahip.siteler.suzgec.durum.ad") }).focus();
      await page.keyboard.press("Enter");
      await page
        .getByRole("menuitemcheckbox", { name: metin("sahip.siteler.suzgec.durum.sorunlu") })
        .focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/durum=sorunlu/);
      await page.keyboard.press("Escape");
      await sayfaHazir(page);
      await expect(tablo.getByRole("row")).toHaveCount(2);
      await tara(page, "siteler süzgeçli");

      // Arama adreste durur, Türkçe harfsiz bulur.
      await page.goto("/");
      await sayfaHazir(page);
      const arama = page.getByRole("searchbox", { name: metin("sahip.siteler.arama.etiket") });
      await arama.fill("eski bal");
      await arama.press("Enter");
      await expect(page).toHaveURL(/ara=eski/);
      await sayfaHazir(page);
      await expect(tablo.getByRole("row")).toHaveCount(2);

      // Klavyeyle ayrıntıya: kapalı sitenin son bilinen durumu.
      await page.goto("/");
      await sayfaHazir(page);
      await page.getByRole("link", { name: "Kapalı Çiçekçi" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/site\/deneme\/kapali$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kapalı Çiçekçi");
      await expect(
        page.getByRole("alert").filter({ hasText: metin("sahip.site.uyari.sonBilinenBaslik") }),
      ).toBeVisible();
      await expect(page.getByText(metin("sahip.siteler.canli.sonBilinen")).first()).toBeVisible();
      await expect(
        page.getByRole("table", { name: metin("sahip.site.bolum.bekci") }),
      ).toBeVisible();
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `site ayrıntısı ${ad} ${renk}`);
          await yanaKaymaz(page, `site ayrıntısı ${ad} ${renk}`);
        }
      }
      // Eski sürümlü sitenin ayrıntısı "durum ucu yok" der; olmayan site bulunamadıdır.
      await page.goto("/site/deneme/eski");
      await sayfaHazir(page);
      await expect(page.getByText(metin("sahip.site.uyari.eskiBaslik"))).toBeVisible();
      // Sayfa açılmadan, aynı oturumla istenir: bilerek açılan 404 konsola düşmez.
      const yok = await page.request.get("/site/deneme/olmayan");
      expect(yok.status()).toBe(404);

      // Elli sitede: ilk sayfa 25 site, iki sayfa; iki renk ve üç genişlikte taranır, yana kaymaz.
      for (let i = 0; i < 47; i += 1) sahteSiteKur(kok, `ek-${i}`, { gorunenAd: `Ek Site ${i}` });
      await page.goto("/");
      await sayfaHazir(page);
      await expect(tablo.locator("tbody").getByRole("row")).toHaveCount(25);
      await expect(
        page.getByRole("navigation", { name: metin("ortak.parca.sayfalar") }),
      ).toBeVisible();
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `siteler ${ad} ${renk}`);
          await yanaKaymaz(page, `siteler ${ad} ${renk}`);
        }
      }
      expect(hatalar).toEqual([]);
    } finally {
      await vt.delete(siteDurumlari);
      await vt.$client.end();
      rmSync(kok, { recursive: true, force: true });
    }
  });
});

test.describe("Sürümler", () => {
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.40.8.4" } });
  const kok = process.env["SUNUCU_KAYITLARI"] ?? "";

  test("Sürümler: güvenlik bekleyen site, klavyeyle süzgeç, not ve aradaki notlar; iki renk ve üç genişlik", async ({
    page,
  }) => {
    const hatalar = konsoluDinle(page);
    // Ayrıntı ekranının bölümü başlıklı karttır (Bolum).
    const bolum = (ad: string) =>
      page
        .locator('[data-slot="kart"]')
        .filter({ has: page.getByRole("heading", { name: ad, level: 2, exact: true }) });
    const taraVeKaydir = async (ne: string) => {
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `${ne} ${ad} ${renk}`);
          await yanaKaymaz(page, `${ne} ${ad} ${renk}`);
        }
      }
      await page.emulateMedia({ colorScheme: "light" });
      await page.setViewportSize({ width: 1280, height: 900 });
    };
    try {
      rmSync(kok, { recursive: true, force: true });
      sahteSiteKur(kok, "galeri", { tur: "demo", gorunenAd: "Galeri Demo", kimlikte: "0.76.0" });
      sahteSiteKur(kok, "atolye", { gorunenAd: "Atölye Deneme", kimlikte: "0.85.0" });

      await page.setViewportSize({ width: 1280, height: 900 });
      await kodlaGir(page, sifre);
      await sayfaHazir(page);
      // Menüden klavyeyle.
      await page
        .getByRole("navigation")
        .getByRole("link", { name: metin("sahip.surumler.baslik") })
        .first()
        .focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/surumler$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        metin("sahip.surumler.baslik"),
      );
      const uyari = page.getByRole("alert").filter({ hasText: "Galeri Demo" });
      await expect(uyari).toContainText("0.76.0");
      await expect(uyari).toContainText("0.78.0");
      await expect(uyari).not.toContainText("Atölye Deneme");
      const tablo = page.getByRole("table", { name: metin("sahip.surumler.ad") });
      await expect(tablo.locator("tbody").getByRole("row")).toHaveCount(25);
      await taraVeKaydir("sürümler");

      // Güvenlik süzgeci klavyeyle.
      await page.getByRole("button", { name: metin("sahip.surumler.suzgec.guvenlik.ad") }).focus();
      await page.keyboard.press("Enter");
      await page
        .getByRole("menuitemcheckbox", {
          name: metin("sahip.surumler.suzgec.guvenlik.guvenlik"),
        })
        .focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/guvenlik=guvenlik/);
      await page.keyboard.press("Escape");
      await sayfaHazir(page);
      await expect(tablo.locator("tbody").getByRole("row")).toHaveCount(3);
      await expect(tablo.locator("tbody").getByRole("row").first()).toContainText("0.78.0");

      // Klavyeyle notun sayfasına; güncellemeyi bekleyen site aradaki notlara götürür.
      await tablo.getByRole("link", { name: "0.78.0" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/surumler\/0\.78\.0$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("0.78.0");
      await expect(bolum(metin("sahip.surumler.not.bolum.guvenlik"))).toContainText(
        "GHSA-mfr8-8qww-v76h",
      );
      const bekleyenler = bolum(metin("sahip.surumler.not.bekleyenler"));
      await expect(bekleyenler).toContainText("Galeri Demo · 0.76.0");
      // 0.85.0'daki site 0.78.0'ı geçmiştir, beklemez.
      await expect(bekleyenler).not.toContainText("Atölye Deneme");
      await taraVeKaydir("sürüm notu");

      await bekleyenler.getByRole("link", { name: "Galeri Demo · 0.76.0" }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/surumler\/aralik\?eski=0\.76\.0&yeni=/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Galeri Demo: 0.76.0 →");
      await expect(page.getByRole("alert").first()).toContainText("0.78.0");
      await expect(bolum(metin("sahip.surumler.aralik.yapilacaklar"))).toContainText(
        "EPOSTA_ANAHTARI",
      );
      await taraVeKaydir("aradaki sürümler");

      // Bilinmeyen sürüm ve ters aralık bulunamadı (aynı oturumla istenir, konsola düşmez).
      expect((await page.request.get("/surumler/9.9.9")).status()).toBe(404);
      expect((await page.request.get("/surumler/aralik?eski=0.85.0&yeni=0.76.0")).status()).toBe(
        404,
      );
      expect(hatalar).toEqual([]);
    } finally {
      rmSync(kok, { recursive: true, force: true });
    }
  });
});

// Denetim ekranı (kart 0425): raporlar doğrudan veritabanına servisle yazılır; kendi istemci adresinden gelir.
test.describe("Denetim", () => {
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.40.8.5" } });

  test("Denetim: boş hâl, gelmeyen hafta, raporun sayfası; iki renk ve üç genişlik", async ({
    page,
  }) => {
    const hatalar = konsoluDinle(page);
    const vt = baglan(process.env["SAHIP_VERITABANI_ADRESI"] ?? "");
    try {
      await vt.delete(denetimRaporlari);
      await vt.delete(sahipEpostalari);
      await page.setViewportSize({ width: 1280, height: 900 });
      await kodlaGir(page, sifre);
      await sayfaHazir(page);
      const menu = page.getByRole("link", { name: metin("sahip.denetim.baslik") });
      await menu.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/denetim$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        metin("sahip.denetim.baslik"),
      );
      await expect(
        page.getByRole("heading", { name: metin("sahip.denetim.liste.bos.baslik") }),
      ).toBeVisible();
      await tara(page, "denetim boş");

      // İki hafta önce biten tek rapor: bu hafta ve geçen hafta gelmedi.
      const bitis = new Date(Date.now() - 15 * 86_400_000);
      const bulgu = {
        onem: "kritik" as const,
        bakis: "bozma" as const,
        parca: "bozma-orneklemesi" as const,
        kanit: ["bozma uygulanınca test yeşil kaldı"],
        okuyarakBulundu: false,
        durum: "yeni" as const,
      };
      const { kimlik } = await raporuKaydet(vt, {
        surum: 1,
        hafta: "2026-47",
        baslangic: new Date(bitis.getTime() - 2_460_000).toISOString(),
        bitis: bitis.toISOString(),
        kayit: "b".repeat(40),
        sonuc: "tamam",
        yapilmayanlar: [],
        calisamamaNedenleri: [],
        gunlukTemiz: true,
        bulgular: [
          {
            ...bulgu,
            anahtar: "a",
            baslik: "Görevli <b>fiyatı</b> değiştirebiliyor",
            guvenlik: true,
          },
          {
            ...bulgu,
            anahtar: "b",
            onem: "yuksek",
            bakis: "sebepsiz-dusen",
            parca: "test-gecmisi",
            baslik: "Sebepsiz düşen test",
            guvenlik: false,
            durum: "suren",
            kart: { tur: "var", no: "0067" },
          },
          {
            ...bulgu,
            anahtar: "c",
            onem: "orta",
            bakis: "kural-uyumu",
            parca: "okuma",
            baslik: "Kopyalanmış bekleme",
            guvenlik: false,
            okuyarakBulundu: true,
            durum: "duzelen",
          },
        ],
        bozmalar: [],
        olcumler: {
          bozma: { toplam: 20, kirmizi: 19, kayip: 1, bayat: 0, olculemedi: 0, yapilmadi: 0 },
          hat: { okunan: 412, okunamayan: 6 },
          mekanikDenetim: 59,
          okunanKurallar: [],
        },
        maliyet: { sureSn: 603, denetciUsd: 1.46 },
      });
      // Kart 0430: özet e-postası gönderildi, Resend geri döndüğünü bildirdi.
      await vt.update(denetimRaporlari).set({ eposta: "gonderildi" });
      await vt.insert(sahipEpostalari).values({
        tur: "denetim",
        kaynak: kimlik,
        alici: "a***@ornek.test",
        hizmet_kimligi: randomUUID(),
        durum: "geri-dondu",
        durum_ani: new Date(),
      });
      await page.reload();
      await sayfaHazir(page);
      await expect(
        page.getByRole("alert").filter({ hasText: metin("sahip.denetim.liste.gelmediBaslik") }),
      ).toBeVisible();
      await expect(
        page.getByText(metin("sahip.denetim.liste.eposta.geri-dondu")).first(),
      ).toBeVisible();
      const raporBaglantisi = page.getByRole("link", { name: /^Hafta 47 · / });
      await expect(raporBaglantisi).toBeVisible();
      await expect(page.getByText(metin("sahip.denetim.liste.gelmedi")).first()).toBeVisible();
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `denetim listesi ${ad} ${renk}`);
          await yanaKaymaz(page, `denetim listesi ${ad} ${renk}`);
        }
      }

      await page.setViewportSize({ width: 1280, height: 900 });
      await raporBaglantisi.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`/denetim/${kimlik}$`));
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Hafta 47");
      const bulgular = page.getByRole("region", { name: /Bulgular, önem sırasıyla · 2/ });
      // Başlık yazı olarak çizilir; güvenlik bulgusu yalnız panelde olduğunu söyler.
      await expect(bulgular).toContainText("Görevli <b>fiyatı</b> değiştirebiliyor");
      await expect(bulgular).toContainText(metin("sahip.denetim.rapor.guvenlik"));
      await expect(bulgular).toContainText(metin("sahip.denetim.rapor.kartDuzeltmeyle"));
      await expect(bulgular).toContainText("Kart 0067");
      await expect(
        page.getByRole("region", { name: /Geçen haftadan düzelenler · 1/ }),
      ).toContainText("Kopyalanmış bekleme");
      await expect(
        page.getByRole("link", { name: metin("sahip.denetim.rapor.indir") }),
      ).toHaveAttribute("href", new RegExp(`denetim-raporu-indir\\?kimlik=${kimlik}$`));
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `denetim raporu ${ad} ${renk}`);
          await yanaKaymaz(page, `denetim raporu ${ad} ${renk}`);
        }
      }
      expect(hatalar).toEqual([]);
    } finally {
      await vt.delete(denetimRaporlari);
      await vt.delete(sahipEpostalari);
      await vt.$client.end();
    }
  });
});

// Olaylar (kart 0441, karar 0257): bekçinin uyarısından açılmış olay bağlı uyarısıyla görünür; elle olay klavyeyle açılır
// (boş başlığın hatası), adımı işaretlenir, kapanış notu boş gönderilince özete, kişisel veriyle alanın hatasına düşer,
// notla kapanır. Liste, olay, pencere, kapanış ve kapanmış olay iki renkte ve üç genişlikte taranır. Olaylar silinmez:
// test kendi başlıklarını rastgele ekle ayırır.
test.describe("Olaylar", () => {
  test.use({ extraHTTPHeaders: { "x-forwarded-for": "10.40.8.6" } });

  test("Olaylar: uyarıdan ve elle açılan olay, adım, kapanış notu; iki renk ve üç genişlik", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    // Kişisel veriyle kapanış ve şablon yeri kalmış haber bilerek reddedilir (400, doğrulama); alıcısız kapalı sitenin
    // haberi 422 (kart 0442).
    const hatalar = konsoluDinle(page, { haric: (ileti) => /status of (400|422)/.test(ileti) });
    const vt = baglan(process.env["SAHIP_VERITABANI_ADRESI"] ?? "");
    const ek = randomUUID().slice(0, 6);
    const butunGenisliklerde = async (ne: string) => {
      for (const renk of renkler) {
        for (const [ad, en] of genislikler) {
          await page.emulateMedia({ colorScheme: renk });
          await page.setViewportSize({ width: en, height: 900 });
          await tara(page, `${ne} ${ad} ${renk}`);
          await yanaKaymaz(page, `${ne} ${ad} ${renk}`);
        }
      }
      await page.emulateMedia({ colorScheme: "light" });
      await page.setViewportSize({ width: 1280, height: 900 });
    };
    try {
      // Bekçinin açtığı uyarı ve onun olayı (bekçinin işlemindeki çağrının aynısı).
      const [uyari] = await vt
        .insert(bekciUyarilari)
        .values({
          kontrol: "disk",
          yer: "sunucu",
          ilk_neden: "disk yüzde 92 dolu",
          son_neden: "disk yüzde 92 dolu",
          acilma: new Date(Date.now() - 20 * 60_000),
          acilis_bildirimi: "gonderildi",
        })
        .returning();
      if (uyari === undefined) throw new Error("uyarı yazılamadı");
      const bekcininBasligi = `Sunucu: Disk ${ek}`;
      await vt.transaction((islem) =>
        uyaridanOlay(islem, {
          uyari: { ...uyari, kontrol: "disk" },
          baslik: bekcininBasligi,
          satista: false,
        }),
      );

      await page.setViewportSize({ width: 1280, height: 900 });
      await kodlaGir(page, sifre);
      await sayfaHazir(page);
      const menuBaglantisi = page.getByRole("link", { name: metin("sahip.olay.baslik") });
      await menuBaglantisi.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/olaylar$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(metin("sahip.olay.baslik"));
      await expect(page.getByRole("link", { name: bekcininBasligi })).toBeVisible();
      await butunGenisliklerde("olaylar");

      // Bekçinin olayı: bağlı uyarı görünür.
      await page.getByRole("link", { name: bekcininBasligi }).focus();
      await page.keyboard.press("Enter");
      await sayfaHazir(page);
      await expect(
        page.getByRole("region", { name: metin("sahip.olay.ekran.uyarilar") }),
      ).toContainText("disk yüzde 92 dolu");
      await page.goto("/olaylar");
      await sayfaHazir(page);

      // Elle olay: boş başlığın hatası alanda, sonra klavyeyle açılır.
      const ac = page.getByRole("button", { name: metin("sahip.olay.olayAc") });
      await ac.focus();
      await page.keyboard.press("Enter");
      const pencere = page.getByRole("dialog", { name: metin("sahip.olay.acmaPenceresi.baslik") });
      await expect(pencere).toBeVisible();
      await pencere
        .getByRole("button", { name: metin("sahip.olay.acmaPenceresi.ac") })
        .press("Enter");
      const baslikAlani = pencere.getByLabel(metin("sahip.olay.alan.baslik"));
      await expect(baslikAlani).toBeFocused();
      await expect(baslikAlani).toHaveAttribute("aria-invalid", "true");
      await butunGenisliklerde("olay aç penceresi");
      const elleBaslik = `Elle olay ${ek}`;
      await baslikAlani.fill(elleBaslik);
      await baslikAlani.press("Enter");
      await expect(page).toHaveURL(/\/olaylar\/[0-9a-f-]{36}$/);
      await sayfaHazir(page);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(elleBaslik);

      // Adım klavyeyle işaretlenir.
      const adi = metin("sahip.olay.adim.kapsam.ad");
      const isaretle = page.getByRole("button", {
        name: doldur(metin("sahip.olay.ekran.isaretle"), { adim: adi }),
      });
      await isaretle.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("button", {
          name: doldur(metin("sahip.olay.ekran.isaretiKaldir"), { adim: adi }),
        }),
      ).toBeVisible();
      await butunGenisliklerde("olay");

      // Kapsamı düzenle penceresi taranır, Escape kapatır, odak düğmeye döner.
      const duzenle = page.getByRole("button", { name: metin("sahip.olay.ekran.duzenle") });
      await duzenle.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("dialog", { name: metin("sahip.olay.duzenlemePenceresi.baslik") }),
      ).toBeVisible();
      await tara(page, "kapsamı düzenle");
      await page.keyboard.press("Escape");
      await expect(duzenle).toBeFocused();

      // Kapanış notu.
      await page.getByRole("link", { name: metin("sahip.olay.ekran.kapatVeNotYaz") }).focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/kapanis$/);
      await sayfaHazir(page);
      const kaydet = page.getByRole("button", { name: metin("sahip.olay.kapanis.kaydet") });
      await kaydet.focus();
      await page.keyboard.press("Enter");
      await ozetOdaktaOlmali(page, [metin("sahip.olay.alan.neOldu")], 5);
      await butunGenisliklerde("kapanış notu hatalı");
      const alan = (ad: string) =>
        page.getByLabel(metin(`sahip.olay.alan.${ad}` as never), { exact: true });
      await alan("neOldu").fill("Deneme olayı açıldı.");
      await alan("neden").fill("Tarayıcı testi.");
      await alan("yapilanlar").fill("Adımlar işaretlendi.");
      await alan("etkisi").fill("Yok. İletişim: musteri@ornek.test");
      await alan("acilanKartlar").fill("Kart gerekmedi: deneme.");
      await kaydet.focus();
      await page.keyboard.press("Enter");
      await expect(alan("etkisi")).toBeFocused();
      await expect(page.getByText(metin("sahip.olay.hata.kisiselVeri"))).toBeVisible();
      await alan("etkisi").fill("Yok.");
      await kaydet.focus();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/olaylar\/[0-9a-f-]{36}$/);
      await sayfaHazir(page);
      await expect(page.getByRole("region", { name: metin("sahip.olay.ekran.not") })).toContainText(
        "Adımlar işaretlendi.",
      );
      await expect(
        page.getByRole("link", { name: metin("sahip.olay.ekran.kapatVeNotYaz") }),
      ).toHaveCount(0);
      await butunGenisliklerde("kapanmış olay");

      await page.goto("/olaylar");
      await sayfaHazir(page);
      await expect(page.getByRole("region", { name: /Kapananlar/ })).toContainText(elleBaslik);

      // Mağaza sahibine haber (kart 0442): gerçek mağazanın olayında pencere klavyeyle açılır, konu ve metin
      // şablondan gelir; doldurulmamış şablon yeri metnin alanında reddedilir; alıcıları hiç okunmamış kapalı sitede
      // haber gitmez; son okunan alıcılar pencerede sayısıyla yazar. Gerçek e-posta gitmez (testte gönderen yok).
      const haberKodu = `haber${ek}`;
      const haberYeri = `deneme/${haberKodu}`;
      sahteSiteKur(process.env["SUNUCU_KAYITLARI"] ?? "", haberKodu, { gorunenAd: "Haber Atölye" });
      // Haber yalnız satıştaki mağazaya (karar 0253): yoklamanın son cevabı satışta der.
      await vt.insert(siteDurumlari).values({
        site: haberYeri,
        sonuc: "ulasilamadi",
        deneme_zamani: new Date(),
        sure_ms: 10,
        cevap: sahteDurumCevabi({ satis: { satista: true, siparisAliyor: true } }),
        cevap_zamani: new Date(Date.now() - 10 * 60_000),
      });
      const haberOlayi = await olayAc(
        vt,
        {
          baslik: `Haber olayı ${ek}`,
          tur: "site-erisilemez",
          onem: "kritik",
          siteler: [haberYeri],
          baslangic: null,
        },
        new Date(),
      );
      await page.goto(`/olaylar/${haberOlayi}`);
      await sayfaHazir(page);
      const haberDugmesi = page.getByRole("button", { name: metin("sahip.olay.haber.dugme") });
      await haberDugmesi.focus();
      await page.keyboard.press("Enter");
      const haberPenceresi = page.getByRole("dialog", {
        name: metin("sahip.olay.haber.pencereBaslik"),
      });
      await expect(haberPenceresi).toBeVisible();
      await expect(haberPenceresi.getByLabel(metin("sahip.olay.haber.konu"))).toHaveValue(
        doldur(metin("sahip.olay.haber.sablon.acilis.konu"), { site: "Haber Atölye" }),
      );
      await expect(haberPenceresi.getByText(metin("sahip.olay.haber.aliciYok"))).toBeVisible();
      await butunGenisliklerde("haber penceresi");
      const gonder = haberPenceresi.getByRole("button", { name: metin("sahip.olay.haber.gonder") });
      await gonder.focus();
      await page.keyboard.press("Enter");
      const metinAlani = haberPenceresi.getByLabel(metin("sahip.olay.haber.metin"), {
        exact: true,
      });
      await expect(metinAlani).toBeFocused();
      await expect(haberPenceresi.getByText(metin("sahip.olay.hata.yerTutucu"))).toBeVisible();
      await tara(page, "haber penceresi hatalı");
      await metinAlani.fill(
        "Ödeme adımında bir sorun var. Bir sonraki bilgi en geç 13.00'te gelecek.",
      );
      await gonder.focus();
      await page.keyboard.press("Enter");
      await expect(
        haberPenceresi.getByText(metin("sahip.olay.hata.aliciBilinmiyor"), { exact: true }),
      ).toBeVisible();
      // Site açıkken okunmuş alıcılar: pencere sayısını ve anını yazar.
      await vt
        .insert(haberAlicilari)
        .values({ yer: haberYeri, alicilar: ["sahip@ornek.test"], an: new Date() });
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await page.goto(`/olaylar/${haberOlayi}`);
      await sayfaHazir(page);
      await haberDugmesi.focus();
      await page.keyboard.press("Enter");
      await expect(haberPenceresi).toBeVisible();
      await expect(haberPenceresi.getByText(/\(1\), /)).toBeVisible();
      await page.keyboard.press("Escape");
      expect(hatalar).toEqual([]);
    } finally {
      await vt.$client.end();
    }
  });
});
