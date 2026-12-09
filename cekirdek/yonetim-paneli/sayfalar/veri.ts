// Sabit sayfalar ekranlarının verisi (kart 0273), sunucuda: liste (durum, adres ve bağlı olduğu menüler) ve sayfanın
// formu. Sayfa yalnız sabit sayfa servisiyle okunur; menü yerleri menü servisinden (kayitlarinMenuYerleri) gelir.
import type { SabitSayfaDurumu } from "../../kayitlar/sayfa";
import {
  sabitSayfalariOku,
  sabitSayfaOku,
  sabitSayfaYedekAciklamasi,
} from "../../moduller/icerik/sayfa";
import { kayitlarinMenuYerleri, type MenuYeri } from "../../moduller/menu/servis";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { kayitAdresleri } from "../../vitrin/adresler";
import { type AramaOnizlemesi, aramaOnizlemesi } from "../arama-motoru/veri";

export type SayfaSatiri = {
  kimlik: string;
  baslik: string;
  adresAdi: string;
  durum: SabitSayfaDurumu;
  menuler: MenuYeri[];
};

export const sayfalarListesiVerisi = async (): Promise<SayfaSatiri[]> => {
  const vt = siteninVeritabani();
  const [sayfalar, yerler] = await Promise.all([
    sabitSayfalariOku(vt),
    kayitlarinMenuYerleri(vt, "sayfa"),
  ]);
  return sayfalar.map((sayfa) => ({
    kimlik: sayfa.kimlik,
    baslik: sayfa.baslik,
    adresAdi: sayfa.adresAdi,
    durum: sayfa.durum,
    menuler: yerler.get(sayfa.kimlik) ?? [],
  }));
};

export type SayfaFormu = {
  baslik: string;
  adresAdi: string;
  icerik: string;
  // Arama motoru açıklaması (sayfanın kendi açıklaması) ve başlığı (kart 0470).
  aciklama: string;
  aramaBasligi: string;
  durum: SabitSayfaDurumu;
};

export const bosSayfaFormu: SayfaFormu = {
  baslik: "",
  adresAdi: "",
  icerik: "",
  aciklama: "",
  aramaBasligi: "",
  durum: "taslak",
};

export type SayfaEkraniVerisi = {
  // Yeni sayfada yok.
  kimlik?: string;
  gorulen?: string;
  form: SayfaFormu;
  // Arama motoru bölümünün önizlemesi; açıklama boşken vitrinin kullandığı, kayıtlı içeriğin düz yazısı.
  arama: AramaOnizlemesi;
  yedekAciklama: string;
  menuler: MenuYeri[];
  izinler: { degistir: boolean; sil: boolean; menuDegistir: boolean };
};

// Sayfa ekranının verisi: yeni sayfada boş form; var olan sayfada formu, yoksa (silinmiş ya da olmayan) undefined.
export const sayfaEkraniVerisi = async (
  kimlik: string | undefined,
  yetkili: (izin: "icerik.degistir" | "icerik.sil" | "menu.degistir") => boolean,
): Promise<SayfaEkraniVerisi | undefined> => {
  const izinler = {
    degistir: yetkili("icerik.degistir"),
    sil: yetkili("icerik.sil"),
    menuDegistir: yetkili("menu.degistir"),
  };
  if (kimlik === undefined) {
    return {
      form: bosSayfaFormu,
      arama: await aramaOnizlemesi("sayfa"),
      yedekAciklama: "",
      menuler: [],
      izinler,
    };
  }
  const vt = siteninVeritabani();
  const [sayfa, yerler] = await Promise.all([
    sabitSayfaOku(vt, kimlik),
    kayitlarinMenuYerleri(vt, "sayfa"),
  ]);
  if (sayfa === null) return undefined;
  return {
    kimlik: sayfa.kimlik,
    gorulen: sayfa.guncellenmeZamani.toISOString(),
    form: {
      baslik: sayfa.baslik,
      adresAdi: sayfa.adresAdi,
      icerik: sayfa.icerik,
      aciklama: sayfa.aciklama ?? "",
      aramaBasligi: sayfa.aramaBasligi ?? "",
      durum: sayfa.durum,
    },
    arama: await aramaOnizlemesi("sayfa", kayitAdresleri.sayfa(sayfa.adresAdi)),
    yedekAciklama: sabitSayfaYedekAciklamasi(sayfa.icerik) ?? "",
    menuler: yerler.get(sayfa.kimlik) ?? [],
    izinler,
  };
};
