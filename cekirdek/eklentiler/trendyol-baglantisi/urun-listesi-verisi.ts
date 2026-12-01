// Ürünler listesinin Trendyol eki, sunucu tarafı (kart 0387, karar 0232): süzgecin koşulu ve satırın Trendyol bilgisi
// (görünen durum ve kısa neden). Hiç gönderilmemiş ürünün eksiği varsa "gonderilemez" ve ilk eksiğin yazısı. Trendyol'un
// aldığı ürünün Trendyol stoğu (son gönderilen stokların toplamı, kart 0388) ve stok ve fiyat eşitlemesinin hatası.
import { inArray, type SQL, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { TrendyolUrunSuzgeci } from "../../kayitlar/eklentiler.ts";
import { siteninBicimleyicisi } from "../../metinler/site-metni.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolEslestirmeServisi } from "./eslestirme.ts";
import { trendyolStokFiyatlari } from "./model.ts";
import { trendyolUrunServisi } from "./urunler.ts";

// Satırın verisi (tarayıcıya gider).
export type TrendyolSatirBilgisi = { durum: TrendyolUrunSuzgeci; neden?: string; stok?: string };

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
    const stoklar = new Map(
      (kimlikler.length === 0
        ? []
        : await vt
            .select({
              urun: trendyolStokFiyatlari.urun_kimligi,
              miktar: sql<number>`sum(${trendyolStokFiyatlari.miktar})::int`,
              neden: sql<
                string | null
              >`(array_agg(${trendyolStokFiyatlari.nedenler}[1]) filter (where cardinality(${trendyolStokFiyatlari.nedenler}) > 0))[1]`,
            })
            .from(trendyolStokFiyatlari)
            .where(inArray(trendyolStokFiyatlari.urun_kimligi, [...kimlikler]))
            .groupBy(trendyolStokFiyatlari.urun_kimligi)
      ).map((x) => [x.urun, x]),
    );
    const b = siteninBicimleyicisi(site.ayarlar);
    const sonuc = new Map<string, TrendyolSatirBilgisi>();
    for (const kimlik of kimlikler) {
      const d = durumlar.get(kimlik);
      if (d !== undefined) {
        const s = stoklar.get(kimlik);
        const neden =
          d.gorunen === "gonderiliyor" ? undefined : (d.nedenler[0] ?? s?.neden ?? undefined);
        sonuc.set(kimlik, {
          durum: d.gorunen,
          ...(neden === undefined ? {} : { neden }),
          ...(s === undefined ? {} : { stok: b.sayi(s.miktar) }),
        });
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
