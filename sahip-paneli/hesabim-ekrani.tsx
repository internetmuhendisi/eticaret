"use client";
// Sahip panelinin Hesabım ekranı (kart 0408): altyapı sahibi şifresini şu anki şifresi ve telefonundaki kodla
// değiştirir. Kurallar sunucudadır (sahip-paneli/hesap.ts); ekran yalnız boş ve kısa alanı göndermeden söyler.
// Başarıda öteki cihazların oturumları kapanır, bu cihazın yeni oturumu uçtan gelir.
import { useState } from "react";
import { GonderDugmesi } from "../bilesenler/form/form";
import { GirisAlani } from "../bilesenler/parcalar/giris-alani";
import { Kart } from "../bilesenler/parcalar/kart";
import { sifreSiniri } from "../cekirdek/kayitlar/oturum";
import { doldur } from "../cekirdek/metinler/doldur";
import type { MetinAnahtari } from "../cekirdek/metinler/metin";
import { usePanelMetni } from "../cekirdek/metinler/panel-metni";
import { PanelAlani, PanelFormu, usePanelFormu } from "../cekirdek/yonetim-paneli/form/panel-formu";
import { kodluAlanHatalari, kodluHataMetni } from "../cekirdek/yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../cekirdek/yonetim-paneli/panel-islemi";
import type { PanelHatasi } from "../cekirdek/yonetim-paneli/panel-istegi";
import { sahipSifreDegistirUcu } from "./adresler";

const alanlar = ["mevcutSifre", "yeniSifre", "kod"] as const;
type Alan = (typeof alanlar)[number];
const bos: Record<Alan, string> = { mevcutSifre: "", yeniSifre: "", kod: "" };

// Alanın sunucudan gelen kodu: servisin kodları ve şemanın kısa ya da uzun şifresi.
const kodMetinleri = {
  "sifre-yanlis": "sahip.hesabim.hata.sifreYanlis",
  "kod-yanlis": "sahip.hesabim.hata.kodYanlis",
} as const satisfies Record<string, MetinAnahtari>;
const ortakMetin = kodluHataMetni(kodMetinleri);
const hataMetni = (hata: PanelHatasi): MetinAnahtari =>
  hata.kod === "istek-siniri" ? "sahip.hesabim.hata.sinir" : ortakMetin(hata);

export function HesabimEkrani({ eposta }: { eposta: string }) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(hataMetni);
  const [deger, setDeger] = useState(bos);
  const degisti = Object.values(deger).some((yazi) => yazi !== "");
  const pf = usePanelFormu({ degisti });
  const siniri = { enKisa: String(sifreSiniri.enKisa), enUzun: String(sifreSiniri.enUzun) };
  const sifreSinirMetni = doldur(metin("sahip.hesabim.hata.sifreSiniri"), siniri);

  const gonder = async () => {
    const yerel: Partial<Record<Alan, string>> = {};
    if (deger.mevcutSifre === "") yerel.mevcutSifre = metin("sahip.hesabim.hata.mevcutGerekli");
    if (
      deger.yeniSifre.length < sifreSiniri.enKisa ||
      deger.yeniSifre.length > sifreSiniri.enUzun
    ) {
      yerel.yeniSifre = sifreSinirMetni;
    }
    if (!/^\d{6}$/.test(deger.kod.trim())) yerel.kod = metin("sahip.hesabim.hata.kodGerekli");
    if (Object.keys(yerel).length > 0) {
      pf.hatalariGoster(yerel);
      return;
    }
    const sonuc = await pf.isle(() =>
      islem(sahipSifreDegistirUcu, { ...deger, kod: deger.kod.trim() }, "sahip.hesabim.degisti", {
        formda: true,
      }),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      pf.temizle();
      setDeger(bos);
      return;
    }
    // Şemanın kısa ya da uzun şifresi ekranın kendi metniyle; öteki alan kodları servisin metinleriyle.
    // Deneme sınırı alanın hatası değildir: özette söylenir.
    const alanHatalari =
      sonuc.kod === "istek-siniri"
        ? {}
        : Object.fromEntries(
            Object.entries(kodluAlanHatalari(kodMetinleri, sonuc, alanlar)).map(
              ([alan, anahtar]) => [alan, alan === "yeniSifre" ? sifreSinirMetni : metin(anahtar)],
            ),
          );
    pf.hatalariGoster(
      alanHatalari,
      Object.keys(alanHatalari).length > 0 ? [] : [metin(hataMetni(sonuc))],
    );
  };

  const alan = (ad: Alan) => ({
    name: ad,
    value: deger[ad],
    onChange: (olay: { target: { value: string } }) => {
      setDeger((onceki) => ({ ...onceki, [ad]: olay.target.value }));
      pf.alaniTemizle(ad);
    },
  });

  return (
    <div className="flex max-w-metin flex-col gap-6">
      <Kart
        role="region"
        aria-labelledby="sahip-hesap"
        className="flex flex-col gap-3 p-4 tablet:p-6"
      >
        <h2 id="sahip-hesap" className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {metin("sahip.hesabim.hesapBaslik")}
        </h2>
        <dl className="m-0 grid grid-cols-1 gap-x-3 gap-y-1 tablet:grid-cols-3">
          <dt className="text-soluk-yazi">{metin("sahip.hesabim.eposta")}</dt>
          <dd className="m-0 wrap-anywhere tablet:col-span-2">{eposta}</dd>
        </dl>
      </Kart>
      <Kart
        role="region"
        aria-labelledby="sahip-sifre"
        className="flex flex-col gap-3 p-4 tablet:p-6"
      >
        <h2 id="sahip-sifre" className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {metin("sahip.hesabim.sifreBaslik")}
        </h2>
        <p className="m-0 text-soluk-yazi">{metin("sahip.hesabim.sifreAciklamasi")}</p>
        <PanelFormu durum={pf} gonder={gonder} className="gap-3">
          <PanelAlani ad="mevcutSifre" etiket={metin("sahip.hesabim.mevcutSifre")} zorunlu>
            {(ozellikler) => (
              <GirisAlani
                {...ozellikler}
                {...alan("mevcutSifre")}
                type="password"
                autoComplete="current-password"
              />
            )}
          </PanelAlani>
          <PanelAlani
            ad="yeniSifre"
            etiket={metin("sahip.hesabim.yeniSifre")}
            aciklama={doldur(metin("sahip.hesabim.yeniSifreAciklamasi"), siniri)}
            zorunlu
          >
            {(ozellikler) => (
              <GirisAlani
                {...ozellikler}
                {...alan("yeniSifre")}
                type="password"
                autoComplete="new-password"
              />
            )}
          </PanelAlani>
          <PanelAlani
            ad="kod"
            etiket={metin("sahip.hesabim.kod")}
            aciklama={metin("sahip.hesabim.kodAciklamasi")}
            zorunlu
          >
            {(ozellikler) => (
              <GirisAlani
                {...ozellikler}
                {...alan("kod")}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                className="max-w-karekod"
              />
            )}
          </PanelAlani>
          <GonderDugmesi tur="cerceveli" className="w-fit" disabled={pf.gonderiliyor}>
            {metin("sahip.hesabim.degistir")}
          </GonderDugmesi>
        </PanelFormu>
      </Kart>
    </div>
  );
}
