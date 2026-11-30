// Çerez bandının metinleri (kart 0370, karar 0219). Bandın metinleri vitrinin metin dosyasına girmez (her sayfaya
// giderdi, karar 0152): sunucu bandı çizerken onları bu listeyle bandın verisine koyar. Metinler "cerez" bölümündedir.
import type { MetinAnahtari } from "../metinler/metin";

export const cerezMetinAnahtarlari = {
  baslik: "cerez.baslik",
  bantIkisi: "cerez.bant.ikisi",
  bantOlcum: "cerez.bant.olcum",
  bantPazarlama: "cerez.bant.pazarlama",
  bantYok: "cerez.bant.yok",
  politika: "cerez.politika",
  reddet: "cerez.reddet",
  ayarlar: "cerez.ayarlar",
  kabul: "cerez.kabul",
  ayarlarBasligi: "cerez.ayarlarBasligi",
  ayarlarAciklamasi: "cerez.ayarlarAciklamasi",
  zorunlu: "cerez.grup.zorunlu",
  zorunluAciklamasi: "cerez.grup.zorunluAciklamasi",
  olcum: "cerez.grup.olcum",
  olcumAciklamasi: "cerez.grup.olcumAciklamasi",
  pazarlama: "cerez.grup.pazarlama",
  pazarlamaAciklamasi: "cerez.grup.pazarlamaAciklamasi",
  googleAnalytics: "cerez.arac.google-analytics",
  metaPiksel: "cerez.arac.meta-piksel",
  acik: "cerez.acik",
  kapali: "cerez.kapali",
  kaydet: "cerez.kaydet",
  hepsi: "cerez.hepsi",
  kapat: "ortak.parca.kapat",
} as const satisfies Record<string, MetinAnahtari>;

export type CerezBandiMetinleri = Record<keyof typeof cerezMetinAnahtarlari, string>;

export const cerezBandiMetinleri = (
  metin: (anahtar: MetinAnahtari) => string,
): CerezBandiMetinleri =>
  Object.fromEntries(
    Object.entries(cerezMetinAnahtarlari).map(([ad, anahtar]) => [ad, metin(anahtar)]),
  ) as CerezBandiMetinleri;
