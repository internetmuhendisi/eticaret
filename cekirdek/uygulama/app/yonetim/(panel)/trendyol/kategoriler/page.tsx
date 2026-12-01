// Trendyol sayfası, Kategori eşleştirme sekmesi (kart 0386, karar 0228). Liste eşleştirme servisinden sunucuda okunur;
// okunamazsa liste hata hâlini gösterir, hata kaydedilir.
import { sql } from "drizzle-orm";
import type { Metadata } from "next";
import { calisanSite } from "../../../../../../ayar-semasi/calisan-site";
import { trendyolEslestirmeServisi } from "../../../../../../eklentiler/trendyol-baglantisi/eslestirme";
import { trendyolKategorileri } from "../../../../../../eklentiler/trendyol-baglantisi/model";
import { TrendyolKategorileri } from "../../../../../../eklentiler/trendyol-baglantisi/panel/kategoriler";
import { TrendyolSekmeleri } from "../../../../../../eklentiler/trendyol-baglantisi/panel/sekmeler";
import { trendyolKategoriListesiTanimi } from "../../../../../../eklentiler/trendyol-baglantisi/panel/tanimlar";
import { hatayiKaydet } from "../../../../../../izleme/hata-katmani";
import { doldur } from "../../../../../../metinler/doldur";
import { bicim, metin } from "../../../../../../metinler/site-metni";
import { siteninVeritabani } from "../../../../../../veritabani/baglanti";
import { listeDurumunuOku } from "../../../../../../yonetim-paneli/liste/tanim";
import { panelOturumu } from "../../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("trendyol-kategoriler");

export default async function TrendyolKategorileriSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await panelSayfasiniAc("trendyol-kategoriler");
  const durum = listeDurumunuOku(trendyolKategoriListesiTanimi, await searchParams);
  const { yetkili } = await panelOturumu();
  const vt = siteninVeritabani();
  const b = bicim();
  const [liste, sonYenileme] = await Promise.all([
    trendyolEslestirmeServisi(calisanSite())
      .kategoriListesi(vt)
      .catch((hata: unknown) => {
        hatayiKaydet(hata, { ekran: "trendyol-kategoriler" });
        return null;
      }),
    vt
      .select({ an: sql<Date | null>`max(${trendyolKategorileri.guncellenme_zamani})` })
      .from(trendyolKategorileri)
      .then(([satir]) =>
        satir?.an === null || satir?.an === undefined ? null : new Date(satir.an),
      ),
  ]);
  return (
    <PanelSayfasi kod="trendyol-kategoriler">
      <div className="flex min-w-0 flex-col gap-4">
        <TrendyolSekmeleri secili="kategoriler" />
        <TrendyolKategorileri
          durum={durum}
          eslestirebilir={yetkili("trendyol.eslestir")}
          veriVar={sonYenileme !== null}
          sonYenileme={sonYenileme === null ? null : b.tarihSaat(sonYenileme)}
          satirlar={
            liste === null
              ? null
              : liste.map((satir) => ({
                  ...satir,
                  urunYazisi:
                    satir.ozelKategorili > 0
                      ? doldur(metin("yonetim.trendyol.kategori.ozelli"), {
                          sayi: b.sayi(satir.urunSayisi),
                          ozel: b.sayi(satir.ozelKategorili),
                        })
                      : doldur(metin("yonetim.trendyol.kategori.urunSayisi"), {
                          sayi: b.sayi(satir.urunSayisi),
                        }),
                }))
          }
        />
      </div>
    </PanelSayfasi>
  );
}
