// Yayındaki sitenin dosya klasöründeki kayıtsız dosyalar (kart 0416, karar 0247).
//
//   pnpm kayitsiz-dosyalar <site klasörü>
//     yeni ve bilinen kayıtsız dosyaların sayısını yazar, hiçbir şey değiştirmez.
//   pnpm kayitsiz-dosyalar <site klasörü> --bilinen=<görülen sayı> --neden="<neden>"
//     o anki yeni kayıtsız dosyaların hepsini nedeniyle bilinen sayar. Sayı ilk komutun yazdığı olmalıdır: arada yeni
//     dosya geldiyse hiçbir şey yazılmaz. Gece raporu bilinen dosyalar için uyarmaz, yalnız yenisi için uyarır.
//
// Dosyalar silinmez (karar 0247). Bilinen yapmak altyapı sahibinin kararıdır: önce dosyaların nereden geldiği ölçülür.
import { kayitsizDurumu, kayitsizlariBilinenYapIste } from "./sunucu-site-islemi.mts";

try {
  const argumanlar = process.argv.slice(2);
  const klasor = argumanlar.find((a) => !a.startsWith("--"));
  const bilinen = argumanlar.find((a) => a.startsWith("--bilinen="))?.slice(10);
  const neden = argumanlar.find((a) => a.startsWith("--neden="))?.slice(8);
  if (!klasor || (bilinen === undefined) !== (neden === undefined)) {
    throw new Error(
      'Kullanım: pnpm kayitsiz-dosyalar <site klasörü> [--bilinen=<görülen sayı> --neden="<neden>"]',
    );
  }
  if (bilinen === undefined || neden === undefined) {
    const durum = kayitsizDurumu(klasor);
    console.log(`kayıtsız    ${durum.yeni} yeni, ${durum.bilinen} bilinen`);
  } else {
    if (!/^\d{1,7}$/.test(bilinen)) throw new Error(`Görülen sayı geçersiz: ${bilinen}`);
    const sonuc = kayitsizlariBilinenYapIste(klasor, { sayi: Number(bilinen), neden });
    if (sonuc.tamam) {
      console.log(`bilinen     ${sonuc.eklenen} dosya bilinen sayıldı`);
    } else {
      console.log(
        `DURDU       şu an ${sonuc.kayitsiz} yeni kayıtsız dosya var, ${bilinen} değil: hiçbir şey yazılmadı`,
      );
      process.exitCode = 1;
    }
  }
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
