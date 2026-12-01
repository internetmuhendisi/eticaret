// Ürün ekranının eklenti bölümleri (kart 0387, karar 0232): eklentilerin ürün ekranına bağlandığı tek nokta. Bölüm
// ekranın sağ sütununda, yayın durumunun altında durur; yalnız eklenti sitede açıkken ve yöneticinin izni varken
// çizilir. Verisi sunucuda okunur; okunamazsa bölüm çizilmez, hata kaydedilir (ürün ekranı düşmez).
//
// Yeni eklentinin bölümü bu dosyaya eklenir; ürün ekranı değişmez.
import type { ReactNode } from "react";
import type { Site } from "../ayar-semasi/site-klasoru.ts";
import { hatayiKaydet } from "../izleme/hata-katmani.ts";
import type { GirisIzni } from "../kayitlar/izinler.ts";
import type { Veritabani } from "../veritabani/baglanti.ts";
import { eklentiAcikMi } from "./acik.ts";
import { TrendyolUrunBolumu } from "./trendyol-baglantisi/panel/urun-bolumu.tsx";
import { trendyolUrunBolumuVerisi } from "./trendyol-baglantisi/urun-bolumu-verisi.ts";

export const urunEkraniEkBolumleri = async (
  vt: Veritabani,
  site: Site,
  urun: string,
  yetkili: (izin: GirisIzni<"yonetici">) => boolean,
): Promise<ReactNode[]> => {
  const bolumler: ReactNode[] = [];
  if (eklentiAcikMi(site, "trendyol-baglantisi") && yetkili("trendyol.gor")) {
    const veri = await trendyolUrunBolumuVerisi(vt, site, urun).catch((hata: unknown) => {
      hatayiKaydet(hata, { ekran: "urun", kaynak: "trendyol" });
      return undefined;
    });
    if (veri !== undefined) {
      bolumler.push(
        <TrendyolUrunBolumu key="trendyol" veri={veri} gonderebilir={yetkili("trendyol.gonder")} />,
      );
    }
  }
  return bolumler;
};
