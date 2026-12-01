"use client";
// Trendyol siparişinin paneldeki düğmeleri (kart 0390, karar 0235): komut çubuğunda "Hazırlamaya al", "Stok yetmedi"
// uyarısında "Stoğu düzeltip hazırla" ve "Trendyol'a tedarik edilemedi bildir" (onay penceresiyle; Trendyol kartında da).
// Uçlara gider (Trendyol'a istek göndermez), sonra sayfa yenilenir; sonuç bildirimle söylenir.
import { useState } from "react";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import { OnayPenceresi } from "../../../../bilesenler/parcalar/onay-penceresi";
import type { MetinAnahtari } from "../../../metinler/metin";
import { usePanelMetni } from "../../../metinler/panel-metni";
import { EylemDugmesi } from "../../../yonetim-paneli/eylem-dugmesi";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import type { PanelHatasi } from "../../../yonetim-paneli/panel-istegi";
import { trendyolUclari } from "./tanimlar";

const hataMetni = (hata: PanelHatasi): MetinAnahtari => {
  const kod = hata.ayrinti.find((sorun) => sorun.kod !== "")?.kod;
  if (kod === "stok-yetmiyor") return "yonetim.trendyol.siparisIslemi.hata.stokYetmiyor";
  if (kod === "stok-yetmedi") return "yonetim.trendyol.siparisIslemi.hata.stokYetmedi";
  if (hata.kod === "cakisma" || kod === "gecis-yok")
    return "yonetim.trendyol.siparisIslemi.hata.durumDegisti";
  return "yonetim.trendyol.siparisIslemi.hata.genel";
};

const useSiparisIslemi = () => {
  const islem = usePanelIslemi(hataMetni);
  const [suruyor, setSuruyor] = useState(false);
  const yap = async (uc: string, numara: string, basari: MetinAnahtari) => {
    if (suruyor) return;
    setSuruyor(true);
    try {
      await islem(uc, { numara }, basari);
    } finally {
      setSuruyor(false);
    }
  };
  return { yap, suruyor };
};

export function HazirlaDugmesi({ numara }: { numara: string }) {
  const { yap, suruyor } = useSiparisIslemi();
  return (
    <EylemDugmesi
      eylem="hazirlamaya-al"
      asil
      aria-disabled={suruyor}
      onClick={() =>
        yap(trendyolUclari.siparisHazirla, numara, "yonetim.trendyol.siparisIslemi.hazirlandi")
      }
    />
  );
}

export function StokTamamlaDugmesi({ numara }: { numara: string }) {
  const metin = usePanelMetni();
  const { yap, suruyor } = useSiparisIslemi();
  return (
    <Dugme
      tur="sade"
      aria-disabled={suruyor}
      onClick={() =>
        yap(trendyolUclari.stokTamamla, numara, "yonetim.trendyol.siparisIslemi.stokTamamlandi")
      }
    >
      {metin("yonetim.trendyol.siparisIslemi.stokTamamla")}
    </Dugme>
  );
}

export function TedarikEdilemediDugmesi({
  numara,
  birincil = false,
}: {
  numara: string;
  birincil?: boolean;
}) {
  const metin = usePanelMetni();
  const { yap } = useSiparisIslemi();
  const [acik, setAcik] = useState(false);
  return (
    <>
      <Dugme tur={birincil ? "birincil" : "sade"} className="w-fit" onClick={() => setAcik(true)}>
        {metin("yonetim.trendyol.siparisIslemi.tedarikEdilemedi")}
      </Dugme>
      <OnayPenceresi
        acik={acik}
        acikDegisince={setAcik}
        tur="tehlike"
        baslik={metin("yonetim.trendyol.siparisIslemi.onay.baslik")}
        aciklama={metin("yonetim.trendyol.siparisIslemi.onay.metin")}
        onayEtiketi={metin("yonetim.trendyol.siparisIslemi.onay.dugme")}
        vazgecEtiketi={metin("ortak.islem.vazgec")}
        onayla={() =>
          yap(
            trendyolUclari.tedarikEdilemedi,
            numara,
            "yonetim.trendyol.siparisIslemi.tedarikBildirildi",
          )
        }
      />
    </>
  );
}

// "Stok yetmedi" uyarısının düğmeleri ve ne yaptıklarının açıklaması (taslak).
export function StokYetmediEylemleri({ numara, tedarik }: { numara: string; tedarik: boolean }) {
  const metin = usePanelMetni();
  return (
    <span className="flex flex-col gap-2">
      <span className="flex flex-wrap gap-2">
        {tedarik ? <TedarikEdilemediDugmesi numara={numara} birincil /> : null}
        <StokTamamlaDugmesi numara={numara} />
      </span>
      <span className="text-kucuk">
        {metin("yonetim.trendyol.siparisIslemi.stokYetmediAciklama")}
      </span>
    </span>
  );
}
