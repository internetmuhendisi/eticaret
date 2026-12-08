"use client";
// Panelin Yardım menüsü (kart 0459, karar 0262): üst şeritte (masaüstü) ve üst çubukta (telefon, tablet) zilin
// yanında. Bugün tek öğesi karşılamayı yeniden açmaktır; ekran ekran yardım içeriği sonra bu menüye eklenir.
// Sahip panelinde yoktur (çerçevenin `yardim`'ı).
import Link from "next/link";
import {
  AcilirMenu,
  AcilirMenuIcerigi,
  AcilirMenuOgesi,
  AcilirMenuTetikleyici,
} from "../../bilesenler/parcalar/acilir-menu";
import { IkonDugmesi } from "../../bilesenler/parcalar/dugme";
import { usePanelMetni } from "../metinler/panel-metni";
import { panelIkonu } from "./panel-ikon";

export type YardimMenusuVerisi = { karsilamaAdresi: string };

export function YardimMenusu({ veri }: { veri: YardimMenusuVerisi }) {
  const metin = usePanelMetni();
  return (
    <AcilirMenu>
      <AcilirMenuTetikleyici asChild>
        <IkonDugmesi ikon={panelIkonu("yardim")} etiket={metin("yonetim.yardim.menu")} />
      </AcilirMenuTetikleyici>
      <AcilirMenuIcerigi align="end">
        <AcilirMenuOgesi asChild>
          <Link href={veri.karsilamaAdresi}>{metin("yonetim.yardim.karsilama")}</Link>
        </AcilirMenuOgesi>
      </AcilirMenuIcerigi>
    </AcilirMenu>
  );
}
