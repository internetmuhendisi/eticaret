// Mağaza sahibinin sınırları ekranda (kart 0460, planlar/teslim-sonrasi.md "Mağaza sahibinin sınırları").
// Tam yetkili yönetici (mağaza sahibinin rolü) panelin her sayfasını ve ayrıntı ekranını açar. Hiçbir sayfada:
// - altyapı adı yalnız menünün alt köşesindedir (karar 0004);
// - çekirdeğin sürümü, sahip panelinin adresi ve altyapının araçları (sunucu, yedek deposu, hata izleme, bekçiler) yazmaz;
// - sitenin kendi adresinden başka yere giden bağlantı yalnız tema demosuna ve e-posta, telefon bağlantısıdır;
// - altyapı ayarlarının ve kimliğin adını taşıyan form alanı yoktur.
// Uçlardaki sınırlar cekirdek/kapi/testler/magaza-sahibinin-sinirlari.test.ts'te, sahip paneli
// sahip-paneli/kapi/testler/magaza-sahibi.test.ts'tedir.

import { expect, test } from "@playwright/test";
import { ayarSemasi } from "../../ayar-semasi/ayarlar";
import { kimlikSemasi } from "../../ayar-semasi/kimlik";
import { altyapiAdi } from "../../kayitlar/altyapi";
import { cekirdekSurumu } from "../../surum";
import { panelAdresleri } from "./isinma";
import { panelAyrintilari } from "./panel-ayrintilari";
import { sayfaHazir } from "./sayfa-hazir";
import { paneleGir, yoneticiAc } from "./yonetici";

const altyapiAlanlari = new Set([
  ...Object.keys(ayarSemasi.shape),
  ...Object.keys(kimlikSemasi.shape),
]);

// Panelde geçmemesi gereken altyapı sözcükleri (harf büyüklüğünden bağımsız, sözcük olarak).
const yasakSozcukler = ["çekirdek", "Hetzner", "Bugsink", "Cloudflare", "bekçi", "sahip paneli"];

type SayfaBulgusu = {
  altyapiAdiYerleri: string[];
  metin: string;
  baglantilar: string[];
  alanAdlari: string[];
};

test("mağaza sahibi panelin hiçbir sayfasında altyapıya ait bilgi, bağlantı ve ayar görmez", async ({
  page,
}) => {
  const yonetici = yoneticiAc();
  const adresler = [...panelAdresleri(), ...(await panelAyrintilari(yonetici.eposta))];
  expect(adresler.length).toBeGreaterThan(30);
  test.setTimeout(30_000 * (adresler.length + 2));
  await paneleGir(page, yonetici);
  const temaDemosu = process.env["TEMA_DEMOSU_ADRESI"];
  const izinliSunucular = new Set(
    temaDemosu === undefined || temaDemosu === "" ? [] : [new URL(temaDemosu).host],
  );
  const sorunlar: string[] = [];
  const atlananlar: string[] = [];
  for (const adres of adresler) {
    const yanit = await page.goto(adres);
    // Ayrıntı ekranı kimliksiz adreste bulunamadı verir; kimlikli hâli ayrıntılar listesindedir.
    if (yanit?.status() === 404 && !adres.includes("?")) {
      atlananlar.push(adres);
      continue;
    }
    expect(yanit?.status(), adres).toBeLessThan(400);
    await sayfaHazir(page);
    const kendi = new URL(page.url()).host;
    const bulgu: SayfaBulgusu = await page.evaluate((ad) => {
      const yerler: string[] = [];
      // Betik ve stil dışındaki bütün yazı: ekranda görünmeyen ekran okuyucu yazısı da.
      const parcalar: string[] = [];
      const yuruyucu = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const kalip = new RegExp(`\\b${ad}\\b`, "i");
      for (let dugum = yuruyucu.nextNode(); dugum !== null; dugum = yuruyucu.nextNode()) {
        const ust = dugum.parentElement;
        if (ust === null || ust.closest("script, style, template") !== null) continue;
        const yazi = dugum.textContent ?? "";
        parcalar.push(yazi);
        if (!kalip.test(yazi)) continue;
        // Menünün alt köşesi: menüdeki tek başına küçük yazı.
        const koseMi =
          ust.tagName === "SMALL" &&
          ust.textContent?.trim() === ad &&
          ust.closest("nav, aside") !== null;
        if (!koseMi) yerler.push(`${ust.tagName}: ${yazi.trim().slice(0, 80)}`);
      }
      return {
        altyapiAdiYerleri: yerler,
        metin: parcalar.join(" "),
        baglantilar: [...document.querySelectorAll("a[href]")].map(
          (a) => (a as HTMLAnchorElement).href,
        ),
        alanAdlari: [...document.querySelectorAll("input[name], select[name], textarea[name]")].map(
          (alan) => alan.getAttribute("name") ?? "",
        ),
      };
    }, altyapiAdi);
    for (const yer of bulgu.altyapiAdiYerleri) sorunlar.push(`${adres}: altyapı adı ${yer}`);
    if (bulgu.metin.includes(cekirdekSurumu))
      sorunlar.push(`${adres}: çekirdek sürümü ${cekirdekSurumu}`);
    for (const sozcuk of yasakSozcukler) {
      if (new RegExp(`(^|[^\\p{L}])${sozcuk}`, "iu").test(bulgu.metin)) {
        sorunlar.push(`${adres}: "${sozcuk}"`);
      }
    }
    for (const baglanti of bulgu.baglantilar) {
      const url = new URL(baglanti);
      if (url.protocol === "mailto:" || url.protocol === "tel:") continue;
      if (url.host === kendi || izinliSunucular.has(url.host)) continue;
      sorunlar.push(`${adres}: dış bağlantı ${url.origin}`);
    }
    for (const alan of bulgu.alanAdlari) {
      const kok = alan.split(/[.[]/)[0] ?? alan;
      if (altyapiAlanlari.has(kok)) sorunlar.push(`${adres}: form alanı ${alan}`);
    }
  }
  expect(atlananlar.length).toBeLessThan(adresler.length / 4);
  expect([...new Set(sorunlar)]).toEqual([]);
});
