// Arka plan iş kuyruğunun durumları ve değerlerinin tek kaydı (kart 0031, karar 0049).
export const isDurumu = {
  bekliyor: "bekliyor",
  calisiyor: "calisiyor",
  bitti: "bitti",
  hata: "hata",
} as const;
export type IsDurumu = (typeof isDurumu)[keyof typeof isDurumu];

export const kuyrukAyari = {
  // Bir iş en çok bu kadar denenir; iş kendi tanımında farklı değer verebilir.
  enCokDeneme: 5,
  // Denemeler arası bekleme her seferinde iki katına çıkar, en uzun değerde durur.
  ilkGecikmeSaniye: 60,
  enUzunGecikmeSaniye: 3_600,
  // Bu süreyi aşan iş başarısız sayılır, kendisine durması söylenir.
  isSuresiSaniye: 300,
  // Süreç ölürse iş bu süreden sonra yeniden alınır. İş süresinden uzun olmalıdır.
  kilitSaniye: 360,
  // İş yokken kuyruğa bakma aralığı.
  bosBeklemeMs: 5_000,
  // Veritabanına ulaşılamazken bekleme bu değere kadar uzar.
  enUzunKesintiBeklemeMs: 60_000,
  zamanliKontrolMs: 30_000,
  nabizMs: 10_000,
  // Kapatılırken süren iş bu kadar beklenir. Docker'ın durdurma süresinden (10 sn) kısadır.
  kapanmaBeklemeMs: 8_000,
  // Süreci düşüren hatanın araca ulaşması için kapanmadan önce beklenen süre.
  olumculBeklemeMs: 2_000,
  // Biten işler bu süre sonra silinir: girdileri kişisel bilgi taşıyabilir.
  bitenSaklamaGun: 30,
  // Hatalı işler hata olduktan bu süre sonra silinir (kart 0059, karar 0228); o zamana kadar panelin Hatalı işler
  // ekranında görünür, yeniden denenir ya da silinir.
  hataliSaklamaGun: 30,
  hataOzetiUzunlugu: 500,
} as const;

export type KuyrukAyari = { [Alan in keyof typeof kuyrukAyari]: number };

// Süreç açılış kurulumunu (katalog, sayfalar, menüler, düzen, blog) bitirip kuyruğu çalıştırmaya
// başlarken günlüğe bu satırı yazar (kart 0309). Kuyruk kurulum bitmeden iş almaz; yerel ortam denemesi
// kuyruğu ölçmeden önce bu satırı bekler. Satır bu sürümle gelir, eski görüntüde beklenmez.
export const kuyrukBasladiMesaji = "arka plan kuyruğu başladı";
export const kuyrukBasladiIlkSurum = [0, 80, 0] as const;

// Kuyruk denemesi (deneme-olcumu.ts, kart 0328): önce sırası gelmiş işlerin bitmesi en çok ondekiSinirMs
// beklenir, dolarsa deneme yine yapılır ve kalan sayı yazılır; sonra denemenin işleri için pencereMs
// beklenir (hatalı işin iki denemesi, aradaki gecikme 1 sn, sığar).
export const denemeOlcumuAyari = {
  ondekiSinirMs: 300_000,
  pencereMs: 60_000,
  aralikMs: 1_000,
};

// Sürecin canlı olduğunu kutunun sağlık yoklamasına söyleyen dosya. Kutunun tek yazılabilir yeri /tmp'dir.
export const nabizDosyasi = "/tmp/arka-plan-nabiz";
export const nabizSiniriMs = 60_000;

// Görüntüdeki dosyalar: Dockerfile bunları üretir, kutu tanımı ve deneme komutu buradan okur.
export const arkaPlanDosyalari = {
  surec: "arka-plan/surec.mjs",
  deneme: "arka-plan/deneme.mjs",
} as const;

// Deneme işlerinin yalnız kutunun içinden tetiklenen işareti: küçük harfler.
export const denemeIsaretiBicimi = /^[a-z]{12,32}$/;

// Panelin Hatalı işler ekranı (kart 0059, karar 0228): en yeni hatalı işten en çok bu kadarı listelenir (sayfasız).
export const hataliIsListesiSiniri = 200;

// Hatalı işlerin toplu işlemleri: yeniden kuyruğa alma (deneme hakkı yenilenir) ve silme. İkisi de mağaza sahibinin
// iznini ister.
export const hataliIsTopluIslemKodlari = ["yeniden-dene", "sil"] as const;
export type HataliIsTopluIslemi = (typeof hataliIsTopluIslemKodlari)[number];

// Kayıtlı iş türleri (kart 0059): panelin Hatalı işler ekranı ve ucu kuyruğun iş listesini (isler.ts) içe aktarmaz,
// çünkü o liste Trendyol'a istek gönderen dosyalara varır (karar 0229). Listenin isler.ts'teki kayıtla aynı olduğu
// cekirdek/yonetim-paneli/testler/hatali-isler.test.ts'te.
export const kayitliIsTurleri = [
  "demo-ice-aktarma",
  "demo-ice-aktarma-temizligi",
  "deneme-basarili",
  "deneme-hatali",
  "kuyruk-temizligi",
  "eposta-gonder",
  "eposta-kayit-temizligi",
  "odeme-oturumu-temizligi",
  "havale-iptali",
  "siparis-kisisel-veri-temizligi",
  "siparis-disa-aktarma",
  "siparis-disa-aktarma-temizligi",
  "stok-bildirimi-gonder",
  "stok-bildirimi-taramasi",
  "stok-bildirimi-temizligi",
  "kartla-odeme-taramasi",
  "kartla-odeme-karsilastirmasi",
  "kartla-iade-taramasi",
  "yonetici-bildirimi",
  "yonetici-hatali-is",
  "yonetici-stok-uyarisi",
  "panel-bildirimi-temizligi",
  "davet-temizligi",
  "dosya-temizligi",
  "excel-disa-aktarma",
  "excel-denetim",
  "excel-uygulama",
  "excel-taramasi",
  "excel-temizligi",
  "trendyol-baglanti-yoklamasi",
  "trendyol-kategori-tazeleme",
  "trendyol-kategori-ozellikleri",
  "trendyol-marka-tazeleme",
  "trendyol-urun-esitleme",
  "trendyol-stok-fiyat-esitleme",
  "trendyol-siparis-cekme",
  "trendyol-siparis-bildirimi",
] as const;

// Son hatada kendi kaydını kapatan işler (tanımında sonHata olan, kart 0059): e-posta kaydı "gönderilemedi", demo içe
// aktarma "başarısız", dışa aktarma "hatalı" olur, e-postanın içeriği silinir. Yeniden kuyruğa alınsalar hiçbir şey
// yapmazlar ya da kapanmış kaydı tutarsız bırakırlar: yeniden denenemezler, silinebilirler. Listenin tanımlardaki
// sonHata ile aynı olduğu aynı testte.
export const yenidenDenenemezIsTurleri = [
  "demo-ice-aktarma",
  "eposta-gonder",
  "siparis-disa-aktarma",
  "excel-disa-aktarma",
  "excel-denetim",
] as const satisfies readonly (typeof kayitliIsTurleri)[number][];
