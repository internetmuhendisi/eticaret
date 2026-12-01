// Trendyol sayfası, Marka eşleştirme sekmesi (kart 0386, karar 0228). Son satır markası olmayan ürünlerdir; markaları
// Ayarlar sekmesinde seçilir.
import { sql } from "drizzle-orm";
import type { Metadata } from "next";
import { calisanSite } from "../../../../../../ayar-semasi/calisan-site";
import { trendyolEslestirmeServisi } from "../../../../../../eklentiler/trendyol-baglantisi/eslestirme";
import { trendyolMarkalari } from "../../../../../../eklentiler/trendyol-baglantisi/model";
import {
  markasizSatir,
  TrendyolMarkalari,
} from "../../../../../../eklentiler/trendyol-baglantisi/panel/markalar";
import { TrendyolSekmeleri } from "../../../../../../eklentiler/trendyol-baglantisi/panel/sekmeler";
import { trendyolMarkaListesiTanimi } from "../../../../../../eklentiler/trendyol-baglantisi/panel/tanimlar";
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

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("trendyol-markalar");

export default async function TrendyolMarkalariSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await panelSayfasiniAc("trendyol-markalar");
  const durum = listeDurumunuOku(trendyolMarkaListesiTanimi, await searchParams);
  const { yetkili } = await panelOturumu();
  const vt = siteninVeritabani();
  const b = bicim();
  const urunYazisi = (sayi: number) =>
    doldur(metin("yonetim.trendyol.kategori.urunSayisi"), { sayi: b.sayi(sayi) });
  const [liste, veriVar] = await Promise.all([
    trendyolEslestirmeServisi(calisanSite())
      .markaListesi(vt)
      .catch((hata: unknown) => {
        hatayiKaydet(hata, { ekran: "trendyol-markalar" });
        return null;
      }),
    vt
      .select({ var: sql<boolean>`count(*) > 0` })
      .from(trendyolMarkalari)
      .then(([satir]) => satir?.var === true),
  ]);
  return (
    <PanelSayfasi kod="trendyol-markalar">
      <div className="flex min-w-0 flex-col gap-4">
        <TrendyolSekmeleri secili="markalar" />
        <TrendyolMarkalari
          durum={durum}
          eslestirebilir={yetkili("trendyol.eslestir")}
          veriVar={veriVar}
          satirlar={
            liste === null
              ? null
              : [
                  ...liste.markalar.map((m) => ({ ...m, urunYazisi: urunYazisi(m.urunSayisi) })),
                  ...(liste.markasizUrun === 0
                    ? []
                    : [
                        {
                          kimlik: markasizSatir,
                          ad: metin("yonetim.trendyol.marka.markasiz"),
                          urunSayisi: liste.markasizUrun,
                          urunYazisi: urunYazisi(liste.markasizUrun),
                          trendyol: liste.varsayilan,
                        },
                      ]),
                ]
          }
        />
      </div>
    </PanelSayfasi>
  );
}
