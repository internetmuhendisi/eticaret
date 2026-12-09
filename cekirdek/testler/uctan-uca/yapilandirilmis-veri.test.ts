// Yapılandırılmış veri gerçek sayfanın HTML'inde (kart 0379, karar 0268):
// - Ürün sayfası ürünü (Google'ın biçimiyle, sayfanın fiyatıyla), sayfa yolunu ve mağazayı taşır; ürünün adresi
//   sayfanın mutlak kanonik adresidir. Betiğe "<" düşmez: "</script>" içeren ad betiği kapatamaz.
// - Gizli ürünün ve demodan aktarılmış örnek ürünün sayfası açılır ama ürün nesnesi yoktur (arama motoruna kapalı,
//   aramaMotoruUrunKosulu).
// - Kategori sayfası sayfa yolunu, ana sayfa mağazayı taşır.
//
// Ürünler ve kategoriler sitenin paylaşılan verisidir: test kendi kayıtlarını ("Deneme <6 onaltılık> …") açar ve
// sonunda siler.
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { sql } from "drizzle-orm";
import { calisanSiteninFiyatServisi } from "../../moduller/fiyat/servis";
import {
  googleMagazaSemasi,
  googleSayfaYoluSemasi,
  googleUrunSemasi,
} from "../../moduller/gorunurluk/testler/google-semalari";
import { kategoriEkle, kategoriSil } from "../../moduller/kategori/servis";
import { calisanSiteninStokServisi } from "../../moduller/stok/servis";
import { calisanSiteninUrunServisi } from "../../moduller/urun/servis";
import { baglan, veritabaniAdresi } from "../../veritabani/baglanti";
import { kayitAdresleri } from "../../vitrin/adresler";
import { sayfaHazir } from "./sayfa-hazir";

if (existsSync(".env")) process.loadEnvFile(".env");

const vt = baglan(veritabaniAdresi());
const yapan = { tur: "yonetici", kimlik: randomUUID() } as const;

test.afterAll(async () => {
  await vt.$client.end();
});

// Sayfadaki yapılandırılmış veri betiklerinin ham metni ve çözülmüş hâli, türüyle.
const nesneler = async (page: Page) => {
  const hamlar = await page
    .locator('script[type="application/ld+json"]')
    .evaluateAll((betikler) => betikler.map((betik) => betik.textContent ?? ""));
  const cozulmus = hamlar.map((ham) => JSON.parse(ham) as Record<string, unknown>);
  const turu = (tur: string) => cozulmus.filter((nesne) => nesne["@type"] === tur);
  return { hamlar, turu };
};

const kanonik = (page: Page) =>
  page.evaluate(
    () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
  );

test("ürün, sayfa yolu ve mağaza; gizli ve örnek üründe ürün yok; kategori ve ana sayfa", async ({
  page,
}) => {
  const ek = randomBytes(3).toString("hex");
  const ad = `Deneme ${ek} </script><script>x</script> "kupa" & tabak`;
  const servis = calisanSiteninUrunServisi();
  const urunAc = async (adresAdi: string, durum: "yayinda" | "gizli") => {
    const urun = await servis.urunEkle(vt, yapan, {
      ad,
      adresAdi,
      vergiSinifi: null,
      durum,
    });
    const birim = (await servis.urunuOku(vt, urun))?.birimler[0]?.kimlik ?? "";
    await calisanSiteninFiyatServisi().fiyatYaz(vt, yapan, birim, { satisFiyati: 12_345 });
    await calisanSiteninStokServisi().stokDuzelt(vt, yapan, birim, {
      yeniMiktar: 40,
      gorulenMiktar: 0,
      sebep: "sayim",
    });
    return urun;
  };
  const urun = await urunAc(`deneme-${ek}-kupa`, "yayinda");
  const gizli = await urunAc(`deneme-${ek}-gizli`, "gizli");
  const ornek = await urunAc(`deneme-${ek}-ornek`, "yayinda");
  const [iceAktarma] = (
    await vt.execute<{ kimlik: string }>(
      sql`insert into demo_ice_aktarmalari (demo, ornek_veri, durum, isteyen) values ('demo1', true, 'basarisiz', ${randomUUID()}) returning kimlik`,
    )
  ).rows;
  await vt.execute(
    sql`update urunler set ice_aktarma_kimligi = ${iceAktarma?.kimlik} where kimlik = ${ornek}`,
  );
  const kategori = await kategoriEkle(vt, yapan, {
    ad: `Deneme ${ek} Kupalar`,
    adresAdi: `deneme-${ek}-kupalar`,
  });
  try {
    await page.goto(kayitAdresleri.urun(`deneme-${ek}-kupa`));
    await sayfaHazir(page);
    const urununki = await nesneler(page);
    // Betiği bitiren ya da bölen dizi yok: ad kaçırılmıştır.
    for (const ham of urununki.hamlar) expect(ham).not.toMatch(/[<>]/);
    const [urunNesnesi] = urununki.turu("Product");
    expect(googleUrunSemasi.safeParse(urunNesnesi).success).toBe(true);
    expect(urunNesnesi).toMatchObject({
      name: ad,
      url: await kanonik(page),
      offers: {
        "@type": "Offer",
        price: "123.45",
        availability: "https://schema.org/InStock",
      },
    });
    // Şemadan geçmeyen nesne parse'ta düşer.
    const yol = googleSayfaYoluSemasi.parse(urununki.turu("BreadcrumbList")[0]);
    expect(yol.itemListElement.at(-1)?.item).toBe(await kanonik(page));
    const [magaza] = urununki.turu("Organization");
    expect(googleMagazaSemasi.safeParse(magaza).success).toBe(true);

    // Gizli ve örnek ürün: sayfa açılır, ürün nesnesi yoktur.
    for (const adresAdi of [`deneme-${ek}-gizli`, `deneme-${ek}-ornek`]) {
      const yanit = await page.goto(kayitAdresleri.urun(adresAdi));
      expect(yanit?.status()).toBe(200);
      await sayfaHazir(page);
      expect((await nesneler(page)).turu("Product")).toEqual([]);
    }

    await page.goto(kayitAdresleri.kategori(`deneme-${ek}-kupalar`));
    await sayfaHazir(page);
    const kategoriYolu = googleSayfaYoluSemasi.parse(
      (await nesneler(page)).turu("BreadcrumbList")[0],
    );
    expect(kategoriYolu.itemListElement).toMatchObject([
      { position: 1 },
      { position: 2, name: `Deneme ${ek} Kupalar` },
    ]);

    await page.goto("/");
    await sayfaHazir(page);
    const anaSayfaMagazasi = googleMagazaSemasi.parse(
      (await nesneler(page)).turu("Organization")[0],
    );
    expect(new URL(anaSayfaMagazasi.url).pathname).toBe("/");
  } finally {
    for (const kimlik of [urun, gizli, ornek]) {
      await servis.urunSil(vt, yapan, kimlik).catch(() => undefined);
    }
    await vt.execute(sql`update urunler set ice_aktarma_kimligi = null where kimlik = ${ornek}`);
    await vt.execute(sql`delete from demo_ice_aktarmalari where kimlik = ${iceAktarma?.kimlik}`);
    await kategoriSil(vt, yapan, kategori).catch(() => undefined);
  }
});
