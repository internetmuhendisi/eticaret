"use client";

// Sepetin hesaplanamadığı hâl (kart 0365, karar 0214): sepet sayfası ve sepet penceresi aynı parçayı kullanır.
// Vergi bölgesi bulunamadıysa (birden çok ülkeye satan mağazada mağaza adresi yok) tutar teslimat adresine göre
// hesaplanır: müşteriye bu söylenir ve ödeme adımına geçebilir (pencerede alt çubuktaki bağlantıyla). Öteki hatada genel uyarı yazar.
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import { useMetin } from "../../metinler/istemci-metni";
import { vitrinAdresleri } from "../adresler";
import { type SepetHataNedeni, useSepetAyarlari } from "./durum";

// odemeBaglantisi: sepet penceresinin alt çubuğunda pencereyi kapatan "Ödemeye geç" zaten vardır, pencere ikinciyi
// çizmez.
export function SepetHatasi({
  neden,
  odemeBaglantisi = true,
}: {
  neden: SepetHataNedeni;
  odemeBaglantisi?: boolean;
}) {
  const metin = useMetin();
  // Satışa açılmamış mağazada ödeme bağlantısı yoktur (kart 0373).
  const { siparisAlinir } = useSepetAyarlari();
  if (neden === "genel") return <Uyari tur="tehlike">{metin("vitrin.sepet.hata")}</Uyari>;
  return (
    <div className="flex flex-col gap-4">
      <Uyari tur="bilgi">{metin("vitrin.sepet.bolgeYok")}</Uyari>
      {odemeBaglantisi && siparisAlinir ? (
        <Baglanti href={vitrinAdresleri.odeme} gorunum="birincil" className="self-start">
          {metin("vitrin.sepet.odemeyeGec")}
        </Baglanti>
      ) : null}
    </div>
  );
}
