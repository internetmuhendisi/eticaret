// Kapının sahip girişi (kart 0399, karar 0239): istek sahip panelinden gelir, oturum ve çerez yoktur. Doğruluk
// sitenin gizli bilgisindeki anahtardan gelir: `Authorization: Bearer <anahtar>`. Anahtarı olmayan sitede sahip
// girişi kapalıdır. Karşılaştırma sabit sürelidir (iki değerin özeti karşılaştırılır, uzunluk sızmaz).
import { createHash, timingSafeEqual } from "node:crypto";
import { gizliBilgi } from "../ayar-semasi/gizli-bilgi.ts";
import { sahipDurumAnahtari } from "../kayitlar/gizli-bilgiler.ts";

// Sahip girişinde izni kullanan "hesap": tek bir hesap vardır, sahip panelinin kendisi.
export const sahipPaneliHesabi = "sahip-paneli";

const anahtarSiniri = 256;
const ozet = (deger: string) => createHash("sha256").update(deger).digest();

const siteninAnahtari = (): string | null => {
  try {
    return gizliBilgi(sahipDurumAnahtari.ad);
  } catch {
    return null;
  }
};

export const sahipAnahtariDogruMu = (istek: Request): boolean => {
  const baslik = istek.headers.get("authorization") ?? "";
  const [tur, gelen, ...fazla] = baslik.split(" ");
  if (tur !== "Bearer" || gelen === undefined || gelen === "" || fazla.length > 0) return false;
  if (gelen.length > anahtarSiniri) return false;
  const beklenen = siteninAnahtari();
  if (beklenen === null) return false;
  return timingSafeEqual(ozet(gelen), ozet(beklenen));
};
