// Yasal metinler listesi (kart 0368, karar 0217). Önce sayfanın izni denetlenir; sürümü olmayan metnin şablonu burada
// yazılır (ilk okuma).
import type { Metadata } from "next";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";
import { YasalMetinlerListesi } from "../../../../../yonetim-paneli/yasal-metinler/liste";
import { yasalMetinlerListesiVerisi } from "../../../../../yonetim-paneli/yasal-metinler/veri";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("yasal-metinler");

export default async function YasalMetinlerSayfasi() {
  await panelSayfasiniAc("yasal-metinler");
  const satirlar = await yasalMetinlerListesiVerisi();
  return (
    <PanelSayfasi kod="yasal-metinler">
      <YasalMetinlerListesi satirlar={satirlar} />
    </PanelSayfasi>
  );
}
