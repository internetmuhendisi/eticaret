// Sahip panelinin giriş sayfası (kart 0398). Girişli kişiyi ara katman panele yönlendirir. Şifremi unuttum yoktur.
import type { Metadata } from "next";
import { guvenliDonus } from "../../../cekirdek/yonetim-paneli/adresler";
import { GirisFormu } from "../../../cekirdek/yonetim-paneli/giris-formu";
import { donusParametresi, sahipAdresleri, sahipGirisYollari } from "../../adresler";
import { metin } from "../../metin";

export const metadata: Metadata = { title: metin("sahip.giris.baslik") };

export default async function GirisSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const donus = (await searchParams)[donusParametresi];
  return (
    <main>
      <h1>{metin("sahip.giris.baslik")}</h1>
      <p>{metin("sahip.giris.aciklama")}</p>
      <GirisFormu
        donus={guvenliDonus(typeof donus === "string" ? donus : null, sahipAdresleri)}
        yollar={sahipGirisYollari}
      />
    </main>
  );
}
