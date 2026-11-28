// Demo içe aktarmanın kaydı (kart 0347, karar 0204, 0208). Durum adları veritabanına yazılır: veritabanındaki denetim
// (demo_ice_aktarmalari_durum) bu listeyle aynıdır, bunu cekirdek/moduller/demo/testler/servis.test.ts denetler.
//
// - bekliyor: istendi, arka plan işi henüz başlamadı.
// - calisiyor: arka plan işi yazıyor.
// - tamamlandi: düzen, menüler ve (seçildiyse) örnek veriler yazıldı.
// - basarisiz: yazılamadı; hiçbir şey kalmadı (tek işlem), yazılan görseller silinmiş işaretlendi.
// - geri-alindi: "Önceki hâline dön" bu içe aktarmayı geri aldı.
import { sistemIslemi } from "./degisiklik-islemleri.ts";

export const demoIceAktarmaDurumlari = [
  "bekliyor",
  "calisiyor",
  "tamamlandi",
  "basarisiz",
  "geri-alindi",
] as const;
export type DemoIceAktarmaDurumu = (typeof demoIceAktarmaDurumlari)[number];

// Süren işin aşaması (kart 0348): görseller kaydediliyor (tek tek, işlemden önce) ya da paket tek işlemde yazılıyor.
// Veritabanındaki denetim (demo_ice_aktarmalari_asama) bu listeyle aynıdır.
export const demoIceAktarmaAsamalari = ["gorseller", "yaziliyor"] as const;
export type DemoIceAktarmaAsamasi = (typeof demoIceAktarmaAsamalari)[number];

// Yarıda kalan iş: bu kadar dakikadır "calisiyor" ya da "bekliyor" görünen içe aktarma süreç ölmüş sayılır, arka plan
// süreci açılırken ya da temizlikte "basarisiz" yazılır. Tek işlem olduğu için veritabanında yarım bir şey kalmaz.
export const demoIceAktarmaAyari = {
  yarimKalmaDakika: 30,
} as const;

// İçe aktarmanın, geçişin ve geri dönüşün yaptığı yazımların "kim"i. Bu yazımlar değişiklik kaydına tek tek girmez:
// içe aktarma ve geri dönüş kayda tek özet satırı yazar (sayılarla), aktarılan kayıt hangi içe aktarmadan geldiğini
// kendi örnek işaretinde taşır (kart 0347, karar 0208). Kural degisikligiKaydet'tedir.
export const demoIceAktarmaYazariAdi = "demo-ice-aktarma";
export const demoIceAktarmaYazari = sistemIslemi(demoIceAktarmaYazariAdi);
