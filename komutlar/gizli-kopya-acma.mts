// Gizli kopyayı (karar 0259) bu bilgisayarda açmak (kart 0445). Paket geçici kutuya girdiden gider, açma anahtarı
// (~/.altyapi/yedek-anahtarlari/gizli-kopya.txt) salt okunur bağlanır. Açılmış içerik kutunun içinde kalır: kutudan
// yalnız dosya adları, gizli olmayan bir kayıt dosyası ya da süzülmüş paket (sunucuya gidecek) çıkar. Bilgisayarın
// diskine açılmış değer yazılmaz.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { gizliKopyaAnahtarDosyasi } from "./yedek.mts";

const alpine = "alpine:3.24";

// Paketi açan kutu ağa kapalıdır (--network none): age'i içeren görüntü önce bir kez hazırlanır.
const ageGoruntusu = "altyapi-age:yerel";
const goruntuyuHazirla = (): void => {
  const var_ = spawnSync("docker", ["image", "inspect", ageGoruntusu], { stdio: "ignore" });
  if (var_.status === 0) return;
  const kur = spawnSync("docker", ["build", "-t", ageGoruntusu, "-"], {
    input: `FROM ${alpine}\nRUN apk add --no-cache age tar\n`,
    encoding: "utf8",
    timeout: 300_000,
  });
  if (kur.status !== 0)
    throw new Error(`age görüntüsü hazırlanamadı: ${kur.stderr.trim().slice(-300)}`);
};

const ac = (paket: Buffer, betik: string, girdiler: string[] = []): Buffer => {
  goruntuyuHazirla();
  if (!existsSync(gizliKopyaAnahtarDosyasi)) {
    throw new Error(
      `Gizli kopyanın açma anahtarı yok: ${gizliKopyaAnahtarDosyasi} (şifre yöneticisindeki kopyadan geri koyun).`,
    );
  }
  const sonuc = spawnSync(
    "docker",
    [
      "run",
      "--rm",
      "-i",
      "--network",
      "none",
      "-v",
      `${gizliKopyaAnahtarDosyasi}:/anahtar:ro`,
      ageGoruntusu,
      "sh",
      "-c",
      `set -eu; mkdir /a; age -d -i /anahtar | tar -x -p --numeric-owner -C /a; cd /a; ${betik}`,
      "betik",
      ...girdiler,
    ],
    { input: paket, encoding: "buffer", maxBuffer: 1 << 28, timeout: 300_000 },
  );
  if (sonuc.status !== 0) {
    throw new Error(
      `Gizli kopya açılamadı (çıkış ${sonuc.status}): ${sonuc.stderr.toString("utf8").trim().slice(-300)}`,
    );
  }
  return sonuc.stdout;
};

// Paketteki dosyaların yolları (/srv/altyapi'ye göre).
export const gizliKopyaYollari = (paket: Buffer): string[] =>
  ac(paket, "find . -type f | sed 's#^\\./##' | sort").toString("utf8").split("\n").filter(Boolean);

// Gizli olmayan tek dosya (yayın ve güncelleme kayıtları). Başka dosya istenemez.
export const gizliKopyadanKayit = (paket: Buffer, yol: string): string => {
  if (!/^(yayin\/[a-z]+\/[a-z0-9-]+\/kayit\.jsonl|sahip\/kayit\.jsonl)$/.test(yol)) {
    throw new Error(`Gizli kopyadan yalnız yayın kaydı okunur: ${yol}`);
  }
  return ac(paket, 'cat -- "$1"', [yol]).toString("utf8");
};

// Yalnız verilen yollardan oluşan paket (sahibi ve izni korunur): sunucuya gider, orada açılır.
export const gizliKopyadanSuz = (paket: Buffer, yollar: string[]): Buffer => {
  for (const yol of yollar) {
    if (!/^[a-z0-9][A-Za-z0-9._/-]*$/.test(yol) || yol.split("/").includes("..")) {
      throw new Error(`Geçersiz yol: ${yol}`);
    }
  }
  return ac(paket, 'tar -c --numeric-owner -f - -- "$@"', yollar);
};
