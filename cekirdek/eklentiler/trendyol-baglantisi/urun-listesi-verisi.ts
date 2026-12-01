// Ürünler listesinin Trendyol eki, sunucu tarafı (kart 0387, karar 0232): süzgecin koşulu ve satırın Trendyol bilgisi
// (görünen durum ve kısa neden). Hiç gönderilmemiş ürünün eksiği varsa "gonderilemez" ve ilk eksiğin yazısı.
import type { SQL } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { TrendyolUrunSuzgeci } from "../../kayitlar/eklentiler.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolEslestirmeServisi } from "./eslestirme.ts";
import { trendyolUrunServisi } from "./urunler.ts";

// Satırın verisi (tarayıcıya gider).
export type TrendyolSatirBilgisi = { durum: TrendyolUrunSuzgeci; neden?: string };

export const trendyolUrunListesiVerisi = {
  kosul: (vt: Veritabani, site: Site, secilenler: readonly string[]): Promise<SQL | undefined> =>
    trendyolUrunServisi(site).suzgecKosulu(vt, secilenler as TrendyolUrunSuzgeci[]),
  satirlar: async (
    vt: Veritabani,
    site: Site,
    kimlikler: readonly string[],
  ): Promise<Map<string, TrendyolSatirBilgisi>> => {
    const servis = trendyolUrunServisi(site);
    const eksikYazisi = trendyolEslestirmeServisi(site).eksikYazisi;
    const durumlar = await servis.durumlar(vt, kimlikler);
    const gonderilmemis = kimlikler.filter((k) => !durumlar.has(k));
    const ceviriler = await servis.ceviri.cevir(vt, gonderilmemis);
    const sonuc = new Map<string, TrendyolSatirBilgisi>();
    for (const kimlik of kimlikler) {
      const d = durumlar.get(kimlik);
      if (d !== undefined) {
        const neden = d.gorunen === "gonderiliyor" ? undefined : d.nedenler[0];
        sonuc.set(kimlik, { durum: d.gorunen, ...(neden === undefined ? {} : { neden }) });
        continue;
      }
      const ilk = ceviriler.get(kimlik)?.eksikler[0];
      sonuc.set(
        kimlik,
        ilk === undefined
          ? { durum: "gonderilmedi" }
          : { durum: "gonderilemez", neden: eksikYazisi(ilk) },
      );
    }
    return sonuc;
  },
};
