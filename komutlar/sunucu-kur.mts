// Sunucuyu Hetzner'de açar ve kurar (kart 0018, karar 0030).
//
//   pnpm sunucu-kur            Hiçbir şey açmaz. Sunucunun boyutunu, yerini ve güncel aylık
//                              fiyatını Hetzner'den okuyup söyler.
//   pnpm sunucu-kur --onayli   Giriş anahtarını, dıştaki duvarı ve sunucuyu açar, kurulumun
//                              bitmesini bekler, gizli olmayan bilgileri sunucu/sunucular.json'a yazar.
//
// Sunucu aylık ücretlidir; --onayli yalnız kullanıcı fiyatı onayladıktan sonra yazılır.
// Komut tekrar çalıştırılabilir: aynı adla açılmış anahtar, duvar ve sunucu yeniden açılmaz.
// Var olan sunucunun tipi ve yeri tanımla karşılaştırılır; duvar bağlanır, silme koruması açılır.
// Duvara elle eklenmiş kurallar her çalışmada silinir: kuralların tek yeri sunucu.mts'dir.
// Son adımlarda ön kapı (Caddy) kurulur ya da ayarı yenilenir (kart 0020, on-kapi.mts), ardından
// hata izleme aracı (kart 0022, hata-izleme.mts).

import { hataIzlemeOrtamlari, hataIzlemeyiKur } from "./hata-izleme.mts";
import { onKapiyiKur, yayinKilidiyle } from "./on-kapi.mts";
import { sunucuTanimi as t } from "./sunucu.mts";
import { fiyatiSoyle, sunucuyuAc } from "./sunucu-acma.mts";

const kur = async (): Promise<void> => {
  const ipv4 = await sunucuyuAc(t);

  // 6. Ön kapı: Caddy ve yoklama kutusu (karar 0032).
  await yayinKilidiyle(ipv4, () => onKapiyiKur(ipv4));
  console.log("kuruldu     ön kapı (Caddy, yoklama kutusu)");

  // 7. Hata izleme aracı (kart 0022, karar 0036). Ağı ön kapıdadır, ondan sonra kurulur.
  await yayinKilidiyle(ipv4, () => {
    for (const ortam of hataIzlemeOrtamlari) {
      hataIzlemeyiKur(ipv4, ortam, (satir) => console.log(satir));
    }
  });
  console.log("Sunucu hazır. Denetim: pnpm sunucu-denetle");
};

try {
  if (process.argv.includes("--onayli")) await kur();
  else await fiyatiSoyle(t, "pnpm sunucu-kur --onayli");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
