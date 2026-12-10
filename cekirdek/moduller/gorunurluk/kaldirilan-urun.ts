// Kaldırılan ürünün adresi (kart 0472, karar 0269): ürün silindi ya da arşive alındıysa ve sayfası bir kez açıldıysa
// (ilk_yayin_zamani geçmişte) adres "artık satılmıyor" der (410). Hiç açılmamış ürün ve demo örneği (içe aktarmayla
// gelmiş, düzenlenmemiş ürün) bulunamadı (404) alır: arama motoru onu hiç görmedi ya da mağazanın kendi ürünü değil.
//
// Adresin ürünü: adı bugün taşıyan silinmemiş ürün (arşivdeki de adını taşır), yoksa adı en son bırakan ürün (eski
// adresler; silme de adı bırakır, değişiklik 0032). Adı bugün açılan bir ürün taşıyorsa ya da eski adres açılan bir
// ürüne yönleniyorsa sonuç yoktur (vitrin o ürünü açar).
import { sql } from "drizzle-orm";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { adresAdiGecerliMi } from "./adres.ts";

export const kaldirilanUrun = async (
  vt: Veritabani,
  adresAdi: string,
  { an }: { an?: Date } = {},
): Promise<{ kimlik: string } | null> => {
  if (!adresAdiGecerliMi(adresAdi)) return null;
  const simdi = an ?? new Date();
  const sonuc = await vt.execute<{ kimlik: string }>(sql`
    with aday as (
      select coalesce(
        (select kimlik from urunler where adres_adi = ${adresAdi} and silinme_zamani is null limit 1),
        (select kayit_kimligi from eski_adresler where kayit_turu = 'urun' and adres_adi = ${adresAdi} limit 1)
      ) as kimlik
    )
    select urunler.kimlik from aday join urunler on urunler.kimlik = aday.kimlik
    where (urunler.silinme_zamani is not null or urunler.durum = 'arsiv')
      and urunler.ilk_yayin_zamani is not null
      and urunler.ilk_yayin_zamani <= ${simdi.toISOString()}::timestamptz
      and urunler.ice_aktarma_kimligi is null
    limit 1`);
  const satir = sonuc.rows[0];
  return satir === undefined ? null : { kimlik: satir.kimlik };
};
