// Hız ölçümü (kart 0146, karar 0124, .claude/rules/kurallari-koruyan-kontroller.md "Hız ve boyut ölçümü"). Her vitrin
// sayfa türü (uctan-uca/vitrin-sayfalari.ts) canlıdaki gibi derlenmiş çekirdekte, şifreli HTTP/2 vekilin arkasında,
// yavaş telefon koşuluyla (hedefler.ts) olcumSayisi kez açılır; her ölçüm temiz bir tarayıcı bağlamıdır (önbellek yok).
// - Ana içerik (LCP) ve kayma (CLS) tarayıcının kendi ölçümüyle (PerformanceObserver) okunur; kayma web-vitals'ın
//   pencere kuralıyladır (1 sn ara, en çok 5 sn).
// - Tepki (INP) sayfa bağlandıktan sonra (sayfaHazir, karar 0099) üst kısmın ilk düğmesine (telefonda menü) basılıp
//   pencerenin açıldığı görülerek, Escape ile kapatılarak ölçülür: etkileşimin en uzun olayı.
// - Kod, sayfa yüklenince inen JavaScript dosyalarının sıkıştırılmış boyutudur (yanıt başlıkları dahil; sayfanın
//   içine gömülü veri sayılmaz).
// - İşlemci yavaşlatması makinenin hızına göre, her sayfadan önce yeniden ayarlanır: aynı hesap bu makinede
//   referansIslemciSuresi'nden ne kadar uzun sürerse yavaşlatma o kadar azalır, en az enAzYavaslatma. Hattın makinesi
//   bilgisayardan yaklaşık iki kat yavaştır (playwright.config.ts); sabit 4 kat orada 8 kat telefon demek olurdu.
//   Bir kez yapılan ayar anlık yüke denk gelince bütün ölçüm yavaşlatmasız kalıyordu (bağımsız kontrolün bulgusu).
// - Sayfalar çerez bandı görünürken ölçülür (kart 0370, karar 0219): ölçüm boyunca sitenin ölçüm kodları deneme
//   kimlikleridir, ziyaretçi izin vermediği için araç yüklenmez; bandın çizimi ve kayması ölçüme girer. Bandın parçası
//   sayfanın kodundan ayrı, kendi sınırıyla (cerezBandiKodu) sayılır; sayfanın kod sınırı bandsız koddur.
// Ortanca ölçüm hedefi aşarsa test kırmızıdır. Ölçümler test çıktısına yazılır.
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri";
import { metin } from "../../metinler/site-metni";
import { siteninServisi } from "../../moduller/magaza-ayarlari/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { ekranSayfalari } from "../uctan-uca/vitrin-sayfalari";
import { bilinenAsimlar, cerezBandiKodu, hizHedefleri, olcumSayisi } from "./hedefler";
import { islemciYavaslatmasi, type Olcum, olc, ortanca } from "./olcum";

if (existsSync(".env")) process.loadEnvFile(".env");
const vt = baglan(veritabaniAdresi());
const yapan = sistemIslemi("hiz-olcumu");
let ilkKodlar: Awaited<ReturnType<ReturnType<typeof siteninServisi>["oku"]>>["olcumKodlari"] = {};
test.beforeAll(async () => {
  const ayarlar = siteninServisi(calisanSite());
  ilkKodlar = (await ayarlar.oku(vt)).olcumKodlari;
  await ayarlar.degistir(vt, yapan, {
    olcumKodlari: { googleAnalytics: "G-HIZOLCUMU1", metaPiksel: "123456789012345" },
  });
});
test.afterAll(async () => {
  await siteninServisi(calisanSite()).degistir(vt, yapan, { olcumKodlari: ilkKodlar });
  await vt.$client.end();
});

// Vitrinde etkileşim üst kısmın ilk düğmesidir (telefonda menü): düğme pencereyi açmazsa ölçüm boştur, test kırmızıdır.
// Ölçüm çerez bandı görünürken yapılır (kart 0370). Menüsü olmayan sayfada (ödeme adımı, kart 0213; vitrinin çerçevesinin
// dışındadır, bandı yoktur) etkileşim yoktur, tepki 0 kalır.
const menuEtkilesimi = async (sayfa: Page) => {
  await sayfa.getByRole("banner").getByRole("button").first().click();
  await expect(sayfa.getByRole("dialog")).toBeVisible();
  await sayfa.keyboard.press("Escape");
  await expect(sayfa.getByRole("dialog")).toBeHidden();
  await expect(sayfa.getByRole("region", { name: metin("cerez.baslik") })).toBeVisible();
};

for (const [tur, { adres, menu = true }] of Object.entries(ekranSayfalari)) {
  test(`hız ölçümü: ${tur}`, async ({ browser }) => {
    const yavaslatma = await islemciYavaslatmasi(browser);
    const olcumler: Olcum[] = [];
    for (let sira = 0; sira < olcumSayisi; sira += 1)
      olcumler.push(await olc(browser, adres, yavaslatma, menu ? menuEtkilesimi : undefined));
    const sonuc = {
      anaIcerik: ortanca(olcumler.map((o) => o.anaIcerik)),
      kayma: ortanca(olcumler.map((o) => o.kayma)),
      tepki: ortanca(olcumler.map((o) => o.tepki)),
      kod: ortanca(olcumler.map((o) => o.kod)),
    };
    const bantKodu = ortanca(olcumler.map((o) => o.bantKodu));
    const ozet = `${tur}: ana içerik ${Math.round(sonuc.anaIcerik)} ms, kayma ${sonuc.kayma.toFixed(3)}, tepki ${Math.round(sonuc.tepki)} ms, kod ${Math.round(sonuc.kod)} KB, çerez bandı ${bantKodu.toFixed(1)} KB (işlemci ${yavaslatma}x)`;
    test.info().annotations.push({ type: "ölçüm", description: ozet });
    process.stdout.write(`${ozet}\n`);
    expect(sonuc.anaIcerik, ozet).toBeGreaterThan(0);
    // Bant görünürken parçası inmiş olmalı: tanınmazsa sayfanın kodu bandsız sayılırdı. Ödeme adımında bant yoktur.
    if (menu) expect(bantKodu, `${ozet}; çerez bandının parçası tanınmadı`).toBeGreaterThan(0);
    expect(bantKodu, `${ozet}; çerez bandı sınırı ${cerezBandiKodu}`).toBeLessThanOrEqual(
      cerezBandiKodu,
    );
    // Bilinen aşımdaki ölçü hedef yerine kendi üst sınırıyla karşılaştırılır (hedefler.ts).
    const asim = bilinenAsimlar[tur];
    for (const olcu of Object.keys(hizHedefleri) as (keyof typeof hizHedefleri)[]) {
      const sinir = asim?.olcu === olcu ? asim.ustSinir : hizHedefleri[olcu];
      expect(sonuc[olcu], `${ozet}; ${olcu} sınırı ${sinir}`).toBeLessThanOrEqual(sinir);
    }
    if (asim !== undefined && sonuc[asim.olcu] <= hizHedefleri[asim.olcu]) {
      process.stdout.write(
        `${tur}: bilinen aşım (kart ${asim.kart}) bu ölçümde hedefin içinde; düzeldiyse listeden çıkarılır.\n`,
      );
    }
  });
}
