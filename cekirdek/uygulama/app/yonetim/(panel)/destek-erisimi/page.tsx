// Destek erişimi ekranı (kart 0461, karar 0261). Önce sayfanın izni denetlenir, sonra durum ve girişler servisle
// okunur; tarih, süre ve sayı burada sitenin biçimiyle yazılır. Girişler okunamazsa liste hata hâlini gösterir.
import type { Metadata } from "next";
import { calisanSite } from "../../../../../ayar-semasi/calisan-site";
import { hatayiKaydet } from "../../../../../izleme/hata-katmani";
import { sureYazisi } from "../../../../../metinler/bicimleyici";
import { bicim, metin } from "../../../../../metinler/site-metni";
import { destekDurumu, destekGirisListesi } from "../../../../../moduller/ekip/destek";
import { siteninVeritabani } from "../../../../../veritabani/baglanti";
import { DestekErisimiEkrani } from "../../../../../yonetim-paneli/destek-erisimi/ekran";
import { panelOturumu } from "../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("destek-erisimi");

export default async function DestekErisimiSayfasi() {
  await panelSayfasiniAc("destek-erisimi");
  const { yetkili } = await panelOturumu();
  const vt = siteninVeritabani();
  const b = bicim();
  const [durum, girisler] = await Promise.all([
    destekDurumu(vt, calisanSite()),
    destekGirisListesi(vt).catch((hata: unknown) => {
      hatayiKaydet(hata, { ekran: "destek-erisimi" });
      return null;
    }),
  ]);
  return (
    <PanelSayfasi kod="destek-erisimi">
      <DestekErisimiEkrani
        acik={durum.acik}
        oturumAcik={durum.oturumAcik}
        izinli={yetkili("ekip.destek-erisimi")}
        girisler={
          girisler === null
            ? null
            : girisler.map((g) => ({
                kimlik: g.kimlik,
                zaman: b.tarihSaat(g.giris),
                sure: sureYazisi(g.bitis.getTime() - g.giris.getTime(), calisanSite().ayarlar),
                neden: g.neden,
                acik: g.acik,
                degisiklik:
                  g.degisiklik === 0
                    ? metin("yonetim.destekErisimi.degisiklikYok")
                    : b.sayi(g.degisiklik),
              }))
        }
      />
    </PanelSayfasi>
  );
}
