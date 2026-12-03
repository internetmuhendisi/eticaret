// Sürümler ekranının verisi (kart 0402, karar 0243): çekirdeğin sürümleri (notlardan ve okunur bilgiden), her
// sürümde hangi sitenin olduğu (sunucudaki kimliklerden), bir sürümün notu ve iki sürüm arasındaki notların özeti.
// Hiçbir şey ölçmez, siteye yazmaz. Bilgiler sahip panelinin kendi çekirdeğinindir: daha yeni bir sürümün notu yoktur.
import { takvimGunuYazisi } from "../../cekirdek/metinler/bicimleyici";
import { cekirdekSurumu } from "../../cekirdek/surum";
import {
  type AradakiSurumler,
  aradakiGuvenlikSurumleri,
  aradakiSurumler,
  type SurumBilgisi,
  surumBicimi,
  surumBilgileri,
  surumKarsilastir,
} from "../../cekirdek/surum-notlari/bilgi";
import {
  geriDonusOkuyucu,
  notlariOku,
  notOku,
  type SurumNotu,
} from "../../cekirdek/surum-notlari/notlar";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { sahipDili } from "../metin";
import { type SunucudakiSite, sunucudakiSiteler } from "../yoklama/kaynaklar";
import { surumKlasorleri } from "./klasorler";
import { surumListesiAyari } from "./liste-tanimi";

export type SurumSitesi = {
  anahtar: string;
  ortam: string;
  kodAdi: string;
  ad: string;
  surum: string;
  demo: boolean;
};

export type SurumSatiri = {
  surum: string;
  tarih: string | null;
  guvenlik: boolean;
  baslica: string | null;
  siteler: SurumSitesi[];
};

// Sitenin çekirdek sürümü: yayındaki kimlikte yazan, kimlik okunamazsa etkin yayının kaydındaki.
const sitesi = (site: SunucudakiSite): SurumSitesi | null => {
  const surum = site.kimlik?.cekirdekSurumu ?? site.etkinSurum;
  return surum === null
    ? null
    : {
        anahtar: site.anahtar,
        ortam: site.ortam,
        kodAdi: site.kodAdi,
        ad: site.kimlik?.gorunenAd ?? site.kodAdi,
        surum,
        demo: site.kimlik?.tur === "demo",
      };
};

const gun = (tarih: string | null, uzunluk: "uzun" | "kisa") =>
  tarih === null ? null : takvimGunuYazisi(sahipDili, tarih, uzunluk);

type Kaynaklar = { kok?: string; cekirdek?: string; sonSurum?: string };

const okunanlar = ({ kok, cekirdek, sonSurum = cekirdekSurumu }: Kaynaklar) => {
  const klasorler = surumKlasorleri(cekirdek);
  const siteler = sunucudakiSiteler(kok).flatMap((s) => sitesi(s) ?? []);
  return { klasorler, siteler, sonSurum };
};

export type GuvenlikBekleyen = SurumSitesi & { guvenlik: string[] };

const guvenlikBekleyenler = (siteler: SurumSitesi[], sonSurum: string): GuvenlikBekleyen[] =>
  siteler
    .map((s) => ({ ...s, guvenlik: aradakiGuvenlikSurumleri(s.surum, sonSurum) }))
    .filter((s) => s.guvenlik.length > 0);

export type SurumlerEkraniVerisi = {
  liste: ListeVerisi<SurumSatiri>;
  guvenlikBekleyenler: GuvenlikBekleyen[];
  sonSurum: string;
};

