// Mağazanın vergi bölgesi (kart 0365, karar 0214): verginin bölgesi seçilirken mağaza adresinin yerine geçen tek kural.
// Mağaza adresi varsa onun bölgesi; yoksa ve site tek ülkeye satıyorsa yalnız o ülke (o ülkenin genel oranı); site
// birden çok ülkeye satıyorsa bölge yoktur ve hesap durur (karar 0061). Vergi hesabı, vitrinin fiyat gösterimi, fiyat
// girişinin değişikliği ve siparişin adres düzeltmesi bölgeyi yalnız buradan alır.
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { type VergiBolgesi, vergiBolgesiniSec } from "./hesap.ts";
import type { VergiSinifi } from "./servis.ts";

type MagazaAdresi = { ulke: string; il?: string | undefined; postaKodu?: string | undefined };

// Mağaza adresinin yerine ülkenin kullanıldığı durum: site tek ülkeye satar ve adres yoktur.
const ulkeOraniylaMi = (site: Site, magazaAdresi: MagazaAdresi | undefined): boolean =>
  magazaAdresi === undefined && site.ayarlar.satisUlkeleri.length === 1;

export const magazaninVergiBolgesi = (
  site: Site,
  magazaAdresi: MagazaAdresi | undefined,
): VergiBolgesi | undefined => {
  if (magazaAdresi !== undefined) {
    return { ulke: magazaAdresi.ulke, il: magazaAdresi.il, postaKodu: magazaAdresi.postaKodu };
  }
  const [ulke] = site.ayarlar.satisUlkeleri;
  return ulke !== undefined && ulkeOraniylaMi(site, magazaAdresi) ? { ulke } : undefined;
};

// Teslimat adresi henüz bilinmeyen sepetin vergisi hesaplanabilir mi: mağazanın vergi bölgesi var ve vergi tablosunda
// (silinmemiş bir sınıfta ona uyan oran) var. Panel mağaza adresi yokken bunu söyler (vergi ekranı, pano).
export const adressizSepetHesaplanirMi = (
  site: Site,
  magazaAdresi: MagazaAdresi | undefined,
  tablo: readonly VergiSinifi[],
): boolean => {
  const bolge = magazaninVergiBolgesi(site, magazaAdresi);
  return (
    bolge !== undefined &&
    vergiBolgesiniSec({ vergiAdresi: "magaza" }, tablo, { magaza: bolge })[1] !== undefined
  );
};
