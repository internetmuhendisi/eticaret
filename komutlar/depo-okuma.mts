// İkinci kopyayı (R2) bu bilgisayardan yalnız okuyan anahtarla okumak (kart 0445). Felaket kurulumunun planı ve gizli
// kopyanın açılması bunu kullanır: ana sunucu yokken de çalışır, hiçbir sunucuya bağlanmaz, depoya yazamaz (anahtar
// kova başına "Object Read only", kart 0411). rclone sunucudaki gece işiyle aynı görüntüyle geçici kutuda çalışır;
// anahtar kutuya ortam değişkeninin adıyla gider, komut satırına girmez.
import { spawnSync } from "node:child_process";
import { provaDepoAnahtarlari } from "./prova-sunucusu.mts";
import { ayariOku, ikinciDepoAnahtarlari } from "./yedek.mts";

export type DepodakiDosya = { ad: string; boyut: number; zaman: string };

// Yolda yalnız kovadaki klasör ve dosya adları olabilir.
const yolGecerli = (yol: string): boolean =>
  /^[a-z0-9-]+(\/[A-Za-z0-9._-]+)*\/?$/.test(yol) && !yol.split("/").includes("..");

const rcloneOrtami = (): Record<string, string> => {
  const { hesap } = ikinciDepoAnahtarlari();
  const { erisim, gizli } = provaDepoAnahtarlari();
  return {
    RCLONE_CONFIG_IKINCI_TYPE: "s3",
    RCLONE_CONFIG_IKINCI_PROVIDER: "Cloudflare",
    RCLONE_CONFIG_IKINCI_ENDPOINT: `https://${hesap}.eu.r2.cloudflarestorage.com`,
    RCLONE_CONFIG_IKINCI_NO_CHECK_BUCKET: "true",
    RCLONE_CONFIG_IKINCI_ACCESS_KEY_ID: erisim,
    RCLONE_CONFIG_IKINCI_SECRET_ACCESS_KEY: gizli,
  };
};

const rclone = (argumanlar: string[], ek: string[] = []) => {
  const ayar = ayariOku();
  const ortam = rcloneOrtami();
  const sonuc = spawnSync(
    "docker",
    [
      "run",
      "--rm",
      ...Object.keys(ortam).flatMap((ad) => ["-e", ad]),
      ...ek,
      ayar.rclone_goruntusu,
      "--config",
      "/dev/null",
      ...argumanlar,
    ],
    {
      env: { ...process.env, ...ortam },
      encoding: "buffer",
      maxBuffer: 1 << 30,
      timeout: 600_000,
    },
  );
  if (sonuc.status !== 0) {
    throw new Error(`İkinci kopya okunamadı: ${sonuc.stderr.toString("utf8").trim().slice(-500)}`);
  }
  return sonuc.stdout;
};

const kovaYolu = (yol: string): string => {
  if (!yolGecerli(yol)) throw new Error(`Geçersiz depo yolu: ${yol}`);
  const kova = ayariOku().ikinci_depo?.kova;
  if (!kova) throw new Error("sunucu/yedek/ayar.json'da ikinci depo yok.");
  return `ikinci:${kova}/${yol}`;
};

// Klasördeki dosyalar (alt klasörsüz), ada göre sıralı. Klasör yoksa boş liste.
export const depodakiler = (klasor: string): DepodakiDosya[] =>
  (
    JSON.parse(rclone(["lsjson", "--files-only", kovaYolu(klasor)]).toString("utf8")) as {
      Name: string;
      Size: number;
      ModTime: string;
    }[]
  )
    .map((d) => ({ ad: d.Name, boyut: d.Size, zaman: d.ModTime }))
    .sort((a, b) => a.ad.localeCompare(b.ad));

// Dosyanın baytları (şifreli; açma anahtarı kullananındır).
export const depodanOku = (yol: string): Buffer => rclone(["cat", kovaYolu(yol)]);
