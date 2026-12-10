// Ziyaretçinin ölçüm seçimi sunucuda (kart 0370, kart 0474): çerez politikasının bugünkü sürümü ve zorunlu tercih
// çerezi. Vitrin çerçevesi (bant) ve sipariş alındı sayfası (satın almanın tek gidişi, karar 0272) aynı okumayı yapar.
import { cookies } from "next/headers";
import type { Site } from "../ayar-semasi/site-klasoru";
import { cerezTercihi, type OlcumAraci } from "../kayitlar/cerezler";
import { type OlcumKodlari, olcumDurumu } from "../moduller/gorunurluk/olcum";
import { gecerliYasalSurum } from "../moduller/yasal-metinler/servis";
import type { Veritabani } from "../veritabani/baglanti";
import { type CerezSecimi, cerezSeciminiOku } from "./cerez-tercihi";

export const ziyaretcininSecimi = async (
  vt: Veritabani,
  site: Site,
): Promise<{ politikaSurumu: number; secim: CerezSecimi | null }> => {
  const politikaSurumu = (await gecerliYasalSurum(vt, site, "cerez-politikasi"))?.sira ?? 0;
  return {
    politikaSurumu,
    secim: cerezSeciminiOku((await cookies()).get(cerezTercihi.ad)?.value, politikaSurumu),
  };
};

// Araç bu sayfada yüklenecek mi: kimliği girilmiş, sitede yüklenebilir ve ziyaretçi grubuna izin vermiş.
export const aracYuklenirMi = async (
  vt: Veritabani,
  site: Site,
  kodlar: OlcumKodlari,
  arac: OlcumAraci,
): Promise<boolean> => {
  const bulunan = olcumDurumu(site, kodlar).araclar.find((a) => a.arac === arac);
  if (bulunan === undefined) return false;
  const { secim } = await ziyaretcininSecimi(vt, site);
  return secim?.[bulunan.grup] === true;
};
