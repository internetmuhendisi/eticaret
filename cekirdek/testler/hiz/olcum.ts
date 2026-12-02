// Hız ölçümünün ortak kısmı (kart 0146, karar 0124; kart 0398'de ayrıldı): vitrinin hız ölçümü (hiz-olcumu.test.ts) ve
// sahip panelinin ölçümü (sahip-paneli/testler/hiz/) aynı ölçümü kullanır. Ayrıntılar hiz-olcumu.test.ts'in başında.
import type { Browser, Page } from "@playwright/test";
import { sayfaHazir } from "../uctan-uca/sayfa-hazir";
import { cerezBandiIsareti, yavasTelefon } from "./hedefler";

export type Olcum = {
  anaIcerik: number;
  kayma: number;
  tepki: number;
  kod: number;
  bantKodu: number;
};

export const ortanca = (degerler: number[]) => {
  const sirali = [...degerler].sort((a, b) => a - b);
  return sirali[Math.floor(sirali.length / 2)] ?? Number.NaN;
};

// Makinenin işlemci ölçüsü: yavaşlatmasız sayfada sabit bir hesabın süresi (yedi denemenin ortancası).
export const islemciYavaslatmasi = async (tarayici: Browser) => {
  const sayfa = await tarayici.newPage();
  await sayfa.setContent("<p></p>");
  const sureler: number[] = [];
  for (let deneme = 0; deneme < 7; deneme += 1) {
    sureler.push(
      await sayfa.evaluate(() => {
        const bas = performance.now();
        let toplam = 0;
        for (let i = 0; i < 2e7; i += 1) toplam += Math.sqrt(i) % 7;
        return toplam >= 0 ? performance.now() - bas : 0;
      }),
    );
  }
  await sayfa.close();
  const oran =
    (yavasTelefon.islemciYavaslatma * yavasTelefon.referansIslemciSuresi) / ortanca(sureler);
  return Math.max(yavasTelefon.enAzYavaslatma, Math.round(oran * 10) / 10);
};

// etkilesim: sayfa bağlandıktan sonra yapılan, tepkisi ölçülen etkileşim; yoksa tepki 0 kalır.
export const olc = async (
  tarayici: Browser,
  adres: string,
  yavaslatma: number,
  etkilesim?: (sayfa: Page) => Promise<void>,
): Promise<Olcum> => {
  const baglam = await tarayici.newContext({
    viewport: yavasTelefon.ekran,
    isMobile: true,
    deviceScaleFactor: 2,
    ignoreHTTPSErrors: true,
  });
  try {
    const sayfa = await baglam.newPage();
    const cdp = await baglam.newCDPSession(sayfa);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: yavasTelefon.gecikme,
      downloadThroughput: yavasTelefon.indirme,
      uploadThroughput: yavasTelefon.yukleme,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: yavaslatma });
    await sayfa.addInitScript(() => {
      const kayit = { anaIcerik: 0, kayma: 0, tepki: 0 };
      Object.assign(window, { __hiz: kayit });
      new PerformanceObserver((liste) => {
        for (const giris of liste.getEntries()) kayit.anaIcerik = giris.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
      let pencere = 0;
      let ilk = 0;
      let son = 0;
      new PerformanceObserver((liste) => {
        for (const giris of liste.getEntries() as (PerformanceEntry & {
          value: number;
          hadRecentInput: boolean;
        })[]) {
          if (giris.hadRecentInput) continue;
          const ayni = pencere > 0 && giris.startTime - son < 1000 && giris.startTime - ilk < 5000;
          pencere = ayni ? pencere + giris.value : giris.value;
          if (!ayni) ilk = giris.startTime;
          son = giris.startTime;
          kayit.kayma = Math.max(kayit.kayma, pencere);
        }
      }).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((liste) => {
        for (const giris of liste.getEntries() as (PerformanceEntry & {
          interactionId?: number;
        })[]) {
          if (giris.interactionId) kayit.tepki = Math.max(kayit.tepki, giris.duration);
        }
      }).observe({
        type: "event",
        buffered: true,
        durationThreshold: 16,
      } as PerformanceObserverInit);
    });
    // Çerez bandının parçası içindeki işaretle tanınır (kart 0370): sayfanın kodundan ayrı, kendi sınırıyla ölçülür.
    const bantParcalari: Promise<string | undefined>[] = [];
    sayfa.on("response", (yanit) => {
      if (!/\.js(\?|$)/u.test(yanit.url())) return;
      bantParcalari.push(
        yanit.text().then(
          (govde) => (govde.includes(cerezBandiIsareti) ? yanit.url() : undefined),
          () => undefined,
        ),
      );
    });
    await sayfa.goto(adres, { waitUntil: "load", timeout: 120_000 });
    await sayfa.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => undefined);
    const bantAdresleri = (await Promise.all(bantParcalari)).filter((a) => a !== undefined);
    const { kod, bantKodu } = await sayfa.evaluate((bant) => {
      const toplam = { kod: 0, bantKodu: 0 };
      for (const giris of performance.getEntriesByType("resource") as PerformanceResourceTiming[]) {
        if (!/\.js(\?|$)/u.test(giris.name)) continue;
        const boyut = giris.transferSize || giris.encodedBodySize;
        if (bant.includes(giris.name)) toplam.bantKodu += boyut;
        else toplam.kod += boyut;
      }
      return toplam;
    }, bantAdresleri);
    await sayfaHazir(sayfa);
    if (etkilesim !== undefined) await etkilesim(sayfa);
    await sayfa.waitForTimeout(500);
    const sonuc = await sayfa.evaluate(
      () => (window as unknown as { __hiz: Omit<Olcum, "kod"> }).__hiz,
    );
    return { ...sonuc, kod: kod / 1024, bantKodu: bantKodu / 1024 };
  } finally {
    await baglam.close();
  }
};
