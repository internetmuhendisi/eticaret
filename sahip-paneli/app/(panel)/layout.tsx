// Girişli sahip paneli sayfalarının çerçevesi (kart 0398). Asıl kontrol ara katmandadır (proxy.ts); bu ikinci
// katmandır, anahtarı değiştirmeden sorar. Çerçeve mağaza panelininkidir: sahip panelinde vitrin bağlantısı, arama ve
// bildirim zili yoktur, çıkış kendi ucundadır. Siteler kart 0401'de, Sürümler 0402'de, Uyarılar 0400'de, Olaylar 0441'de, Denetim 0425'te, Hesabım 0408'dedir.
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { altyapiAdi } from "../../../cekirdek/kayitlar/altyapi";
import { PanelCercevesi } from "../../../cekirdek/yonetim-paneli/panel-cercevesi";
import {
  denetimAdresi,
  girisAdresi,
  hesabimAdresi,
  olaylarAdresi,
  panelAdresi,
  sahipCikisYolu,
  surumlerAdresi,
  uyarilarAdresi,
} from "../../adresler";
import { metin } from "../../metin";
import { sayfadakiOturum } from "../../oturum";

export default async function PanelDuzeni({ children }: { children: ReactNode }) {
  const oturum = await sayfadakiOturum();
  if (oturum === null) redirect(girisAdresi);
  return (
    <PanelCercevesi
      magaza={{ ad: metin("sahip.ad"), isaret: altyapiAdi.slice(0, 1) }}
      eposta={oturum.eposta}
      gruplar={[
        {
          kod: "",
          ad: null,
          sayfalar: [
            {
              kod: "siteler",
              adres: panelAdresi,
              ad: metin("sahip.siteler.baslik"),
              ikon: "magaza",
            },
            {
              kod: "surumler",
              adres: surumlerAdresi,
              ad: metin("sahip.surumler.baslik"),
              ikon: "paket",
            },
            {
              kod: "uyarilar",
              adres: uyarilarAdresi,
              ad: metin("sahip.bekci.baslik"),
              ikon: "guvenlik",
            },
            {
              kod: "olaylar",
              adres: olaylarAdresi,
              ad: metin("sahip.olay.baslik"),
              ikon: "uyari",
            },
            {
              kod: "denetim",
              adres: denetimAdresi,
              ad: metin("sahip.denetim.baslik"),
              ikon: "arama",
            },
            {
              kod: "hesabim",
              adres: hesabimAdresi,
              ad: metin("sahip.hesabim.baslik"),
              ikon: "hesap",
            },
          ],
        },
      ]}
      altyapiAdi={altyapiAdi}
      aramaTurleri={[]}
      bildirimler={null}
      cikis={sahipCikisYolu}
      vitrineGit={false}
    >
      {children}
    </PanelCercevesi>
  );
}
