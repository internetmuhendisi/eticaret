// Siteler ekranının satırı (kart 0401, karar 0236): bir sitenin kaynaklarından (kimlik, yayın ve yedek kaydı, açılış
// kontrolünün son sonucu, yoklamanın son cevabı, bekçilerin son raporu) tek satır. Kurallar burada, saf işlevlerdir:
// ekran ve testler aynı işlevi kullanır. Tarih ve tutar sunucuda sahip panelinin dili ve saat dilimiyle yazılır.
//
// Sorunlu (karar 0236): site cevap vermiyor, yedeği eski ya da başarısız, bekçinin bir kontrolü kırmızı ya da hatalı
// işi var. Yalnız güncelleme beklemek sorun sayılmaz, kendi sütunundadır.
import { aradakiGuvenlikSurumleri, surumKarsilastir } from "../../cekirdek/surum-notlari/bilgi";
import type { KontrolSonucu } from "../bekci/kurallar";
import type { YoklamaSonucu } from "../yoklama/kayit";
import type { SiteVerisi } from "../yoklama/veri";

export type BekciRaporu = {
  kontrol: string;
  yer: string;
  sonuc: KontrolSonucu;
  neden: string | null;
  an: Date;
};

// Sitenin teslim durumu (kimlikten ve durum cevabından): demo; kuruldu, teslim bekliyor; teslim edildi; satışta.
export const teslimDurumlari = ["demo", "teslim-bekliyor", "teslim-edildi", "satista"] as const;
export type TeslimDurumu = (typeof teslimDurumlari)[number];

// Canlı mı: yoklamanın son sonucu; hiç sorulmadıysa "sorulmadi". "durum-ucu-yok" cevap verir ama eski sürümdedir.
export type CanliDurumu = YoklamaSonucu | "sorulmadi";

export type SiteSatiri = {
  anahtar: string;
  ortam: string;
  kodAdi: string;
  ad: string;
  teslim: TeslimDurumu | null;
  canli: {
    durum: CanliDurumu;
    cevapVeriyor: boolean;
    sonCevap: string | null;
    deneme: string | null;
  };
  yedek: { durum: "tamam" | "sorun" | "bilinmiyor"; son: string | null; sorun: string | null };
  surum: {
    kimlikte: string | null;
    calisan: string | null;
    // Çalışan sürüm durum cevabından mı (site söyledi), yayın kaydından mı (durum ucu yok).
    kaynak: "cevap" | "yayin" | null;
    farkli: boolean;
    guncellemeBekliyor: boolean;
    // Bekleyen güncellemenin güvenlik açığı kapatan sürümleri (sürümlerin okunur bilgisinden, karar 0243).
    guvenlik: string[];
  };
  acilis: {
    durum: "uygulanmaz" | "calistirilmadi" | "gecti" | "kirmizi";
    kirmizi: number;
    toplam: number;
    an: string | null;
  };
  // Durum cevabındaki hatalı işlerin sayısı; cevap yoksa null (bilinmiyor).
  hataliIs: number | null;
  bekci: { gecen: number; toplam: number; sorun: { kontrol: string; neden: string | null } | null };
  sorunlu: boolean;
};

export { surumKarsilastir };

const cevapVeriyorMu = (durum: CanliDurumu): boolean =>
  durum === "tamam" || durum === "durum-ucu-yok" || durum === "sorulmadi";

const teslimDurumu = (site: SiteVerisi): TeslimDurumu | null => {
  const tur = site.kimlik?.tur ?? null;
  if (tur === null) return null;
  if (tur === "demo") return "demo";
  if (site.yoklama?.cevap?.satis.satista === true) return "satista";
  return site.kimlik?.teslimTarihi ? "teslim-edildi" : "teslim-bekliyor";
};

// Yedek: sunucu denetiminin kuralıyla bulunan sorunlar (yedekKayitHatalari; eski, başarısız ya da hiç olmayan gece
// yedeği, dosya yedeği ve ikinci kopya). Yedek kaydı okunamazsa bilinmiyor.
const yedekDurumu = (site: SiteVerisi) => {
  if (site.yedek === null) return { durum: "bilinmiyor" as const, sorun: null, son: null };
  const sorun = site.yedek.sorunlar[0] ?? null;
  return {
    durum: sorun === null ? ("tamam" as const) : ("sorun" as const),
    sorun,
    son: site.yedek.sonGece?.zaman ?? null,
  };
};

export const siteSatiri = (
  site: SiteVerisi,
  raporlar: readonly BekciRaporu[],
  g: { sonSurum: string; an: (iso: string) => string },
): SiteSatiri => {
  const canliDurumu: CanliDurumu = site.yoklama?.sonuc ?? "sorulmadi";
  const cevap = site.yoklama?.cevap ?? null;
  const kimlikte = site.kimlik?.cekirdekSurumu ?? null;
  const calisan = cevap?.cekirdek.surum ?? site.yayin.etkinSurum;
  const kaynak = cevap !== null ? "cevap" : site.yayin.etkinSurum !== null ? "yayin" : null;
  const yedek = yedekDurumu(site);
  const kendi = raporlar.filter((r) => r.yer === site.anahtar);
  const ilkSorun = kendi.find((r) => r.sonuc === "sorun") ?? null;
  const acilis = site.acilis;
  const demo = site.kimlik?.tur === "demo";
  const kirmizi = acilis?.maddeler.filter((m) => !m.gecti).length ?? 0;
  const hataliIs = cevap?.isler.hatali.toplam ?? null;
  const cevapVeriyor = cevapVeriyorMu(canliDurumu);
  return {
    anahtar: site.anahtar,
    ortam: site.ortam,
    kodAdi: site.kodAdi,
    ad: site.kimlik?.gorunenAd ?? site.kodAdi,
    teslim: teslimDurumu(site),
    canli: {
      durum: canliDurumu,
      cevapVeriyor,
      sonCevap: site.yoklama?.cevapZamani ? g.an(site.yoklama.cevapZamani) : null,
      deneme: site.yoklama ? g.an(site.yoklama.denemeZamani) : null,
    },
    yedek: {
      durum: yedek.durum,
      son: yedek.son === null ? null : g.an(yedek.son),
      sorun: yedek.sorun,
    },
    surum: {
      kimlikte,
      calisan,
      kaynak,
      farkli: kimlikte !== null && calisan !== null && kimlikte !== calisan,
      guncellemeBekliyor: kimlikte !== null && surumKarsilastir(kimlikte, g.sonSurum) < 0,
      guvenlik: kimlikte === null ? [] : aradakiGuvenlikSurumleri(kimlikte, g.sonSurum),
    },
    acilis: {
      durum: demo
        ? "uygulanmaz"
        : acilis === null
          ? "calistirilmadi"
          : kirmizi === 0
            ? "gecti"
            : "kirmizi",
      kirmizi,
      toplam: acilis?.maddeler.filter((m) => !m.uygulanmaz).length ?? 0,
      an: acilis === null ? null : g.an(acilis.zaman),
    },
    hataliIs,
    bekci: {
      gecen: kendi.filter((r) => r.sonuc === "tamam").length,
      toplam: kendi.length,
      sorun: ilkSorun === null ? null : { kontrol: ilkSorun.kontrol, neden: ilkSorun.neden },
    },
    sorunlu: !cevapVeriyor || yedek.durum === "sorun" || ilkSorun !== null || (hataliIs ?? 0) > 0,
  };
};
