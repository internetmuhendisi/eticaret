// Trendyol siparişinin paneldeki görünüşü tarayıcıda (kart 0389, karar 0234): testin ürünü sitede tükenmiş, Trendyol'dan
// gelen paket (çekirdeğin kanal siparişi olarak, arka plan süreci yerine testin kendisi kurar) "stok yetmedi" işaretlidir.
// Mağaza sahibi menüden klavyeyle Siparişler'e gelir, Kaynak süzgecini klavyeyle açıp Trendyol'u seçer (adrese yazılır,
// şeritte görünür), satırda Trendyol rozeti ve "Stok yetmedi" işareti vardır; siparişi klavyeyle açar. Ayrıntıda stok
// yetmedi uyarısı ürünün stoğuna bağlantıyla, satış kanalı bilgisi, Trendyol kartı (sipariş ve paket numarası, durumu,
// kargo), müşterinin e-postası yerine açıklama vardır; durum işlemi, iptal ve adres düzeltmesi yoktur. Liste, açık süzgeç
// ve ayrıntı iki renkte ve üç genişlikte taranır, yana kaymaz, konsolda hata yok. Sonunda sipariş kanalda iptal edilir:
// paylaşılan veritabanında "Bakılması gereken"de kalmaz.
// Kart 0390: stok yetmedi uyarısında "Stoğu düzeltip hazırla" klavyeyle (stok yokken hatası söylenir, stok gelince
// stoktan düşer, uyarı kalkar, Trendyol kartında bildirim sırada); ikinci siparişte komut çubuğunun "Hazırlamaya al"ı
// ve Trendyol kartındaki "Trendyol'a tedarik edilemedi bildir" onay penceresiyle (Escape vazgeçer, onay iptal eder);
// pencere ve kart iki renkte ve üç genişlikte taranır. Bildirimi gönderen arka plan süreci yoktur: satır sırada kalır.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { eq, sql } from "drizzle-orm";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { trendyolSiparisleri } from "../../eklentiler/trendyol-baglantisi/model";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { birimFiyatlari } from "../../moduller/fiyat/model";
import { kanalSiparisi } from "../../moduller/siparis/kanal";
import { birimStoklari } from "../../moduller/stok/model";
import { urunBirimleri, urunler } from "../../moduller/urun/model";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { siparisAyrintisiAdresi } from "../../yonetim-paneli/adresler";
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
const ek = randomBytes(3).toString("hex");
const urunAdi = `Deneme Trendyol Bere ${ek}`;
// Gerçek Trendyol'un numaralarıyla çakışmayacak kadar büyük.
const paket = String(9_800_000_000 + Math.floor(Math.random() * 1_000_000));
const trendyolNumarasi = `TY-${ek}`;
const paket2 = String(Number(paket) + 1);
let urun = "";
let birimKimligi = "";
let numara = "";
let numara2 = "";

test.beforeAll(async () => {
  const site = calisanSite();
  const [u] = await vt
    .insert(urunler)
    .values({ ad: urunAdi, adres_adi: `deneme-${randomUUID().slice(0, 8)}`, durum: "yayinda" })
    .returning({ kimlik: urunler.kimlik });
  urun = u?.kimlik ?? "";
  const [birim] = await vt
    .insert(urunBirimleri)
    .values({ urun_kimligi: urun, barkod: null })
    .returning({ kimlik: urunBirimleri.kimlik });
  await vt.insert(birimFiyatlari).values({
    birim_kimligi: birim?.kimlik ?? "",
    satis_fiyati: 14_990,
    para_birimi: site.ayarlar.paraBirimi,
  });
  // Tükenmiş: Trendyol'un siparişine stok yetmez.
  await vt.insert(birimStoklari).values({ birim_kimligi: birim?.kimlik ?? "", miktar: 0 });
  const kurulan = await kanalSiparisi(site).kur(vt, {
    kanal: "trendyol",
    kanalNumarasi: paket,
    siparisAni: new Date(),
    teslimat: {
      ad: "Deniz",
      soyad: "Kaya",
      telefon: undefined,
      adres: { ulke: site.ayarlar.satisUlkeleri[0] ?? "TR", adres: "Deneme Sok. 1" },
    },
    fatura: { tur: "bireysel", adresAyni: true },
    kalemler: [{ birim: birim?.kimlik ?? "", adet: 1, birimTutari: 14_990, tutar: 14_990 }],
  });
  expect(kurulan.stokYetmedi).toBe(true);
  numara = kurulan.numara;
  birimKimligi = birim?.kimlik ?? "";
  await vt.insert(trendyolSiparisleri).values({
    paket_kimligi: paket,
    trendyol_numarasi: trendyolNumarasi,
    durum: "Created",
    paket_zamani: new Date(),
    siparis_kimligi: kurulan.kimlik,
  });
});

