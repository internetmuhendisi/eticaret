// Bir denetim raporu (kart 0425). Bozuk ya da olmayan kimlik bulunamadı verir.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Baglanti } from "../../../../../bilesenler/parcalar/baglanti";
import { doldur } from "../../../../../cekirdek/metinler/doldur";
import { PanelSayfaIskeleti } from "../../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { denetimAdresi, denetimRaporuAdresi, denetimRaporuIndirmeUcu } from "../../../../adresler";
import { RaporEkrani } from "../../../../denetim/rapor-ekrani";
import { raporEkraniVerisi } from "../../../../denetim/veri";
import { metin } from "../../../../metin";
import { sahipVeritabani } from "../../../../oturum";

export const dynamic = "force-dynamic";

type Parametreler = { params: Promise<{ kimlik: string }> };

const baslik = (haftaNo: string, tarih: string) =>
  doldur(metin("sahip.denetim.rapor.baslik"), { hafta: haftaNo, tarih });

export async function generateMetadata({ params }: Parametreler): Promise<Metadata> {
  const veri = await raporEkraniVerisi(sahipVeritabani(), (await params).kimlik);
  return {
    title:
      veri === null ? metin("sahip.denetim.rapor.bulunamadi") : baslik(veri.haftaNo, veri.bitis),
  };
}

export default async function DenetimRaporuSayfasi({ params }: Parametreler) {
  const veri = await raporEkraniVerisi(sahipVeritabani(), (await params).kimlik);
  if (veri === null) notFound();
  const r = veri.rapor;
  return (
    <PanelSayfaIskeleti
      yol={[
        { ad: metin("sahip.denetim.baslik"), adres: denetimAdresi },
        { ad: baslik(veri.haftaNo, veri.bitis) },
      ]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={baslik(veri.haftaNo, veri.bitis)}
      aciklama={doldur(metin(`sahip.denetim.rapor.aciklama.${r.sonuc}`), {
        baslangic: veri.baslangic,
        bitis: veri.bitis,
        kayit: r.kayit.slice(0, 8),
        sure: String(veri.sureDk),
      })}
      eylemler={
        <>
          {veri.onceki === null ? null : (
            <Baglanti href={denetimRaporuAdresi(veri.onceki)} gorunum="cerceveli" prefetch={false}>
              {metin("sahip.denetim.rapor.onceki")}
            </Baglanti>
          )}
          <Baglanti
            href={denetimRaporuIndirmeUcu(veri.kimlik)}
            gorunum="cerceveli"
            prefetch={false}
            download
          >
            {metin("sahip.denetim.rapor.indir")}
          </Baglanti>
        </>
      }
    >
      <RaporEkrani veri={veri} />
    </PanelSayfaIskeleti>
  );
}
