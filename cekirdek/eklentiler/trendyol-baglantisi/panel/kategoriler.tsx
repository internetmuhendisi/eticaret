"use client";
// Trendyol sayfasının Kategori eşleştirme sekmesi (kart 0386, karar 0228; taslak planlar/tasarim-yonu/trendyol.html).
// Liste motoruyla: mağaza kategorisi (yoluyla), eşleştiği Trendyol kategorisi, özelliklerin durumu ve ürün sayısı.
// Satırın "Kategori seç" düğmesi yan pencerede Trendyol kategorisini aratır (yalnız en alt kategoriler); seçince
// özellik eşleştirmesine geçilir. "Özellikler" düğmesi özellik eşleştirme penceresini açar. Trendyol'da kalkan
// kategori satırda işaretlidir ve listenin üstünde uyarı olur. Veri sunucudan gelir; her kayıttan sonra yeniden okunur.
import { useEffect, useRef, useState } from "react";
import { Ikon } from "../../../../bilesenler/ikonlar/ikon";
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
import { KaydetCubugu, PanelFormu } from "../../../yonetim-paneli/form/panel-formu";
import { KayitArama } from "../../../yonetim-paneli/kayit-arama";
import { kodluHataMetni, useKodluForm } from "../../../yonetim-paneli/kodlu-form";
import { Liste } from "../../../yonetim-paneli/liste/liste";
import type { ListeDurumu } from "../../../yonetim-paneli/liste/tanim";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { panelIstegi } from "../../../yonetim-paneli/panel-istegi";
import { OzellikPenceresi } from "./ozellikler";
import { trendyolHataMetinleri, trendyolKategoriListesiTanimi, trendyolUclari } from "./tanimlar";

export type TrendyolKategoriSatiri = {
  kimlik: string;
  yol: string;
  trendyol: {
    kimlik: number;
    yol: string;
    kalkti: boolean;
    ozellikDurumu: "tamam" | "eksik" | "aliniyor" | "kalkti";
    eksikOzellik: number;
  } | null;
  urunSayisi: number;
  ozelKategorili: number;
  urunYazisi: string;
};

type Secilen = { kimlik: string; ad: string };

const durumRozeti = {
  tamam: "basari",
  eksik: "uyari",
  aliniyor: "ikincil",
  kalkti: "tehlike",
} as const;

