// Trendyol sayfasının liste tanımları ve uçları (kart 0386). Sunucuda ve tarayıcıda çalışır. Kategori ve marka
// eşleştirmesi kısa, sayfasız listelerdir (ağaç sırası, ada göre); süzgeç ve toplu işlem yoktur.
import {
  trendyolKategorileriAdresi,
  trendyolMarkalariAdresi,
} from "../../../yonetim-paneli/adresler";
import type { ListeTanimi } from "../../../yonetim-paneli/liste/tanim";

export const trendyolKategoriListesiTanimi = {
  kod: "trendyol-kategoriler",
  adres: trendyolKategorileriAdresi,
  suzgecler: [],
  arama: null,
  siralamalar: ["agac"],
  sayfali: false,
  siralanabilirSutunlar: {},
  topluIslemler: [],
} as const satisfies ListeTanimi;

export const trendyolMarkaListesiTanimi = {
  kod: "trendyol-markalar",
  adres: trendyolMarkalariAdresi,
  suzgecler: [],
  arama: null,
  siralamalar: ["ad"],
  sayfali: false,
  siralanabilirSutunlar: {},
  topluIslemler: [],
} as const satisfies ListeTanimi;

// Panelin kullandığı uçlar (uç belgesi: cekirdek/kapi/uclar.md).
export const trendyolUclari = {
  kategoriAra: "trendyol-kategorileri",
  kategoriEslestir: "trendyol-kategori-eslestir",
  ozellikler: "trendyol-ozellikleri",
  degerAra: "trendyol-ozellik-degerleri",
  ozellikEslestir: "trendyol-ozellik-eslestir",
  markaAra: "trendyol-markalari",
  markaEslestir: "trendyol-marka-eslestir",
  yenile: "trendyol-yenile",
  ayarlar: "trendyol-ayarlari",
  onizle: "trendyol-gonderim-onizlemesi",
  gonder: "trendyol-urun-gonder",
  kaldir: "trendyol-satistan-kaldir",
  urunKategorisi: "trendyol-urun-kategorisi",
  // Kart 0390: siparişin işleri.
  siparisHazirla: "trendyol-siparis-hazirla",
  tedarikEdilemedi: "trendyol-tedarik-edilemedi",
  stokTamamla: "trendyol-stok-tamamla",
} as const;

// Servisin kodlarının metinleri (kodlu form, karar 0159).
export const trendyolHataMetinleri = {
  "trendyol-kategori-yok": "yonetim.trendyol.hata.trendyol-kategori-yok",
  "trendyol-marka-yok": "yonetim.trendyol.hata.trendyol-marka-yok",
  "ozellik-yok": "yonetim.trendyol.hata.ozellik-yok",
  "secenek-gerekli": "yonetim.trendyol.hata.secenek-gerekli",
  "magaza-ozelligi-yok": "yonetim.trendyol.hata.magaza-ozelligi-yok",
  "sabit-gerekli": "yonetim.trendyol.hata.sabit-gerekli",
  "trendyol-degeri-yok": "yonetim.trendyol.hata.trendyol-degeri-yok",
  "ozel-deger-kapali": "yonetim.trendyol.hata.ozel-deger-kapali",
  "gizli-stok-gecersiz": "yonetim.trendyol.hata.gizli-stok-gecersiz",
  "fiyat-farki-gecersiz": "yonetim.trendyol.hata.fiyat-farki-gecersiz",
} as const;
