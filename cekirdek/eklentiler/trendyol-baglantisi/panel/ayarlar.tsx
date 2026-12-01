"use client";
// Trendyol sayfasının Ayarlar sekmesi (kart 0386, 0387; karar 0228; taslak): "Stok ve fiyat" (gösterilmeyecek son ürün
// sayısı, fiyat farkı) ve "Ürünler ve siparişler" (yeni ürünler kendiliğinden gönderilsin, markası olmayan ürünlerin
// Trendyol markası). Sipariş alma sıklığı kart 0389'dadır. Değerler yazı olarak gider, sunucu okur (alanın koduyla
// hata).
import { useState } from "react";
import { Anahtar } from "../../../../bilesenler/parcalar/anahtar";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import { GirisAlani } from "../../../../bilesenler/parcalar/giris-alani";
import { Kart } from "../../../../bilesenler/parcalar/kart";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import { doldur } from "../../../metinler/doldur";
import { usePanelMetni } from "../../../metinler/panel-metni";
import {
  AlanKabi,
  KaydetCubugu,
  PanelAlani,
  PanelFormu,
} from "../../../yonetim-paneli/form/panel-formu";
import { kodluHataMetni, useKodluForm } from "../../../yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { TrendyolMarkaSecimi } from "./marka-secimi";
import { trendyolHataMetinleri, trendyolUclari } from "./tanimlar";

type Form = {
  gizliStok: string;
  fiyatFarki: string;
  yeniUrunler: boolean;
  marka: { kimlik: string; ad: string } | undefined;
};

export function TrendyolAyarlari({
  varsayilan,
  markasizUrun,
  gizliStok,
  fiyatFarki,
  yeniUrunler,
  degistirebilir,
}: {
  varsayilan: { kimlik: number; ad: string; kalkti: boolean } | null;
  markasizUrun: number;
  gizliStok: number;
  fiyatFarki: number;
  yeniUrunler: boolean;
  degistirebilir: boolean;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const ilk: Form = {
    gizliStok: String(gizliStok),
    fiyatFarki: String(fiyatFarki),
    yeniUrunler,
    marka:
      varsayilan === null || varsayilan.kalkti
        ? undefined
        : { kimlik: String(varsayilan.kimlik), ad: varsayilan.ad },
  };
  const [form, setForm] = useState(ilk);
  const degisti =
    form.gizliStok !== ilk.gizliStok ||
    form.fiyatFarki !== ilk.fiyatFarki ||
    form.yeniUrunler !== ilk.yeniUrunler ||
    form.marka?.kimlik !== ilk.marka?.kimlik;
  const { pf, kaydet } = useKodluForm(
    trendyolHataMetinleri,
    ["gizliStok", "fiyatFarki", "yeniUrunler", "varsayilanMarka"],
    degisti,
  );
  const degistir = <A extends keyof Form>(alan: A, deger: Form[A]) =>
    setForm((onceki) => ({ ...onceki, [alan]: deger }));
  const gonder = () =>
    void kaydet(
      () =>
        islem(
          trendyolUclari.ayarlar,
          {
            varsayilanMarka: form.marka === undefined ? null : Number(form.marka.kimlik),
            gizliStok: form.gizliStok,
            fiyatFarki: form.fiyatFarki,
            yeniUrunler: form.yeniUrunler,
          },
          "yonetim.trendyol.ayarlar.kaydedildi",
          { formda: true },
        ),
      () => undefined,
    );
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <div className="flex flex-col gap-4">
        <Kart
          role="region"
          aria-labelledby="ty-ayar-stok"
          className="flex flex-col gap-4 p-4 tablet:p-6"
        >
          <h2 id="ty-ayar-stok" className="font-baslik text-baslik-4 font-baslik-kalinligi">
            {metin("yonetim.trendyol.ayarlar.stokVeFiyat")}
          </h2>
          <PanelAlani
            ad="gizliStok"
            etiket={metin("yonetim.trendyol.ayarlar.gizliStok")}
            aciklama={metin("yonetim.trendyol.ayarlar.gizliStokAciklama")}
          >
            {(baglanti) => (
              <GirisAlani
                {...baglanti}
                name="gizliStok"
                inputMode="numeric"
                autoComplete="off"
                value={form.gizliStok}
                disabled={!degistirebilir}
                onChange={(olay) => degistir("gizliStok", olay.target.value)}
                className="tablet:max-w-form"
              />
            )}
          </PanelAlani>
          <PanelAlani
            ad="fiyatFarki"
            etiket={metin("yonetim.trendyol.ayarlar.fiyatFarki")}
            aciklama={metin("yonetim.trendyol.ayarlar.fiyatFarkiAciklama")}
          >
            {(baglanti) => (
              <GirisAlani
                {...baglanti}
                name="fiyatFarki"
                inputMode="numeric"
                autoComplete="off"
                value={form.fiyatFarki}
                disabled={!degistirebilir}
                onChange={(olay) => degistir("fiyatFarki", olay.target.value)}
                className="tablet:max-w-form"
              />
            )}
          </PanelAlani>
        </Kart>
        <Kart
          role="region"
          aria-labelledby="ty-ayar-urun"
          className="flex flex-col gap-4 p-4 tablet:p-6"
        >
          <h2 id="ty-ayar-urun" className="font-baslik text-baslik-4 font-baslik-kalinligi">
            {metin("yonetim.trendyol.ayarlar.urunlerVeSiparisler")}
          </h2>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span className="font-kalin">{metin("yonetim.trendyol.ayarlar.yeniUrunler")}</span>
              <span className="text-kucuk text-soluk-yazi">
                {metin("yonetim.trendyol.ayarlar.yeniUrunlerAciklama")}
              </span>
            </div>
            <Anahtar
              etiket={metin("yonetim.trendyol.ayarlar.yeniUrunler")}
              acikYazisi={metin("yonetim.trendyol.ayarlar.acik")}
              kapaliYazisi={metin("yonetim.trendyol.ayarlar.kapali")}
              checked={form.yeniUrunler}
              disabled={!degistirebilir}
              onCheckedChange={(acik) => degistir("yeniUrunler", acik)}
            />
          </div>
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
                secili={form.marka}
                sec={(marka) => degistir("marka", marka)}
                hata={pf.hata("varsayilanMarka")}
              />
            ) : (
              <p>
                <span className="font-kalin">
                  {metin("yonetim.trendyol.ayarlar.varsayilanMarka")}
                </span>
                {": "}
                {ilk.marka?.ad ?? metin("yonetim.trendyol.marka.secilmedi")}
              </p>
            )}
          </AlanKabi>
          {degistirebilir && form.marka !== undefined ? (
            <Dugme
              tur="cerceveli"
              className="self-start"
              onClick={() => degistir("marka", undefined)}
            >
              {metin("yonetim.trendyol.ayarlar.bosalt")}
            </Dugme>
          ) : null}
        </Kart>
        {degistirebilir ? (
          <KaydetCubugu
            sayfada
            durumYazisi
            degisiklikGerekli
            vazgec={() => {
              setForm(ilk);
              pf.temizle();
            }}
            kaydetEtiketi={metin("ortak.islem.kaydet")}
          />
        ) : null}
      </div>
    </PanelFormu>
  );
}
