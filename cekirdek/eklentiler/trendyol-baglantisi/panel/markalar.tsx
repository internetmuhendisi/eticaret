"use client";
// Trendyol sayfasının Marka eşleştirme sekmesi (kart 0386, karar 0228; taslak). Liste motoruyla: mağazanın markası,
// eşleştiği Trendyol markası (Trendyol'da kalktıysa işaretli) ve ürün sayısı; son satırda markası olmayan ürünler
// (markaları Ayarlar sekmesinde seçilir). "Marka seç" yan pencerede Trendyol'un listesinde aratır.
import { useEffect, useRef, useState } from "react";
import { Baglanti } from "../../../../bilesenler/parcalar/baglanti";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import { Rozet } from "../../../../bilesenler/parcalar/rozet";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import {
  YanPencere,
  YanPencereAciklamasi,
  YanPencereBasligi,
  YanPencereIcerigi,
  YanPencereUstu,
} from "../../../../bilesenler/parcalar/yan-pencere";
import { doldur } from "../../../metinler/doldur";
import { usePanelMetni } from "../../../metinler/panel-metni";
import { trendyolAyarlariAdresi } from "../../../yonetim-paneli/adresler";
import { KaydetCubugu, PanelFormu } from "../../../yonetim-paneli/form/panel-formu";
import { kodluHataMetni, useKodluForm } from "../../../yonetim-paneli/kodlu-form";
import { Liste } from "../../../yonetim-paneli/liste/liste";
import type { ListeDurumu } from "../../../yonetim-paneli/liste/tanim";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { TrendyolMarkaSecimi } from "./marka-secimi";
import { trendyolHataMetinleri, trendyolMarkaListesiTanimi, trendyolUclari } from "./tanimlar";

export type TrendyolMarkaSatiri = {
  // Markası olmayan ürünlerin satırında "markasiz".
  kimlik: string;
  ad: string;
  urunSayisi: number;
  urunYazisi: string;
  trendyol: { kimlik: number; ad: string; kalkti: boolean } | null;
};

export const markasizSatir = "markasiz";

