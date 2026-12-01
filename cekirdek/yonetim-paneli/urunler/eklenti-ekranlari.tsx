"use client";
// Ürünler listesinin eklenti eklerinin ekranı (kart 0387, karar 0232; bağlantı noktası, tanımı
// cekirdek/eklentiler/urun-listesi-ekleri.ts): sütun, telefondaki satır, süzgecin adları ve toplu işlemler. Panelin
// klasöründedir: vitrinin metin dosyasına değil panelin okuyucusuna varır (vitrin-metinleri.test.ts).
import type { ReactNode } from "react";
import { useTrendyolUrunListesiEki } from "../../eklentiler/trendyol-baglantisi/panel/urun-listesi";
import type { UrunListesiEkKodu } from "../../eklentiler/urun-listesi-ekleri";
import type { SutunTanimi, TopluIslemTanimi } from "../liste/liste";
import type { UrunSatiri } from "./veri";

export type UrunListesiEkEkrani = {
  sutun: SutunTanimi<UrunSatiri>;
  telefon: (satir: UrunSatiri) => ReactNode;
  suzgecAdi: { ad: string; secenek: (deger: string) => string };
  topluIslemler: TopluIslemTanimi<UrunSatiri>[];
};

export const useUrunListesiEkEkranlari = (
  ekler: readonly UrunListesiEkKodu[],
  topluIslemler: readonly string[],
): { kod: UrunListesiEkKodu; ekran: UrunListesiEkEkrani }[] => {
  const ekranlar: Record<UrunListesiEkKodu, UrunListesiEkEkrani> = {
    trendyol: useTrendyolUrunListesiEki(topluIslemler),
  };
  return ekler.map((kod) => ({ kod, ekran: ekranlar[kod] }));
};