export const surumlerEkraniVerisi = (
  durum: ListeDurumu,
  kaynaklar: Kaynaklar = {},
): SurumlerEkraniVerisi => {
  const { klasorler, siteler, sonSurum } = okunanlar(kaynaklar);
  const notlar = new Map(notlariOku(klasorler.notlar).map((n) => [n.surum, n]));
  const satirlar = Object.keys(surumBilgileri)
    .filter((s) => surumKarsilastir(s, sonSurum) <= 0)
    .sort((a, b) => surumKarsilastir(b, a))
    .filter(
      (s) => durum.suzgecler["guvenlik"] === undefined || surumBilgileri[s]?.guvenlik === true,
    )
    .map((surum): SurumSatiri => {
      const not = notlar.get(surum);
      return {
        surum,
        tarih: gun(not?.tarih ?? null, "kisa"),
        guvenlik: surumBilgileri[surum]?.guvenlik === true,
        baslica: not?.baslica ?? null,
        siteler: siteler.filter((site) => site.surum === surum),
      };
    });
  const { sayfaBoyu } = surumListesiAyari;
  const sayfaSayisi = Math.max(1, Math.ceil(satirlar.length / sayfaBoyu));
  const sayfa = Math.min(durum.sayfa, sayfaSayisi);
  return {
    liste: {
      satirlar: satirlar.slice((sayfa - 1) * sayfaBoyu, sayfa * sayfaBoyu),
      toplam: satirlar.length,
      sayfa,
      sayfaSayisi,
      sayfaBoyu,
      sekmeSayilari: {},
    },
    guvenlikBekleyenler: guvenlikBekleyenler(siteler, sonSurum),
    sonSurum,
  };
};

export type SurumNotuVerisi = {
  not: SurumNotu;
  tarih: string | null;
  bilgi: SurumBilgisi;
  // Bu sürümde çalışan siteler ve bu sürümden eski çekirdekte olanlar (güncellemeyi bekleyenler).
  siteler: SurumSitesi[];
  bekleyenler: SurumSitesi[];
  degisiklikler: { ad: string; geriDonus: AradakiSurumler["degisiklikler"][number]["geriDonus"] }[];
};

// Biçimsiz, olmayan ya da sahip panelinin çekirdeğinden yeni sürümde null (sayfa bulunamadı verir).
export const surumNotuVerisi = (
  surum: string,
  kaynaklar: Kaynaklar = {},
): SurumNotuVerisi | null => {
  const { klasorler, siteler, sonSurum } = okunanlar(kaynaklar);
  const bilgi = surumBicimi.test(surum) ? surumBilgileri[surum] : undefined;
  if (bilgi === undefined || surumKarsilastir(surum, sonSurum) > 0) return null;
  const not = notOku(klasorler.notlar, surum);
  if (not === null) return null;
  const geriDonus = geriDonusOkuyucu(klasorler.degisiklikler);
  return {
    not,
    tarih: gun(not.tarih, "uzun"),
    bilgi,
    siteler: siteler.filter((s) => s.surum === surum),
    bekleyenler: siteler.filter((s) => surumKarsilastir(s.surum, surum) < 0),
    degisiklikler: bilgi.degisiklikler.map((ad) => ({ ad, geriDonus: geriDonus(ad) })),
  };
};

export type AralikVerisi = {
  eski: string;
  yeni: string;
  ozet: AradakiSurumler;
  // Aradaki sürümlerin tarihi ve başlıca değişikliği (yeni önce).
  surumler: { surum: string; tarih: string | null; baslica: string | null }[];
  // Bu sürümde çalışan siteler (ekranın başlığı "Tema Galerisi: 0.76.0 → 0.91.1").
  siteler: SurumSitesi[];
};

// eski, yeni'den eski olmalı; ikisi de bilinen sürüm. Değilse null.
export const aralikVerisi = (
  eski: string,
  yeni: string,
  kaynaklar: Kaynaklar = {},
): AralikVerisi | null => {
  const { klasorler, siteler, sonSurum } = okunanlar(kaynaklar);
  const bilinen = (s: string) =>
    surumBicimi.test(s) && s in surumBilgileri && surumKarsilastir(s, sonSurum) <= 0;
  if (!bilinen(eski) || !bilinen(yeni) || surumKarsilastir(eski, yeni) >= 0) return null;
  const ozet = aradakiSurumler(eski, yeni, {
    geriDonus: geriDonusOkuyucu(klasorler.degisiklikler),
  });
  return {
    eski,
    yeni,
    ozet,
    surumler: ozet.surumler.toReversed().map((surum) => {
      const not = notOku(klasorler.notlar, surum);
      return { surum, tarih: gun(not?.tarih ?? null, "kisa"), baslica: not?.baslica ?? null };
    }),
    siteler: siteler.filter((s) => s.surum === eski),
  };
};
