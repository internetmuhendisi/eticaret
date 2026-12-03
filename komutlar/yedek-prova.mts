// Yedeği ayrı, geçici bir veritabanına açar ve yedeğin alındığı anın özetiyle karşılaştırır (kart 0024, karar 0037;
// kart 0363, karar 0240); dosyaların depodaki kopyalarını ve diskteki hâlini kayıtla karşılaştırır (kart 0093, karar
// 0207). Canlıya yazmaz. Yedekten sonra canlıya yazılan satır fark sayılmaz. Özeti olmayan (karar 0240'tan önceki)
// yedek canlıyla karşılaştırılır: o zaman site yedekten sonra yazdıysa fark görünür, --yeni o an alınan yedekle dener.
//
//   pnpm yedek-prova <site klasörü> <ortam> [--yeni] [--dosya=<yedek dosyası>] [--ikinci]
//
// --ikinci yedeği ve dosya kopyalarını ikinci kopyadan (Cloudflare R2, kart 0380, karar 0226) okur; kayda
// "prova-ikinci" yazılır. --yeni ile alınan yedek önce asıl depoya, sonra ikinci kopyaya gider.

import { sunucudaCalistir } from "./sunucu-veritabani.mts";
import {
  dosyaYedegiBetigi,
  ikinciKopyaBetigi,
  okunanDepoyuSec,
  provaYap,
  sonYedegiBulBetigi,
  yedekAlmaBetigi,
} from "./yedek.mts";
import { secenek, yedekSitesi } from "./yedek-girdi.mts";

try {
  const { ipv4, ortam, kodAdi } = yedekSitesi("yedek-prova");
  const ikinci = process.argv.includes("--ikinci");
  if (process.argv.includes("--yeni")) {
    process.stdout.write(sunucudaCalistir(ipv4, yedekAlmaBetigi(ortam, kodAdi, "elle"), 900_000));
    process.stdout.write(sunucudaCalistir(ipv4, dosyaYedegiBetigi(ortam, kodAdi), 3_600_000));
    if (ikinci)
      process.stdout.write(sunucudaCalistir(ipv4, ikinciKopyaBetigi(ortam, kodAdi), 3_600_000));
  }
  if (ikinci) okunanDepoyuSec("ikinci");
  const dosya =
    secenek("dosya") ?? sunucudaCalistir(ipv4, sonYedegiBulBetigi(ortam, kodAdi)).trim();
  if (!dosya) throw new Error(`${ortam}/${kodAdi} için depoda yedek yok.`);
  const { farklar, dosyalar, tablolar, satirlar, karsilastirilan } = provaYap(
    ipv4,
    ortam,
    kodAdi,
    dosya,
  );
  const neyle =
    karsilastirilan === "yedegin-ani"
      ? "yedeğin alındığı anla"
      : "canlıyla (yedeğin anlık özeti yok, karar 0240'tan önceki yedek)";
  if (farklar.length > 0)
    throw new Error(`Yedek ${dosya} ${neyle} karşılaştırıldı, farklı:\n  ${farklar.join("\n  ")}`);
  console.log(
    `Prova yeşil: ${dosya}, ${tablolar} tablo, ${satirlar} satır, ${neyle} aynı; ${dosyalar} dosyanın depodaki kopyası kayıtla tutuyor.`,
  );
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
