// Siteler listesinin tanımı (kart 0401, karar 0236). Sayfa ve liste buradan okur; sunucuda ve tarayıcıda çalışır.
// Süzgeçler: durum (sorunlu, sorunsuz), tür (demo, gerçek mağaza), sürüm (güncelleme bekleyen, güncel, çalışan sürüm
// kimliktekinden farklı). Arama adda ve kod adında, adreste durur (kişisel bilgi yok). Sıralama: sorunlular önce
// (varsayılan) ya da ada göre. Sayfalı; toplu işlem yok (panel siteye yazmaz, karar 0236).
import type { ListeTanimi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { panelAdresi } from "../adresler";

export const siteSuzgecleri = {
  durum: ["sorunlu", "sorunsuz"],
  tur: ["gercek", "demo"],
  surum: ["guncelleme-bekliyor", "guncel", "farkli"],
} as const;

export const siteSiralamalari = ["sorunlu-once", "ad"] as const;

// Sayfa başına site ve arananın en uzun hâli.
export const siteListesiAyari = { sayfaBoyu: 25, aramaEnCok: 60 } as const;

export const siteListesiTanimi = {
  kod: "siteler",
  adres: panelAdresi,
  suzgecler: (Object.keys(siteSuzgecleri) as (keyof typeof siteSuzgecleri)[]).map((kod) => ({
    kod,
    tur: "secenekler" as const,
    secenekler: siteSuzgecleri[kod],
  })),
  arama: { enCok: siteListesiAyari.aramaEnCok, adreste: true },
  siralamalar: siteSiralamalari,
  siralanabilirSutunlar: {},
  sayfali: true,
  topluIslemler: [],
} as const satisfies ListeTanimi;
