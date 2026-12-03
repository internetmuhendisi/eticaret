// Yoklamanın kayıtları (kart 0399, karar 0239): bir siteye sorulduğunda olabilecek sonuçlar ve yoklamanın ölçüleri.
// Başka hiçbir şeyi içe aktarmaz: sayfalar da okur.

// - tamam: durum ucu geçerli bir cevap verdi.
// - durum-ucu-yok: site 0.89.0'dan eski çekirdekte, ucu yok (404). Hata değildir, ekran "durum ucu yok" der.
// - reddedildi: anahtar kabul edilmedi (401): sitenin anahtarı ana anahtardan türetilmemiş ya da yayından önceki.
// - bakimda: ön kapı bakım zarfını verdi (503): elle bakım ya da kutu kapalı.
// - ulasilamadi: bağlantı kurulamadı ya da zaman aşımı.
// - gecersiz-cevap: başka durum kodu ya da biçime uymayan gövde.
export const yoklamaSonuclari = [
  "tamam",
  "durum-ucu-yok",
  "reddedildi",
  "bakimda",
  "ulasilamadi",
  "gecersiz-cevap",
] as const;
export type YoklamaSonucu = (typeof yoklamaSonuclari)[number];

export const yoklamaAyari = {
  // Yoklama aralığı: sahip panelindeki bilgi en çok bu kadar gecikir (karar 0012).
  araligiSaniye: 5 * 60,
  // Bir istek en çok bu kadar bekler; yavaş site ötekileri bekletmez.
  zamanAsimiSaniye: 10,
  // Aynı anda sorulan site sayısı.
  eszamanli: 8,
  // "Hemen yenile" iki çalışma arasında en az bu kadar bekler (aynı anda iki yoklama olmaz, kilit de tutar).
  enKisaAralikSaniye: 15,
  // Hata ayrıntısının en uzun hâli (kayda yazılan).
  ayrintiSiniri: 300,
} as const;

// Kutunun ortam değişkenleri ve bağlama yerleri (komutlar/sahip-paneli-yayini.mts kurar).
// - YOKLAMA=acik: döngü yalnız kutuda açılır.
// - YOKLAMA_ON_KAPI: sitelerin adları bu kutuya çözülür (ön kapı, aynı ağda).
// - SUNUCU_KAYITLARI: sunucu kayıtlarının kökü; kutuda /sunucu, altında yayin/ ve okuma/.
export const yoklamaDegiskeni = "YOKLAMA";
// Bekçilerin uyarı e-postasının göndereni ve e-postadaki panel bağlantısının kökü (kart 0400, karar 0241). Değerleri
// yayın komutu altyapının adlarından verir (komutlar/sahip-paneli-yayini.mts); yoksa e-posta "gidemedi" yazılır.
export const bekciGonderenDegiskeni = "BEKCI_GONDEREN";
export const sahipAdresiDegiskeni = "SAHIP_ADRESI";
export const onKapiDegiskeni = "YOKLAMA_ON_KAPI";
export const sunucuKayitlariDegiskeni = "SUNUCU_KAYITLARI";
export const kutudakiKayitlar = { kok: "/sunucu", yayin: "yayin", okuma: "okuma" } as const;
