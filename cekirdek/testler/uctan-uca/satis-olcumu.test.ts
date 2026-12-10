// Satış ölçümü olayları gerçek tarayıcıda (kart 0474, karar 0266, karar 0272). Test Google Analytics'in kodunu girer
// (kendi aşamasında, çerez bandından sonra), kendi ürününü açar; sonunda kodları ve ürünü eski hâline getirir. Aracın
// adreslerine giden istekler boş yanıtla karşılanır ve sayılır; gönderilen olaylar sayfanın dataLayer'ından,
// sekmenin deposuna yazılarak (sayfa geçişlerinde kaybolmasın) okunur.
// - İzin verilmeden: ürün sayfası, sepete ekleme, sepet ve ödemeye geçiş; araca hiç istek gitmez, olay yoktur.
// - Ölçüme izin verilince: view_item (ürünün kimliği, adı ve fiyatı), add_to_cart, view_cart, begin_checkout sırayla
//   ve içerikleriyle; satın alma sipariş alındı sayfasında işlem numarasıyla bir kez; yenileme ve ikinci sekme
//   göndermez. İzin vermeden açılan sipariş alındı sayfası göndermez, sonra izin verip yenileyince bir kez gönderir.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { type Browser, expect, type Page, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { cerezTercihi, olcumAraclari } from "../../kayitlar/cerezler";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri";
import { sepetDepoAnahtari } from "../../kayitlar/sepet";
import { siparisErisimCerezi } from "../../kayitlar/siparis";
import { metin } from "../../metinler/site-metni";
import { calisanSiteninFiyatServisi } from "../../moduller/fiyat/servis";
import { siteninServisi } from "../../moduller/magaza-ayarlari/servis";
import { odemeBilgileriSemasi } from "../../moduller/odeme/semalar";
import { odemeServisi } from "../../moduller/odeme/servis";
import { stokServisi } from "../../moduller/stok/servis";
import { calisanSiteninUrunServisi } from "../../moduller/urun/servis";
import { gecerliYasalSurum } from "../../moduller/yasal-metinler/servis";
import { baglan, type Veritabani, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri, vitrinAdresleri } from "../../vitrin/adresler";
import { cerezSecimiYazisi } from "../../vitrin/cerez-tercihi";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";

if (existsSync(".env")) process.loadEnvFile(".env");

const yapan = sistemIslemi("uctan-uca-satis-olcumu");
const ga = "G-TEST0474AB";
const ek = randomUUID().slice(0, 8);
const urunAdi = `Ölçüm deneme ${ek}`;
const adresAdi = `olcum-deneme-${ek}`;
const tutar = 12_345;
let vt: Veritabani;
let birim = "";
const temizlik: (() => Promise<unknown>)[] = [];

test.beforeAll(async () => {
  vt = baglan(veritabaniAdresi());
  const ayarlar = siteninServisi(calisanSite());
  const ilk = (await ayarlar.oku(vt)).olcumKodlari;
  temizlik.push(() => ayarlar.degistir(vt, yapan, { olcumKodlari: ilk }));
  await ayarlar.degistir(vt, yapan, { olcumKodlari: { googleAnalytics: ga } });
  const servis = calisanSiteninUrunServisi();
  const kimlik = await servis.urunEkle(vt, yapan, {
    ad: urunAdi,
    adresAdi,
    vergiSinifi: null,
    durum: "yayinda",
  });
  temizlik.push(() => servis.urunSil(vt, yapan, kimlik));
  birim = (await servis.urunuOku(vt, kimlik))?.birimler[0]?.kimlik ?? "";
  await calisanSiteninFiyatServisi().fiyatYaz(vt, yapan, birim, { satisFiyati: tutar });
  await stokServisi().stokDuzelt(vt, yapan, birim, {
    yeniMiktar: 20,
    gorulenMiktar: 0,
    sebep: "sayim",
  });
});
test.afterAll(async () => {
  for (const adim of temizlik.reverse()) await adim();
  await vt.$client.end();
});

type Kayit = [ad: string, parametreler: Record<string, unknown>];

