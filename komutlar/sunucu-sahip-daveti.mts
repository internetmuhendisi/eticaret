// Mağaza sahibinin panel davetini hazırlar ya da yeniler (kart 0350, karar 0212). Davet 3 gün geçerlidir; süresi
// dolunca bu komutla yenilenir: bekleyen davet geri alınır, yenisi hazırlanır. Kabul edilmiş davet yenilenmez.
//
//   pnpm sunucu-sahip-daveti <site klasörü> deneme <gönderen e-posta> <mağaza sahibinin e-postası> --ad=<ad>
//
// Gönderen, sitede açık bir tam yetkili yöneticidir (sitenin destek hesabı, pnpm sunucu-destek-hesabi-ac; kart 0461). Bağlantı ekrana değil,
// yalnız bu kullanıcının okuyabildiği (0600) yeni bir dosyaya yazılır (~/.altyapi/davet/). Davetin e-postası da kuyruğa
// girer; gerçek e-posta gönderimi bağlanınca (kart 0060) kendiliğinden gider.
import { join } from "node:path";
import { yayinOrtami } from "./on-kapi.mts";
import { davetKlasoru, sahipDavetiHazirla } from "./sunucu-site-islemi.mts";

try {
  const [klasor, ortam, gonderen, eposta] = process.argv
    .slice(2)
    .filter((a) => !a.startsWith("--"));
  const ad = process.argv.find((a) => a.startsWith("--ad="))?.slice("--ad=".length);
  if (!klasor || ortam !== yayinOrtami || !gonderen || !eposta || !ad) {
    throw new Error(
      `Kullanım: pnpm sunucu-sahip-daveti <site klasörü> ${yayinOrtami} <gönderen e-posta> <e-posta> --ad=<ad>`,
    );
  }
  const kod = klasor.replace(/\/+$/, "").split("/").at(-1) ?? "site";
  const sonuc = sahipDavetiHazirla(
    klasor,
    { gonderen, eposta, ad },
    join(davetKlasoru, `${kod}-${Date.now()}.txt`),
  );
  console.log(`davet       ${sonuc.yenilendi ? "yenilendi (eski bağlantı geçersiz)" : "hazır"}`);
  console.log(`bağlantı    ${sonuc.dosya} dosyasında (yalnız sizin okuyabildiğiniz)`);
  console.log("Bağlantıyı mağaza sahibine iletin ve dosyayı silin. Bağlantı 3 gün geçerlidir.");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
