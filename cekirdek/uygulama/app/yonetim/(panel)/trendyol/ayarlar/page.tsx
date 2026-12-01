// Trendyol sayfası, Ayarlar sekmesi (kart 0386, 0387; karar 0228): stok ve fiyat, yeni ürünler, markası olmayan
// ürünlerin Trendyol markası.
import type { Metadata } from "next";
import { calisanSite } from "../../../../../../ayar-semasi/calisan-site";
import { trendyolEslestirmeServisi } from "../../../../../../eklentiler/trendyol-baglantisi/eslestirme";
import { TrendyolAyarlari } from "../../../../../../eklentiler/trendyol-baglantisi/panel/ayarlar";
import { TrendyolSekmeleri } from "../../../../../../eklentiler/trendyol-baglantisi/panel/sekmeler";
import { siteninMagazaAyarlari } from "../../../../../../moduller/magaza-ayarlari/servis";
import { siteninVeritabani } from "../../../../../../veritabani/baglanti";
import { panelOturumu } from "../../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("trendyol-ayarlari");

export default async function TrendyolAyarlariSayfasi() {
  await panelSayfasiniAc("trendyol-ayarlari");
  const { yetkili } = await panelOturumu();
  const vt = siteninVeritabani();
  const [{ varsayilan, markasizUrun }, ayarlar] = await Promise.all([
    trendyolEslestirmeServisi(calisanSite()).markaListesi(vt),
    siteninMagazaAyarlari(vt, calisanSite()),
  ]);
  return (
    <PanelSayfasi kod="trendyol-ayarlari">
      <div className="flex min-w-0 flex-col gap-4">
        <TrendyolSekmeleri secili="ayarlar" />
        <TrendyolAyarlari
          varsayilan={varsayilan}
          markasizUrun={markasizUrun}
          gizliStok={ayarlar.trendyolGizliStok}
          fiyatFarki={ayarlar.trendyolFiyatFarki}
          yeniUrunler={ayarlar.trendyolYeniUrunler}
          degistirebilir={yetkili("trendyol.eslestir")}
        />
      </div>
    </PanelSayfasi>
  );
}
