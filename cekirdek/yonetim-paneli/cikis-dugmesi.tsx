"use client";
// Panelden çıkış (kart 0027). Çıkınca sayfa baştan yüklenir: tarayıcıda panel kalmaz. Adı ve ikonu eylem
// kaydından gelir (kart 0141).
import { useState } from "react";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { kapiyaIstek } from "../kapi/istemci";
import { usePanelMetni } from "../metinler/panel-metni";
import { girisAdresi } from "./adresler";
import { EylemDugmesi } from "./eylem-dugmesi";

// Çıkışın ucu ve sonra açılan giriş sayfası; sahip paneli kendininkileri verir (kart 0398).
export type CikisYolu = { uc: string; giris: string };
export const yoneticiCikisYolu: CikisYolu = {
  uc: "/kapi/herkese-acik/yonetici-cikis",
  giris: girisAdresi,
};

export function CikisDugmesi({
  className,
  yol = yoneticiCikisYolu,
}: {
  className?: string;
  yol?: CikisYolu;
}) {
  const metin = usePanelMetni();
  const [hata, setHata] = useState(false);

  const cik = async () => {
    setHata(false);
    try {
      const yanit = await kapiyaIstek(yol.uc, { method: "POST" });
      if (yanit.ok) {
        window.location.assign(yol.giris);
        return;
      }
    } catch {
      // Aşağıdaki uyarı gösterilir.
    }
    setHata(true);
  };

  return (
    <>
      {hata ? <Uyari tur="tehlike">{metin("yonetim.cikis.hata")}</Uyari> : null}
      <EylemDugmesi
        eylem="cikis"
        onClick={cik}
        {...(className === undefined ? {} : { className })}
      />
    </>
  );
}
