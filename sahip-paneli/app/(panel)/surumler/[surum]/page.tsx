// Bir sürümün notu (kart 0402, karar 0243): notun bölümleri, okunur bilgisi, bu sürümdeki ve bu güncellemeyi
// bekleyen siteler. Bilinmeyen sürüm bulunamadı verir.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { doldur } from "../../../../../cekirdek/metinler/doldur";
import { cekirdekSurumu } from "../../../../../cekirdek/surum";
import { PanelSayfaIskeleti } from "../../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { surumlerAdresi } from "../../../../adresler";
import { metin } from "../../../../metin";
import { SurumNotuEkrani } from "../../../../surumler/ekranlar";
import { surumNotuVerisi } from "../../../../surumler/veri";

export const dynamic = "force-dynamic";

type Parametreler = { params: Promise<{ surum: string }> };

export async function generateMetadata({ params }: Parametreler): Promise<Metadata> {
  const { surum } = await params;
  const veri = surumNotuVerisi(decodeURIComponent(surum));
  return { title: veri === null ? metin("sahip.surumler.not.bulunamadi") : veri.not.surum };
}

export default async function SurumNotuSayfasi({ params }: Parametreler) {
  const { surum } = await params;
  const veri = surumNotuVerisi(decodeURIComponent(surum));
  if (veri === null) notFound();
  return (
    <PanelSayfaIskeleti
      yol={[{ ad: metin("sahip.surumler.baslik"), adres: surumlerAdresi }, { ad: veri.not.surum }]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={veri.not.surum}
      aciklama={
        veri.tarih === null
          ? metin("sahip.surumler.not.tarihsiz")
          : doldur(metin("sahip.surumler.not.aciklama"), { tarih: veri.tarih })
      }
    >
      <SurumNotuEkrani veri={veri} sonSurum={cekirdekSurumu} />
    </PanelSayfaIskeleti>
  );
}
