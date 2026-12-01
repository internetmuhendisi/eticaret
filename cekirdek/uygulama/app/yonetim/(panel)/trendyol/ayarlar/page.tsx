// Trendyol sayfası, Ayarlar sekmesi (kart 0386, karar 0228): bu kartta markası olmayan ürünlerin Trendyol markası.
import type { Metadata } from "next";
import { calisanSite } from "../../../../../../ayar-semasi/calisan-site";
import { trendyolEslestirmeServisi } from "../../../../../../eklentiler/trendyol-baglantisi/eslestirme";
import { TrendyolAyarlari } from "../../../../../../eklentiler/trendyol-baglantisi/panel/ayarlar";
import { TrendyolSekmeleri } from "../../../../../../eklentiler/trendyol-baglantisi/panel/sekmeler";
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
  const { varsayilan, markasizUrun } = await trendyolEslestirmeServisi(calisanSite()).markaListesi(
    siteninVeritabani(),
  );
  return (
    <PanelSayfasi kod="trendyol-ayarlari">
      <div className="flex min-w-0 flex-col gap-4">
        <TrendyolSekmeleri secili="ayarlar" />
        <TrendyolAyarlari
          varsayilan={varsayilan}
          markasizUrun={markasizUrun}
          degistirebilir={yetkili("trendyol.eslestir")}
        />
      </div>
    </PanelSayfasi>
  );
}
