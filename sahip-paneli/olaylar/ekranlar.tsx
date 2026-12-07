// Olay ekranları (kart 0441; taslak planlar/tasarim-yonu/olay.html). Sunucuda çizilir; değiştiren parçalar
// istemci.tsx'tedir. Zamanlar sahip panelinin saat diliminde, süreler olayın anlarından hesaplanır; elle yazılmaz.
import type { ReactNode } from "react";
import { Baglanti } from "../../bilesenler/parcalar/baglanti";
import { BosHal } from "../../bilesenler/parcalar/bos-hal";
import { Kart } from "../../bilesenler/parcalar/kart";
import { Rozet } from "../../bilesenler/parcalar/rozet";
import { Uyari } from "../../bilesenler/parcalar/uyari";
import { kisaTarihSaat, sureYazisi, yerelZamana } from "../../cekirdek/metinler/bicimleyici";
import { doldur } from "../../cekirdek/metinler/doldur";
import { SayiKutusu } from "../../cekirdek/yonetim-paneli/sayi-kutusu";
import { olayAdresi } from "../adresler";
import type { KontrolKodu } from "../bekci/kontroller";
import { metin, sahipDili, sahipSaatDilimi } from "../metin";
import { AdimIsareti, type HaberSitesiSecimi, HaberVer, KapsamDuzenle } from "./istemci";
import { type OlayKapatani, type OlayOnemi, type OlayTuru, olayAdimlari } from "./kayit";
import type { Olay, OlayAyrintisi, OlayOzeti } from "./servis";

const bicim = { dil: sahipDili, saatDilimi: sahipSaatDilimi };
const an = (tarih: Date) => kisaTarihSaat(tarih, bicim);
const sure = (bas: Date, son: Date) => sureYazisi(son.getTime() - bas.getTime(), bicim);
const onemRozeti: Record<OlayOnemi, "tehlike" | "uyari" | "ikincil"> = {
  kritik: "tehlike",
  yuksek: "uyari",
  dusuk: "ikincil",
};
const isaretliAdimSayisi = (olay: Olay) =>
  olayAdimlari.filter((adim) => olay.adimlar[adim] !== undefined).length;

function OnemRozeti({ onem }: { onem: string }) {
  return (
    <Rozet tur={onemRozeti[onem as OlayOnemi]}>
      {metin(`sahip.olay.onem.${onem as OlayOnemi}`)}
    </Rozet>
  );
}

function OlaySatiri({ olay, simdi }: { olay: OlayOzeti; simdi: Date }) {
  const acik = olay.kapanma === null;
  const tur = metin(`sahip.olay.tur.${olay.tur as OlayTuru}`);
  return (
    <li
      className={`flex flex-col gap-1 rounded-orta border bg-zemin p-4 tablet:flex-row tablet:items-start tablet:justify-between ${
        acik && olay.onem === "kritik" ? "border-tehlike" : "border-kenar"
      }`}
    >
      <div className="flex min-w-0 flex-col gap-1 tablet:flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <OnemRozeti onem={olay.onem} />
          <Baglanti href={olayAdresi(olay.kimlik)} className="font-kalin break-words">
            {olay.baslik}
          </Baglanti>
        </span>
        <span className="text-kucuk text-soluk-yazi">
          {acik
            ? doldur(metin("sahip.olay.liste.acikAlt"), {
                tur,
                sure: sure(olay.fark, simdi),
                adim: String(isaretliAdimSayisi(olay)),
                toplam: String(olayAdimlari.length),
                haber: String(olay.haberSayisi),
              })
            : doldur(metin("sahip.olay.liste.kapananAlt"), {
                tur,
                sure: sure(olay.baslangic ?? olay.fark, olay.kapanma ?? simdi),
              })}
        </span>
      </div>
      <div className="flex shrink-0 flex-col gap-1 text-kucuk text-soluk-yazi tablet:items-end tablet:text-right">
        {acik ? (
          <>
            <span>{doldur(metin("sahip.olay.liste.beri"), { an: an(olay.fark) })}</span>
            <Rozet tur="ikincil">{metin("sahip.olay.liste.acik")}</Rozet>
          </>
        ) : (
          <>
            <span>
              {doldur(metin("sahip.olay.ekran.aralik"), {
                bas: an(olay.fark),
                son: an(olay.kapanma ?? simdi),
              })}
            </span>
            <span>{metin("sahip.olay.liste.notYazildi")}</span>
          </>
        )}
      </div>
    </li>
  );
}

