// Yasal metinler ekranlarının verisi (kart 0368, karar 0217): liste, bir metnin ekranı ve sürüm geçmişi. Veri sunucuda
// yasal metinler modülünün panel işlevleriyle okunur, tarih ve sayılar sitenin biçimiyle yazılır; tarayıcı kural yazmaz.
import { calisanSite } from "../../ayar-semasi/calisan-site";
import type { YasalBilgi, YasalMetinKodu } from "../../kayitlar/yasal-metinler";
import { siteninBicimleyicisi } from "../../metinler/site-metni";
import {
  type YasalMetinAyrintisi,
  yasalMetinAyrintisi,
  yasalMetinListesi,
  yasalSurumGecmisi,
} from "../../moduller/yasal-metinler/panel";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { yasalAdresi } from "../../vitrin/adresler";

export type YasalMetinListeSatiri = {
  kod: YasalMetinKodu;
  baslik: string;
  sira: number;
  kaynak: "sablon" | "magaza";
  vitrinAdresi: string;
  eksik: boolean;
  sablonunYeniSurumuVar: boolean;
};

export const yasalMetinlerListesiVerisi = async (): Promise<YasalMetinListeSatiri[]> => {
  const site = calisanSite();
  const satirlar = await yasalMetinListesi(siteninVeritabani(), site);
  return satirlar.map((s) => ({
    kod: s.kod,
    baslik: s.baslik,
    sira: s.sira,
    kaynak: s.kaynak === "magaza" ? "magaza" : "sablon",
    vitrinAdresi: yasalAdresi(s.kod),
    eksik: s.eksikler.length > 0,
    sablonunYeniSurumuVar: s.sablonunYeniSurumuVar,
  }));
};

export type YasalMetinEkraniVerisi = Omit<YasalMetinAyrintisi, "surum"> & {
  surum: { kimlik: string; sira: number; kaynak: "sablon" | "magaza"; tarih: string };
  vitrinAdresi: string;
  // Boş zorunlu bilgilerin panelde görünen adları (uyarı).
  eksikAdlari: string[];
  degistirebilir: boolean;
};

export const yasalMetinEkraniVerisi = async (
  kod: YasalMetinKodu,
  yetkili: (izin: "yasal-metin.degistir") => boolean,
  bilgiAdi: (bilgi: YasalBilgi) => string,
): Promise<YasalMetinEkraniVerisi | null> => {
  const site = calisanSite();
  const ayrinti = await yasalMetinAyrintisi(siteninVeritabani(), site, kod);
  if (ayrinti === null) return null;
  const b = siteninBicimleyicisi(site.ayarlar);
  return {
    ...ayrinti,
    surum: {
      kimlik: ayrinti.surum.kimlik,
      sira: ayrinti.surum.sira,
      kaynak: ayrinti.surum.kaynak === "magaza" ? "magaza" : "sablon",
      tarih: b.uzunTarih(ayrinti.surum.zaman),
    },
    vitrinAdresi: yasalAdresi(kod),
    eksikAdlari: ayrinti.eksikler.map(bilgiAdi),
    degistirebilir: yetkili("yasal-metin.degistir"),
  };
};

export type YasalSurumSatiriVerisi = {
  kimlik: string;
  sira: number;
  kaynak: "sablon" | "magaza";
  sablonSurumu: string | null;
  zaman: string;
  not: string | null;
  yayinlayan: string | null;
  onaySayisi: string;
  // Pencerenin alt başlığının uçları: bu sürümün ve sonrakinin zamanı (sonuncuda null).
  baslangic: string;
  bitis: string | null;
};

export const yasalSurumleriVerisi = async (
  kod: YasalMetinKodu,
): Promise<YasalSurumSatiriVerisi[]> => {
  const site = calisanSite();
  const b = siteninBicimleyicisi(site.ayarlar);
  const surumler = await yasalSurumGecmisi(siteninVeritabani(), site, kod);
  return surumler.map((s, sira) => {
    const sonraki = surumler[sira - 1];
    return {
      kimlik: s.kimlik,
      sira: s.sira,
      kaynak: s.kaynak === "magaza" ? "magaza" : "sablon",
      sablonSurumu: s.sablonSurumu,
      zaman: b.tarihSaat(s.zaman),
      not: s.not,
      yayinlayan: s.yayinlayan,
      onaySayisi: b.sayi(s.onaySayisi),
      baslangic: b.tarihSaat(s.zaman),
      bitis: sonraki === undefined ? null : b.tarihSaat(sonraki.zaman),
    };
  });
};
