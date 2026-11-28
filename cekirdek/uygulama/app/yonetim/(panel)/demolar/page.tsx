// Demolar ekranı (kart 0348). Önce sayfanın izni denetlenir (izni olmayana bulunamadı), sonra demoların durumu okunur;
// içe aktarma ve geri dönüş tarayıcıdan demo uçlarına gider. Adresteki ?sonuc= o içe aktarmanın sonucunu açar.
import type { Metadata } from "next";
import { demoSonucuParametresi } from "../../../../../yonetim-paneli/adresler";
import { DemolarEkrani } from "../../../../../yonetim-paneli/demolar/ekran";
import { demolarEkraniVerisi } from "../../../../../yonetim-paneli/demolar/veri";
import { panelOturumu } from "../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("demolar");

export default async function DemolarSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await panelSayfasiniAc("demolar");
  const { yetkili } = await panelOturumu();
  const sonuc = (await searchParams)[demoSonucuParametresi];
  const veri = await demolarEkraniVerisi({
    izinli: yetkili("demo.ice-aktar"),
    isteyenGorunur: yetkili("ekip.gor"),
    sonuc: typeof sonuc === "string" ? sonuc : undefined,
  });
  return (
    <PanelSayfasi kod="demolar">
      <DemolarEkrani veri={veri} />
    </PanelSayfasi>
  );
}
