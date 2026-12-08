// Panelin açılış sayfası: karşılama ve pano (kart 0141, 0186; karar 0199). Başlık günün selamı, altı bugünün tarihi;
// içerik yöneticinin izinlerine göre kurulan panodur (pano/veri.ts). Her kutu kendi okunur, okunamayan kutu yalnız
// kendi yerinde hata söyler. İlk girişte (ve Yardım menüsünden `?karsilama=ac`) panonun başında karşılama kartı
// durur (kart 0459, karar 0262).
import type { Metadata } from "next";
import { calisanSite } from "../../../../ayar-semasi/calisan-site";
import { siteninVeritabani } from "../../../../veritabani/baglanti";
import { panelOturumu } from "../../../../yonetim-paneli/panel-oturumu";
import { PanelSayfasi, panelSayfaBilgisi } from "../../../../yonetim-paneli/panel-sayfasi";
import { karsilamaParametresi } from "../../../../yonetim-paneli/pano/karsilama-tanim";
import { karsilamaVerisi } from "../../../../yonetim-paneli/pano/karsilama-verisi";
import { Pano } from "../../../../yonetim-paneli/pano/pano";
import { panoVerisi } from "../../../../yonetim-paneli/pano/veri";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("karsilama");

export default async function KarsilamaSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { kimlik, yetkili } = await panelOturumu();
  const vt = siteninVeritabani();
  const sorgu = await searchParams;
  const [veri, karsilama] = await Promise.all([
    panoVerisi(vt, yetkili),
    karsilamaVerisi(vt, calisanSite(), { kimlik, yetkili }, sorgu[karsilamaParametresi] === "ac"),
  ]);
  return (
    <PanelSayfasi kod="karsilama" baslik={veri.baslik} altBaslik={veri.altBaslik}>
      <Pano veri={veri} karsilama={karsilama} />
    </PanelSayfasi>
  );
}
