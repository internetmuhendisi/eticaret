// Denetim (kart 0425, karar 0249): haftalık bağımsız denetimin raporları, en yeni önce; gelmeyen hafta araya yazılır.
import type { Metadata } from "next";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import { hatayiKaydet } from "../../../../cekirdek/izleme/hata-katmani";
import { doldur } from "../../../../cekirdek/metinler/doldur";
import { listeDurumunuOku } from "../../../../cekirdek/yonetim-paneli/liste/tanim";
import { PanelSayfaIskeleti } from "../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { DenetimListesi } from "../../../denetim/liste";
import { denetimListesiTanimi } from "../../../denetim/liste-tanimi";
import { type DenetimEkraniVerisi, denetimEkraniVerisi } from "../../../denetim/veri";
import { metin } from "../../../metin";
import { sahipVeritabani } from "../../../oturum";

export const metadata: Metadata = { title: metin("sahip.denetim.baslik") };
export const dynamic = "force-dynamic";

export default async function DenetimSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const durum = listeDurumunuOku(denetimListesiTanimi, await searchParams);
  let veri: DenetimEkraniVerisi | null = null;
  try {
    veri = await denetimEkraniVerisi(sahipVeritabani(), durum, new Date());
  } catch (hata) {
    hatayiKaydet(hata, { ekran: "sahip-denetim" });
  }
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.denetim.baslik")}
      aciklama={metin("sahip.denetim.aciklama")}
    >
      <div className="flex flex-col gap-6">
        {veri?.gelmedi ? (
          <Uyari tur="tehlike" baslik={metin("sahip.denetim.liste.gelmediBaslik")}>
            {doldur(metin("sahip.denetim.liste.gelmediAciklama"), { tarih: veri.gelmedi })}
          </Uyari>
        ) : null}
        <DenetimListesi durum={durum} veri={veri?.liste ?? null} />
      </div>
    </PanelSayfaIskeleti>
  );
}
