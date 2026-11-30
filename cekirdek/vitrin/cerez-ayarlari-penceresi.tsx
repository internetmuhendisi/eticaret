"use client";
// Çerez bandının ayarlar penceresi (kart 0370, karar 0219): zorunlu grup kilitli açıktır; ölçüm ve pazarlama grubu
// yalnız o gruptan bir araç varken sorulur. "Seçimi kaydet" ve "Hepsini kabul et". Bant onu ilk açılışta yükler
// (cerez-bandi-icerigi.tsx): bandı olan sayfanın koduna yalnız pencere açılınca girer.
import type { ReactNode } from "react";
import { Anahtar } from "../../bilesenler/parcalar/anahtar";
import { Dugme } from "../../bilesenler/parcalar/dugme";
import {
  Pencere,
  PencereAciklamasi,
  PencereAlti,
  PencereBasligi,
  PencereIcerigi,
  PencereUstu,
} from "../../bilesenler/parcalar/pencere";
import { cerezTercihi } from "../kayitlar/cerez-tercihi";
import type { SecimliCerezGrubu } from "../kayitlar/cerezler";
import { doldur } from "../metinler/doldur";
import type { CerezBandiMetinleri } from "./cerez-metinleri";
import type { CerezSecimi } from "./cerez-tercihi";

export function CerezAyarlariPenceresi({
  acik,
  acikDegisti,
  metinler,
  gruplar,
  taslak,
  taslakDegisti,
  politika,
  kaydet,
  hepsiniKabulEt,
  kapaninca,
}: {
  acik: boolean;
  acikDegisti: (acik: boolean) => void;
  metinler: CerezBandiMetinleri;
  gruplar: { grup: SecimliCerezGrubu; ad: string; aciklama: string }[];
  taslak: CerezSecimi;
  taslakDegisti: (taslak: CerezSecimi) => void;
  politika: ReactNode;
  kaydet: () => void;
  hepsiniKabulEt: () => void;
  kapaninca: (olay: Event) => void;
}) {
  const metin = (ad: keyof CerezBandiMetinleri) => metinler[ad];
  return (
    <Pencere open={acik} onOpenChange={acikDegisti}>
      <PencereIcerigi kapatEtiketi={metin("kapat")} onCloseAutoFocus={kapaninca}>
        <PencereUstu>
          <PencereBasligi>{metin("ayarlarBasligi")}</PencereBasligi>
          <PencereAciklamasi>
            {doldur(metin("ayarlarAciklamasi"), {
              ay: String(Math.round(cerezTercihi.saniye / (30 * 24 * 60 * 60))),
            })}{" "}
            {politika}
          </PencereAciklamasi>
        </PencereUstu>
        <ul className="flex flex-col divide-y divide-kenar">
          <li className="flex items-center justify-between gap-4 py-3">
            <span className="flex flex-col gap-1">
              <span className="font-kalin">{metin("zorunlu")}</span>
              <span className="text-kucuk text-soluk-yazi">{metin("zorunluAciklamasi")}</span>
            </span>
            <Anahtar
              etiket={metin("zorunlu")}
              acikYazisi={metin("acik")}
              kapaliYazisi={metin("kapali")}
              checked
              disabled
            />
          </li>
          {gruplar.map(({ grup, ad, aciklama }) => (
            <li key={grup} className="flex items-center justify-between gap-4 py-3">
              <span className="flex flex-col gap-1">
                <span className="font-kalin">{ad}</span>
                <span className="text-kucuk text-soluk-yazi">{aciklama}</span>
              </span>
              <Anahtar
                etiket={ad}
                acikYazisi={metin("acik")}
                kapaliYazisi={metin("kapali")}
                checked={taslak[grup]}
                onCheckedChange={(deger) => taslakDegisti({ ...taslak, [grup]: deger })}
              />
            </li>
          ))}
        </ul>
        <PencereAlti>
          <Dugme tur="cerceveli" onClick={kaydet}>
            {metin("kaydet")}
          </Dugme>
          <Dugme tur="cerceveli" onClick={hepsiniKabulEt}>
            {metin("hepsi")}
          </Dugme>
        </PencereAlti>
      </PencereIcerigi>
    </Pencere>
  );
}
