// Sahip panelinin kök düzeni (kart 0398, karar 0236). Mağaza teması ve mağaza adı yoktur: panel ortak kütüphanenin
// başlangıç değerleriyle çizilir. Bütün sayfalar istekte hazırlanır (oturuma bağlıdır) ve arama motorlarına kapalıdır.
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { temaDegerleriCss } from "../../bilesenler/tasarim-degerleri/css";
import { varsayilanTemaDegerleri } from "../../bilesenler/tasarim-degerleri/degerler";
import { MetinSaglayici } from "../../cekirdek/metinler/istemci-metni";
import { metin, sahipDili } from "../metin";
import "../stil.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: metin("sahip.ad"), template: `%s | ${metin("sahip.ad")}` },
  robots: { index: false, follow: false },
};

export default function KokDuzen({ children }: { children: ReactNode }) {
  return (
    <html lang={sahipDili}>
      <head>
        <style>{temaDegerleriCss(varsayilanTemaDegerleri, { koyuTema: true })}</style>
      </head>
      <body>
        <MetinSaglayici dil={sahipDili}>{children}</MetinSaglayici>
      </body>
    </html>
  );
}
