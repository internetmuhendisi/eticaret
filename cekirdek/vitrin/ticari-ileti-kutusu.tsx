"use client";
// Ticari ileti izninin kutusu (kart 0371, karar 0220; taslak: planlar/tasarim-yonu/yasal.html, kayıt, ödeme ve
// Hesabım): metni tektir (vitrin.onay.pazarlama, kart 0112), altında izin metninin vitrindeki sayfasına bağlantı
// (yeni sekmede). Kayıt, ödeme ve Hesabım aynı kutuyu kullanır; izin metnin geçerli sürümüyle kaydedilir.
import type { ComponentProps } from "react";
import { Baglanti } from "../../bilesenler/parcalar/baglanti";
import { OnayKutusu } from "../../bilesenler/parcalar/onay-kutusu";
import { doldur } from "../metinler/doldur";
import { useMetin } from "../metinler/istemci-metni";
import { yasalAdresi } from "./adresler";

export function TicariIletiKutusu({
  istegeBagli = false,
  ...ozellikler
}: Omit<ComponentProps<typeof OnayKutusu>, "etiket" | "ek"> & {
  // Formda "(İsteğe bağlı)" yazılır (kayıt, ödeme); Hesabım'da yazılmaz.
  istegeBagli?: boolean;
}) {
  const metin = useMetin();
  return (
    <OnayKutusu
      {...ozellikler}
      etiket={
        istegeBagli
          ? doldur(metin("vitrin.kayit.pazarlamaIzni"), { onay: metin("vitrin.onay.pazarlama") })
          : metin("vitrin.onay.pazarlama")
      }
      ek={
        <Baglanti href={yasalAdresi("ticari-ileti")} target="_blank" className="self-start">
          {metin("vitrin.onay.pazarlamaBaglanti")}
        </Baglanti>
      }
    />
  );
}
