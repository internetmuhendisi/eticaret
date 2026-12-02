// İki aşamalı girişin kod ekranı (kart 0398). Şifreden geçmemiş kişi girişe, kurulumu bitmemiş kişi kuruluma döner.
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { guvenliDonus } from "../../../../cekirdek/yonetim-paneli/adresler";
import { KodGirisi } from "../../../../cekirdek/yonetim-paneli/kod-girisi";
import {
  donusParametresi,
  girisAdresi,
  kurulumAdresi,
  sahipAdresleri,
  sahipGirisYollari,
} from "../../../adresler";
import { metin } from "../../../metin";
import { sayfadakiGirisAdimi } from "../../../oturum";

export const metadata: Metadata = { title: metin("yonetim.kod.baslik") };

export default async function KodSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const adim = await sayfadakiGirisAdimi();
  if (adim === null) redirect(girisAdresi);
  if (adim.durum === "kurulum") redirect(kurulumAdresi);
  const donus = (await searchParams)[donusParametresi];
  return (
    <main>
      <h1>{metin("yonetim.kod.baslik")}</h1>
      <p>{metin("yonetim.kod.aciklama")}</p>
      <KodGirisi
        donus={guvenliDonus(typeof donus === "string" ? donus : null, sahipAdresleri)}
        yollar={sahipGirisYollari}
      />
      <p>
        <Link href={girisAdresi}>{metin("yonetim.kod.girisDon")}</Link>
      </p>
    </main>
  );
}