export function OlaylarListesi({
  aciklar,
  kapananlar,
  kapananSayisi,
  simdi,
}: {
  aciklar: OlayOzeti[];
  kapananlar: OlayOzeti[];
  kapananSayisi: number;
  simdi: Date;
}) {
  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="olay-acik" className="flex flex-col gap-3">
        <h2 id="olay-acik" className="text-buyuk font-kalin">
          {doldur(metin("sahip.olay.liste.acikBaslik"), { sayi: String(aciklar.length) })}
        </h2>
        {aciklar.length === 0 ? (
          <BosHal
            ikon="uyari"
            duzey={3}
            baslik={metin("sahip.olay.liste.bosBaslik")}
            aciklama={metin("sahip.olay.liste.bosAciklama")}
          />
        ) : (
          <ul className="flex flex-col gap-3">
            {aciklar.map((o) => (
              <OlaySatiri key={o.kimlik} olay={o} simdi={simdi} />
            ))}
          </ul>
        )}
      </section>
      {kapananlar.length > 0 ? (
        <section aria-labelledby="olay-kapanan" className="flex flex-col gap-3">
          <h2 id="olay-kapanan" className="text-buyuk font-kalin">
            {doldur(metin("sahip.olay.liste.kapananBaslik"), { sayi: String(kapananSayisi) })}
          </h2>
          <ul className="flex flex-col gap-3">
            {kapananlar.map((o) => (
              <OlaySatiri key={o.kimlik} olay={o} simdi={simdi} />
            ))}
          </ul>
          {kapananSayisi > kapananlar.length ? (
            <p className="m-0 text-kucuk text-soluk-yazi">
              {doldur(metin("sahip.olay.liste.sinir"), {
                gosterilen: String(kapananlar.length),
                toplam: String(kapananSayisi),
              })}
            </p>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}

// Başlık ve alt satırı sayfa da kullanır (komut çubuğu).
export const olayAltBasligi = (olay: Olay, simdi: Date): string =>
  olay.kapanma === null
    ? doldur(metin("sahip.olay.ekran.altBaslik"), {
        onem: metin(`sahip.olay.onem.${olay.onem as OlayOnemi}`),
        tur: metin(`sahip.olay.tur.${olay.tur as OlayTuru}`),
        an: an(olay.fark),
        sure: sure(olay.fark, simdi),
      })
    : doldur(metin("sahip.olay.ekran.kapandiAlt"), {
        sure: sure(olay.baslangic ?? olay.fark, olay.kapanma),
      });

function BilgiSatirlari({ satirlar }: { satirlar: [string, string][] }) {
  return (
    <dl className="m-0 grid grid-cols-1 gap-x-3 gap-y-1 tablet:grid-cols-3">
      {satirlar.map(([ad, deger]) => (
        <div key={ad} className="contents">
          <dt className="text-soluk-yazi">{ad}</dt>
          <dd className="m-0 wrap-anywhere tablet:col-span-2">{deger}</dd>
        </div>
      ))}
    </dl>
  );
}

function KartBolumu({
  kimlik,
  baslik,
  children,
  eylem,
}: {
  kimlik: string;
  baslik: string;
  children: ReactNode;
  eylem?: ReactNode;
}) {
  return (
    <Kart role="region" aria-labelledby={kimlik} className="flex flex-col gap-3 p-4 tablet:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={kimlik} className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {baslik}
        </h2>
        {eylem}
      </div>
      {children}
    </Kart>
  );
}

const zamanlar = (olay: Olay): [string, string][] => {
  const bos = metin("sahip.olay.ekran.bilinmiyor");
  return [
    [metin("sahip.olay.ekran.baslangic"), olay.baslangic ? an(olay.baslangic) : bos],
    [metin("sahip.olay.ekran.fark"), an(olay.fark)],
    [metin("sahip.olay.ekran.durma"), olay.durma ? an(olay.durma) : bos],
    ...(olay.kapanma
      ? ([[metin("sahip.olay.ekran.kapanma"), an(olay.kapanma)]] as [string, string][])
      : []),
  ];
};

function Haberler({
  haberler,
  yerAdi,
}: {
  haberler: OlayAyrintisi["haberler"];
  yerAdi: (yer: string) => string;
}) {
  return haberler.length === 0 ? (
    <p className="m-0 text-soluk-yazi">{metin("sahip.olay.ekran.haberlerBos")}</p>
  ) : (
    <ol className="m-0 flex flex-col gap-2 p-0">
      {haberler.toReversed().map((h) => (
        <li key={h.kimlik} className="flex flex-col gap-1">
          <span className="flex flex-wrap justify-between gap-2">
            <span className="flex flex-wrap gap-2">
              <strong>{metin(`sahip.olay.ekran.haberTur.${h.tur as "acilis"}`)}</strong>
              <span className="text-soluk-yazi">{yerAdi(h.yer)}</span>
            </span>
            <time dateTime={h.an.toISOString()} className="text-soluk-yazi">
              {an(h.an)}
            </time>
          </span>
          <span className="break-words">{h.konu}</span>
          <span className="text-kucuk text-soluk-yazi">
            {doldur(metin("sahip.olay.ekran.ayracli"), {
              sol: metin(`sahip.olay.haber.panelDurumu.${h.panel as "yazildi"}`),
              sag: metin(`sahip.olay.haber.epostaGonderen.${h.eposta as "site"}`),
            })}
          </span>
        </li>
      ))}
    </ol>
  );
}

export function OlayEkrani({
  ayrinti,
  yerAdi,
  haberSiteleri,
}: {
  ayrinti: OlayAyrintisi;
  yerAdi: (yer: string) => string;
  // Olayın etkilediği gerçek mağazalar: haber yalnız onlara verilir (karar 0253).
  haberSiteleri: HaberSitesiSecimi[];
}) {
  const { olay, uyarilar, haberler } = ayrinti;
  const kapsamSatirlari: [string, string][] = [
    [
      metin("sahip.olay.ekran.siteler"),
      olay.siteler.map(yerAdi).join(", ") || metin("sahip.olay.ekran.bilinmiyor"),
    ],
    [metin("sahip.olay.ekran.onem"), metin(`sahip.olay.onem.${olay.onem as OlayOnemi}`)],
    ...zamanlar(olay),
  ];
  const uyariListesi = (
    <KartBolumu kimlik="olay-uyari" baslik={metin("sahip.olay.ekran.uyarilar")}>
      {uyarilar.length === 0 ? (
        <p className="m-0 text-soluk-yazi">{metin("sahip.olay.ekran.uyarilarBos")}</p>
      ) : (
        <ul className="m-0 flex flex-col gap-3 p-0">
          {uyarilar.map((u) => (
            <li
              key={`${u.kontrol} ${u.yer} ${u.acilma.toISOString()}`}
              className="flex flex-col gap-1"
            >
              <strong className="break-words">
                {doldur(metin("sahip.bekci.ekran.uyariBasligi"), {
                  yer: yerAdi(u.yer),
                  kontrol: metin(`sahip.bekci.kontrol.${u.kontrol as KontrolKodu}`),
                })}
              </strong>
              <span className="text-kucuk text-soluk-yazi break-words">{u.ilk_neden}</span>
              <span className="text-kucuk text-soluk-yazi">
                {doldur(metin("sahip.olay.ekran.ayracli"), {
                  sol: an(u.acilma),
                  sag:
                    u.uyari === null
                      ? metin("sahip.olay.ekran.uyariSilindi")
                      : u.kapanma === null
                        ? metin("sahip.olay.ekran.uyariAcik")
                        : doldur(metin("sahip.olay.ekran.uyariKapandi"), { an: an(u.kapanma) }),
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </KartBolumu>
  );
  const haberBolumu = (
    <KartBolumu
      kimlik="olay-haber"
      baslik={metin("sahip.olay.ekran.haberler")}
      eylem={
        haberSiteleri.length === 0 ? null : (
          <HaberVer
            olay={olay.kimlik}
            surum={olay.surum}
            onem={olay.onem}
            siteler={haberSiteleri}
            ilkTur={
              olay.kapanma !== null ? "kapanis" : haberler.length === 0 ? "acilis" : "guncelleme"
            }
          />
        )
      }
    >
      <Haberler haberler={haberler} yerAdi={yerAdi} />
      {haberSiteleri.length === 0 ? (
        <p className="m-0 text-kucuk text-soluk-yazi">
          {metin("sahip.olay.haber.yalnizSatistaki")}
        </p>
      ) : null}
    </KartBolumu>
  );

  if (olay.kapanma !== null) {
    const kok = olay.baslangic ?? olay.fark;
    const notSatirlari: [string, string][] = [
      [metin("sahip.olay.alan.neOldu"), olay.ne_oldu ?? ""],
      [metin("sahip.olay.alan.neden"), olay.neden ?? ""],
      [metin("sahip.olay.alan.yapilanlar"), olay.yapilanlar ?? ""],
      [metin("sahip.olay.alan.etkisi"), olay.etkisi ?? ""],
      [metin("sahip.olay.alan.acilanKartlar"), olay.acilan_kartlar ?? ""],
    ];
    return (
      <div className="flex flex-col gap-6">
        <Uyari tur="basari" baslik={metin("sahip.olay.ekran.kapandiBaslik")}>
          {doldur(metin("sahip.olay.ekran.kapandiAciklama"), { an: an(olay.kapanma) })}
          {olay.kapatan === null
            ? null
            : ` ${metin(`sahip.olay.ekran.kapatan.${olay.kapatan as OlayKapatani}`)}`}
        </Uyari>
        <div className="grid grid-cols-2 gap-3 tablet:grid-cols-4">
          {(
            [
              ["farkEtme", olay.baslangic ? sure(kok, olay.fark) : null],
              ["durma", olay.durma ? sure(kok, olay.durma) : null],
              ["toplam", sure(kok, olay.kapanma)],
              ["haber", String(haberler.length)],
            ] as const
          ).map(([kod, deger]) => (
            <SayiKutusu
              key={kod}
              kutu={{
                kod,
                ad: metin(`sahip.olay.ekran.kutu.${kod}`),
                deger: deger ?? metin("sahip.olay.ekran.bilinmiyor"),
                fark: null,
                yon: null,
                iyi: null,
                alt: null,
              }}
            />
          ))}
        </div>
        <KartBolumu kimlik="olay-not" baslik={metin("sahip.olay.ekran.not")}>
          <BilgiSatirlari satirlar={notSatirlari} />
        </KartBolumu>
        <KartBolumu kimlik="olay-kapsam" baslik={metin("sahip.olay.ekran.kapsam")}>
          <BilgiSatirlari satirlar={kapsamSatirlari} />
        </KartBolumu>
        {uyariListesi}
        {haberBolumu}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {olay.onem === "dusuk" ? null : (
        <Uyari
          tur={olay.onem === "kritik" ? "tehlike" : "uyari"}
          baslik={metin(`sahip.olay.onem.${olay.onem as OlayOnemi}`)}
        >
          {metin(`sahip.olay.onemAciklamasi.${olay.onem as OlayOnemi}`)}
        </Uyari>
      )}
      <div className="grid grid-cols-1 gap-6 masaustu:grid-cols-2">
        <KartBolumu kimlik="olay-adim" baslik={metin("sahip.olay.ekran.adimlar")}>
          <ol className="m-0 flex flex-col gap-4 p-0">
            {olayAdimlari.map((adim, sira) => {
              const isaret = olay.adimlar[adim];
              const adi = metin(`sahip.olay.adim.${adim}.ad`);
              return (
                <li key={adim} className="flex flex-col gap-2">
                  <span className="flex flex-col gap-1">
                    <strong>
                      {doldur(metin("sahip.olay.ekran.adimBasligi"), {
                        sira: String(sira + 1),
                        ad: adi,
                      })}
                      {isaret === undefined ? null : (
                        <span className="ms-2 font-normal text-soluk-yazi">
                          {doldur(metin("sahip.olay.ekran.yapildi"), { an: an(new Date(isaret)) })}
                        </span>
                      )}
                    </strong>
                    <span className="text-kucuk text-soluk-yazi">
                      {metin(`sahip.olay.adim.${adim}.aciklama`)}
                    </span>
                  </span>
                  {adim === "kapat" ? (
                    <span className="text-kucuk text-soluk-yazi">
                      {metin("sahip.olay.ekran.kapatAdimi")}
                    </span>
                  ) : (
                    <AdimIsareti
                      kimlik={olay.kimlik}
                      surum={olay.surum}
                      adim={adim}
                      adi={adi}
                      isaretli={isaret !== undefined}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </KartBolumu>
        <div className="flex flex-col gap-6">
          <KartBolumu
            kimlik="olay-kapsam"
            baslik={metin("sahip.olay.ekran.kapsam")}
            eylem={
              <KapsamDuzenle
                kimlik={olay.kimlik}
                surum={olay.surum}
                degerler={{
                  onem: olay.onem as OlayOnemi,
                  siteler: olay.siteler.join(", "),
                  baslangic: olay.baslangic ? yerelZamana(olay.baslangic, sahipSaatDilimi) : "",
                  durma: olay.durma ? yerelZamana(olay.durma, sahipSaatDilimi) : "",
                }}
              />
            }
          >
            <BilgiSatirlari satirlar={kapsamSatirlari} />
          </KartBolumu>
          {uyariListesi}
          {haberBolumu}
        </div>
      </div>
    </div>
  );
}

export function KapanisZamanlari({ olay }: { olay: Olay }) {
  return (
    <KartBolumu kimlik="kapanis-zaman" baslik={metin("sahip.olay.kapanis.zamanlar")}>
      <BilgiSatirlari satirlar={zamanlar(olay)} />
    </KartBolumu>
  );
}