// Kart 0390: stoğu yeten ikinci sipariş (hazırlama ve tedarik edilemedi için).
const ikinciSiparisiKur = async () => {
  const site = calisanSite();
  await vt
    .update(birimStoklari)
    .set({ miktar: sql`${birimStoklari.miktar} + 1` })
    .where(eq(birimStoklari.birim_kimligi, birimKimligi));
  const kurulan = await kanalSiparisi(site).kur(vt, {
    kanal: "trendyol",
    kanalNumarasi: paket2,
    siparisAni: new Date(),
    teslimat: {
      ad: "Deniz",
      soyad: "Kaya",
      telefon: undefined,
      adres: { ulke: site.ayarlar.satisUlkeleri[0] ?? "TR", adres: "Deneme Sok. 1" },
    },
    fatura: { tur: "bireysel", adresAyni: true },
    kalemler: [{ birim: birimKimligi, adet: 1, birimTutari: 14_990, tutar: 14_990 }],
  });
  expect(kurulan.stokYetmedi).toBe(false);
  numara2 = kurulan.numara;
  await vt.insert(trendyolSiparisleri).values({
    paket_kimligi: paket2,
    trendyol_numarasi: `${trendyolNumarasi}-2`,
    durum: "Created",
    paket_zamani: new Date(),
    siparis_kimligi: kurulan.kimlik,
  });
};

