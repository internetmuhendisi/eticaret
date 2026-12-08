"use client";
// Panelin, bileşen kataloğunun ve sahip panelinin tarayıcıdaki metin okuyucusu (kart 0253, karar 0152). Sözlüğü düzen
// verir (kart 0413): mağaza panelinin ve kataloğun düzeni bütün metin dosyasını (`TamPanelSozlugu`,
// panel-sozlugu.tsx), sahip panelinin kök düzeni yalnız sahip panelinin tarayıcı kodunun kullandığı metinleri
// (`SahipPanelSozlugu`, sahip-sozlugu.tsx). Okuyucu bütün dosyayı kendisi içe aktarmaz: içe aktarsaydı sahip panelinin
// tarayıcı koduna da giderdi. Vitrinin tarayıcı koduna girmez (`cekirdek/metinler/testler/vitrin-metinleri.test.ts`).
import { createContext, type ReactNode, useContext } from "react";
import type { Dil } from "./dil";
import { useDil } from "./istemci-metni";
import type { MetinAnahtari } from "./metin";
import { sozluktenOkuyucu } from "./okuyucu";

type PanelSozlukleri = Partial<Record<Dil, unknown>>;

const PanelSozluguBaglami = createContext<PanelSozlukleri | undefined>(undefined);

export function PanelSozluguSaglayici({
  sozlukler,
  children,
}: {
  sozlukler: PanelSozlukleri;
  children: ReactNode;
}) {
  return <PanelSozluguBaglami.Provider value={sozlukler}>{children}</PanelSozluguBaglami.Provider>;
}

// Ekran bileşenlerinin birim testleri düzensiz çizer: test hazırlığı bütün dosyayı buraya koyar
// (cekirdek/testler/vitest-hazirlik.ts). Uygulamada boştur.
let testSozlukleri: PanelSozlukleri | undefined;
export const testPanelSozlukleriniKoy = (sozlukler: PanelSozlukleri) => {
  testSozlukleri = sozlukler;
};

export const usePanelMetni = () => {
  const dil = useDil();
  const sozlukler = useContext(PanelSozluguBaglami) ?? testSozlukleri;
  if (sozlukler === undefined) {
    throw new Error(
      "Panel metni yalnız panel sözlüğünün içinde okunur (düzen: PanelSozluguSaglayici).",
    );
  }
  return sozluktenOkuyucu<MetinAnahtari>(sozlukler[dil], dil);
};
