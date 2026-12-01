// Sipariş ayrıntısının Trendyol kartının verisi (kart 0389, karar 0234; taslak "Ekran: Trendyol siparişinin
// ayrıntısı"): paketin Trendyol'daki sipariş ve paket numarası, son durumu ve son görülme anı. Trendyol'a istek
// göndermez; yalnız eklentinin sipariş satırını okur.
import { eq } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { trendyolPaketDurumlari } from "../../kayitlar/eklentiler.ts";
import { siteninBicimleyicisi } from "../../metinler/site-metni.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolSiparisleri } from "./model.ts";

export type TrendyolSiparisKartiVerisi = {
  siparisNumarasi: string;
  paketNumarasi: string;
  // Trendyol'un durumu: bilinen durum kayıttaki adıyla, bilinmeyen Trendyol'un yazdığı gibi.
  durum: { bilinen: (typeof trendyolPaketDurumlari)[number] } | { yazi: string };
  guncellenme: string;
};

export const trendyolSiparisKartiVerisi = async (
  vt: Veritabani,
  site: Site,
  siparis: string,
): Promise<TrendyolSiparisKartiVerisi | undefined> => {
  const [satir] = await vt
    .select()
    .from(trendyolSiparisleri)
    .where(eq(trendyolSiparisleri.siparis_kimligi, siparis));
  if (satir === undefined) return undefined;
  const b = siteninBicimleyicisi(site.ayarlar);
  const bilinen = trendyolPaketDurumlari.find((durum) => durum === satir.durum);
  return {
    siparisNumarasi: satir.trendyol_numarasi,
    paketNumarasi: satir.paket_kimligi,
    durum: bilinen === undefined ? { yazi: satir.durum } : { bilinen },
    guncellenme: b.tarihSaat(satir.guncellenme_zamani),
  };
};