test.afterAll(async () => {
  for (const p of [paket, paket2]) {
    await kanalSiparisi(calisanSite()).iptalEt(vt, { kanal: "trendyol", kanalNumarasi: p });
  }
  await vt.update(urunler).set({ silinme_zamani: sql`now()` }).where(eq(urunler.kimlik, urun));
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

test("Trendyol siparişi: klavyeyle kaynak süzgeci, rozet ve işaret, ayrıntıda stok yetmedi ve Trendyol kartı; tarama", async ({
  page,
}) => {
  test.setTimeout(240_000);
  // Stok yokken "Stoğu düzeltip hazırla" bilerek denenir: ucun 422'si (iş kuralı) beklenir.
  const konsol = konsoluDinle(page, { haric: (m) => m.includes("status of 422") });
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());
  const menudeki = page
    .getByRole("navigation", { name: metin("yonetim.cerceve.menu") })
    .getByRole("link", { name: metin("yonetim.sayfa.siparisler.ad") });
  await menudeki.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/yonetim\/siparisler$/);
  await sayfaHazir(page);

  // Kaynak süzgeci açılır menüden klavyeyle.
  const dugme = page.getByRole("button", { name: metin("yonetim.siparisler.kaynakSuzgeci") });
  await dugme.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await tara(page, "kaynak süzgeci açık");
  await menu.getByRole("menuitemcheckbox", { name: metin("ortak.siparisKanali.trendyol") }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\?kaynak=trendyol$/);
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await sayfaHazir(page);
  await expect(
    page.getByRole("link", {
      name: doldur(metin("yonetim.liste.suzgeciKaldir"), {
        ad: `${metin("yonetim.siparisler.kaynakSuzgeci")}: ${metin("ortak.siparisKanali.trendyol")}`,
      }),
    }),
  ).toBeVisible();
  const tablo = page.getByRole("table");
  const satir = tablo.getByRole("row", { name: new RegExp(numara) });
  await expect(satir).toContainText(metin("ortak.siparisKanali.trendyol"));
  await expect(satir).toContainText(metin("yonetim.siparisler.stokYetmedi"));
  await ikiRenkUcGenislik(page, "Trendyol süzgeçli sipariş listesi");

  // Ayrıntı klavyeyle açılır.
  await satir
    .getByRole("link", { name: doldur(metin("yonetim.siparisler.ayrintiAdi"), { numara }) })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(siparisAyrintisiAdresi(numara).replace("?", "\\?")));
  await sayfaHazir(page);
  const uyari = page
    .getByRole("alert")
    .filter({ hasText: metin("yonetim.siparis.stokYetmedi.baslik") });
  await expect(uyari).toBeVisible();
  const stokBaglantisi = uyari.getByRole("link", {
    name: doldur(metin("yonetim.siparis.stokYetmedi.urun"), { ad: urunAdi }),
  });
  await expect(stokBaglantisi).toHaveAttribute("href", new RegExp(`${urun}#urun-stok$`));
  await expect(uyari).toContainText(
    doldur(metin("yonetim.siparis.stokYetmedi.satir"), { ad: urunAdi, adet: "1", stok: "0" }),
  );
  await expect(page.getByText(metin("yonetim.siparis.kanal.islemler"))).toBeVisible();
  await expect(page.getByText(metin("yonetim.siparis.kanal.tutarlar"))).toBeVisible();
  const kart = page
    .getByRole("heading", { name: metin("yonetim.trendyol.siparisKarti.baslik"), exact: true })
    .locator("..");
  await expect(kart).toContainText(trendyolNumarasi);
  await expect(kart).toContainText(paket);
  await expect(kart).toContainText(metin("yonetim.trendyol.paketDurumu.Created"));
  await expect(kart).toContainText(metin("yonetim.trendyol.siparisKarti.kargoTrendyol"));
  await expect(page.getByText(metin("yonetim.siparis.musteri.epostaKanal"))).toBeVisible();
  // Panelin işlemleri yok: iade ve iptal, kargoya verme, adres düzeltmesi.
  await expect(page.getByRole("button", { name: metin("yonetim.eylem.kargoyaVer") })).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: metin("yonetim.eylem.siparisIptal") })).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: metin("yonetim.siparis.adres.duzelt"), exact: true }),
  ).toHaveCount(0);
  // Fatura panelden eklenir, Trendyol'a bağlantı olarak gider (kart 0390); müşteriye not seçilemez (müşteriye
  // sitenin e-postası ve takibi yoktur).
  await expect(
    page.getByRole("button", { name: metin("yonetim.siparis.fatura.ekle") }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: metin("yonetim.siparis.notlar.musteri") }),
  ).toHaveCount(0);
  await ikiRenkUcGenislik(page, "Trendyol siparişinin ayrıntısı");

  // Kart 0390: uyarının düğmeleri. Stok yokken "Stoğu düzeltip hazırla" nedeni söyler, hiçbir şey değişmez.
  await expect(
    uyari.getByRole("button", { name: metin("yonetim.trendyol.siparisIslemi.tedarikEdilemedi") }),
  ).toBeVisible();
  // Komut çubuğunda hazırlamaya alma yok: önce stok.
  await expect(
    page.getByRole("button", { name: metin("yonetim.eylem.hazirlamayaAl") }),
  ).toHaveCount(0);
  const tamamla = uyari.getByRole("button", {
    name: metin("yonetim.trendyol.siparisIslemi.stokTamamla"),
  });
  await tamamla.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(metin("yonetim.trendyol.siparisIslemi.hata.stokYetmiyor")),
  ).toBeVisible();
  await expect(uyari).toBeVisible();

  // Stok bağlantısı klavyeyle ürünün stok bölümüne gider.
  await stokBaglantisi.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`${urun}#urun-stok$`));
  await sayfaHazir(page);

  // Stok gelince "Stoğu düzeltip hazırla" stoktan düşer, uyarı kalkar, bildirim sırada.
  await vt
    .update(birimStoklari)
    .set({ miktar: 2 })
    .where(eq(birimStoklari.birim_kimligi, birimKimligi));
  await page.goto(siparisAyrintisiAdresi(numara));
  await sayfaHazir(page);
  const tamamlaYeni = page.getByRole("button", {
    name: metin("yonetim.trendyol.siparisIslemi.stokTamamla"),
  });
  await tamamlaYeni.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(metin("yonetim.trendyol.siparisIslemi.stokTamamlandi")),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: metin("yonetim.trendyol.siparisKarti.baslik"), exact: true }),
  ).toBeFocused();
  await expect(
    page.getByRole("alert").filter({ hasText: metin("yonetim.siparis.stokYetmedi.baslik") }),
  ).toHaveCount(0);
  await expect(kart).toContainText(
    doldur(metin("yonetim.trendyol.siparisKarti.bildirim.bekliyor"), {
      ne: metin("yonetim.trendyol.siparisKarti.bildirimTuru.hazirla"),
      zaman: "",
    }),
  );
  expect(
    (await vt.select().from(birimStoklari).where(eq(birimStoklari.birim_kimligi, birimKimligi)))[0]
      ?.miktar,
  ).toBe(1);
  expect(konsol).toEqual([]);
});

