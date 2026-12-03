// Kapının sahip girişi (kart 0399, karar 0239): istek sahip panelinden gelir, oturum ve çerez yoktur. Doğruluk
// sitenin gizli bilgisindeki anahtardan gelir: `Authorization: Bearer <anahtar>`. Anahtarı olmayan sitede sahip
// girişi kapalıdır. Karşılaştırma sabit sürelidir (iki değerin özeti karşılaştırılır, uzunluk sızmaz).
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { gizliBilgi } from "../ayar-semasi/gizli-bilgi.ts";

// Sahip girişinde izni kullanan "hesap": tek bir hesap vardır, sahip panelinin kendisi.
export const sahipPaneliHesabi = "sahip-paneli";

const anahtarSiniri = 256;
const ozet = (deger: string) => createHash("sha256").update(deger).digest();

const siteninAnahtari = (): string | null => {
  try {
    // Okuma işlevini yalnız kendi anahtarıyla çağırır (veri ayrımı testi denetler).
    return gizliBilgi("SAHIP_DURUM_ANAHTARI");
  } catch {
    return null;
  }
};

export const sahipAnahtariDogruMu = (istek: Request): boolean => {
  const baslik = istek.headers.get("authorization") ?? "";
  const [tur, gelen, ...fazla] = baslik.split(" ");
  if (tur !== "Bearer" || gelen === undefined || fazla.length > 0) return false;
  if (gelen.length > anahtarSiniri) return false;
  const beklenen = siteninAnahtari();
  if (beklenen === null) return false;
  return timingSafeEqual(ozet(gelen), ozet(beklenen));
};

// Sitenin anahtarı sahip panelinin ana anahtarından (kart 0399, karar 0239): HMAC-SHA256(ana anahtar, "<ortam>:<kod
// adı>"), onaltılık. Sunucu aynı değeri sitenin klasörüne yazar (komutlar/gizli-bilgi.mts, durumAnahtariBetigi); sahip
// paneli bununla hesaplar. Ana anahtar 64 haneli onaltılık değerdir, bayt olarak kullanılır.
export const siteninSahipAnahtari = (anaAnahtar: string, ortam: string, kodAdi: string): string =>
  createHmac("sha256", Buffer.from(anaAnahtar, "hex")).update(`${ortam}:${kodAdi}`).digest("hex");
