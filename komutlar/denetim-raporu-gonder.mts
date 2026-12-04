// Haftalık denetimin raporunu sahip panelinin ucuna gönderir (kart 0424, uç kart 0425). İşin tek dış yazmasıdır.
// Adres DENETIM_RAPOR_ADRESI (sahip panelinin kökü), anahtar DENETIM_RAPOR_ANAHTARI. Günlüğe yalnız durum yazılır.
//
//   node komutlar/denetim-raporu-gonder.mts [--rapor <dosya>]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { raporGovdeSiniri, raporSemasi, raporUcu } from "./denetim-raporu.mts";

export type GonderimSonucu =
  | "gonderildi"
  | "uc-ayarli-degil"
  | "cok-buyuk"
  | `reddedildi ${number}`
  | "ulasilamadi";

export const raporuGonder = async (
  govde: string,
  adres: string | undefined,
  anahtar: string | undefined,
): Promise<GonderimSonucu> => {
  if (adres === undefined || adres === "" || anahtar === undefined || anahtar === "")
    return "uc-ayarli-degil";
  if (Buffer.byteLength(govde) > raporGovdeSiniri) return "cok-buyuk";
  // Yalnız https; deneme için yerel adres.
  const url = new URL(raporUcu, adres);
  if (url.protocol !== "https:" && !["127.0.0.1", "localhost"].includes(url.hostname))
    return "uc-ayarli-degil";
  try {
    const yanit = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${anahtar}`, "content-type": "application/json" },
      body: govde,
      redirect: "error",
      signal: AbortSignal.timeout(30_000),
    });
    await yanit.arrayBuffer();
    return yanit.ok ? "gonderildi" : `reddedildi ${yanit.status}`;
  } catch {
    return "ulasilamadi";
  }
};

if (import.meta.main) {
  const i = process.argv.indexOf("--rapor");
  const dosya =
    i === -1
      ? join(import.meta.dirname, "..", "sunucu", "olusan", "denetim", "rapor.json")
      : (process.argv[i + 1] ?? "");
  // Gönderilmeden önce şemadan geçer: biçime uymayan rapor gitmez.
  const rapor = raporSemasi.parse(JSON.parse(readFileSync(dosya, "utf8")));
  const sonuc = await raporuGonder(
    JSON.stringify(rapor),
    process.env["DENETIM_RAPOR_ADRESI"],
    process.env["DENETIM_RAPOR_ANAHTARI"],
  );
  console.log(`rapor: ${sonuc}`);
  // Uç henüz kurulmadıysa (kart 0425) iş kırmızı olmaz; kurulmuş uca ulaşamamak kırmızıdır.
  if (sonuc !== "gonderildi" && sonuc !== "uc-ayarli-degil") process.exitCode = 1;
}
