"use client";
// Sahip panelinin panel sözlüğü (kart 0413): yalnız sahip panelinin tarayıcı kodunun kullandığı metinler. Dosyayı
// `pnpm vitrin-metinleri` üretir (sahip-metinleri-uret.ts); sahip panelinin kök düzeni çizer.
import type { ReactNode } from "react";
import { PanelSozluguSaglayici } from "./panel-metni";
import sahipMetinleri from "./sahip-metinleri.json" with { type: "json" };

export function SahipPanelSozlugu({ children }: { children: ReactNode }) {
  return <PanelSozluguSaglayici sozlukler={sahipMetinleri}>{children}</PanelSozluguSaglayici>;
}
