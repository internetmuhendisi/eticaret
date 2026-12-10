// Yönlendirmeler (kart 0472, karar 0269): elle eklenen ve ad değişince oluşan yönlendirmeler. Önce sayfanın izni
// denetlenir, sonra listenin durumu adresten tanımla okunur ve liste okunur. Okunamazsa liste hata hâlini gösterir.
// "Yönlendirme ekle", düzenle ve kaldır yalnız yonlendirme.degistir izni olana.
import type { Metadata } from "next";
import { hatayiKaydet } from "../../../../../izleme/hata-katmani";
import { listeDurumunuOku } from "../../../../../yonetim-paneli/liste/tanim";
import { panelOturumu } from "../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";
import {
  YonlendirmeEkleDugmesi,
  YonlendirmeListesi,
  YonlendirmelerSaglayici,
} from "../../../../../yonetim-paneli/yonlendirmeler/ekran";
import { yonlendirmeListesiTanimi } from "../../../../../yonetim-paneli/yonlendirmeler/liste-tanimi";
import { yonlendirmeListesiVerisi } from "../../../../../yonetim-paneli/yonlendirmeler/veri";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("yonlendirmeler");

export default async function YonlendirmelerSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await panelSayfasiniAc("yonlendirmeler");
  const durum = listeDurumunuOku(yonlendirmeListesiTanimi, await searchParams);
  const { yetkili } = await panelOturumu();
  const degistirebilir = yetkili("yonlendirme.degistir");
  const veri = await yonlendirmeListesiVerisi(durum).catch((hata: unknown) => {
    hatayiKaydet(hata, { ekran: "yonlendirmeler" });
    return null;
  });
  return (
    <YonlendirmelerSaglayici>
      <PanelSayfasi
        kod="yonlendirmeler"
        eylemler={degistirebilir ? <YonlendirmeEkleDugmesi /> : undefined}
      >
        <YonlendirmeListesi durum={durum} veri={veri} degistirebilir={degistirebilir} />
      </PanelSayfasi>
    </YonlendirmelerSaglayici>
  );
}
