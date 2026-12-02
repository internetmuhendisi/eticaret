// İki aşamalı girişin kurulum ekranı (kart 0398). Doğrulama uygulamasında hesabın adı sahip panelinin adıdır.
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SayfaBasligi } from "../../../../bilesenler/parcalar/sayfa-basligi";
import { kurulumuHazirla } from "../../../../cekirdek/moduller/oturum/iki-asamali-giris";
import { guvenliDonus } from "../../../../cekirdek/yonetim-paneli/adresler";
import { Karekod } from "../../../../cekirdek/yonetim-paneli/karekod";
import { KurulumAkisi } from "../../../../cekirdek/yonetim-paneli/kurulum-akisi";
import { stil } from "../../../../cekirdek/yonetim-paneli/stil";
import {
  donusParametresi,
  girisAdresi,
  kodAdresi,
  sahipAdresleri,
  sahipGirisYollari,
} from "../../../adresler";
import { metin } from "../../../metin";
import { sahipVeritabani, sayfadakiGirisAdimi } from "../../../oturum";

export const metadata: Metadata = { title: metin("yonetim.kurulum.baslik") };

export default async function KurulumSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const adim = await sayfadakiGirisAdimi();
  if (adim === null) redirect(girisAdresi);
  if (adim.durum === "kod") redirect(kodAdresi);
  const kurulum = await kurulumuHazirla(sahipVeritabani(), adim.anahtar, adim, metin("sahip.ad"));
  if (kurulum === null) redirect(kodAdresi);
  const donus = (await searchParams)[donusParametresi];
  return (
    <main className="flex flex-col gap-4">
      <SayfaBasligi baslik={metin("yonetim.kurulum.baslik")} gorunum="panel" />
      <p>{metin("sahip.kurulum.aciklama")}</p>
      <KurulumAkisi
        donus={guvenliDonus(typeof donus === "string" ? donus : null, sahipAdresleri)}
        yollar={sahipGirisYollari}
        hazirlik={
          <>
            <p>{metin("yonetim.kurulum.adim1")}</p>
            <p>{metin("yonetim.kurulum.adim2")}</p>
            <Karekod deger={kurulum.adres} etiket={metin("yonetim.kurulum.karekod")} />
            <p>{metin("yonetim.kurulum.metinAnahtar")}</p>
            <p className={stil.metinAnahtar}>{kurulum.gizli}</p>
          </>
        }
      />
    </main>
  );
}
