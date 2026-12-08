// Sahip panelinin kök düzeni (kart 0398, karar 0236). Mağaza teması ve mağaza adı yoktur: panel ortak kütüphanenin
// başlangıç değerleriyle çizilir. Bütün sayfalar istekte hazırlanır (oturuma bağlıdır) ve arama motorlarına kapalıdır.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { temaDegerleriCss } from "../../bilesenler/tasarim-degerleri/css";
import { varsayilanTemaDegerleri } from "../../bilesenler/tasarim-degerleri/degerler";
import { hataIzlemeBilgisi } from "../../cekirdek/izleme/hata-izleme-baglantisi";
import { HataIzlemeBaglantisi } from "../../cekirdek/izleme/istemci-hata-izleme";
import { MetinSaglayici } from "../../cekirdek/metinler/istemci-metni";
import { SahipPanelSozlugu } from "../../cekirdek/metinler/sahip-sozlugu";
import { sahipPaneliAdi } from "../ad";
import { metin, sahipDili } from "../metin";
import "../stil.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: metin("sahip.ad"), template: `%s | ${metin("sahip.ad")}` },
  robots: { index: false, follow: false },
};

export default function KokDuzen({ children }: { children: ReactNode }) {
  // Tarayıcıdaki hatalar da hata izleme aracına gider (sunucuda adres verilmişse).
  const hataIzleme = hataIzlemeBilgisi(() => sahipPaneliAdi);
  return (
    <html lang={sahipDili}>
      <head>
        <style>{temaDegerleriCss(varsayilanTemaDegerleri, { koyuTema: true })}</style>
      </head>
      <body>
        {hataIzleme === undefined ? null : <HataIzlemeBaglantisi bilgi={hataIzleme} />}
        <MetinSaglayici dil={sahipDili}>
          <SahipPanelSozlugu>{children}</SahipPanelSozlugu>
        </MetinSaglayici>
      </body>
    </html>
  );
}
