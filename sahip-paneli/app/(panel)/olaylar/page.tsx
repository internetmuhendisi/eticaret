// Olaylar (kart 0441, karar 0257): açık olaylar ve son kapananlar; elle olay açma.
import type { Metadata } from "next";
import { PanelSayfaIskeleti } from "../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { metin } from "../../../metin";
import { OlaylarListesi } from "../../../olaylar/ekranlar";
import { OlayAc } from "../../../olaylar/istemci";
import { olayListesi } from "../../../olaylar/servis";
import { sahipVeritabani } from "../../../oturum";

export const metadata: Metadata = { title: metin("sahip.olay.baslik") };
export const dynamic = "force-dynamic";

// Kapanan olayların en çok bu kadarı gösterilir; olay notları silinmez, toplam yazılır.
const kapananEnCok = 50;

export default async function OlaylarSayfasi() {
  const simdi = new Date();
  const liste = await olayListesi(sahipVeritabani(), { kapananEnCok });
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.olay.baslik")}
      aciklama={metin("sahip.olay.aciklama")}
      eylemler={<OlayAc />}
    >
      <OlaylarListesi {...liste} simdi={simdi} />
    </PanelSayfaIskeleti>
  );
}
