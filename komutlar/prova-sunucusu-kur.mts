// Prova sunucusu (kart 0411, karar 0248).
//
//   pnpm prova-sunucusu-kur              Hiçbir şey açmaz: sunucunun boyutunu, yerini ve aylık fiyatını söyler.
//   pnpm prova-sunucusu-kur --onayli     Sunucuyu açar (ana sunucuyla aynı ilk açılış, yalnız ssh açık), prova
//                                        betiklerini ve zamanlayıcıyı kurar, anahtarları gönderir.
//   pnpm prova-sunucusu-kur --betikler   Yalnız betikleri ve site listesini yeniler (yeni site kurulunca).
//   pnpm prova-sunucusu-kur --anahtarlar Yalnız açma anahtarlarını ve prova anahtarını gönderir.
//   pnpm prova-sunucusu-kur --simdi      Provayı hemen çalıştırır, sitelerin sonucunu yazar.
//
// Sunucu aylık ücretlidir; --onayli yalnız kullanıcı fiyatı onayladıktan sonra yazılır (2026-12-04: cx23 onaylandı).
// Anahtarlar bilgisayardan (~/.altyapi/yedek-anahtarlari) ssh'ın girdisinden gider; ekrana, komut satırına ve
// kayda çıkmaz. Prova anahtarı ana sunucuda sahip panelinin ana anahtarından türetilir ve doğrudan prova sunucusuna
// gider. Ana sunucu prova sunucusuna hiç bağlanmaz.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sahipAnaAnahtarYolu } from "./gizli-bilgi.mts";
import { sahipAdresi } from "./on-kapi.mts";
import {
  anahtarGondermeBetigi,
  provaAnahtariGondermeBetigi,
  provaAnahtariOkumaBetigi,
  provaDepoAnahtarlari,
  provaKoku,
  provaKurmaBetigi,
  provaSiteleri,
} from "./prova-sunucusu.mts";
import {
  kayitDosyasi,
  kayitlariOku,
  kok,
  provaKayitDosyasi,
  sshKomutu,
  sunucuTanimi,
  provaSunucusuTanimi as t,
} from "./sunucu.mts";
import { fiyatiSoyle, sunucuyuAc } from "./sunucu-acma.mts";
import {
  acmaAnahtariniOku,
  ayariOku,
  ikinciDepoAnahtarlari,
  ikinciDepoAyariMetni,
} from "./yedek.mts";

const sunucuAdresi = (ad: string, dosya: string): string => {
  const kayit = kayitlariOku(dosya).find((k) => k.ad === ad);
  if (!kayit) throw new Error(`${ad} ${dosya} dosyasında yok.`);
  return kayit.ipv4;
};
const provaAdresi = () => sunucuAdresi(t.ad, provaKayitDosyasi);

const calistir = (ipv4: string, betik: string, sure = 600_000): string => {
  const sonuc = sshKomutu(ipv4, "bash -s", { girdi: betik, sure });
  if (sonuc.status !== 0) throw new Error(`Sunucuda çalışmadı: ${sonuc.stderr.trim()}`);
  return sonuc.stdout;
};

const paketle = (): string => {
  const sonuc = spawnSync(
    "pnpm",
    [
      ...["exec", "esbuild", join(kok, "komutlar", "prova-sunucusu", "sonuc.mts")],
      ...["--bundle", "--platform=node", "--format=esm", "--log-level=error"],
    ],
    { cwd: kok, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
  );
  if (sonuc.status !== 0 || !sonuc.stdout) throw new Error(`Paket kurulamadı: ${sonuc.stderr}`);
  return sonuc.stdout;
};

const betikleriKur = (ipv4: string): void => {
  const ayar = ayariOku();
  const { hesap } = ikinciDepoAnahtarlari();
  const { erisim, gizli } = provaDepoAnahtarlari();
  const liste = provaSiteleri();
  const paket = JSON.parse(readFileSync(join(kok, "package.json"), "utf8")) as {
    engines: { node: string };
  };
  process.stdout.write(
    calistir(
      ipv4,
      provaKurmaBetigi({
        ortamlar: [...new Set(liste.map((s) => s.ortam))],
        depoAyari: ikinciDepoAyariMetni(hesap, erisim, gizli),
        ikinciKova: ayar.ikinci_depo.kova,
        ikinciHesap: hesap,
        rcloneGoruntusu: ayar.rclone_goruntusu,
        nodeGoruntusu: `node:${paket.engines.node}-alpine`,
        sahipAdresi: `https://${sahipAdresi}`,
        siteler: liste,
        paket: paketle(),
      }),
    ),
  );
  console.log(`kuruldu     prova betikleri (${liste.length} site)`);
};

const anahtarlariGonder = (ipv4: string): void => {
  for (const { ortam, kodAdi } of provaSiteleri()) {
    calistir(ipv4, anahtarGondermeBetigi(ortam, kodAdi, acmaAnahtariniOku(ortam, kodAdi)));
    console.log(`gönderildi  açma anahtarı ${ortam}/${kodAdi}`);
  }
  const cikti = calistir(
    sunucuAdresi(sunucuTanimi.ad, kayitDosyasi),
    provaAnahtariOkumaBetigi(sahipAnaAnahtarYolu()),
  );
  const anahtar = /^PROVA_ANAHTARI ([0-9a-f]{64})$/m.exec(cikti)?.[1];
  if (!anahtar) throw new Error("Prova anahtarı ana sunucuda türetilemedi.");
  calistir(ipv4, provaAnahtariGondermeBetigi(anahtar));
  console.log("gönderildi  prova anahtarı");
};

const simdiCalistir = (ipv4: string): void => {
  const sonuc = sshKomutu(ipv4, `sudo ${provaKoku}/prova.sh`, { sure: 3 * 3_600_000 });
  process.stdout.write(sonuc.stdout);
  if (sonuc.status !== 0) throw new Error(`Prova kırmızı: ${sonuc.stderr.trim()}`);
};

try {
  if (process.argv.includes("--onayli")) {
    const ipv4 = await sunucuyuAc(t);
    betikleriKur(ipv4);
    anahtarlariGonder(ipv4);
    console.log("Prova sunucusu hazır. İlk prova: pnpm prova-sunucusu-kur --simdi");
  } else if (process.argv.includes("--betikler")) betikleriKur(provaAdresi());
  else if (process.argv.includes("--anahtarlar")) anahtarlariGonder(provaAdresi());
  else if (process.argv.includes("--simdi")) simdiCalistir(provaAdresi());
  else await fiyatiSoyle(t, "pnpm prova-sunucusu-kur --onayli");
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
}
