// Sürümler (kart 0402, karar 0243): çekirdeğin sürümleri, en yeni önce; güvenlik güncellemesi bekleyen siteler üstte.
import type { Metadata } from "next";
import { hatayiKaydet } from "../../../../cekirdek/izleme/hata-katmani";
import { listeDurumunuOku } from "../../../../cekirdek/yonetim-paneli/liste/tanim";
import { PanelSayfaIskeleti } from "../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { metin } from "../../../metin";
import { GuvenlikBekleyenler } from "../../../surumler/ekranlar";
import { SurumlerListesi } from "../../../surumler/liste";
import { surumListesiTanimi } from "../../../surumler/liste-tanimi";
import { surumlerEkraniVerisi } from "../../../surumler/veri";

export const metadata: Metadata = { title: metin("sahip.surumler.baslik") };
export const dynamic = "force-dynamic";

export default async function SurumlerSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const durum = listeDurumunuOku(surumListesiTanimi, await searchParams);
  let veri: ReturnType<typeof surumlerEkraniVerisi> | null = null;
  try {
    veri = surumlerEkraniVerisi(durum);
  } catch (hata) {
    hatayiKaydet(hata, { ekran: "sahip-surumler" });
  }
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.surumler.baslik")}
      aciklama={metin("sahip.surumler.aciklama")}
    >
      {veri === null ? null : (
        <GuvenlikBekleyenler siteler={veri.guvenlikBekleyenler} sonSurum={veri.sonSurum} />
      )}
      <SurumlerListesi durum={durum} veri={veri?.liste ?? null} />
    </PanelSayfaIskeleti>
  );
}
