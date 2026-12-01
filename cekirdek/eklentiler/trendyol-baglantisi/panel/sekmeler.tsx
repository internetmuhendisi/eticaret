// Trendyol sayfasının sekmeleri (kart 0386, karar 0228; taslak: Durum, Kategori eşleştirme, Marka eşleştirme, Ayarlar).
// Sekmeler ayrı sayfalardır; şerit ortak kütüphanenin sekme bağlantılarıdır.
import { SekmeBaglantilari } from "../../../../bilesenler/parcalar/sekme-baglantilari";
import { metin } from "../../../metinler/site-metni";
import {
  trendyolAdresi,
  trendyolAyarlariAdresi,
  trendyolKategorileriAdresi,
  trendyolMarkalariAdresi,
} from "../../../yonetim-paneli/adresler";

export type TrendyolSekmesi = "durum" | "kategoriler" | "markalar" | "ayarlar";

const sekmeler: { kod: TrendyolSekmesi; adres: string }[] = [
  { kod: "durum", adres: trendyolAdresi },
  { kod: "kategoriler", adres: trendyolKategorileriAdresi },
  { kod: "markalar", adres: trendyolMarkalariAdresi },
  { kod: "ayarlar", adres: trendyolAyarlariAdresi },
];

export function TrendyolSekmeleri({ secili }: { secili: TrendyolSekmesi }) {
  return (
    <SekmeBaglantilari
      etiket={metin("yonetim.trendyol.sekmeler")}
      secili={secili}
      sekmeler={sekmeler.map((s) => ({
        kod: s.kod,
        ad: metin(`yonetim.trendyol.sekme.${s.kod}`),
        adres: s.adres,
      }))}
    />
  );
}
