// Siteler (kart 0398): sahip panelinin açılış sayfası. Sitelerin listesi kart 0401'le gelir; bugün yalnız iskelet.
import type { Metadata } from "next";
import { BosHal } from "../../../bilesenler/parcalar/bos-hal";
import { PanelSayfaIskeleti } from "../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { metin } from "../../metin";

export const metadata: Metadata = { title: metin("sahip.siteler.baslik") };

export default function SitelerSayfasi() {
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.siteler.baslik")}
      aciklama={metin("sahip.siteler.aciklama")}
    >
      <BosHal
        ikon="bilgi"
        baslik={metin("sahip.siteler.bosBaslik")}
        aciklama={metin("sahip.siteler.bosAciklama")}
      />
    </PanelSayfaIskeleti>
  );
}
