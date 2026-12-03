// Bekçilerin toplayıcısını sunucuya kurar (kart 0400, karar 0241). Tekrar çalıştırılabilir.
//
//   pnpm bekci-kur
//
// Toplayıcıyı (/srv/altyapi/bekci/topla.sh) ve beş dakikalık zamanlayıcısını kurar, ilk ölçümü hemen alır, sonra
// sunucu denetiminin kuralıyla ölçer. Kararları ve e-postayı sahip paneli verir (yoklamadan sonra).
import { bekciDenetimHatalari, bekciOzetKomutu, kurmaBetigi } from "./bekci.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";
import { sunucudaCalistir } from "./sunucu-veritabani.mts";

try {
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok. Önce: pnpm sunucu-kur");
  const cikti = sunucudaCalistir(sunucu.ipv4, kurmaBetigi(), 120_000);
  if (!cikti.includes("bekci=kuruldu")) throw new Error(`Kurulum bitmedi: ${cikti}`);
  const hatalar = bekciDenetimHatalari(sshKomutu(sunucu.ipv4, bekciOzetKomutu).stdout);
  if (hatalar.length > 0) throw new Error(hatalar.join("; "));
  console.log("bekçiler kuruldu: zamanlayıcı açık, ilk ölçüm alındı");
} catch (hata) {
  console.error(`Bekçiler kurulamadı: ${hata instanceof Error ? hata.message : String(hata)}`);
  process.exitCode = 1;
}
