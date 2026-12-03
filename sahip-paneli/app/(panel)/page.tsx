// Siteler (kart 0398, 0401; karar 0236): sahip panelinin açılış sayfası. Bütün siteler tek ekranda, sorunlular önce.
import type { Metadata } from "next";
import { hatayiKaydet } from "../../../cekirdek/izleme/hata-katmani";
import { listeDurumunuOku } from "../../../cekirdek/yonetim-paneli/liste/tanim";
import { PanelSayfaIskeleti } from "../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { metin } from "../../metin";
import { sahipVeritabani } from "../../oturum";
import { SitelerListesi } from "../../siteler/liste";
import { siteListesiTanimi } from "../../siteler/liste-tanimi";
import { SitelerOzeti } from "../../siteler/ozet";
import { sitelerEkraniVerisi } from "../../siteler/veri";

export const metadata: Metadata = { title: metin("sahip.siteler.baslik") };
export const dynamic = "force-dynamic";

export default async function SitelerSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const durum = listeDurumunuOku(siteListesiTanimi, await searchParams);
  // Okunamazsa liste hata hâlinde açılır, hata kaydedilir (liste motorunun kuralı).
  const veri = await sitelerEkraniVerisi(sahipVeritabani(), durum).catch((hata: unknown) => {
    hatayiKaydet(hata, { ekran: "sahip-siteler" });
    return null;
  });
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.siteler.baslik")}
      aciklama={metin("sahip.siteler.aciklama")}
    >
      {veri === null ? null : <SitelerOzeti veri={veri} />}
      <SitelerListesi durum={durum} veri={veri?.liste ?? null} />
    </PanelSayfaIskeleti>
  );
}
