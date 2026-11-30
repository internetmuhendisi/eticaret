// Bir yasal metnin ekranı (kart 0368, karar 0217). Önce sayfanın izni denetlenir, sonra metnin kodu adresin
// sorgusundan okunur; kod yoksa, kayıtta değilse ya da sitenin ülkesinin şablonu yoksa bulunamadı. Başlık metnin adı,
// alt başlık sürümü, yayın tarihi ve nerede onaylandığıdır. Komut çubuğunda "Vitrinde gör" ve "Sürüm geçmişi".
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { doldur } from "../../../../../../metinler/doldur";
import { metin } from "../../../../../../metinler/site-metni";
import { yasalMetinKoduMu } from "../../../../../../moduller/yasal-metinler/panel";
import { yasalSurumleriAdresi } from "../../../../../../yonetim-paneli/adresler";
import { EylemBaglantisi } from "../../../../../../yonetim-paneli/eylem-dugmesi";
import { panelOturumu } from "../../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../../yonetim-paneli/panel-sayfasi";
import { YasalMetinEkrani } from "../../../../../../yonetim-paneli/yasal-metinler/ekran";
import { yasalMetinEkraniVerisi } from "../../../../../../yonetim-paneli/yasal-metinler/veri";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("yasal-metin");

export default async function YasalMetinSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ kod?: string | string[] }>;
}) {
  await panelSayfasiniAc("yasal-metin");
  const { kod } = await searchParams;
  if (typeof kod !== "string" || !yasalMetinKoduMu(kod)) notFound();
  const { yetkili } = await panelOturumu();
  const veri = await yasalMetinEkraniVerisi(kod, yetkili, (bilgi) =>
    metin(`yonetim.yasalMetin.bilgi.${bilgi}`),
  );
  if (veri === null) notFound();
  return (
    <PanelSayfasi
      kod="yasal-metin"
      baslik={veri.baslik}
      altBaslik={doldur(metin("yonetim.yasalMetin.altBaslik"), {
        sira: String(veri.surum.sira),
        tarih: veri.surum.tarih,
        kullanim: metin(`yonetim.yasalMetin.kullanim.${kod}`),
      })}
      eylemler={
        <>
          <EylemBaglantisi eylem="vitrinde-gor" href={veri.vitrinAdresi} target="_blank" />
          <EylemBaglantisi eylem="surum-gecmisi" href={yasalSurumleriAdresi(kod)} />
        </>
      }
    >
      {/* Başka metne geçince form baştan kurulur. */}
      <YasalMetinEkrani key={kod} veri={veri} />
    </PanelSayfasi>
  );
}