export function TrendyolKategorileri({
  durum,
  satirlar,
  eslestirebilir,
  veriVar,
  sonYenileme,
}: {
  durum: ListeDurumu;
  satirlar: TrendyolKategoriSatiri[] | null;
  // trendyol.eslestir izni.
  eslestirebilir: boolean;
  // Trendyol'un kategorileri sitede var mı (hesap bağlı, ilk tazeleme yapılmış).
  veriVar: boolean;
  // Son yenilemenin zamanı (sitenin biçimiyle); hiç alınmadıysa null.
  sonYenileme: string | null;
}) {
  const metin = usePanelMetni();
  const yenileme = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const [secim, setSecim] = useState<TrendyolKategoriSatiri | null>(null);
  const [ozellik, setOzellik] = useState<{ kategori: number; ad: string } | null>(null);
  // Pencere kapanınca odak açan düğmeye döner (satır yeniden çizilse de).
  const odaklanacak = useRef<string | null>(null);
  useEffect(() => {
    const hedef = odaklanacak.current;
    if (hedef === null || secim !== null || ozellik !== null) return;
    odaklanacak.current = null;
    document.querySelector<HTMLElement>(`[data-trendyol-kategori="${hedef}"]`)?.focus();
  });
  const kalkanlar = (satirlar ?? []).filter((s) => s.trendyol?.kalkti === true);
  const rozet = (satir: TrendyolKategoriSatiri) =>
    satir.trendyol === null ? (
      <Rozet tur="tehlike">{metin("yonetim.trendyol.kategori.eslesmedi")}</Rozet>
    ) : (
      <Rozet tur={durumRozeti[satir.trendyol.ozellikDurumu]}>
        {doldur(metin(`yonetim.trendyol.ozellikDurumu.${satir.trendyol.ozellikDurumu}`), {
          sayi: String(satir.trendyol.eksikOzellik),
        })}
      </Rozet>
    );
  const dugmeler = (satir: TrendyolKategoriSatiri) =>
    eslestirebilir ? (
      <span className="flex flex-wrap justify-end gap-2">
        {satir.trendyol !== null && !satir.trendyol.kalkti ? (
          <Dugme
            tur="cerceveli"
            onClick={() => {
              odaklanacak.current = `${satir.kimlik}-ozellik`;
              setOzellik({ kategori: satir.trendyol?.kimlik ?? 0, ad: satir.yol });
            }}
            data-trendyol-kategori={`${satir.kimlik}-ozellik`}
            aria-label={doldur(metin("yonetim.trendyol.kategori.ozellikleriAdli"), {
              ad: satir.yol,
            })}
          >
            {metin("yonetim.trendyol.kategori.ozellikleri")}
          </Dugme>
        ) : null}
        <Dugme
          tur="cerceveli"
          onClick={() => {
            odaklanacak.current = satir.kimlik;
            setSecim(satir);
          }}
          data-trendyol-kategori={satir.kimlik}
          aria-label={doldur(
            metin(
              satir.trendyol === null
                ? "yonetim.trendyol.kategori.secAdli"
                : "yonetim.trendyol.kategori.degistirAdli",
            ),
            { ad: satir.yol },
          )}
        >
          {metin(
            satir.trendyol === null
              ? "yonetim.trendyol.kategori.sec"
              : "yonetim.trendyol.kategori.degistir",
          )}
        </Dugme>
      </span>
    ) : null;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-soluk-yazi">{metin("yonetim.trendyol.kategori.aciklama")}</p>
      {eslestirebilir ? (
        <Dugme
          tur="cerceveli"
          className="w-fit"
          onClick={() =>
            void yenileme(
              trendyolUclari.yenile,
              { ne: "kategoriler" },
              "yonetim.trendyol.durum.yenilemeIstendi",
            )
          }
        >
          <Ikon ad="yenile" />
          {metin("yonetim.trendyol.kategori.yenile")}
        </Dugme>
      ) : null}
      {veriVar ? null : (
        <Uyari tur="bilgi">
          {doldur(metin("yonetim.trendyol.veriYok"), {
            ne: metin("yonetim.trendyol.veriYokNe.kategoriler"),
          })}
        </Uyari>
      )}
      {kalkanlar.map((satir) => (
        <Uyari key={satir.kimlik} tur="uyari">
          {doldur(metin("yonetim.trendyol.kategori.kalktiUyari"), {
            yol: satir.trendyol?.yol ?? "",
          })}
        </Uyari>
      ))}
      <Liste
        tanim={trendyolKategoriListesiTanimi}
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
        ad={metin("yonetim.trendyol.kategori.ad")}
        sutunlar={[
          {
            kod: "magaza",
            baslik: metin("yonetim.trendyol.kategori.sutun.magaza"),
            hucre: (satir) => <span className="font-kalin">{satir.yol}</span>,
          },
          {
            kod: "trendyol",
            baslik: metin("yonetim.trendyol.kategori.sutun.trendyol"),
            hucre: (satir) =>
              satir.trendyol === null ? (
                <span className="text-soluk-yazi">{metin("yonetim.trendyol.kategori.yok")}</span>
              ) : (
                <span className="wrap-anywhere">{satir.trendyol.yol}</span>
              ),
          },
          {
            kod: "ozellikler",
            baslik: metin("yonetim.trendyol.kategori.sutun.ozellikler"),
            hucre: rozet,
          },
          {
            kod: "urun",
            baslik: metin("yonetim.trendyol.kategori.sutun.urun"),
            hucre: (satir) => satir.urunYazisi,
          },
          { kod: "islemler", baslik: "", hucre: dugmeler },
        ]}
        telefon={(satir) => (
          <>
            <span className="flex min-w-0 flex-col gap-1">
              <span className="font-kalin">{satir.yol}</span>
              <span className="text-kucuk text-soluk-yazi wrap-anywhere">
                {satir.trendyol?.yol ?? metin("yonetim.trendyol.kategori.eslesmedi")}
              </span>
              <span className="text-kucuk text-soluk-yazi">{satir.urunYazisi}</span>
            </span>
            <span className="flex flex-col items-end gap-2">
              {rozet(satir)}
              {dugmeler(satir)}
            </span>
          </>
        )}
        anahtar={(satir) => satir.kimlik}
        satirAdi={(satir) => satir.yol}
        suzgecAdlari={{}}
        siralamaAdi={() => metin("yonetim.trendyol.kategori.siralama.agac")}
        bos={{
          ikon: "kategoriler",
          baslik: metin("yonetim.trendyol.kategori.bos"),
          aciklama: metin("yonetim.trendyol.kategori.bosAciklama"),
        }}
        topluIslemler={[]}
      />
      {sonYenileme === null ? null : (
        <p className="text-kucuk text-soluk-yazi">
          {doldur(metin("yonetim.trendyol.kategori.sonYenileme"), { an: sonYenileme })}
        </p>
      )}
      <KategoriSecimi
        satir={secim}
        kapat={() => setSecim(null)}
        ozellikleriAc={(kategori, ad) => setOzellik({ kategori, ad })}
      />
      <OzellikPenceresi
        kategori={ozellik?.kategori ?? null}
        ad={ozellik?.ad ?? ""}
        kapat={() => setOzellik(null)}
      />
    </div>
  );
}

