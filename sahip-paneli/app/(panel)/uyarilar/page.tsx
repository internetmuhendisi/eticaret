// Uyarılar (kart 0400, karar 0241): bekçilerin açık ve son kapanan uyarıları, son raporu.
import type { Metadata } from "next";
import { PanelSayfaIskeleti } from "../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { UyarilarEkrani } from "../../../bekci/uyarilar-ekrani";
import { uyarilarVerisi } from "../../../bekci/veri";
import { yerAdi } from "../../../bekci/yer";
import { metin } from "../../../metin";
import { sahipVeritabani } from "../../../oturum";
import { sunucudakiSiteler } from "../../../yoklama/kaynaklar";

export const metadata: Metadata = { title: metin("sahip.bekci.baslik") };
export const dynamic = "force-dynamic";

export default async function UyarilarSayfasi() {
  const simdi = new Date();
  const veri = await uyarilarVerisi(sahipVeritabani(), simdi);
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.bekci.baslik")}
      aciklama={metin("sahip.bekci.aciklama")}
    >
      <UyarilarEkrani veri={veri} yerAdi={yerAdi(sunucudakiSiteler())} simdi={simdi} />
    </PanelSayfaIskeleti>
  );
}
