// Destek şeridi (kart 0461, karar 0261; taslak "Destek paneldeyken"): destek oturumu açıkken panelin her sayfasının
// başında. Ne zamandan beri içeride olduğunu söyler; Destek erişimi sayfasını görebilene oraya bağlantı verir. Sunucuda
// çizilir.
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import { doldur } from "../../metinler/doldur";
import { metin } from "../../metinler/site-metni";
import { destekErisimiAdresi } from "../adresler";

export function DestekSeridi({ baslangic, baglanti }: { baslangic: string; baglanti: boolean }) {
  return (
    <Uyari
      tur="uyari"
      baslik={metin("yonetim.destekErisimi.serit.baslik")}
      className="mx-4 mt-4 tablet:mx-6"
    >
      <p>{doldur(metin("yonetim.destekErisimi.serit.metin"), { zaman: baslangic })}</p>
      {baglanti ? (
        <Baglanti href={destekErisimiAdresi}>{metin("yonetim.destekErisimi.baslik")}</Baglanti>
      ) : null}
    </Uyari>
  );
}
