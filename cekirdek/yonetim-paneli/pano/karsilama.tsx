"use client";
// Panelin karşılaması (kart 0459, karar 0261, 0262; taslak: planlar/tasarim-yonu/teslim.html "İlk giriş"). Panonun en
// üstünde tek kart: maddeler ve eylemler sunucuda yöneticinin izniyle kurulur (`karsilamaVerisi`). Kendiliğinden
// gösterildiğinde (`ilkKez`) ilk çizimden sonra "görüldü" bildirilir: hesap başına bir kez görünür. Yardım menüsünden
// açılınca (`?karsilama=ac`) bir şey yazılmaz; kapatınca adres temizlenir. Kapatınca odak panonun içeriğine geçer.
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { PanelIkonAdi } from "../../../bilesenler/ikonlar/panel-sozlugu";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { useCizimdenSonraOdak } from "../../../bilesenler/parcalar/cizimden-sonra-odak";
import { IkonDugmesi } from "../../../bilesenler/parcalar/dugme";
import { Kart } from "../../../bilesenler/parcalar/kart";
import { usePanelMetni } from "../../metinler/panel-metni";
import { PanelIkon } from "../panel-ikon";
import { panelIstegi } from "../panel-istegi";
import { karsilamaParametresi, panoIcerigiKimligi } from "./karsilama-tanim";

export type KarsilamaMaddesi = { ikon: PanelIkonAdi; baslik: string; metin: string };
export type KarsilamaEylemi = { metin: string; adres: string; asil: boolean };
export type KarsilamaVerisi = {
  ilkKez: boolean;
  maddeler: readonly KarsilamaMaddesi[];
  eylemler: readonly KarsilamaEylemi[];
};

export function Karsilama({ veri }: { veri: KarsilamaVerisi }) {
  const metin = usePanelMetni();
  const baslikKimligi = useId();
  const [acik, setAcik] = useState(true);
  const router = useRouter();
  const yol = usePathname();
  const sorgu = useSearchParams();
  const odakla = useCizimdenSonraOdak();
  const bildirildi = useRef(false);
  useEffect(() => {
    if (!veri.ilkKez || bildirildi.current) return;
    bildirildi.current = true;
    // Sonuç beklenmez: yazılamazsa karşılama bir sonraki girişte yine görünür.
    void panelIstegi("karsilama-goruldu", {});
  }, [veri.ilkKez]);
  if (!acik) return null;
  const kapat = () => {
    setAcik(false);
    if (sorgu.has(karsilamaParametresi)) router.replace(yol, { scroll: false });
    odakla(() => document.getElementById(panoIcerigiKimligi));
  };
  return (
    <Kart role="region" aria-labelledby={baslikKimligi} className="relative gap-3">
      <h2 id={baslikKimligi} className="mr-11 font-baslik text-baslik-3 font-baslik-kalinligi">
        {metin("yonetim.karsilama.baslik")}
      </h2>
      <p className="text-soluk-yazi">{metin("yonetim.karsilama.giris")}</p>
      <ul className="grid grid-cols-1 gap-x-6 gap-y-3 tablet:grid-cols-2">
        {veri.maddeler.map((madde) => (
          <li key={madde.baslik} className="flex items-start gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-kenar bg-yuzey">
              <PanelIkon ad={madde.ikon} className="size-4" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="font-kalin">{madde.baslik}</span>
              <span className="text-kucuk text-soluk-yazi">{madde.metin}</span>
            </span>
          </li>
        ))}
      </ul>
      {veri.eylemler.length === 0 ? null : (
        <div className="flex flex-wrap gap-2">
          {veri.eylemler.map((eylem) => (
            <Baglanti
              key={eylem.adres}
              href={eylem.adres}
              gorunum={eylem.asil ? "birincil" : "cerceveli"}
            >
              {eylem.metin}
            </Baglanti>
          ))}
        </div>
      )}
      {/* Kapat düğmesi sağ üst köşededir, sırada en sondadır: ekran okuyucu önce başlığı ve maddeleri okur. */}
      <IkonDugmesi
        ikon="kapat"
        etiket={metin("yonetim.karsilama.kapat")}
        className="absolute top-2 right-2"
        onClick={kapat}
      />
    </Kart>
  );
}
