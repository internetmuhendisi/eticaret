// Yasal metinlerin kaydı (kart 0063, karar 0215, karar 0216). Metinlerin kendisi ülkenin şablonundadır
// (cekirdek/bolgeler/yasal/<ülke>.json); burada yalnız hangi metinlerin olduğu, vitrindeki adresleri ve metne dolan
// bilgiler durur. Kod ülkeye bağlı değildir.
// Komutlar bu dosyayı Node ile doğrudan çalıştırır, bu yüzden yalnız silinebilir tür sözdizimi kullanılır.

// Metinler sırasıyla (vitrinin alt kısmı ve panelin listesi bu sırayı kullanır). Kod, onay kaydındaki türle aynıdır
// (musteri-onaylari.ts); adres adı vitrinde /yasal/<adres adı>.
export const yasalMetinler = {
  "mesafeli-satis": { adresAdi: "mesafeli-satis-sozlesmesi" },
  "on-bilgilendirme": { adresAdi: "on-bilgilendirme-formu" },
  "kvkk-aydinlatma": { adresAdi: "kvkk-aydinlatma" },
  "cerez-politikasi": { adresAdi: "cerez-politikasi" },
  "iade-kosullari": { adresAdi: "iade-kosullari" },
  "uyelik-sozlesmesi": { adresAdi: "uyelik-sozlesmesi" },
  "ticari-ileti": { adresAdi: "ticari-ileti-izni" },
} as const satisfies Record<string, { adresAdi: string }>;
export type YasalMetinKodu = keyof typeof yasalMetinler;
export const yasalMetinKodlari = Object.keys(yasalMetinler) as YasalMetinKodu[];

// Metne dolan bilgiler: şablonda {bilgi} ile yazılır. Zorunlu bilgi boşsa metinde köşeli parantezli adıyla görünür ve
// metin eksik sayılır (gerçek mağaza açılmadan doldurulmalı). Zorunlu olmayan bilgi şablonda yalnız
// {?bilgi}...{/} içinde yazılır: boşsa o parça hiç görünmez. Hangi bilgilerin zorunlu olduğu hukukçuya sorulur
// (planlar/yasal-sorular.md); bugünkü liste karar 0216'dadır.
export const yasalBilgiler = {
  magazaAdi: { zorunlu: true },
  saticiUnvani: { zorunlu: true },
  saticiAdresi: { zorunlu: true },
  telefon: { zorunlu: true },
  eposta: { zorunlu: true },
  vergiDairesi: { zorunlu: true },
  vergiNumarasi: { zorunlu: true },
  mersisNumarasi: { zorunlu: false },
  ticaretSicilNumarasi: { zorunlu: false },
  kepAdresi: { zorunlu: false },
  siteAdresi: { zorunlu: true },
  kargoyaVermeSuresi: { zorunlu: true },
  iadeTalebiSuresi: { zorunlu: true },
  iadeKargosu: { zorunlu: true },
  videoSiteleri: { zorunlu: false },
  // E-posta hizmetinin veriyi sakladığı ülke (kart 0060, karar 0225); sitenin hizmeti yoksa boştur.
  epostaHizmetiUlkesi: { zorunlu: false },
  saklamaSuresi: { zorunlu: true },
  // Çerez politikası (kart 0370): ölçüm çerezlerinin cümlesi her zaman dolar; araçlar yalnız sitede yüklenebilen
  // ölçüm aracı varken (cekirdek/moduller/gorunurluk/olcum.ts).
  olcumCerezleri: { zorunlu: true },
  olcumAraclari: { zorunlu: false },
  cerezSecimSuresi: { zorunlu: true },
} as const satisfies Record<string, { zorunlu: boolean }>;
export type YasalBilgi = keyof typeof yasalBilgiler;

// Bir sürümün kaynağı (kart 0368, karar 0217): ülkenin şablonundan alınmış ya da mağaza sahibinin yazdığı metin.
export const yasalMetinKaynaklari = ["sablon", "magaza"] as const;
export type YasalMetinKaynagi = (typeof yasalMetinKaynaklari)[number];
// Sürüm notunun en çok uzunluğu.
export const yasalSurumNotuSiniri = 200;
// Mağaza sahibinin metninin en çok uzunluğu (şablonun HTML'i, karakter).
export const yasalMetinSiniri = 60_000;
