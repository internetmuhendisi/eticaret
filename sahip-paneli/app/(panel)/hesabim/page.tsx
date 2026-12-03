// Hesabım (kart 0408): altyapı sahibinin e-postası ve şifre değiştirme.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PanelSayfaIskeleti } from "../../../../cekirdek/yonetim-paneli/panel-sayfasi";
import { girisAdresi } from "../../../adresler";
import { HesabimEkrani } from "../../../hesabim-ekrani";
import { metin } from "../../../metin";
import { sayfadakiOturum } from "../../../oturum";

export const metadata: Metadata = { title: metin("sahip.hesabim.baslik") };

export default async function HesabimSayfasi() {
  const oturum = await sayfadakiOturum();
  if (oturum === null) redirect(girisAdresi);
  return (
    <PanelSayfaIskeleti
      yol={[]}
      sayfaYoluEtiketi={metin("ortak.parca.sayfaYolu")}
      sayfaYoluAyraci={metin("ortak.parca.sayfaYoluAyraci")}
      baslik={metin("sahip.hesabim.baslik")}
      aciklama={metin("sahip.hesabim.aciklama")}
    >
      <HesabimEkrani eposta={oturum.eposta} />
    </PanelSayfaIskeleti>
  );
}
