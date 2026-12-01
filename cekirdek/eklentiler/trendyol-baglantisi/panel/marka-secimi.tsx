"use client";
// Trendyol markasını arayarak seçmek (kart 0386): marka eşleştirme penceresi ve Ayarlar'daki "markası olmayan ürünlerin
// Trendyol markası" aynı kutuyu kullanır. Trendyol'un markaları sitede saklıdır (GET /kapi/yonetici/trendyol-markalari).
import { KayitArama } from "../../../yonetim-paneli/kayit-arama";
import { panelIstegi } from "../../../yonetim-paneli/panel-istegi";
import { trendyolUclari } from "./tanimlar";

export type TrendyolMarkaSecimi = { kimlik: string; ad: string };

export function TrendyolMarkaSecimi({
  etiket,
  aciklama,
  secili,
  sec,
  hata,
}: {
  etiket: string;
  aciklama?: string;
  secili: TrendyolMarkaSecimi | undefined;
  sec: (marka: TrendyolMarkaSecimi | undefined) => void;
  hata?: string | undefined;
}) {
  return (
    <KayitArama
      etiket={etiket}
      {...(aciklama === undefined ? {} : { aciklama })}
      {...(hata === undefined ? {} : { hata })}
      secili={secili}
      sec={sec}
      ara={async (aranan) => {
        const sonuc = await panelIstegi<{ markalar: { kimlik: number; ad: string }[] }>(
          `${trendyolUclari.markaAra}?${new URLSearchParams({ ara: aranan })}`,
        );
        return sonuc.tamam
          ? {
              tamam: true,
              veri: {
                kayitlar: sonuc.veri.markalar.map((m) => ({ kimlik: String(m.kimlik), ad: m.ad })),
                dahaVar: false,
              },
            }
          : sonuc;
      }}
    />
  );
}
