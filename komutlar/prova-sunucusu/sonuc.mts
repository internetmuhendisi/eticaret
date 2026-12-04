// Prova sunucusunda bir sitenin prova çıktısından sonucu kurar ve sahip panelinin ucuna gönderir (kart 0411, karar
// 0248). esbuild ile tek dosyaya paketlenir (pnpm prova-sunucusu-kur), node görüntüsünde çalışır:
//   node sonuc.mjs <ortam>/<kod adı> <çıkış kodu> <süre ms>
// Çıktı /g/cikti'dedir, prova anahtarı /run/secrets/prova-anahtari'dedir (testte PROVA_CIKTI ve PROVA_ANAHTARI).
// Anahtar ve çıktı günlüğe yazılmaz.
import { readFileSync } from "node:fs";
import { provaSunucusuSonucu } from "../prova-sunucusu-sonucu.mts";

const [site = "", cikis = "1", sure = "0"] = process.argv.slice(2);
const sonuc = provaSunucusuSonucu(
  site,
  readFileSync(process.env["PROVA_CIKTI"] ?? "/g/cikti", "utf8"),
  Number(cikis),
);
const anahtar = readFileSync(
  process.env["PROVA_ANAHTARI"] ?? "/run/secrets/prova-anahtari",
  "utf8",
).trim();
const yanit = await fetch(`${process.env["SAHIP_ADRESI"]}/kapi/herkese-acik/prova-sonucu`, {
  method: "POST",
  headers: { "content-type": "application/json", authorization: `Bearer ${anahtar}` },
  body: JSON.stringify({ ...sonuc, sureMs: Math.max(0, Math.round(Number(sure) || 0)) }),
  signal: AbortSignal.timeout(30_000),
});
await yanit.text();
process.stdout.write(
  `${site}: ${sonuc.sonuc}${sonuc.sebep ? ` (${sonuc.sebep})` : ""}, gönderim ${yanit.status}\n`,
);
// Çıkış kodu (prova.sh): 0 gönderildi ve başarılı, 2 gönderildi ve başarısız, 1 gönderilemedi.
process.exitCode = !yanit.ok ? 1 : sonuc.sonuc === "basarili" ? 0 : 2;
