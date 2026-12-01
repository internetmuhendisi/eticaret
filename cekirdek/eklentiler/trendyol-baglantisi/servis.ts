// Trendyol bağlantısının servisi (kart 0385, karar 0228): Trendyol'a istek gönderen işlerin servisi. Trendyol'un
// kendisi trendyol.ts'tedir, hazırlık ve durum okuması durum.ts'tedir. Bu dosyayı yalnız arka plan işleri kullanır:
// vitrin, panel ve uçlar durum.ts'i okur (testler/vitrin-trendyolu-beklemez.test.ts).
// - Bağlantı durumu her yoklamada ve işlerin sonucunda yazılır (durumuYaz).
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import {
  type TrendyolHazirlik,
  trendyolBaglantiDurumunuOku,
  trendyolBilgileri,
  trendyolHazirligi,
} from "./durum.ts";
import { trendyolBaglantiDurumu } from "./model.ts";
import { TrendyolHatasi, type TrendyolIstemcisi, trendyolIstemcisi } from "./trendyol.ts";

export type YoklamaSonucu = Exclude<TrendyolHazirlik, "hazir"> | "basarili" | TrendyolHatasi["tur"];

export const trendyolServisi = (site: Pick<Site, "ayarlar">) => {
  const hazirlik = (): TrendyolHazirlik => trendyolHazirligi(site);

  // Hazırsa istemci, değilse undefined: çağıran hiçbir istek göndermeden biter.
  const istemci = (): TrendyolIstemcisi | undefined => {
    if (hazirlik() !== "hazir") return undefined;
    const bilgiler = trendyolBilgileri();
    return bilgiler === undefined
      ? undefined
      : trendyolIstemcisi(site.ayarlar.trendyolOrtami, bilgiler);
  };

  // Bir isteğin sonucunu bağlantı durumuna yazar. Yalnız hata türü ve uç yazılır.
  const durumuYaz = async (
    vt: Veritabani | VeritabaniIslemi,
    sonuc: { basarili: true } | { hata: TrendyolHatasi },
    yoklama = false,
  ): Promise<void> => {
    const simdi = new Date();
    const alanlar =
      "basarili" in sonuc
        ? { son_basarili_zaman: simdi }
        : {
            son_basarisiz_zaman: simdi,
            son_hata_turu: sonuc.hata.tur,
            son_hata_ucu: sonuc.hata.uc,
          };
    const yazilacak = { ...alanlar, ...(yoklama ? { son_yoklama_zaman: simdi } : {}) };
    await vt
      .insert(trendyolBaglantiDurumu)
      .values({ tek: true, ...yazilacak })
      .onConflictDoUpdate({ target: trendyolBaglantiDurumu.tek, set: yazilacak });
  };

  // Hafif bir okuma isteğiyle bağlantıyı dener (marka listesinin ilk kaydı) ve durumu yazar. Kapalıyken ve bağlı
  // değilken istek göndermez, durumu değiştirmez.
  const yokla = async (vt: Veritabani): Promise<YoklamaSonucu> => {
    const durum = hazirlik();
    if (durum !== "hazir") return durum;
    const tr = istemci();
    if (tr === undefined) return "bagli-degil";
    try {
      await tr.markalar(0, 1);
    } catch (hata) {
      if (!(hata instanceof TrendyolHatasi)) throw hata;
      await durumuYaz(vt, { hata }, true);
      return hata.tur;
    }
    await durumuYaz(vt, { basarili: true }, true);
    return "basarili";
  };

  const baglantiDurumu = trendyolBaglantiDurumunuOku;

  return { hazirlik, istemci, durumuYaz, yokla, baglantiDurumu };
};
