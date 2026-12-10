// Elle yönlendirmelerin kaydı (kart 0472, karar 0266, 0269): sınırlar, kaynak olamayan yollar, hedef türleri ve hata
// kodları. Servis (cekirdek/moduller/gorunurluk/yonlendirme.ts), ara katman ve panel buradan okur.
//
// Bu dosya sunucu kodu almaz: ara katman ve tarayıcıdaki form da okur.
import type { AdresliKayitTuru } from "./adres.ts";

export const yonlendirmeSinirlari = {
  // Mağaza başına (karar 0266).
  enCok: 2000,
  // Kaynak ve hedef yolun uzunluğu.
  yolEnCok: 500,
  // Panel listesinde aramanın uzunluğu.
  aramaEnCok: 100,
} as const;

export const yonlendirmeHedefTurleri = ["kayit", "yol"] as const;
export type YonlendirmeHedefTuru = (typeof yonlendirmeHedefTurleri)[number];

// Vitrinin bugün kendi sayfası olan yol kökleri: kaynak olamaz. Liste uygulamanın adres klasörleriyle ve next.config'in
// yönlendirdiği adreslerle aynıdır (testler/yonlendirme.test.ts ölçer). Kayıt kökleri (urun, kategori, marka, etiket,
// blog, sayfa) ayrıdır: altlarındaki tek adımlı yol yalnız bugün açılan bir kaydın adresiyse kaynak olamaz.
export const ayrilmisYolKokleri = [
  // Uygulamanın kendisi.
  "_next",
  "kapi",
  "yonetim",
  "gelistirme",
  "favicon.ico",
  // Arama motorlarının adresleri (karar 0222).
  "robots.txt",
  "sitemap.xml",
  "site-haritasi",
  // Vitrinin sayfaları (app/(vitrin), app/(odeme)).
  "arama",
  "favoriler",
  "giris",
  "havale-bildirimi",
  "hesabim",
  "kayit",
  "odeme",
  "sepet",
  "sifremi-unuttum",
  "sifre-yenile",
  "siparis-alindi",
  "siparis-takibi",
  "yasal",
] as const;

// Hedef yol olamayan kökler: yönlendirme yalnız vitrinin sayfalarına gider.
export const hedefOlamayanKokler = ["_next", "kapi", "yonetim", "gelistirme"] as const;

// Kayıt köklerinin türleri: yolun ilk adımı. Liste vitrinin kayıt adresleriyle aynıdır (test ölçer).
export const kayitYolKokleri = {
  urun: "urun",
  kategori: "kategori",
  marka: "marka",
  etiket: "etiket",
  "blog-yazisi": "blog",
  sayfa: "sayfa",
} as const satisfies Record<AdresliKayitTuru, string>;

export const yonlendirmeHatalari = [
  // Kaynak: / ile başlamıyor, // ile başlıyor, boşluk ya da denetim karakteri, çözülemeyen yüzde kodu.
  "kaynak-bicimi",
  // Kaynakta sorgu (?) ya da parça (#) var: eşleşme yalnız yolladır.
  "kaynak-sorgulu",
  "kaynak-uzun",
  // Vitrinin bugünkü bir sayfası ya da uygulamanın adresi.
  "kaynak-ayrilmis",
  // Bugün açılan bir kaydın adresi (ayrıntıda kaydın türü ve adı).
  "kaynak-kayit",
  // Ad değişince oluşan eski adres: zaten kaydına yönlenir.
  "kaynak-eski-adres",
  // Aynı kaynaktan başka bir elle yönlendirme var.
  "kaynak-var",
  "hedef-bicimi",
  "hedef-uzun",
  "hedef-ayrilmis",
  // Seçilen kayıt yok, silinmiş ya da vitrinde açılmıyor.
  "hedef-kayit-yok",
  // Hedef zincirle kaynağın kendisine dönüyor.
  "dongu",
  "sinir",
  "bulunamadi",
] as const;
export type YonlendirmeHatasi = (typeof yonlendirmeHatalari)[number];

// Ara katmanın ürün sayfasına "bu ürün kaldırıldı" dediği istek başlığı (değeri ürünün kimliği). Dışarıdan gelen
// kopyası silinir (cekirdek/uygulama/proxy.ts).
export const kaldirilanUrunBasligi = "x-kaldirilan-urun";
