"use client";
// Destek erişimi ekranı (kart 0461, karar 0261; taslak planlar/tasarim-yonu/teslim.html, "Destek erişimi"). Anahtar
// hemen kaydeder: açmak doğrudan, kapatmak onay penceresiyle (açık destek oturumu da kapanır). Altında destek girişleri:
// ne zaman, ne kadar sürdü, neden, kaç değişiklik. Satırlar sunucuda sitenin biçimiyle yazılır.
import { useState } from "react";
import { Anahtar } from "../../../bilesenler/parcalar/anahtar";
import { Kart } from "../../../bilesenler/parcalar/kart";
import { OnayPenceresi } from "../../../bilesenler/parcalar/onay-penceresi";
import {
  Tablo,
  TabloBasHucresi,
  TabloBasligi,
  TabloGovdesi,
  TabloHucresi,
  TabloSatiri,
  TabloUstu,
} from "../../../bilesenler/parcalar/tablo";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import { usePanelIslemi } from "../panel-islemi";
import type { PanelHatasi } from "../panel-istegi";

export type DestekGirisYazisi = {
  kimlik: string;
  zaman: string;
  sure: string;
  neden: string;
  degisiklik: string;
  acik: boolean;
};

const hataMetni = (hata: PanelHatasi): MetinAnahtari =>
  hata.kod === "yetki" ? "yonetim.destekErisimi.hata.yetki" : "yonetim.destekErisimi.hata.genel";

export function DestekErisimiEkrani({
  acik,
  oturumAcik,
  girisler,
  izinli,
}: {
  acik: boolean;
  oturumAcik: boolean;
  girisler: DestekGirisYazisi[] | null;
  izinli: boolean;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(hataMetni);
  const [onay, setOnay] = useState(false);
  const [suruyor, setSuruyor] = useState(false);

  const degistir = async (yeni: boolean) => {
    setSuruyor(true);
    try {
      await islem(
        "destek-erisimi",
        { acik: yeni },
        yeni ? "yonetim.destekErisimi.acildi" : "yonetim.destekErisimi.kapatildi",
      );
    } finally {
      setSuruyor(false);
    }
  };

  return (
    <div className="flex max-w-metin flex-col gap-6">
      <Kart role="region" aria-labelledby="destek-erisimi" className="gap-4 p-4 tablet:p-6">
        <div className="flex flex-col gap-4 tablet:flex-row tablet:items-start tablet:justify-between">
          <div className="flex flex-col gap-1">
            <h2 id="destek-erisimi" className="font-baslik text-baslik-4 font-baslik-kalinligi">
              {metin("yonetim.destekErisimi.baslik")}
            </h2>
            <p className="text-kucuk text-soluk-yazi">
              {metin(
                acik
                  ? "yonetim.destekErisimi.acikAciklama"
                  : "yonetim.destekErisimi.kapaliAciklama",
              )}
            </p>
          </div>
          <Anahtar
            etiket={metin("yonetim.destekErisimi.baslik")}
            acikYazisi={metin("yonetim.destekErisimi.acik")}
            kapaliYazisi={metin("yonetim.destekErisimi.kapali")}
            checked={acik}
            disabled={!izinli || suruyor}
            onCheckedChange={(yeni) => (yeni ? degistir(true) : setOnay(true))}
          />
        </div>
        {oturumAcik ? <Uyari tur="uyari">{metin("yonetim.destekErisimi.oturumAcik")}</Uyari> : null}
        <Uyari tur="bilgi">{metin("yonetim.destekErisimi.sunucuIsleri")}</Uyari>
      </Kart>

      <Kart role="region" aria-labelledby="destek-girisleri" className="gap-4 p-4 tablet:p-6">
        <h2 id="destek-girisleri" className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {metin("yonetim.destekErisimi.girisler")}
        </h2>
        {girisler === null ? (
          <Uyari tur="tehlike">{metin("yonetim.destekErisimi.okunamadi")}</Uyari>
        ) : girisler.length === 0 ? (
          <p className="text-soluk-yazi">{metin("yonetim.destekErisimi.girisYok")}</p>
        ) : (
          // Telefonda tablo kendi kabında kayar; içinde odaklanacak öğe yok, kap klavyeyle odak alır (WCAG 2.1.1).
          <section
            className="relative min-w-0 overflow-x-auto"
            aria-label={metin("yonetim.destekErisimi.girisler")}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: kaydırılan bölge odak almalıdır (WCAG 2.1.1).
            tabIndex={0}
          >
            <Tablo className="w-max min-w-full text-kucuk">
              <TabloBasligi className="sr-only">
                {metin("yonetim.destekErisimi.girisler")}
              </TabloBasligi>
              <TabloUstu>
                <TabloSatiri>
                  <TabloBasHucresi scope="col" className="pb-2 pr-3 text-left font-kalin">
                    {metin("yonetim.destekErisimi.neZaman")}
                  </TabloBasHucresi>
                  <TabloBasHucresi scope="col" className="pb-2 pr-3 text-left font-kalin">
                    {metin("yonetim.destekErisimi.sure")}
                  </TabloBasHucresi>
                  <TabloBasHucresi scope="col" className="pb-2 pr-3 text-left font-kalin">
                    {metin("yonetim.destekErisimi.neden")}
                  </TabloBasHucresi>
                  <TabloBasHucresi scope="col" className="pb-2 pr-3 text-left font-kalin">
                    {metin("yonetim.destekErisimi.degisiklik")}
                  </TabloBasHucresi>
                </TabloSatiri>
              </TabloUstu>
              <TabloGovdesi>
                {girisler.map((g) => (
                  <TabloSatiri key={g.kimlik}>
                    <TabloHucresi className="py-2 pr-3 whitespace-nowrap">{g.zaman}</TabloHucresi>
                    <TabloHucresi className="py-2 pr-3 whitespace-nowrap">
                      {g.acik ? metin("yonetim.destekErisimi.suruyor") : g.sure}
                    </TabloHucresi>
                    <TabloHucresi className="py-2 pr-3">{g.neden}</TabloHucresi>
                    <TabloHucresi className="py-2">{g.degisiklik}</TabloHucresi>
                  </TabloSatiri>
                ))}
              </TabloGovdesi>
            </Tablo>
          </section>
        )}
      </Kart>

      <OnayPenceresi
        acik={onay}
        acikDegisince={setOnay}
        baslik={metin("yonetim.destekErisimi.kapatSoru")}
        aciklama={metin("yonetim.destekErisimi.kapatAciklama")}
        onayEtiketi={metin("yonetim.destekErisimi.kapat")}
        vazgecEtiketi={metin("yonetim.destekErisimi.vazgec")}
        onayla={() => degistir(false)}
      />
    </div>
  );
}
