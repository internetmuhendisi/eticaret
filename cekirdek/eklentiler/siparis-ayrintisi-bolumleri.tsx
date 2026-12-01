// Sipariş ayrıntısının eklenti bölümleri (kart 0389, karar 0234): eklentilerin sipariş ayrıntısına bağlandığı tek
// nokta. Bölüm ekranın sağ sütununun başında durur; yalnız eklenti sitede açıkken, yöneticinin izni varken ve
// eklentinin o siparişte verisi varken çizilir. Verisi sunucuda okunur; okunamazsa bölüm çizilmez, hata kaydedilir
// (sipariş ayrıntısı düşmez).
//
// Yeni eklentinin bölümü bu dosyaya eklenir; sipariş ayrıntısı değişmez.
import type { ReactNode } from "react";
import type { Site } from "../ayar-semasi/site-klasoru.ts";
import { hatayiKaydet } from "../izleme/hata-katmani.ts";
import type { GirisIzni } from "../kayitlar/izinler.ts";
import type { Veritabani } from "../veritabani/baglanti.ts";
import { eklentiAcikMi } from "./acik.ts";
import { TrendyolSiparisKarti } from "./trendyol-baglantisi/panel/siparis-karti.tsx";
import { trendyolSiparisKartiVerisi } from "./trendyol-baglantisi/siparis-karti-verisi.ts";

export const siparisAyrintisiEkBolumleri = async (
  vt: Veritabani,
  site: Site,
  siparis: string,
  yetkili: (izin: GirisIzni<"yonetici">) => boolean,
): Promise<ReactNode[]> => {
  const bolumler: ReactNode[] = [];
  if (eklentiAcikMi(site, "trendyol-baglantisi") && yetkili("trendyol.gor")) {
    const veri = await trendyolSiparisKartiVerisi(vt, site, siparis).catch((hata: unknown) => {
      hatayiKaydet(hata, { ekran: "siparis", kaynak: "trendyol" });
      return undefined;
    });
    if (veri !== undefined) bolumler.push(<TrendyolSiparisKarti key="trendyol" veri={veri} />);
  }
  return bolumler;
};
