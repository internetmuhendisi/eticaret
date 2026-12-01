// Trendyol sayfası, Durum sekmesi (kart 0386, karar 0228). Önce sayfanın izni ve eklentinin açıklığı denetlenir (sayfa
// ağacı), sonra durum sunucuda okunur. Trendyol'a istek gitmez (karar 0229).
import type { Metadata } from "next";
import { TrendyolDurumu } from "../../../../../eklentiler/trendyol-baglantisi/panel/durum";
import { TrendyolSekmeleri } from "../../../../../eklentiler/trendyol-baglantisi/panel/sekmeler";
import { trendyolDurumVerisi } from "../../../../../eklentiler/trendyol-baglantisi/panel/veri";
import { panelOturumu } from "../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("trendyol");

export default async function TrendyolSayfasi() {
  await panelSayfasiniAc("trendyol");
  const { yetkili } = await panelOturumu();
  const veri = await trendyolDurumVerisi();
  return (
    <PanelSayfasi kod="trendyol">
      <div className="flex min-w-0 flex-col gap-4">
        <TrendyolSekmeleri secili="durum" />
        <TrendyolDurumu veri={veri} yenileyebilir={yetkili("trendyol.eslestir")} />
      </div>
    </PanelSayfasi>
  );
}
