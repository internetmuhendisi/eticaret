// Vitrinin satış ölçümü olayları (kart 0474, karar 0266, karar 0272). Yalnız sabitler ve türler: sayfaların kuyruğu
// (vitrin/olcum-olayi.ts) ve aracın kodu (vitrin/olcum-araclari.ts) okur.
//
// - Olaylar Google Analytics'in e-ticaret adlarıyladır. Yalnız Google Analytics'e gider (Meta kart 0479).
// - Tutarlar sitenin para biriminin en küçük birimindedir (kuruş); aracın kodu sitenin ondalık sayısıyla çevirir.
// - Ürünün kimliği birimin (birleşimin) kimliğidir: görme, sepet ve satın alma aynı kimliği taşır. Kişisel veri yoktur.

export const olcumOlayAdlari = [
  "view_item",
  "add_to_cart",
  "view_cart",
  "begin_checkout",
  "purchase",
] as const;
export type OlcumOlayAdi = (typeof olcumOlayAdlari)[number];

export type OlcumUrunu = {
  kimlik: string;
  ad: string;
  // Birleşimin seçim yazısı ("Mavi / M"); basit üründe yok.
  secim?: string;
  // Birimin gösterilen fiyatı.
  tutar: number;
  adet: number;
};

export type OlcumOlayi = {
  ad: OlcumOlayAdi;
  urunler: OlcumUrunu[];
  // Olayın değeri: satın almada siparişin toplamı, ötekilerde ürünlerin tutarı.
  deger: number;
  // Yalnız satın almada: sipariş numarası işlem kimliğidir.
  islem?: { numara: string; vergi: number; kargo: number };
};

// Ölçülen araç (karar 0266): satış olayları yalnız ona gider.
export const satisOlcumAraci = "google-analytics";

// Sayfanın olay kuyruğu (pencerenin alanı) ve yeni olay geldiğini söyleyen olay.
export const olcumKuyruguAdi = "__vitrinOlcumOlaylari";
export const olcumOlayiOlayi = "vitrin-olcum-olayi";
