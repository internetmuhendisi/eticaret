// Arama motorlarına kapalı site kapalı kalır (kart 0473, karar 0222): canlıdaki gibi derlenmiş uygulamada, ön kapı
// olmadan, vitrinin her sayfa türü (dizinSayfaAdresleri, ekran ölçümünün listesi ve süzgeçli liste) sitenin ayarına göre
// dizine açık ya da kapalıdır; kural dizinHatalari'ndadır. Testlerin sitesi kapalıdır: her sayfa noindex taşır,
// robots.txt bütün siteyi kapatır, site haritası bulunamadıdır. Açık sitenin aynı ölçümü yerel ortam denemesindedir
// (komutlar/yerel-ortam-testi.mts, gerçek kutu ve Caddy).
import { expect, test } from "@playwright/test";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { siteHaritasiAdresi } from "../../kayitlar/arama-motoru";
import { kapaliRobotsMetni } from "../../moduller/gorunurluk/arama-motoru";
import {
  aramaMotorunaAcikMi,
  type DizinOlcumu,
  dizinHatalari,
  sayfaDizineKapali,
} from "../../moduller/gorunurluk/dizin";
import { dizinSayfaAdresleri } from "./vitrin-sayfa-adresleri";

test("her sayfa türü sitenin ayarına göre dizine açık ya da kapalı, robots.txt ve site haritası ayarla aynı", async ({
  request,
}) => {
  const acik = aramaMotorunaAcikMi(calisanSite());
  const olcumler: DizinOlcumu[] = [];
  for (const [tur, sayfa] of Object.entries(dizinSayfaAdresleri(calisanSite()))) {
    if (sayfa === undefined) continue;
    const yanit = await request.get(sayfa.adres, { maxRedirects: 0 });
    expect(yanit.status(), `${tur} (${sayfa.adres})`).toBe(sayfa.durum);
    olcumler.push({
      tur,
      adres: sayfa.adres,
      noindex: sayfaDizineKapali(yanit.headers()["x-robots-tag"], await yanit.text()),
    });
  }
  // Ölçülen türler en az ekran ölçümünün çekirdek sayfalarını kapsar (liste boşalırsa test yeşil kalmasın).
  expect(olcumler.map((o) => o.tur)).toEqual(
    expect.arrayContaining(["ana sayfa", "urun", "kategori", "filtreli liste", "sepet"]),
  );
  expect(dizinHatalari(acik, olcumler)).toEqual([]);

  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const harita = await request.get(siteHaritasiAdresi);
  if (acik) {
    expect(await robots.text()).not.toBe(kapaliRobotsMetni);
    expect(harita.status()).toBe(200);
  } else {
    expect(await robots.text()).toBe(kapaliRobotsMetni);
    expect(harita.status()).toBe(404);
  }
});
