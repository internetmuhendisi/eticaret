// "Bu mağaza bir örnektir" şeridi gerçek tarayıcıda (kart 0477, karar 0271): demo sitenin (testlerin sitesi) vitrininde ve
// ödeme sayfasında en üsttedir, yazısı okunur; iki renkte ve üç genişlikte taramadan geçer, yana kaymaz. Sitenin
// kendisi demo değilse ya da ayar kapalıysa şerit yoktur (kural birim testinde).
import { existsSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { ornekMagazaSeridiGorunurMu } from "../../ayar-semasi/ornek-serit";
import { metin } from "../../metinler/site-metni";
import { vitrinAdresleri } from "../../vitrin/adresler";
import { konsoluDinle } from "./konsol";
import { sayfaHazir } from "./sayfa-hazir";
import { tara } from "./tarama";

if (existsSync(".env")) process.loadEnvFile(".env");

const genislikler = [
  { width: 375, height: 800 },
  { width: 768, height: 1000 },
  { width: 1280, height: 900 },
] as const;

test("demo sitenin vitrininde ve ödeme sayfasında şerit en üstte, taramadan geçer", async ({
  page,
}) => {
  test.skip(!ornekMagazaSeridiGorunurMu(calisanSite()), "Sitenin şeridi kapalı.");
  const hatalar = konsoluDinle(page, { haric: (ileti) => ileti.includes("401") });
  for (const adres of [vitrinAdresleri.anasayfa, vitrinAdresleri.odeme]) {
    for (const renk of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: renk });
      for (const genislik of genislikler) {
        await page.setViewportSize(genislik);
        await page.goto(adres);
        await sayfaHazir(page);
        const serit = page.getByRole("region", { name: metin("vitrin.ornekMagaza.seritAdi") });
        await expect(serit).toHaveText(metin("vitrin.ornekMagaza.aciklama"));
        await expect(serit).toBeInViewport();
        // Sayfanın en üstündedir: üst kenarı sayfanın başında, önünde başka görünen öğe yok.
        expect(await serit.evaluate((o) => o.getBoundingClientRect().top + window.scrollY)).toBe(0);
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
          `${adres} ${genislik.width} yana kayıyor`,
        ).toBe(0);
        await tara(page, `${adres}, ${renk}, ${genislik.width}`);
      }
    }
  }
  expect(hatalar).toEqual([]);
});