test("Trendyol siparişi: klavyeyle hazırlamaya alma ve onaylı tedarik edilemedi; pencere ve kart taranır (kart 0390)", async ({
  page,
}) => {
  test.setTimeout(240_000);
  await ikinciSiparisiKur();
  const konsol = konsoluDinle(page);
  await ayriBaglanti(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await paneleGir(page, yoneticiAc());
  await page.goto(siparisAyrintisiAdresi(numara2));
  await sayfaHazir(page);
  const hazirla = page.getByRole("button", { name: metin("yonetim.eylem.hazirlamayaAl") });
  await hazirla.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(metin("yonetim.trendyol.siparisIslemi.hazirlandi"))).toBeVisible();
  await expect(hazirla).toHaveCount(0);
  // Kalkan düğmenin odağı Trendyol kartının başlığına geçer (gövdeye düşmez).
  const kartBasligi = page.getByRole("heading", {
    name: metin("yonetim.trendyol.siparisKarti.baslik"),
    exact: true,
  });
  await expect(kartBasligi).toBeFocused();
  const kart = page
    .getByRole("heading", { name: metin("yonetim.trendyol.siparisKarti.baslik"), exact: true })
    .locator("..");
  await expect(kart).toContainText(metin("yonetim.trendyol.siparisKarti.bildirimTuru.hazirla"));
  await ikiRenkUcGenislik(page, "Trendyol kartı bildirimiyle");

  // Tedarik edilemedi: onay penceresi; Escape vazgeçer, odak düğmeye döner.
  const tedarik = kart.getByRole("button", {
    name: metin("yonetim.trendyol.siparisIslemi.tedarikEdilemedi"),
  });
  await tedarik.focus();
  await page.keyboard.press("Enter");
  const pencere = page.getByRole("alertdialog");
  await expect(pencere).toBeVisible();
  await expect(pencere).toContainText(metin("yonetim.trendyol.siparisIslemi.onay.baslik"));
  await ikiRenkUcGenislik(page, "tedarik edilemedi onayı");
  await page.keyboard.press("Escape");
  await expect(pencere).toBeHidden();
  await expect(tedarik).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(pencere).toBeVisible();
  await pencere
    .getByRole("button", { name: metin("yonetim.trendyol.siparisIslemi.onay.dugme") })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(metin("yonetim.trendyol.siparisIslemi.tedarikBildirildi")),
  ).toBeVisible();
  await expect(kartBasligi).toBeFocused();
  await expect(page.getByText(metin("ortak.siparisDurumu.iptal")).first()).toBeVisible();
  await expect(tedarik).toHaveCount(0);
  expect(konsol).toEqual([]);
});
