import type { EklentiKodu } from "./eklentiler.ts";
import type { EpostaSablonu } from "./eposta.ts";
import type { GirisIzni } from "./izinler.ts";

// Yönetici bildirimlerinin kaydı (kart 0241, karar 0154). Her bildirim mağaza sahibinin ayarıyla ayrı ayrı açılıp
// kapanır (kapaliYoneticiBildirimleri; varsayılan hepsi açık). Alıcılar ayardaki adreslerdir, boşsa tam yetkili rolün
// (mağaza sahibi) silinmemiş yöneticileri. Bildirim e-postası müşterinin e-postasını, telefonunu ve açık adresini
// taşımaz: ad kısaltılır, adresten yalnız il ve ilçe.
// - yeni-siparis: vitrinden ve kartla ödemeden gelen sipariş (panelden girilen sipariş bildirilmez).
// - havale-bildirimi: müşteri havaleyle ödediğini bildirdi.
// - iade-talebi: müşteri iade talebi açtı.
// - iptal: müşterinin kendi iptali ya da süresi dolan havalenin iptali (mağazanın kendi iptali bildirilmez).
// - stok: sipariş bir birimin stoğunu düşük stok eşiğinin ya da sıfırın altına indirdi; uyarılar toplanır, saatte en
//   çok bir e-posta gider (kullanıcı kararı).
// - yorum: onay bekleyen yeni yorum.
// - kartla-odeme-uyusmazligi: kartla ödemenin günlük karşılaştırması uyuşmazlık buldu (eklenti).
// - bekleyen-iade: kartla iade kuruluşta takıldı, elle bakılmalı (eklenti).
// - hatali-is: bir arka plan işi bütün denemelerden sonra yapılamadı (kart 0059, karar 0228, 0230). Panel bildirimi
//   hemen yazılır, e-posta stok uyarıları gibi toplanır: saatte en çok bir (kullanıcı kararı). Yalnız mağaza sahibi.
// eklenti: bildirimin anahtarı panelde yalnız eklenti sitede açıkken görünür; bildirimin kendisi eklenti kapalıyken de
// gider (karar 0155: eklentinin para işleri kapalıyken de çalışır). sablon: e-postanın şablonu.
// izin: panelin içindeki bildirimi (kart 0280, karar 0198) görecek yöneticinin izni. Bildirim olay anında bu izni
// olan yöneticilere yazılır, okunurken izin yeniden sorulur. Kartla ödemenin ikisi para işidir, iade ve iptal
// iznini ister (kullanıcı kararı: yalnız mağaza sahibi).
export const yoneticiBildirimTanimlari = {
  "yeni-siparis": { eklenti: null, sablon: "yonetici-yeni-siparis", izin: "siparis.gor" },
  "havale-bildirimi": {
    eklenti: null,
    sablon: "yonetici-havale-bildirimi",
    izin: "siparis.gor",
  },
  "iade-talebi": { eklenti: null, sablon: "yonetici-iade-talebi", izin: "siparis.gor" },
  iptal: { eklenti: null, sablon: "yonetici-iptal", izin: "siparis.gor" },
  stok: { eklenti: null, sablon: "yonetici-stok", izin: "stok.gor" },
  yorum: { eklenti: null, sablon: "yonetici-yorum", izin: "yorum.gor" },
  "kartla-odeme-uyusmazligi": {
    eklenti: "kartla-odeme",
    sablon: "yonetici-kartla-odeme-uyusmazligi",
    izin: "siparis.iade",
  },
  "bekleyen-iade": {
    eklenti: "kartla-odeme",
    sablon: "yonetici-bekleyen-iade",
    izin: "siparis.iade",
  },
  "hatali-is": { eklenti: null, sablon: "yonetici-hatali-is", izin: "hatali-is.gor" },
} as const satisfies Record<
  string,
  { eklenti: EklentiKodu | null; sablon: EpostaSablonu; izin: GirisIzni<"yonetici"> }
>;
export type YoneticiBildirimi = keyof typeof yoneticiBildirimTanimlari;
export const yoneticiBildirimleri = Object.keys(yoneticiBildirimTanimlari) as [
  YoneticiBildirimi,
  ...YoneticiBildirimi[],
];

