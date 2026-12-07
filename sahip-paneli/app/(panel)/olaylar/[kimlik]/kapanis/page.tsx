// Bir olayın kapanış notu (kart 0441). Kapanmış olayın formu yoktur: olayın sayfasına döner.
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { sureYazisi } from "../../../../../../cekirdek/metinler/bicimleyici";
import { doldur } from "../../../../../../cekirdek/metinler/doldur";
import { kimlikMi } from "../../../../../../cekirdek/veritabani/kimlik";
import { PanelSayfaIskeleti } from "../../../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { olayAdresi, olaylarAdresi } from "../../../../../adresler";
import { metin, sahipDili } from "../../../../../metin";
import { KapanisZamanlari } from "../../../../../olaylar/ekranlar";
import { KapanisFormu } from "../../../../../olaylar/istemci";
import { olayAyrintisi } from "../../../../../olaylar/servis";
import { sahipVeritabani } from "../../../../../oturum";

export const metadata: Metadata = { title: metin("sahip.olay.kapanis.baslik") };
export const dynamic = "force-dynamic";

export default async function KapanisSayfasi({ params }: { params: Promise<{ kimlik: string }> }) {
  const { kimlik } = await params;
  const ayrinti = kimlikMi(kimlik)
    ? await olayAyrintisi(sahipVeritabani(), kimlik.toLowerCase())
    : null;
  if (ayrinti === null) notFound();
  const { olay } = ayrinti;
  if (olay.kapanma !== null) redirect(olayAdresi(olay.kimlik));
  const simdi = new Date();
  return (
    <PanelSayfaIskeleti
      yol={[
        { ad: metin("sahip.olay.baslik"), adres: olaylarAdresi },
        { ad: olay.baslik, adres: olayAdresi(olay.kimlik) },
        { ad: metin("sahip.olay.kapanis.baslik") },
      ]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.olay.kapanis.baslik")}
      aciklama={doldur(metin("sahip.olay.kapanis.aciklama"), {
        baslik: olay.baslik,
        sure: sureYazisi(simdi.getTime() - (olay.baslangic ?? olay.fark).getTime(), {
          dil: sahipDili,
        }),
      })}
    >
      <div className="flex max-w-metin flex-col gap-6">
        <KapanisZamanlari olay={olay} />
        <KapanisFormu kimlik={olay.kimlik} surum={olay.surum} />
      </div>
    </PanelSayfaIskeleti>
  );
}
