// Sürümler listesinin tanımı (kart 0402, karar 0243): en yeni önce, sayfalı; tek süzgeç güvenlik sürümleridir.
// Arama, sıralama seçimi ve toplu işlem yoktur.
import type { ListeTanimi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { surumlerAdresi } from "../adresler";

export const surumListesiAyari = { sayfaBoyu: 25 } as const;

export const surumListesiTanimi = {
  kod: "surumler",
  adres: surumlerAdresi,
  suzgecler: [{ kod: "guvenlik", tur: "secenekler", secenekler: ["guvenlik"] }],
  arama: null,
  siralamalar: ["yeni-once"],
  siralanabilirSutunlar: {},
  sayfali: true,
  topluIslemler: [],
} as const satisfies ListeTanimi;
