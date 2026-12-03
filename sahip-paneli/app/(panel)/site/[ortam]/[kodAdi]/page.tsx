// Site ayrıntısı (kart 0401, karar 0236): bir sitenin bekçi raporu, uyarı geçmişi, yayınları, yedekleri, açılış
// kontrolü, işleri ve satış özeti. Sunucuda olmayan site bulunamadı verir.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Ikon } from "../../../../../../bilesenler/ikonlar/ikon";
import { Baglanti } from "../../../../../../bilesenler/parcalar/baglanti";
import { doldur } from "../../../../../../cekirdek/metinler/doldur";
import { PanelSayfaIskeleti } from "../../../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { panelAdresi } from "../../../../../adresler";
import { metin } from "../../../../../metin";
import { sahipVeritabani } from "../../../../../oturum";
import { SiteAyrintisiEkrani } from "../../../../../siteler/ayrinti-ekrani";
import { siteAyrintisiVerisi } from "../../../../../siteler/ayrinti-verisi";
import { kayitlarinKoku, sunucudakiSiteler } from "../../../../../yoklama/kaynaklar";

export const dynamic = "force-dynamic";

type Parametreler = { params: Promise<{ ortam: string; kodAdi: string }> };

export async function generateMetadata({ params }: Parametreler): Promise<Metadata> {
  const { ortam, kodAdi } = await params;
  const site = sunucudakiSiteler(kayitlarinKoku()).find(
    (s) => s.ortam === ortam && s.kodAdi === kodAdi,
  );
  return { title: site?.kimlik?.gorunenAd ?? metin("sahip.site.bulunamadi") };
}

export default async function SiteAyrintisiSayfasi({ params }: Parametreler) {
  const { ortam, kodAdi } = await params;
  const veri = await siteAyrintisiVerisi(sahipVeritabani(), ortam, kodAdi);
  if (veri === null) notFound();
  const { satir } = veri;
  const adres = veri.adresler.canli ?? veri.adresler.deneme;
  return (
    <PanelSayfaIskeleti
      yol={[{ ad: metin("sahip.siteler.baslik"), adres: panelAdresi }, { ad: satir.ad }]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={satir.ad}
      aciklama={doldur(metin("sahip.site.aciklama"), {
        teslim: metin(`sahip.siteler.teslim.${satir.teslim ?? "bilinmiyor"}`),
        surum: satir.surum.kimlikte ?? metin("sahip.site.bilgi.bilinmiyor"),
      })}
      eylemler={
        adres === null ? undefined : (
          <Baglanti
            href={adres}
            target="_blank"
            rel="noopener noreferrer"
            gorunum="sade"
            aria-label={doldur(metin("sahip.site.siteyiAcAdi"), { ad: satir.ad })}
          >
            <Ikon ad="yeni-sekme" />
            {metin("sahip.site.siteyiAc")}
          </Baglanti>
        )
      }
    >
      <SiteAyrintisiEkrani veri={veri} />
    </PanelSayfaIskeleti>
  );
}
