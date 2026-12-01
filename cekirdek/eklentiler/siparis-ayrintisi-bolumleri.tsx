// Sipariş ayrıntısının eklenti bölümleri (kart 0389, 0390; karar 0234, 0235): eklentilerin sipariş ayrıntısına
// bağlandığı tek nokta. Üç yer verir: sağ sütunun başındaki bölümler (yan), komut çubuğunun eylemleri (eylemler) ve
// "Stok yetmedi" uyarısının düğmeleri (stokYetmedi). Yalnız eklenti sitede açıkken ve eklentinin o siparişte verisi
// varken çizilir. Verisi sunucuda okunur; okunamazsa bölüm çizilmez, hata kaydedilir (sipariş ayrıntısı düşmez).
//
// Yeni eklentinin bölümü bu dosyaya eklenir; sipariş ayrıntısı değişmez.
import type { ReactNode } from "react";
import type { Site } from "../ayar-semasi/site-klasoru.ts";
import { hatayiKaydet } from "../izleme/hata-katmani.ts";
import type { GirisIzni } from "../kayitlar/izinler.ts";
import type { Veritabani } from "../veritabani/baglanti.ts";
import { eklentiAcikMi } from "./acik.ts";
import {
  HazirlaDugmesi,
  StokTamamlaDugmesi,
  TedarikEdilemediDugmesi,
} from "./trendyol-baglantisi/panel/siparis-eylemleri.tsx";
import { TrendyolSiparisKarti } from "./trendyol-baglantisi/panel/siparis-karti.tsx";
import { trendyolSiparisKartiVerisi } from "./trendyol-baglantisi/siparis-karti-verisi.ts";

export type SiparisAyrintisiEkleri = {
  yan: ReactNode[];
  eylemler: ReactNode[];
  stokYetmedi: ReactNode[];
};

export const siparisAyrintisiEkBolumleri = async (
  vt: Veritabani,
  site: Site,
  siparis: string,
  yetkili: (izin: GirisIzni<"yonetici">) => boolean,
): Promise<SiparisAyrintisiEkleri> => {
  const ekler: SiparisAyrintisiEkleri = { yan: [], eylemler: [], stokYetmedi: [] };
  // Trendyol siparişini siparişleri gören görür, siparişin panel izinleriyle işler (kart 0390).
  if (eklentiAcikMi(site, "trendyol-baglantisi") && yetkili("siparis.gor")) {
    const veri = await trendyolSiparisKartiVerisi(vt, site, siparis, {
      yonet: yetkili("siparis.yonet"),
      iade: yetkili("siparis.iade"),
    }).catch((hata: unknown) => {
      hatayiKaydet(hata, { ekran: "siparis", kaynak: "trendyol" });
      return undefined;
    });
    if (veri !== undefined) {
      ekler.yan.push(<TrendyolSiparisKarti key="trendyol" veri={veri} />);
      if (veri.hazirlanabilir) {
        ekler.eylemler.push(<HazirlaDugmesi key="trendyol-hazirla" numara={veri.numara} />);
      }
      if (veri.stokTamamlanabilir) {
        ekler.stokYetmedi.push(<StokTamamlaDugmesi key="trendyol-stok" numara={veri.numara} />);
      }
      if (veri.stokTamamlanabilir && veri.tedarikEdilemediBildirilebilir) {
        ekler.stokYetmedi.unshift(
          <TedarikEdilemediDugmesi key="trendyol-tedarik" numara={veri.numara} birincil />,
        );
      }
    }
  }
  return ekler;
};
