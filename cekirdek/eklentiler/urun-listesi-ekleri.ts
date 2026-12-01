// Ürünler listesinin eklenti ekleri (kart 0387, karar 0232): eklentilerin panelin ürün listesine bağlandığı tek nokta
// (tanım). Ek bir süzgeç, bir sütun ve toplu işlemler getirir; yalnız eklenti sitede açıkken ve yöneticinin izni varken
// görünür. Bu dosya tarayıcıda da çalışır (liste tanımı): yalnız kodlar, seçenekler ve izinler. Satırın verisi ve
// süzgecin koşulu urun-listesi-verileri.ts'te (sunucu), sütun ve toplu işlemlerin ekranı cekirdek/yonetim-paneli/urunler/eklenti-ekranlari.tsx'te.
//
// Yeni eklentinin eki bu listeye eklenir; ürün listesi değişmez.

import type { EklentiKodu } from "../kayitlar/eklentiler.ts";
import { trendyolUrunSuzgeci } from "../kayitlar/eklentiler.ts";
import type { GirisIzni } from "../kayitlar/izinler.ts";

export type UrunListesiEki = {
  // Ekin kodu: süzgecin adresteki adı, satırdaki verinin anahtarı.
  kod: string;
  eklenti: EklentiKodu;
  // Sütunu ve süzgeci görme izni.
  izin: GirisIzni<"yonetici">;
  secenekler: readonly string[];
  topluIslemler: readonly { kod: string; izin: GirisIzni<"yonetici"> }[];
};

export const urunListesiEkleri = [
  {
    kod: "trendyol",
    eklenti: "trendyol-baglantisi",
    izin: "trendyol.gor",
    secenekler: trendyolUrunSuzgeci,
    topluIslemler: [
      { kod: "trendyol-gonder", izin: "trendyol.gonder" },
      { kod: "trendyol-kaldir", izin: "trendyol.gonder" },
    ],
  },
] as const satisfies readonly UrunListesiEki[];

export type UrunListesiEkKodu = (typeof urunListesiEkleri)[number]["kod"];
export const urunListesiEkTopluIslemleri: readonly string[] = urunListesiEkleri.flatMap((ek) =>
  ek.topluIslemler.map((islem) => islem.kod),
);