// Ziyaretçinin bağlamı: aracın istekleri sayılır, gönderilen olaylar sekmenin deposuna yazılır. izin: çerez
// politikasının bugünkü sürümüyle ölçüm seçimi.
const ziyaretci = async (browser: Browser, izin: boolean) => {
  const baglam = await browser.newContext({
    extraHTTPHeaders: {
      "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}:${randomBytes(2).toString("hex")}::1`,
    },
  });
  const istekler = { sayi: 0 };
  for (const adres of olcumAraclari["google-analytics"].adresler) {
    await baglam.route(`${adres}**`, async (yol) => {
      istekler.sayi += 1;
      await yol.fulfill({ status: 200, contentType: "text/javascript", body: "" });
    });
  }
  await baglam.addInitScript(() => {
    const katman: unknown[] = [];
    const ekle = katman.push.bind(katman);
    katman.push = (...degerler: unknown[]) => {
      for (const deger of degerler) {
        const a = deger as ArrayLike<unknown>;
        if (a[0] === "event") {
          const liste = JSON.parse(window.sessionStorage.getItem("olcum-olaylari") ?? "[]");
          liste.push([a[1], a[2]]);
          window.sessionStorage.setItem("olcum-olaylari", JSON.stringify(liste));
        }
      }
      return ekle(...degerler);
    };
    (window as unknown as { dataLayer: unknown[] }).dataLayer = katman;
  });
  const izinVer = async () => {
    const surum = (await gecerliYasalSurum(vt, calisanSite(), "cerez-politikasi"))?.sira ?? 0;
    await baglam.addCookies([
      {
        name: cerezTercihi.ad,
        value: cerezSecimiYazisi({ olcum: true, pazarlama: false }, surum),
        url: test.info().project.use.baseURL ?? "",
      },
    ]);
  };
  if (izin) await izinVer();
  const page = await baglam.newPage();
  const hatalar = konsoluDinle(page, { haric: (m) => m.includes("401") });
  const olaylar = async (sayfa: Page = page): Promise<Kayit[]> =>
    JSON.parse(
      (await sayfa.evaluate(() => window.sessionStorage.getItem("olcum-olaylari"))) ?? "[]",
    );
  const ac = async (adres: string, sayfa: Page = page) => {
    await sayfa.goto(adres);
    await sayfaHazir(sayfa);
  };
  return { baglam, page, istekler, hatalar, olaylar, ac, izinVer };
};

// Sepete ekleme ürün sayfasından, sepet ve ödemeye geçiş sepet sayfasından.
const alisveris = async (z: Awaited<ReturnType<typeof ziyaretci>>) => {
  await z.ac(kayitAdresleri.urun(adresAdi));
  await z.page.getByRole("button", { name: metin("vitrin.sepet.sepeteEkle") }).click();
  await expect
    .poll(() => z.page.evaluate((a) => window.localStorage.getItem(a), sepetDepoAnahtari))
    .toContain(birim);
  await z.ac(vitrinAdresleri.sepet);
  const gec = z.page.getByRole("link", { name: metin("vitrin.sepet.odemeyeGec") }).first();
  await expect(gec).toBeVisible();
  await gec.click();
  await expect(z.page).toHaveURL(new RegExp(`${vitrinAdresleri.odeme}$`));
  await sayfaHazir(z.page);
};

// Siparişi servisle kurar, erişim çerezini ziyaretçinin bağlamına yazar.
const siparisVer = async (z: Awaited<ReturnType<typeof ziyaretci>>) => {
  const sonuc = await odemeServisi(calisanSite()).siparisVer(
    vt,
    {
      kim: { tur: "misafir", eposta: `olcum-${ek}@ornek.test`, hesap: { ac: false } },
      bilgiler: odemeBilgileriSemasi.parse({
        odemeYontemi: { yontem: "kapida-odeme", secenek: "nakit" },
        teslimat: {
          ad: "Deniz",
          soyad: "Yılmaz",
          telefon: "0555 000 00 00",
          adres: {
            ulke: "TR",
            il: "TR-06",
            ilce: "TR-06-007",
            adres: "Atatürk Bulvarı No: 10",
            postaKodu: "06420",
          },
        },
        fatura: { tur: "bireysel", adresAyni: true },
        onBilgilendirmeOnayi: true,
        mesafeliSatisOnayi: true,
        pazarlamaIzni: false,
      }),
      kalemler: [{ birim, adet: 2 }],
    },
    3600,
  );
  await z.baglam.addCookies([
    {
      name: siparisErisimCerezi.ad,
      value: sonuc.siparis.erisimAnahtari,
      url: `${test.info().project.use.baseURL ?? ""}${siparisErisimCerezi.yol}`,
    },
  ]);
  return sonuc.siparis.numara;
};

