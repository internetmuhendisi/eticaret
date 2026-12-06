// Denetim raporları listesinin tanımı (kart 0425): en yeni önce, sayfalı; süzgeç, arama, sıralama seçimi ve toplu
// işlem yoktur (raporlar 52 hafta saklanır, karar 0249).
import type { ListeTanimi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { denetimAdresi } from "../adresler";

export const denetimListesiAyari = { sayfaBoyu: 26 } as const;

export const denetimListesiTanimi = {
  kod: "denetim",
  adres: denetimAdresi,
  suzgecler: [],
  arama: null,
  siralamalar: ["yeni-once"],
  siralanabilirSutunlar: {},
  sayfali: true,
  topluIslemler: [],
} as const satisfies ListeTanimi;
