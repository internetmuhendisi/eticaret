// Bir olay (kart 0441): açıksa adımlar, kapsam, bağlı uyarılar ve haberler; kapandıysa olay notu. Bozuk ya da olmayan
// kimlik bulunamadı verir.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Baglanti } from "../../../../../bilesenler/parcalar/baglanti";
import { kimlikMi } from "../../../../../cekirdek/veritabani/kimlik";
import { PanelSayfaIskeleti } from "../../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { olayKapanisAdresi, olaylarAdresi } from "../../../../adresler";
import { yerAdi } from "../../../../bekci/yer";
import { metin } from "../../../../metin";
import { OlayEkrani, olayAltBasligi } from "../../../../olaylar/ekranlar";
import { haberSiteleri } from "../../../../olaylar/haber-baglami";
import { olayAyrintisi } from "../../../../olaylar/servis";
import { sahipVeritabani } from "../../../../oturum";
import { sunucudakiSiteler } from "../../../../yoklama/kaynaklar";

export const dynamic = "force-dynamic";

type Parametreler = { params: Promise<{ kimlik: string }> };

const oku = async (kimlik: string) =>
  kimlikMi(kimlik) ? olayAyrintisi(sahipVeritabani(), kimlik.toLowerCase()) : null;

export async function generateMetadata({ params }: Parametreler): Promise<Metadata> {
  const ayrinti = await oku((await params).kimlik);
  return { title: ayrinti?.olay.baslik ?? metin("sahip.olay.ekran.bulunamadi") };
}

export default async function OlaySayfasi({ params }: Parametreler) {
  const ayrinti = await oku((await params).kimlik);
  if (ayrinti === null) notFound();
  const { olay } = ayrinti;
  const siteler = sunucudakiSiteler();
  // Haber yalnız olayın etkilediği, satıştaki gerçek mağazalara (karar 0253).
  const haberSitelerininHepsi = (await haberSiteleri()).filter((s) => olay.siteler.includes(s.yer));
  const haberVerilenler = haberSitelerininHepsi
    .filter((s) => s.tur === "gercek" && s.satista === true)
    .map((s) => ({ yer: s.yer, ad: s.ad }));
  return (
    <PanelSayfaIskeleti
      yol={[{ ad: metin("sahip.olay.baslik"), adres: olaylarAdresi }, { ad: olay.baslik }]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={olay.baslik}
      aciklama={olayAltBasligi(olay, new Date())}
      eylemler={
        olay.kapanma === null ? (
          <Baglanti href={olayKapanisAdresi(olay.kimlik)} gorunum="ikincil" prefetch={false}>
            {metin("sahip.olay.ekran.kapatVeNotYaz")}
          </Baglanti>
        ) : null
      }
    >
      <OlayEkrani ayrinti={ayrinti} yerAdi={yerAdi(siteler)} haberSiteleri={haberVerilenler} />
    </PanelSayfaIskeleti>
  );
}
