"use client";
// Kod ekranının formu (kart 0028): kod doğruysa oturum açılmıştır, panele dönülür.
import { usePanelMetni } from "../metinler/panel-metni";
import { type GirisYollari, yoneticiGirisYollari } from "./giris-yollari";
import { KodFormu } from "./kod-formu";

export function KodGirisi({
  donus,
  yollar = yoneticiGirisYollari,
}: {
  donus: string;
  yollar?: GirisYollari;
}) {
  const metin = usePanelMetni();
  return (
    <KodFormu
      uc={yollar.kodUcu}
      girisAdresi={yollar.girisAdresi}
      etiket={metin("yonetim.kod.alan")}
      dugme={metin("yonetim.kod.gonder")}
      basarili={() => window.location.assign(donus)}
    />
  );
}
