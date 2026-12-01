// Ürünlerin Trendyol'a gönderilmesi tarayıcıda (kart 0387): mağaza sahibi Ürünler listesinde testin ürününü Trendyol
// sütununda "Gönderilmedi" görür, satırı boşlukla seçer, toplu işlem çubuğunun "Trendyol'a gönder"iyle önizleme
// penceresini açar (gönderilecek ve gönderilemeyen nedeniyle), gönderir; satır "Gönderiliyor" olur. Testlerde arka
// plan süreci yoktur: eşitlemeyi test kendisi sahte Trendyol'la çalıştırır, Trendyol ürünü reddeder. Ret listede ve
// Trendyol süzgeciyle, ürün ekranının Trendyol bölümünde nedeniyle görünür; "Yeniden gönder" klavyeyle gönderir.
// Liste, önizleme penceresi ve ürün ekranı iki renkte ve üç genişlikte taranır, yana kaymaz, konsolda hata yok.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { eq, inArray, sql } from "drizzle-orm";
import sharp from "sharp";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { trendyolEsitlemesi } from "../../eklentiler/trendyol-baglantisi/esitleme";
import {
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkaEslesmeleri,
  trendyolMarkalari,
  trendyolUrunleri,
} from "../../eklentiler/trendyol-baglantisi/model";
import {
  type SahteTrendyol,
  sahteTrendyolAc,
} from "../../eklentiler/trendyol-baglantisi/testler/sahte-trendyol";
import { trendyolIstemcisi } from "../../eklentiler/trendyol-baglantisi/trendyol";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { gorselKaydet } from "../../moduller/dosya/servis";
import { birimFiyatlari } from "../../moduller/fiyat/model";
import { kategoriler, urunKategorileri } from "../../moduller/kategori/model";
import { markalar, urunMarkalari } from "../../moduller/marka/model";
import { birimStoklari } from "../../moduller/stok/model";
import { urunBirimleri, urunGalerisi, urunler } from "../../moduller/urun/model";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { urunEkraniAdresi, urunlerAdresi } from "../../yonetim-paneli/adresler";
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
const yaprak = 9_871_002;
const trMarka = 9_871_005;
const ek = randomBytes(3).toString("hex");
const urunAdi = `Deneme Trendyol Atkı ${ek}`;
const eksikAdi = `Deneme Barkodsuz ${ek}`;
const hesap = { saticiNumarasi: "4821", anahtar: `a-${ek}`, gizli: `g-${ek}` };
let sahte: SahteTrendyol;
let kategori = "";
let marka = "";
let urun = "";
let eksikUrun = "";
let barkod = "";

const yeniBarkod = (): string => {
  const govde = `869${String(Math.floor(Math.random() * 1e9)).padStart(9, "0")}`;
  const toplam = [...govde].reduce((t, r, i) => t + Number(r) * (i % 2 === 0 ? 1 : 3), 0);
  return `${govde}${(10 - (toplam % 10)) % 10}`;
};

