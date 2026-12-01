"use client";
// Trendyol sayfasının Ayarlar sekmesi (kart 0386, karar 0228; taslak). Bu kartta yalnız markası olmayan ürünlerin
// Trendyol markası; öteki ayarlar (son ürün tamponu, fiyat farkı, sipariş sıklığı, yeni ürünlerin gönderilmesi)
// kendi kartlarıyla eklenir (0387–0389).
import { useState } from "react";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import { Kart } from "../../../../bilesenler/parcalar/kart";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import { doldur } from "../../../metinler/doldur";
import { usePanelMetni } from "../../../metinler/panel-metni";
import { AlanKabi, KaydetCubugu, PanelFormu } from "../../../yonetim-paneli/form/panel-formu";
import { kodluHataMetni, useKodluForm } from "../../../yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { TrendyolMarkaSecimi } from "./marka-secimi";
import { trendyolHataMetinleri, trendyolUclari } from "./tanimlar";

export function TrendyolAyarlari({
  varsayilan,
  markasizUrun,
  degistirebilir,
}: {
  varsayilan: { kimlik: number; ad: string; kalkti: boolean } | null;
  markasizUrun: number;
  degistirebilir: boolean;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const ilk =
    varsayilan === null || varsayilan.kalkti
      ? undefined
      : { kimlik: String(varsayilan.kimlik), ad: varsayilan.ad };
  const [secilen, setSecilen] = useState(ilk);
  const degisti = secilen?.kimlik !== ilk?.kimlik;
  const { pf, kaydet } = useKodluForm(trendyolHataMetinleri, ["varsayilanMarka"], degisti);
  const gonder = () =>
    void kaydet(
      () =>
        islem(
          trendyolUclari.ayarlar,
          { varsayilanMarka: secilen === undefined ? null : Number(secilen.kimlik) },
          "yonetim.trendyol.ayarlar.kaydedildi",
          { formda: true },
        ),
      () => undefined,
    );
  return (
    <Kart>
      <PanelFormu durum={pf} gonder={gonder}>
        {varsayilan?.kalkti === true ? (
          <Uyari tur="uyari">
            {doldur(metin("yonetim.trendyol.ayarlar.varsayilanKalkti"), { ad: varsayilan.ad })}
          </Uyari>
        ) : null}
        <AlanKabi ad="varsayilanMarka" etiket={metin("yonetim.trendyol.ayarlar.varsayilanMarka")}>
          {degistirebilir ? (
            <TrendyolMarkaSecimi
              etiket={metin("yonetim.trendyol.ayarlar.varsayilanMarka")}
              aciklama={doldur(metin("yonetim.trendyol.ayarlar.varsayilanMarkaAciklama"), {
                sayi: String(markasizUrun),
              })}
              secili={secilen}
              sec={setSecilen}
              hata={pf.hata("varsayilanMarka")}
            />
          ) : (
            <p>
              <span className="font-kalin">
                {metin("yonetim.trendyol.ayarlar.varsayilanMarka")}
              </span>
              {": "}
              {ilk?.ad ?? metin("yonetim.trendyol.marka.secilmedi")}
            </p>
          )}
        </AlanKabi>
        {degistirebilir && secilen !== undefined ? (
          <Dugme tur="cerceveli" onClick={() => setSecilen(undefined)}>
            {metin("yonetim.trendyol.ayarlar.bosalt")}
          </Dugme>
        ) : null}
        {degistirebilir ? (
          <KaydetCubugu
            sayfada
            degisiklikGerekli
            vazgec={() => setSecilen(ilk)}
            kaydetEtiketi={metin("ortak.islem.kaydet")}
          />
        ) : null}
      </PanelFormu>
    </Kart>
  );
}