export function TrendyolMarkalari({
  durum,
  satirlar,
  eslestirebilir,
  veriVar,
}: {
  durum: ListeDurumu;
  satirlar: TrendyolMarkaSatiri[] | null;
  eslestirebilir: boolean;
  veriVar: boolean;
}) {
  const metin = usePanelMetni();
  const [secim, setSecim] = useState<TrendyolMarkaSatiri | null>(null);
  const odaklanacak = useRef<string | null>(null);
  useEffect(() => {
    const hedef = odaklanacak.current;
    if (hedef === null || secim !== null) return;
    odaklanacak.current = null;
    document.querySelector<HTMLElement>(`[data-trendyol-marka="${hedef}"]`)?.focus();
  });
  const trendyolHucresi = (satir: TrendyolMarkaSatiri) =>
    satir.trendyol === null ? (
      <Rozet tur="tehlike">
        {metin(
          satir.kimlik === markasizSatir
            ? "yonetim.trendyol.marka.secilmedi"
            : "yonetim.trendyol.kategori.eslesmedi",
        )}
      </Rozet>
    ) : (
      <span className="flex flex-wrap items-center gap-2">
        <span>{satir.trendyol.ad}</span>
        {satir.trendyol.kalkti ? (
          <Rozet tur="tehlike">{metin("yonetim.trendyol.marka.kalkti")}</Rozet>
        ) : null}
      </span>
    );
  const dugme = (satir: TrendyolMarkaSatiri) =>
    satir.kimlik === markasizSatir ? (
      <Baglanti href={trendyolAyarlariAdresi}>
        {metin("yonetim.trendyol.marka.markasizAciklama")}
      </Baglanti>
    ) : eslestirebilir ? (
      <Dugme
        tur="cerceveli"
        data-trendyol-marka={satir.kimlik}
        aria-label={doldur(
          metin(
            satir.trendyol === null
              ? "yonetim.trendyol.marka.secAdli"
              : "yonetim.trendyol.marka.degistirAdli",
          ),
          { ad: satir.ad },
        )}
        onClick={() => {
          odaklanacak.current = satir.kimlik;
          setSecim(satir);
        }}
      >
        {metin("yonetim.trendyol.marka.sec")}
      </Dugme>
    ) : null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-soluk-yazi">{metin("yonetim.trendyol.marka.aciklama")}</p>
      {veriVar ? null : (
        <Uyari tur="bilgi">
          {doldur(metin("yonetim.trendyol.veriYok"), {
            ne: metin("yonetim.trendyol.veriYokNe.markalar"),
          })}
        </Uyari>
      )}
      <Liste
        tanim={trendyolMarkaListesiTanimi}
        durum={durum}
        veri={
          satirlar === null
            ? null
            : {
                satirlar,
                toplam: satirlar.length,
                sayfa: 1,
                sayfaSayisi: 1,
                sayfaBoyu: Math.max(satirlar.length, 1),
                sekmeSayilari: {},
              }
        }
        ad={metin("yonetim.trendyol.marka.ad")}
        sutunlar={[
          {
            kod: "magaza",
            baslik: metin("yonetim.trendyol.marka.sutun.magaza"),
            hucre: (satir) => <span className="font-kalin">{satir.ad}</span>,
          },
          {
            kod: "trendyol",
            baslik: metin("yonetim.trendyol.marka.sutun.trendyol"),
            hucre: trendyolHucresi,
          },
          {
            kod: "urun",
            baslik: metin("yonetim.trendyol.marka.sutun.urun"),
            hucre: (satir) => satir.urunYazisi,
          },
          { kod: "islemler", baslik: "", hucre: dugme },
        ]}
        telefon={(satir) => (
          <>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-kalin">{satir.ad}</span>
              <span className="text-kucuk text-soluk-yazi">{satir.urunYazisi}</span>
            </span>
            <span className="flex flex-col items-end gap-2">
              {trendyolHucresi(satir)}
              {dugme(satir)}
            </span>
          </>
        )}
        anahtar={(satir) => satir.kimlik}
        satirAdi={(satir) => satir.ad}
        suzgecAdlari={{}}
        siralamaAdi={() => metin("yonetim.trendyol.marka.sutun.magaza")}
        bos={{
          ikon: "markalar",
          baslik: metin("yonetim.trendyol.marka.bos"),
          aciklama: metin("yonetim.trendyol.marka.bosAciklama"),
        }}
        topluIslemler={[]}
      />
      <YanPencere
        open={secim !== null}
        onOpenChange={(acik) => (acik ? undefined : setSecim(null))}
      >
        {secim === null ? null : (
          <YanPencereIcerigi
            kapatEtiketi={metin("ortak.parca.kapat")}
            className="tablet:max-w-form"
          >
            <YanPencereUstu>
              <YanPencereBasligi>{metin("yonetim.trendyol.marka.pencereBaslik")}</YanPencereBasligi>
              <YanPencereAciklamasi>
                {doldur(metin("yonetim.trendyol.marka.pencereAciklama"), {
                  ad: secim.ad,
                  sayi: String(secim.urunSayisi),
                })}
              </YanPencereAciklamasi>
            </YanPencereUstu>
            <MarkaFormu key={secim.kimlik} satir={secim} kapat={() => setSecim(null)} />
          </YanPencereIcerigi>
        )}
      </YanPencere>
    </div>
  );
}

function MarkaFormu({ satir, kapat }: { satir: TrendyolMarkaSatiri; kapat: () => void }) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const [secilen, setSecilen] = useState<{ kimlik: string; ad: string } | undefined>(
    satir.trendyol === null || satir.trendyol.kalkti
      ? undefined
      : { kimlik: String(satir.trendyol.kimlik), ad: satir.trendyol.ad },
  );
  const [degisti, setDegisti] = useState(false);
  const { pf, kaydet } = useKodluForm(trendyolHataMetinleri, ["trendyolMarka"], degisti);
  const gonder = () => {
    if (secilen === undefined) {
      pf.hatalariGoster({ trendyolMarka: metin("yonetim.trendyol.hata.marka-gerekli") });
      return;
    }
    void kaydet(
      () =>
        islem(
          trendyolUclari.markaEslestir,
          { marka: satir.kimlik, trendyolMarka: Number(secilen.kimlik) },
          "yonetim.trendyol.marka.kaydedildi",
          { formda: true },
        ),
      kapat,
    );
  };
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <TrendyolMarkaSecimi
        etiket={metin("yonetim.trendyol.marka.ara")}
        secili={secilen}
        sec={(kayit) => {
          setSecilen(kayit);
          setDegisti(true);
        }}
        hata={pf.hata("trendyolMarka")}
      />
      {satir.trendyol === null ? null : (
        <Dugme
          tur="cerceveli"
          onClick={() =>
            void kaydet(
              () =>
                islem(
                  trendyolUclari.markaEslestir,
                  { marka: satir.kimlik, trendyolMarka: null },
                  "yonetim.trendyol.marka.kaldirildi",
                  { formda: true },
                ),
              kapat,
            )
          }
        >
          {metin("yonetim.trendyol.marka.kaldir")}
        </Dugme>
      )}
      <KaydetCubugu vazgec={kapat} kaydetEtiketi={metin("yonetim.trendyol.marka.kaydet")} />
    </PanelFormu>
  );
}
