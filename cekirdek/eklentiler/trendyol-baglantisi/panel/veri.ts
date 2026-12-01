// Trendyol sayfasının sunucuda okunan verisi (kart 0386). Trendyol'a istek göndermez: bağlantı durumu ve Trendyol'un
// verisi sitede saklıdır (durum.ts, model.ts). Tarih ve sayı sitenin biçimiyle burada yazılır.
import { sql } from "drizzle-orm";
import { calisanSite } from "../../../ayar-semasi/calisan-site";
import { bicim } from "../../../metinler/site-metni";
import { siteninVeritabani } from "../../../veritabani/baglanti";
import { trendyolBaglantiDurumunuOku, trendyolHazirligi } from "../durum";
import { trendyolKategorileri, trendyolMarkalari } from "../model";

export type TrendyolDurumVerisi = {
  hazirlik: "bagli-degil" | "hazir";
  baglanti: "bagli" | "ulasilamiyor" | "bilinmiyor";
  sonBasarili: string | null;
  kategoriler: { sayi: string; an: string } | null;
  markalar: { sayi: string; an: string } | null;
};

const ozet = async (tablo: typeof trendyolKategorileri | typeof trendyolMarkalari) => {
  const vt = siteninVeritabani();
  const [satir] = await vt
    .select({
      sayi: sql<number>`count(*) filter (where ${tablo.kalkma_zamani} is null)::int`,
      an: sql<Date | null>`max(${tablo.guncellenme_zamani})`,
    })
    .from(tablo);
  return satir === undefined || satir.an === null ? null : satir;
};

// Kapalı eklentide sayfa zaten açılmaz (sayfa ağacının eklenti alanı).
export const trendyolDurumVerisi = async (): Promise<TrendyolDurumVerisi> => {
  const site = calisanSite();
  const b = bicim();
  const vt = siteninVeritabani();
  const [durum, kategoriler, markalar] = await Promise.all([
    trendyolBaglantiDurumunuOku(vt),
    ozet(trendyolKategorileri),
    ozet(trendyolMarkalari),
  ]);
  const basarili = durum?.son_basarili_zaman ?? null;
  const basarisiz = durum?.son_basarisiz_zaman ?? null;
  const baglanti =
    basarili === null && basarisiz === null
      ? "bilinmiyor"
      : basarisiz !== null && (basarili === null || basarisiz > basarili)
        ? "ulasilamiyor"
        : "bagli";
  const yaz = (o: { sayi: number; an: Date | string | null } | null) =>
    o === null || o.an === null ? null : { sayi: b.sayi(o.sayi), an: b.tarihSaat(new Date(o.an)) };
  return {
    hazirlik: trendyolHazirligi(site) === "hazir" ? "hazir" : "bagli-degil",
    baglanti,
    sonBasarili: basarili === null ? null : b.tarihSaat(basarili),
    kategoriler: yaz(kategoriler),
    markalar: yaz(markalar),
  };
};
