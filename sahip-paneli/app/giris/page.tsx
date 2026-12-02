// Sahip panelinin giriş sayfası (kart 0398). Girişli kişiyi ara katman panele yönlendirir. Şifremi unuttum yoktur.
import type { Metadata } from "next";
import { SayfaBasligi } from "../../../bilesenler/parcalar/sayfa-basligi";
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
    <main className="flex flex-col gap-4">
      <SayfaBasligi baslik={metin("sahip.ad")} gorunum="panel" />
      <GirisFormu
        donus={guvenliDonus(typeof donus === "string" ? donus : null, sahipAdresleri)}
        yollar={sahipGirisYollari}
      />
    </main>
  );
}
