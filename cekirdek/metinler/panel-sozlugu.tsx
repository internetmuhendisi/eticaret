"use client";
// Mağaza panelinin ve bileşen kataloğunun panel sözlüğü (kart 0413): bütün metin dosyası. Yalnız panelin dış düzeni
// (app/yonetim/layout.tsx) ve kataloğun düzeni çizer; vitrinin ve sahip panelinin tarayıcı koduna girmez
// (vitrin-metinleri.test.ts, sahip-metinleri.test.ts).
import type { ReactNode } from "react";
import { sozlukler } from "./metin";
import { PanelSozluguSaglayici } from "./panel-metni";

export function TamPanelSozlugu({ children }: { children: ReactNode }) {
  return <PanelSozluguSaglayici sozlukler={sozlukler}>{children}</PanelSozluguSaglayici>;
}
