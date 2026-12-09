// Site haritası (kart 0372, karar 0222). Dizin tek adrestedir, parçaları türe ve sıraya göre adlanır:
// /site-haritasi/urunler-2.xml. Arama motorlarının sınırı bir dosyada 50.000 adrestir.
export const siteHaritasiAdresi = "/sitemap.xml";
export const siteHaritasiParcaYolu = "/site-haritasi";
// Arama motorlarının bildiği adresler kapının uçlarına yönlenir (cekirdek/uygulama/next.config.ts).
export const siteHaritasiAdresleri = {
  robots: "/robots.txt",
  robotsUcu: "/kapi/herkese-acik/robots",
  haritaUcu: "/kapi/herkese-acik/site-haritasi",
} as const;

// Parçaların türleri, dizindeki sırasıyla. "sayfalar": ana sayfa, blog açıksa blog listesi ve yayındaki sabit sayfalar.
export const siteHaritasiTurleri = [
  "sayfalar",
  "kategoriler",
  "markalar",
  "etiketler",
  "urunler",
  "blog",
] as const;
export type SiteHaritasiTuru = (typeof siteHaritasiTurleri)[number];

export const siteHaritasiSinirlari = { parcaEnCok: 50_000 } as const;

export const siteHaritasiParcaAdresi = (tur: SiteHaritasiTuru, sira: number): string =>
  `${siteHaritasiParcaYolu}/${tur}-${sira}.xml`;

// Parçanın adından türü ve sırası; tanınmayan ad null.
export const siteHaritasiParcasiniCoz = (
  ad: string,
): { tur: SiteHaritasiTuru; sira: number } | null => {
  const eslesme = /^([a-z]+)-([1-9]\d{0,5})\.xml$/.exec(ad);
  if (eslesme === null) return null;
  const tur = siteHaritasiTurleri.find((aday) => aday === eslesme[1]);
  return tur === undefined ? null : { tur, sira: Number(eslesme[2]) };
};

// Kaydın arama motoru başlığı ve açıklaması (kart 0470, karar 0266). Uyarı sınırı arama sonucunda kesilmeden
// görünen yaklaşık uzunluktur, panel aşılınca uyarır ama kaydeder; en çok sınırı kayda girmez (alanın hatası).
// Veritabanı da en çok sınırını denetler (değişiklik 0093).
export const aramaMotoruSinirlari = {
  baslikUyari: 60,
  baslik: 120,
  aciklamaUyari: 160,
  aciklama: 320,
} as const;

// Arama başlığı ve açıklaması olan kayıt türleri; ana sayfanınki mağaza ayarıdır (anaSayfaAramaMotoru).
export const aramaMotoruAlanlari = ["aramaBasligi", "aramaAciklamasi"] as const;
export type AramaMotoruAlani = (typeof aramaMotoruAlanlari)[number];