test.beforeAll(async () => {
  sahte = await sahteTrendyolAc(hesap);
  await vt.insert(trendyolKategorileri).values({
    kimlik: yaprak,
    ad: "Atkı",
    ust_kimligi: null,
    yaprak: true,
    yol: `Dnm Aksesuar ${ek} › Atkı`,
    arama_anahtari: `dnm aksesuar ${ek} › atki`,
    ozellik_alinma_zamani: new Date(),
  });
  await vt
    .insert(trendyolMarkalari)
    .values({ kimlik: trMarka, ad: `Dnm Marka ${ek}`, arama_anahtari: `dnm marka ${ek}` });
  const [k] = await vt
    .insert(kategoriler)
    .values({ ad: `Deneme Aksesuar ${ek}`, adres_adi: `deneme-aksesuar-${ek}` })
    .returning({ kimlik: kategoriler.kimlik });
  const [m] = await vt
    .insert(markalar)
    .values({ ad: `Deneme Marka ${ek}`, adres_adi: `deneme-marka-${ek}` })
    .returning({ kimlik: markalar.kimlik });
  kategori = k?.kimlik ?? "";
  marka = m?.kimlik ?? "";
  await vt
    .insert(trendyolKategoriEslesmeleri)
    .values({ kategori_kimligi: kategori, trendyol_kategori: yaprak });
  await vt
    .insert(trendyolMarkaEslesmeleri)
    .values({ marka_kimligi: marka, trendyol_marka: trMarka });
  const urunAc = async (ad: string, b: string | null) => {
    const [u] = await vt
      .insert(urunler)
      .values({ ad, adres_adi: `deneme-${randomUUID().slice(0, 8)}`, durum: "yayinda" })
      .returning({ kimlik: urunler.kimlik });
    const kimlik = u?.kimlik ?? "";
    await vt.insert(urunKategorileri).values({ urun_kimligi: kimlik, kategori_kimligi: kategori });
    await vt.insert(urunMarkalari).values({ urun_kimligi: kimlik, grup_kimligi: marka });
    const [birim] = await vt
      .insert(urunBirimleri)
      .values({ urun_kimligi: kimlik, barkod: b, agirlik_gram: 300 })
      .returning({ kimlik: urunBirimleri.kimlik });
    await vt.insert(birimFiyatlari).values({
      birim_kimligi: birim?.kimlik ?? "",
      satis_fiyati: 24_990,
      para_birimi: calisanSite().ayarlar.paraBirimi,
    });
    await vt.insert(birimStoklari).values({ birim_kimligi: birim?.kimlik ?? "", miktar: 5 });
    // Gerçek görsel (boyutlarıyla): panelin önizlemesi açılır.
    const gorsel = await gorselKaydet(
      vt,
      await sharp({
        create: { width: 600, height: 600, channels: 3, background: { r: 240, g: 240, b: 240 } },
      })
        .png()
        .toBuffer(),
    );
    if (!gorsel.tamam) throw new Error(gorsel.hata);
    await vt.insert(urunGalerisi).values({
      urun_kimligi: kimlik,
      tur: "gorsel",
      dosya_kimligi: gorsel.dosya.kimlik,
      alternatif_metin: ad,
    });
    return kimlik;
  };
  barkod = yeniBarkod();
  urun = await urunAc(urunAdi, barkod);
  eksikUrun = await urunAc(eksikAdi, null);
});

test.afterAll(async () => {
  await vt
    .delete(trendyolUrunleri)
    .where(inArray(trendyolUrunleri.urun_kimligi, [urun, eksikUrun]));
  await vt
    .delete(trendyolKategoriEslesmeleri)
    .where(eq(trendyolKategoriEslesmeleri.kategori_kimligi, kategori));
  await vt
    .delete(trendyolMarkaEslesmeleri)
    .where(eq(trendyolMarkaEslesmeleri.marka_kimligi, marka));
  await vt.delete(trendyolKategorileri).where(eq(trendyolKategorileri.kimlik, yaprak));
  await vt.delete(trendyolMarkalari).where(eq(trendyolMarkalari.kimlik, trMarka));
  await vt
    .update(urunler)
    .set({ silinme_zamani: sql`now()` })
    .where(inArray(urunler.kimlik, [urun, eksikUrun]));
  await vt
    .update(kategoriler)
    .set({ silinme_zamani: sql`now()` })
    .where(eq(kategoriler.kimlik, kategori));
  await vt.update(markalar).set({ silinme_zamani: sql`now()` }).where(eq(markalar.kimlik, marka));
  await sahte.kapat();
  await vt.$client.end();
});

// Arka plan sürecinin işi: test kendisi, sahte Trendyol'la.
const esitle = async () => {
  process.env["TRENDYOL_DENEME_ADRESI"] = sahte.adres;
  process.env["TRENDYOL_SATICI_NUMARASI"] = hesap.saticiNumarasi;
  const esitleme = trendyolEsitlemesi(calisanSite());
  const istemci = trendyolIstemcisi("deneme", hesap);
  await esitleme.esitle(vt, istemci, { isKimligi: randomUUID(), tarama: false });
};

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