test("izin verilmeden satış olayı ve araca istek yoktur (kart 0474)", async ({ browser }) => {
  const z = await ziyaretci(browser, false);
  temizlik.push(() => z.baglam.close());
  await alisveris(z);
  expect(z.istekler.sayi).toBe(0);
  expect(await z.olaylar()).toEqual([]);
  expect(z.hatalar).toEqual([]);
});

test("izinle olaylar sırayla ve içerikleriyle gider; satın alma bir kez (kart 0474)", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const z = await ziyaretci(browser, true);
  temizlik.push(() => z.baglam.close());
  await alisveris(z);
  expect(z.istekler.sayi).toBeGreaterThan(0);
  const urun = { item_id: birim, item_name: urunAdi, price: tutar / 100 };
  const olaylar = await z.olaylar();
  expect(olaylar.map(([ad]) => ad)).toEqual([
    "view_item",
    "add_to_cart",
    "view_cart",
    "begin_checkout",
  ]);
  expect(olaylar[0]?.[1]).toMatchObject({
    currency: calisanSite().ayarlar.paraBirimi,
    value: tutar / 100,
    items: [{ ...urun, quantity: 1 }],
  });
  expect(olaylar[1]?.[1]).toMatchObject({ value: tutar / 100, items: [{ ...urun, quantity: 1 }] });
  expect(olaylar[3]?.[1]).toMatchObject({ items: [{ ...urun, quantity: 1 }] });

  // Satın alma: sipariş alındı sayfasında bir kez; yenileme ve ikinci sekme göndermez.
  const numara = await siparisVer(z);
  await z.ac(vitrinAdresleri.siparisAlindi);
  await expect
    .poll(async () => (await z.olaylar()).filter(([ad]) => ad === "purchase").length)
    .toBe(1);
  const satinAlma = (await z.olaylar()).find(([ad]) => ad === "purchase")?.[1];
  expect(satinAlma).toMatchObject({
    transaction_id: numara,
    items: [{ ...urun, quantity: 2 }],
  });
  await z.page.reload();
  await sayfaHazir(z.page);
  const ikinci = await z.baglam.newPage();
  await z.ac(vitrinAdresleri.siparisAlindi, ikinci);
  await z.page.waitForTimeout(1_000);
  expect((await z.olaylar()).filter(([ad]) => ad === "purchase")).toHaveLength(1);
  expect((await z.olaylar(ikinci)).filter(([ad]) => ad === "purchase")).toHaveLength(0);
  expect(z.hatalar).toEqual([]);
});

test("izinsiz açılan sipariş alındı sayfası göndermez; izin verilip yenilenince bir kez gönderir (kart 0474)", async ({
  browser,
}) => {
  const z = await ziyaretci(browser, false);
  temizlik.push(() => z.baglam.close());
  await siparisVer(z);
  await z.ac(vitrinAdresleri.siparisAlindi);
  expect(z.istekler.sayi).toBe(0);
  await z.izinVer();
  await z.page.reload();
  await sayfaHazir(z.page);
  await expect
    .poll(async () => (await z.olaylar()).filter(([ad]) => ad === "purchase").length)
    .toBe(1);
  await z.page.reload();
  await sayfaHazir(z.page);
  await z.page.waitForTimeout(1_000);
  expect((await z.olaylar()).filter(([ad]) => ad === "purchase")).toHaveLength(1);
});
