// Mağaza satışta mı (kart 0373, karar 0223, karar 0204'ün beklediği ayar). Tek kural: Demolar ekranı, ödeme servisi,
// vitrinin sepet düğmeleri ve sunucu denetimi bunu kullanır. Yalnız gerçek mağaza satışa açılır; demo site hiçbir
// zaman satışta sayılmaz ama sipariş alır (bugünkü davranışı değişmez).
import type { SiteTuru } from "../kayitlar/site.ts";
import type { SatisaAcilis } from "./satis-semasi.ts";

// Hafif dosyadır: komutlar da kullanır (sunucu denetimi).
export type SatisSitesi = { kimlik: { tur: SiteTuru }; ayarlar: { satisaAcilis: SatisaAcilis } };

export const satistaMi = (site: SatisSitesi, an: Date = new Date()): boolean => {
  if (site.kimlik.tur !== "gercek") return false;
  const acilis = site.ayarlar.satisaAcilis;
  if (acilis.durum === "acik") return true;
  if (acilis.durum === "zamanli") return an.getTime() >= new Date(acilis.an).getTime();
  return false;
};

// Vitrinden sipariş alınır mı: demo sitede her zaman, gerçek mağazada yalnız satıştayken.
export const siparisAlinirMi = (site: SatisSitesi, an: Date = new Date()): boolean =>
  site.kimlik.tur !== "gercek" || satistaMi(site, an);