test("Trendyol: listeden klavyeyle gönderim, önizleme, ret ve nedeni, ürün ekranından yeniden gönderim; tarama", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const konsol = konsoluDinle(page);
  await ayriBaglanti(page);
  await paneleGir(page, yoneticiAc());
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${urunlerAdresi}?ara=${ek}`);
  await sayfaHazir(page);
  const satir = page.getByRole("row", { name: new RegExp(urunAdi) });
  await expect(satir).toContainText(metin("yonetim.trendyol.urunDurumu.gonderilmedi"));
  await expect(page.getByRole("row", { name: new RegExp(eksikAdi) })).toContainText(
    metin("yonetim.trendyol.urunDurumu.gonderilemez"),
  );
  await ikiRenkUcGenislik(page, "Trendyol sütunlu liste");

  // İki ürün seçilir; önizleme biri gönderilecek, öteki barkodsuz gönderilemez der.
  for (const ad of [urunAdi, eksikAdi]) {
    await page
      .getByRole("checkbox", { name: doldur(metin("yonetim.liste.satiriSec"), { ad }) })
      .focus();
    await page.keyboard.press("Space");
  }
  const cubuk = page.getByRole("region", { name: metin("yonetim.liste.topluIslem") });
  await cubuk.getByRole("button", { name: metin("yonetim.trendyol.toplu.gonder") }).focus();
  await page.keyboard.press("Enter");
  const pencere = page.getByRole("dialog", {
    name: doldur(metin("yonetim.trendyol.gonderim.baslik"), { sayi: "2" }),
  });
  await expect(
    pencere.getByText(doldur(metin("yonetim.trendyol.gonderim.gonderilecek"), { sayi: "1" })),
  ).toBeVisible();
  await expect(
    pencere.getByText(doldur(metin("yonetim.trendyol.eksik.barkod-yok"), { sayi: "1" })),
  ).toBeVisible();
  await ikiRenkUcGenislik(page, "gönderim önizlemesi");
  await pencere
    .getByRole("button", {
      name: doldur(metin("yonetim.trendyol.gonderim.gonderSayili"), { sayi: "1" }),
    })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByText(doldur(metin("yonetim.trendyol.toplu.gonderBasari"), { sayi: "1" })),
  ).toBeVisible();
  await expect(satir).toContainText(metin("yonetim.trendyol.urunDurumu.gonderiliyor"));

  // Trendyol ürünü alır, sonra reddeder.
  await esitle();
  await esitle();
  expect(sahte.urunler.get(barkod)?.durum).toBe("onay");
  sahte.reddet(barkod, "Görsel", "Ana görselin arka planı beyaz olmalıdır.");
  await esitle();
  await page.goto(`${urunlerAdresi}?ara=${ek}&trendyol=reddedildi`);
  await sayfaHazir(page);
  await expect(page.getByRole("row", { name: new RegExp(urunAdi) })).toContainText(
    "Görsel: Ana görselin arka planı beyaz olmalıdır.",
  );
  await expect(page.getByRole("row", { name: new RegExp(eksikAdi) })).toHaveCount(0);

  // Ürün ekranının Trendyol bölümü: ret nedeniyle; klavyeyle yeniden gönderilir.
  await page.goto(urunEkraniAdresi(urun));
  await sayfaHazir(page);
  const bolum = page.getByRole("region", { name: metin("yonetim.trendyol.urunBolumu.baslik") });
  await expect(bolum).toContainText(metin("yonetim.trendyol.urunBolumu.reddedildi"));
  await expect(bolum).toContainText("Ana görselin arka planı beyaz olmalıdır.");
  await ikiRenkUcGenislik(page, "ürün ekranının Trendyol bölümü");
  await bolum
    .getByRole("button", { name: metin("yonetim.trendyol.urunBolumu.yenidenGonder") })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(metin("yonetim.trendyol.urunBolumu.gonderildi"))).toBeVisible();
  await expect(bolum).toContainText(metin("yonetim.trendyol.urunDurumu.gonderiliyor"));
  await esitle();
  await esitle();
  await expect
    .poll(
      async () =>
        (await vt.select().from(trendyolUrunleri).where(eq(trendyolUrunleri.urun_kimligi, urun)))[0]
          ?.durum,
    )
    .toBe("onay-bekliyor");
  expect(konsol).toEqual([]);
});
