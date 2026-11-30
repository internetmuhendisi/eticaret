// Yasal metnin sürüm geçmişi (kart 0368, karar 0217). Önce sayfanın izni denetlenir, sonra metnin kodu adresin
// sorgusundan okunur; kod yoksa ya da kayıtta değilse bulunamadı. Alt başlık metnin adıdır.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { calisanSite } from "../../../../../../ayar-semasi/calisan-site";
import { doldur } from "../../../../../../metinler/doldur";
import { metin } from "../../../../../../metinler/site-metni";
import { yasalMetinKoduMu } from "../../../../../../moduller/yasal-metinler/panel";
import { yasalMetinBasligi } from "../../../../../../moduller/yasal-metinler/servis";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../../yonetim-paneli/panel-sayfasi";
import { YasalSurumGecmisi } from "../../../../../../yonetim-paneli/yasal-metinler/gecmis";
import { yasalSurumleriVerisi } from "../../../../../../yonetim-paneli/yasal-metinler/veri";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("yasal-metin-surumleri");

export default async function YasalMetinSurumleriSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ kod?: string | string[] }>;
}) {
  await panelSayfasiniAc("yasal-metin-surumleri");
  const { kod } = await searchParams;
  if (typeof kod !== "string" || !yasalMetinKoduMu(kod)) notFound();
  const surumler = await yasalSurumleriVerisi(kod);
  if (surumler.length === 0) notFound();
  const ad = yasalMetinBasligi(calisanSite(), kod);
  return (
    <PanelSayfasi
      kod="yasal-metin-surumleri"
      altBaslik={doldur(metin("yonetim.yasalMetin.gecmisAltBaslik"), {
        ad,
        aciklama: metin("yonetim.sayfa.yasalMetinSurumleri.aciklama"),
      })}
    >
      <YasalSurumGecmisi kod={kod} ad={ad} surumler={surumler} />
    </PanelSayfasi>
  );
}