function KategoriSecimi({
  satir,
  kapat,
  ozellikleriAc,
}: {
  satir: TrendyolKategoriSatiri | null;
  kapat: () => void;
  ozellikleriAc: (kategori: number, ad: string) => void;
}) {
  const metin = usePanelMetni();
  return (
    <YanPencere open={satir !== null} onOpenChange={(acik) => (acik ? undefined : kapat())}>
      {satir === null ? null : (
        <YanPencereIcerigi kapatEtiketi={metin("ortak.parca.kapat")} className="tablet:max-w-form">
          <YanPencereUstu>
            <YanPencereBasligi>{metin("yonetim.trendyol.kategoriSec.baslik")}</YanPencereBasligi>
            <YanPencereAciklamasi>
              {doldur(metin("yonetim.trendyol.kategoriSec.magazaKategorisi"), {
                ad: satir.yol,
                sayi: String(satir.urunSayisi),
              })}
            </YanPencereAciklamasi>
          </YanPencereUstu>
          <KategoriSecimFormu
            key={satir.kimlik}
            satir={satir}
            kapat={kapat}
            ozellikleriAc={ozellikleriAc}
          />
        </YanPencereIcerigi>
      )}
    </YanPencere>
  );
}

function KategoriSecimFormu({
  satir,
  kapat,
  ozellikleriAc,
}: {
  satir: TrendyolKategoriSatiri;
  kapat: () => void;
  ozellikleriAc: (kategori: number, ad: string) => void;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const [secilen, setSecilen] = useState<Secilen | undefined>(
    satir.trendyol === null || satir.trendyol.kalkti
      ? undefined
      : { kimlik: String(satir.trendyol.kimlik), ad: satir.trendyol.yol },
  );
  const [degisti, setDegisti] = useState(false);
  const { pf, kaydet } = useKodluForm(trendyolHataMetinleri, ["trendyolKategori"], degisti);
  const gonder = () => {
    if (secilen === undefined) {
      pf.hatalariGoster({ trendyolKategori: metin("yonetim.trendyol.hata.kategori-gerekli") });
      return;
    }
    const kategori = Number(secilen.kimlik);
    void kaydet(
      () =>
        islem(
          trendyolUclari.kategoriEslestir,
          { kategori: satir.kimlik, trendyolKategori: kategori },
          "yonetim.trendyol.kategoriSec.kaydedildi",
          { formda: true },
        ),
      () => {
        kapat();
        ozellikleriAc(kategori, satir.yol);
      },
    );
  };
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <div className="flex flex-col gap-2">
        <KayitArama
          etiket={metin("yonetim.trendyol.kategoriSec.ara")}
          aciklama={metin("yonetim.trendyol.kategoriSec.araAciklama")}
          secili={secilen}
          sec={(kayit) => {
            setSecilen(kayit);
            setDegisti(true);
          }}
          {...(pf.hata("trendyolKategori") === undefined
            ? {}
            : { hata: pf.hata("trendyolKategori") as string })}
          ara={async (aranan) => {
            const sonuc = await panelIstegi<{ kategoriler: { kimlik: number; yol: string }[] }>(
              `${trendyolUclari.kategoriAra}?${new URLSearchParams({ ara: aranan })}`,
            );
            return sonuc.tamam
              ? {
                  tamam: true,
                  veri: {
                    kayitlar: sonuc.veri.kategoriler.map((k) => ({
                      kimlik: String(k.kimlik),
                      ad: k.yol,
                    })),
                    dahaVar: false,
                  },
                }
              : sonuc;
          }}
        />
      </div>
      <Uyari tur="bilgi">{metin("yonetim.trendyol.kategoriSec.bilgi")}</Uyari>
      {satir.trendyol === null ? null : (
        <Dugme
          tur="cerceveli"
          onClick={() =>
            void kaydet(
              () =>
                islem(
                  trendyolUclari.kategoriEslestir,
                  { kategori: satir.kimlik, trendyolKategori: null },
                  "yonetim.trendyol.kategoriSec.kaldirildi",
                  { formda: true },
                ),
              kapat,
            )
          }
        >
          {metin("yonetim.trendyol.kategoriSec.kaldir")}
        </Dugme>
      )}
      <KaydetCubugu vazgec={kapat} kaydetEtiketi={metin("yonetim.trendyol.kategoriSec.kaydet")} />
    </PanelFormu>
  );
}
