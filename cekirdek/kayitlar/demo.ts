// Demo içe aktarmanın kaydı (kart 0347, karar 0204, 0208). Durum adları veritabanına yazılır: veritabanındaki denetim
// (demo_ice_aktarmalari_durum) bu listeyle aynıdır, bunu cekirdek/moduller/demo/testler/servis.test.ts denetler.
//
// - bekliyor: istendi, arka plan işi henüz başlamadı.
// - calisiyor: arka plan işi yazıyor.
// - tamamlandi: düzen, menüler ve (seçildiyse) örnek veriler yazıldı.
// - basarisiz: yazılamadı; hiçbir şey kalmadı (tek işlem), yazılan görseller silinmiş işaretlendi.
// - geri-alindi: "Önceki hâline dön" bu içe aktarmayı geri aldı.
export const demoIceAktarmaDurumlari = [
  "bekliyor",
  "calisiyor",
  "tamamlandi",
  "basarisiz",
  "geri-alindi",
] as const;
export type DemoIceAktarmaDurumu = (typeof demoIceAktarmaDurumlari)[number];

// Yarıda kalan iş: bu kadar dakikadır "calisiyor" ya da "bekliyor" görünen içe aktarma süreç ölmüş sayılır, arka plan
// süreci açılırken ya da temizlikte "basarisiz" yazılır. Tek işlem olduğu için veritabanında yarım bir şey kalmaz.
export const demoIceAktarmaAyari = {
  yarimKalmaDakika: 30,
} as const;
