// Raporlar ekranının ortak parçaları (kart 0317, 0318; taslak: panel-2.html "Raporlar"): üst kısım (rapor sekmeleri,
// dönem seçimi ve karşılaştırılan dönem) ve boş hâl (sonraki adımı başka döneme bağlantı). Sunucuda çizilir.
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { BosHal } from "../../../bilesenler/parcalar/bos-hal";
import { SekmeBaglantilari } from "../../../bilesenler/parcalar/sekme-baglantilari";
import { metin } from "../../metinler/site-metni";
import { panelIkonu } from "../panel-ikon";
import { DonemSecici } from "./donem-secici";
import type { DonemVerisi } from "./veri";

export function RaporUstu({ veri }: { veri: DonemVerisi }) {
  return (
    <>
      <SekmeBaglantilari
        etiket={metin("yonetim.rapor.sekmeler")}
        secili={veri.rapor}
        sekmeler={veri.sekmeler}
      />
      <div className="flex flex-wrap items-center gap-3">
        <DonemSecici
          rapor={veri.rapor}
          dugmeYazisi={veri.dugmeYazisi}
          hazirKod={veri.hazirKod}
          baslangic={veri.ozelBaslangic}
          bitis={veri.ozelBitis}
          karsilastir={veri.karsilastir}
        />
        {veri.oncekiYazisi === null ? null : (
          <span className="text-kucuk text-soluk-yazi">{veri.oncekiYazisi}</span>
        )}
      </div>
    </>
  );
}

export function RaporBos({
  veri,
  baslik,
  aciklama,
}: {
  veri: DonemVerisi;
  baslik: string;
  aciklama: string;
}) {
  return (
    <BosHal ikon={panelIkonu("rapor")} baslik={baslik} aciklama={aciklama}>
      <Baglanti gorunum="cerceveli" href={veri.bosDonemBaglantisi.adres}>
        {veri.bosDonemBaglantisi.yazi}
      </Baglanti>
    </BosHal>
  );
}
