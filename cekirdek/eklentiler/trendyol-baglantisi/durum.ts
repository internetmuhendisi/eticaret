// Trendyol bağlantısının hazırlığı ve durumu (kart 0385, karar 0228). Panel ve uçlar Trendyol'u yalnız buradan
// sorar: bu dosya Trendyol'a istek gönderen trendyol.ts'i içe aktarmaz. Vitrin, panel ve uçlar Trendyol'u beklemez;
// istekler yalnız arka plan işlerinden gider (testler/vitrin-trendyolu-beklemez.test.ts).
//
// - Hazır: eklenti sitede açık ve üç satıcı bilgisi (dışarıdan gelen gizli bilgi) var. Kapalı ya da bağlı değilken
//   Trendyol'a hiçbir istek gitmez, hata da verilmez.
import { eq } from "drizzle-orm";
import { disaridanGizliBilgi } from "../../ayar-semasi/disaridan-gizli-bilgi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { eklentiAcikMi } from "../acik.ts";
import { trendyolBaglantiDurumu } from "./model.ts";
import type { TrendyolBilgileri } from "./trendyol.ts";

export type TrendyolHazirlik = "kapali" | "bagli-degil" | "hazir";

export const trendyolBilgileri = (): TrendyolBilgileri | undefined => {
  const saticiNumarasi = disaridanGizliBilgi("TRENDYOL_SATICI_NUMARASI");
  const anahtar = disaridanGizliBilgi("TRENDYOL_API_ANAHTARI");
  const gizli = disaridanGizliBilgi("TRENDYOL_API_GIZLI_ANAHTARI");
  return saticiNumarasi === undefined || anahtar === undefined || gizli === undefined
    ? undefined
    : { saticiNumarasi, anahtar, gizli };
};

export const trendyolHazirligi = (site: Pick<Site, "ayarlar">): TrendyolHazirlik => {
  if (!eklentiAcikMi(site, "trendyol-baglantisi")) return "kapali";
  return trendyolBilgileri() === undefined ? "bagli-degil" : "hazir";
};

export const trendyolBaglantiDurumunuOku = async (vt: Veritabani) =>
  (
    await vt
      .select()
      .from(trendyolBaglantiDurumu)
      .where(eq(trendyolBaglantiDurumu.tek, true))
      .limit(1)
  )[0];
