// "Bu mağaza bir örnektir" şeridi (kart 0477, karar 0271): arama motorlarına açılan demo sitenin vitrininde ve ödeme
// sayfasında, ziyaretçi bunun gerçek bir mağaza olmadığını en üstte görür. Ayar (`ornekMagazaSeridi`) verilmezse demo
// sitede açık, tema demosunda (kendi şeridi var) ve gerçek mağazada kapalıdır; gerçek mağazada açılamaz (site
// doğrulaması). Tek kural: vitrin ve ödeme çerçevesi bunu kullanır.
import type { SiteTuru } from "../kayitlar/site.ts";

export type OrnekMagazaSitesi = {
  kimlik: { tur: SiteTuru };
  ayarlar: { ornekMagazaSeridi?: boolean | undefined; temaDemosu: boolean };
};

export const ornekMagazaSeridiGorunurMu = (site: OrnekMagazaSitesi): boolean =>
  site.kimlik.tur !== "gercek" &&
  (site.ayarlar.ornekMagazaSeridi ?? (site.kimlik.tur === "demo" && !site.ayarlar.temaDemosu));

export const ornekMagazaSeridiSorunlari = (site: OrnekMagazaSitesi): string[] =>
  site.kimlik.tur === "gercek" && site.ayarlar.ornekMagazaSeridi === true
    ? [
        'ayarlar.json: ornekMagazaSeridi: "Bu mağaza bir örnektir" şeridi gerçek mağazada açılamaz (kimlik.json).',
      ]
    : [];
