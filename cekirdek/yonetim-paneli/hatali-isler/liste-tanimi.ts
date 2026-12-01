// Hatalı işler listesinin tanımı (kart 0059, karar 0228). Sayfa ve liste buradan okur; sunucuda ve tarayıcıda çalışır.
// Sayfasız (en yeni hataliIsListesiSiniri iş), süzgeçsiz, aramasız; tek sıralama (en yeni önce). Toplu işlemler
// yeniden dene ve sil, ikisi de mağaza sahibinin iznidir; uç da aynısını denetler.
import { hataliIsTopluIslemKodlari } from "../../kayitlar/arka-plan";
import { hataliIslerAdresi } from "../adresler";
import type { ListeTanimi } from "../liste/tanim";

export const hataliIsSiralamalari = ["en-yeni"] as const;

export const hataliIsListesiTanimi = {
  kod: "hatali-isler",
  adres: hataliIslerAdresi,
  suzgecler: [],
  arama: null,
  siralamalar: hataliIsSiralamalari,
  sayfali: false,
  siralanabilirSutunlar: {},
  topluIslemler: hataliIsTopluIslemKodlari.map((kod) => ({
    kod,
    izin: "hatali-is.yonet" as const,
  })),
} as const satisfies ListeTanimi;
