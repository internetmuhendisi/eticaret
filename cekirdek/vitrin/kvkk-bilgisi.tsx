// KVKK aydınlatma bilgisi (kart 0063, karar 0215): kayıtta ve ödemede hesap açarken onay kutusu değil, metnin
// bağlantısıyla bilgi satırıdır. Kayıt satırı yine yazılır (bilgilendirildi, metnin sürümüyle; musteri-onaylari.ts).
import { Baglanti } from "../../bilesenler/parcalar/baglanti";
import { useMetin } from "../metinler/istemci-metni";
import { vitrinAdresleri } from "./adresler";

export function KvkkBilgisi() {
  const metin = useMetin();
  const [once = "", sonra = ""] = metin("vitrin.kayit.kvkkBilgisi").split("{baglanti}");
  return (
    <p className="text-kucuk text-soluk-yazi">
      {once}
      <Baglanti href={vitrinAdresleri.kvkkAydinlatma} target="_blank">
        {metin("vitrin.kayit.kvkkBilgisiBaglanti")}
        <span className="sr-only"> {metin("vitrin.kayit.yeniSekme")}</span>
      </Baglanti>
      {sonra}
    </p>
  );
}
