// Çerezler ve ölçüm ekranı (kart 0370). Önce sayfanın izni denetlenir (izni olmayana bulunamadı), sonra ayarlar okunur;
// değişiklik tarayıcıdan ölçüm kodları ucuna gider.
import type { Metadata } from "next";
import { CerezlerEkrani } from "../../../../../yonetim-paneli/cerezler/ekran";
import { cerezlerEkraniVerisi } from "../../../../../yonetim-paneli/cerezler/veri";
import { panelOturumu } from "../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("cerezler");

export default async function CerezlerSayfasi() {
  await panelSayfasiniAc("cerezler");
  const { yetkili } = await panelOturumu();
  const veri = await cerezlerEkraniVerisi();
  return (
    <PanelSayfasi kod="cerezler">
      <CerezlerEkrani veri={veri} izinli={yetkili("magaza-ayarlari.degistir")} />
    </PanelSayfasi>
  );
}