// Yalnız panelin içinde görünen bildirimler (kart 0348): e-postaları yoktur, Sipariş ayarlarında anahtarları yoktur,
// her zaman açıktır. izin: yukarıdakiyle aynı anlamda.
// - demo: demo içe aktarma bitti (tamamlandı ya da içe aktarılamadı); içe aktaran izni olanlara.
// - trendyol-ret: Trendyol bir ürünü reddetti (kart 0387); Trendyol sayfasını görenlere (yalnız mağaza sahibi).
// - trendyol-siparis-ret: Trendyol siparişin bildirimini reddetti (kart 0390); siparişleri görenlere.
export const yalnizPanelBildirimTanimlari = {
  demo: { izin: "demo.ice-aktar" },
  "trendyol-ret": { izin: "trendyol.gor" },
  // Kart 0390: Trendyol siparişin bildirimini (hazırlama, fatura, tedarik edilemedi) reddetti; siparişleri görenlere.
  "trendyol-siparis-ret": { izin: "siparis.gor" },
  // Kart 0403 (karar 0246): site mağaza sahibinin göreceği bir yenilik getiren sürüme güncellendi; mağaza
  // ayarlarını görenlere (yalnız mağaza sahibi).
  surum: { izin: "magaza-ayarlari.gor" },
  // Kart 0442 (karar 0253, 0258): altyapı sahibinin onayladığı olay haberi; mağaza ayarlarını görenlere (yalnız mağaza
  // sahibi). E-postası bu kaydın dışındadır: tam yetkili yöneticilere ayara bakmadan gider (olayHaberiYaz).
  "olay-haberi": { izin: "magaza-ayarlari.gor" },
} as const satisfies Record<string, { izin: GirisIzni<"yonetici"> }>;
export type YalnizPanelBildirimi = keyof typeof yalnizPanelBildirimTanimlari;

// Panelin içindeki bildirimin türü: e-postalı yönetici bildirimleri ve yalnız paneldekiler. Veritabanındaki denetim
// (panel_bildirimleri_bildirim) bu listeyle aynıdır.
export type PanelBildirimTuru = YoneticiBildirimi | YalnizPanelBildirimi;
export const panelBildirimTurleri = [
  ...yoneticiBildirimleri,
  ...(Object.keys(yalnizPanelBildirimTanimlari) as YalnizPanelBildirimi[]),
] as [PanelBildirimTuru, ...PanelBildirimTuru[]];
export const panelBildirimIzni = (bildirim: PanelBildirimTuru): GirisIzni<"yonetici"> =>
  bildirim in yalnizPanelBildirimTanimlari
    ? yalnizPanelBildirimTanimlari[bildirim as YalnizPanelBildirimi].izin
    : yoneticiBildirimTanimlari[bildirim as YoneticiBildirimi].izin;

export const yoneticiBildirimSinirlari = {
  // Alıcı adresi en çok (kart 0233 önerisi, karar 0145).
  aliciEnCok: 5,
  // Stok uyarılarının iki e-postası arasındaki en kısa süre (saniye, kullanıcı kararı: saatte en çok bir).
  stokAraligiSaniye: 60 * 60,
  // Ertelenen stok işinin payı (saniye): işin zamanı uygulamanın, kalan süre veritabanının saatiyle hesaplanır; iki saat
  // arasındaki küçük fark ertelenen işi kalan süre bitmeden çalıştırmasın (bağımsız kontrolün bulgusu).
  stokErtelemePayiSaniye: 60,
  // İşlenmiş stok uyarısı bu kadar gün sonra silinir.
  stokUyarisiSaklamaGun: 30,
  // Hatalı iş e-postalarının iki gönderimi arasındaki en kısa süre (saniye, kullanıcı kararı: saatte en çok bir,
  // kart 0059). Erteleme payı stokunkiyle aynıdır.
  hataliIsAraligiSaniye: 60 * 60,
} as const;

// Panelin içindeki bildirimler (kart 0280, karar 0198): listede gösterilen en çok bildirim, rozetin sınırı ve okunan bildirimin
// saklama süresinin sınırları (gün; değeri altyapı sahibinin `panelBildirimiSaklamaGun` ayarı).
export const panelBildirimSinirlari = {
  liste: 20,
  // Zilin rozetinde yazılan en büyük sayı; fazlası "99+".
  rozetEnCok: 99,
  saklamaGun: { enAz: 1, enCok: 365, varsayilan: 30 },
} as const;

// Stok uyarısının türü: düşük stok eşiğinin altına indi ya da tükendi.
export const stokUyarisiTurleri = ["dusuk", "tukendi"] as const;
export type StokUyarisiTuru = (typeof stokUyarisiTurleri)[number];

// Mağaza sahibine olay haberinin türü (kart 0442, karar 0253): açılış, güncelleme, kapanış. Sahip panelinin olay
// kaydı (sahip-paneli/olaylar/kayit.ts) aynı listeyi okur.
export const olayHaberiTurleri = ["acilis", "guncelleme", "kapanis"] as const;
export type OlayHaberiTuru = (typeof olayHaberiTurleri)[number];

// Haberin konusu ve metninin sınırları (harf); sahip panelinin penceresi ve sitenin ucu aynı sınırı okur.
export const olayHaberiSinirlari = { konuEnCok: 120, metinEnCok: 2000, aliciEnCok: 20 } as const;
