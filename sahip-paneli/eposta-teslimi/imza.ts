// Resend'in olay bildiriminin imzası (kart 0430, karar 0254). Resend bildirimi Svix ile imzalar
// (docs.svix.com/receiving/verifying-payloads/how-manual): imzalanan içerik "<svix-id>.<svix-timestamp>.<gövde>",
// anahtar "whsec_" önekinden sonraki base64'ün baytları, imza HMAC-SHA256'nın base64'üdür. svix-signature başlığı
// boşlukla ayrılmış "v1,<imza>" listesidir (anahtar yenilenirken birden çok olabilir); biri tutarsa geçer.
// Zamanı toleranstan eski ya da ileri olan olay reddedilir: yakalanıp sonra yeniden gönderilen olay geçmez.
// Gövde baytlarıyla imzalanır: kapı onu çözmeden verir (ucTanimla'nın govde: "metin").
import { createHmac, timingSafeEqual } from "node:crypto";
import { epostaTeslimiAyari } from "./kayit.ts";

// Anahtar "whsec_" ve geçerli base64'tür, en az 16 bayta çözülür. Boş ya da bozuk kuyruk boş anahtara çözülür;
// boş anahtarla imzayı herkes kurabilirdi. Kurulum komutu da bunu kullanır.
export const anahtarGecerliMi = (anahtar: string | undefined): anahtar is string => {
  if (anahtar === undefined) return false;
  const kuyruk = anahtar.slice("whsec_".length);
  return (
    anahtar.startsWith("whsec_") &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(kuyruk) &&
    kuyruk.length % 4 === 0 &&
    Buffer.from(kuyruk, "base64").length >= 16
  );
};

export type ImzaBasliklari = {
  kimlik: string | null;
  zaman: string | null;
  imza: string | null;
};

export type ImzaSonucu = "gecerli" | "eksik" | "eski" | "gecersiz";

export const imzaDenetle = (
  govde: string,
  b: ImzaBasliklari,
  anahtar: string | undefined,
  simdi: Date,
): ImzaSonucu => {
  if (!anahtarGecerliMi(anahtar)) return "gecersiz";
  if (b.kimlik === null || b.zaman === null || b.imza === null) return "eksik";
  if (!/^\d{1,12}$/.test(b.zaman)) return "gecersiz";
  const fark = Math.abs(simdi.getTime() / 1000 - Number(b.zaman));
  if (fark > epostaTeslimiAyari.imzaToleransiSaniye) return "eski";
  const beklenen = createHmac("sha256", Buffer.from(anahtar.slice("whsec_".length), "base64"))
    .update(`${b.kimlik}.${b.zaman}.${govde}`)
    .digest();
  for (const parca of b.imza.split(" ")) {
    const [surum, deger] = parca.split(",");
    if (surum !== "v1" || deger === undefined) continue;
    const gelen = Buffer.from(deger, "base64");
    if (gelen.length === beklenen.length && timingSafeEqual(gelen, beklenen)) return "gecerli";
  }
  return "gecersiz";
};

// Testlerin ve sahte Resend'in imzası (gerçek Svix'le aynı kural).
export const imzala = (govde: string, kimlik: string, zaman: number, anahtar: string): string =>
  `v1,${createHmac("sha256", Buffer.from(anahtar.slice("whsec_".length), "base64"))
    .update(`${kimlik}.${zaman}.${govde}`)
    .digest("base64")}`;
