"use client";
// Trendyol kategorisinin özellik eşleştirme penceresi (kart 0386, karar 0228; taslak planlar/tasarim-yonu/trendyol.html).
// Her Trendyol özelliğinin mağazadaki karşılığı seçilir: ürünün seçeneği (adıyla), mağazanın özelliği ya da sabit değer
// (Trendyol'un listesinden aranarak; Trendyol izin veriyorsa kendi metni). Bu kategoriyle giden ürünlerin Trendyol'un
// listesinde karşılığı olmayan değerleri altta listelenir, her birine Trendyol değeri seçilebilir. Eksik zorunlu
// eşleştirmeyle de kaydedilir: uyarı söyler, ürünler gönderilemez (karar 0228). Özellikler henüz alınmadıysa pencere
// birkaç saniyede bir sorar (alma arka planda, karar 0229).
import { useEffect, useState } from "react";
import { Baglanti } from "../../../../bilesenler/parcalar/baglanti";
import { GirisAlani } from "../../../../bilesenler/parcalar/giris-alani";
import { Rozet } from "../../../../bilesenler/parcalar/rozet";
import {
  SecimDegeri,
  SecimKutusu,
  SecimListesi,
  SecimOgesi,
  SecimTetikleyici,
} from "../../../../bilesenler/parcalar/secim-kutusu";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import {
  YanPencere,
  YanPencereAciklamasi,
  YanPencereBasligi,
  YanPencereIcerigi,
  YanPencereUstu,
} from "../../../../bilesenler/parcalar/yan-pencere";
import { YukleniyorGostergesi } from "../../../../bilesenler/parcalar/yukleniyor";
import type { TrendyolOzellikKaynagi } from "../../../kayitlar/eklentiler";
import { doldur } from "../../../metinler/doldur";
import { usePanelMetni } from "../../../metinler/panel-metni";
import { trendyolAdresi } from "../../../yonetim-paneli/adresler";
import { KaydetCubugu, PanelAlani, PanelFormu } from "../../../yonetim-paneli/form/panel-formu";
import { useKapatmaSorusu } from "../../../yonetim-paneli/kapatma-sorusu";
import { KayitArama } from "../../../yonetim-paneli/kayit-arama";
import { kodluHataMetni, useKodluForm } from "../../../yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { panelIstegi } from "../../../yonetim-paneli/panel-istegi";
import { trendyolHataMetinleri, trendyolUclari } from "./tanimlar";

// Ucun verisi (eslestirme.ts, ozellikVerisi).
type Deger = { kimlik: number; ad: string };
type OzellikVerisi = {
  kategori: { kimlik: number; yol: string; kalkti: boolean };
  alindi: boolean;
  urunSayisi: number;
  ozellikler: {
    ozellik: number;
    ad: string;
    zorunlu: boolean;
    varyant: boolean;
    ozelDeger: boolean;
    kalkti: boolean;
    eslesme: {
      kaynak: TrendyolOzellikKaynagi;
      secenekAdi: string | null;
      ozellikKimligi: string | null;
      sabitDeger: (Deger & { kalkti: boolean }) | null;
      sabitMetin: string | null;
    } | null;
    elleDegerler: { magazaDegeri: string; deger: Deger }[];
    eslesmeyenler: string[];
  }[];
  magazaOzellikleri: { kimlik: string; ad: string; tur: string }[];
  secenekAdlari: string[];
};

// Bekleme aralığı (özellikler alınırken).
const sormaAraligiMs = 2000;
// En çok bu kadar sorulur (yaklaşık bir dakika): sonra pencere nedenini söyler, Durum sekmesine gönderir.
const enCokSorma = 30;
const yok = "__yok";
const sabit = "sabit";

type Secilen = { kimlik: string; ad: string };
type Satir = { secim: string; sabitDeger: Secilen | undefined; sabitMetin: string };

const ilkSecim = (o: OzellikVerisi["ozellikler"][number]): Satir => {
  const e = o.eslesme;
  if (e === null) return { secim: yok, sabitDeger: undefined, sabitMetin: "" };
  if (e.kaynak === "secenek") {
    return { secim: `secenek:${e.secenekAdi ?? ""}`, sabitDeger: undefined, sabitMetin: "" };
  }
  if (e.kaynak === "ozellik") {
    return { secim: `ozellik:${e.ozellikKimligi ?? ""}`, sabitDeger: undefined, sabitMetin: "" };
  }
  return {
    secim: sabit,
    sabitDeger:
      e.sabitDeger === null
        ? undefined
        : { kimlik: String(e.sabitDeger.kimlik), ad: e.sabitDeger.ad },
    sabitMetin: e.sabitMetin ?? "",
  };
};

export function OzellikPenceresi({
  kategori,
  ad,
  kapat,
}: {
  // Trendyol kategorisi; null iken pencere kapalı.
  kategori: number | null;
  // Mağaza kategorisinin yolu (başlıkta).
  ad: string;
  kapat: () => void;
}) {
  const metin = usePanelMetni();
  const [veri, setVeri] = useState<OzellikVerisi | null>(null);
  const [hata, setHata] = useState(false);
  const [vazgecildi, setVazgecildi] = useState(false);
  const { kapat: kapatSorusuz, kapatmayiIste, degisince, soru } = useKapatmaSorusu(kapat);
  useEffect(() => {
    if (kategori === null) {
      setVeri(null);
      setHata(false);
      setVazgecildi(false);
      return;
    }
    let bitti = false;
    let sorulan = 0;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;
    const sor = async () => {
      sorulan += 1;
      const sonuc = await panelIstegi<OzellikVerisi>(
        `${trendyolUclari.ozellikler}?${new URLSearchParams({ kategori: String(kategori) })}`,
      );
      if (bitti) return;
      if (!sonuc.tamam) {
        setHata(true);
        return;
      }
      setVeri(sonuc.veri);
      if (sonuc.veri.alindi) return;
      if (sorulan >= enCokSorma) setVazgecildi(true);
      else zamanlayici = setTimeout(() => void sor(), sormaAraligiMs);
    };
    void sor();
    return () => {
      bitti = true;
      if (zamanlayici !== undefined) clearTimeout(zamanlayici);
    };
  }, [kategori]);
  return (
    <YanPencere
      open={kategori !== null}
      onOpenChange={(acik) => (acik ? undefined : kapatmayiIste())}
    >
      {kategori === null ? null : (
        <YanPencereIcerigi kapatEtiketi={metin("ortak.parca.kapat")} className="tablet:max-w-metin">
          <YanPencereUstu>
            <YanPencereBasligi>
              {doldur(metin("yonetim.trendyol.ozellik.baslik"), { ad })}
            </YanPencereBasligi>
            <YanPencereAciklamasi>
              {veri === null
                ? null
                : doldur(metin("yonetim.trendyol.ozellik.trendyolKategorisi"), {
                    yol: veri.kategori.yol,
                  })}
            </YanPencereAciklamasi>
          </YanPencereUstu>
          {soru}
          {hata ? (
            <Uyari tur="tehlike">{metin("yonetim.trendyol.hata.genel")}</Uyari>
          ) : vazgecildi ? (
            <Uyari tur="uyari">
              <span className="flex flex-col items-start gap-2">
                {metin("yonetim.trendyol.ozellik.alinamadi")}
                <Baglanti href={trendyolAdresi}>{metin("yonetim.trendyol.sekme.durum")}</Baglanti>
              </span>
            </Uyari>
          ) : veri === null || !veri.alindi ? (
            <div className="flex flex-col gap-3">
              <YukleniyorGostergesi etiket={metin("yonetim.trendyol.ozellik.aliniyor")} />
              <p role="status">{metin("yonetim.trendyol.ozellik.aliniyor")}</p>
            </div>
          ) : (
            <OzellikFormu
              key={veri.kategori.kimlik}
              veri={veri}
              kapat={kapatSorusuz}
              vazgec={kapatmayiIste}
              degisince={degisince}
            />
          )}
        </YanPencereIcerigi>
      )}
    </YanPencere>
  );
}

function OzellikFormu({
  veri,
  kapat,
  vazgec,
  degisince,
}: {
  veri: OzellikVerisi;
  kapat: () => void;
  vazgec: () => void;
  degisince: (degisti: boolean) => void;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const [satirlar, setSatirlar] = useState<Record<number, Satir>>(() =>
    Object.fromEntries(veri.ozellikler.map((o) => [o.ozellik, ilkSecim(o)])),
  );
  const [degerler, setDegerler] = useState<Record<string, Secilen | undefined>>(() =>
    Object.fromEntries(
      veri.ozellikler.flatMap((o) =>
        o.elleDegerler.map((d) => [
          `${o.ozellik}:${d.magazaDegeri}`,
          { kimlik: String(d.deger.kimlik), ad: d.deger.ad },
        ]),
      ),
    ),
  );
  const [degisti, setDegisti] = useState(false);
  // Gönderilen sıradaki yolu formdaki yola çevirir (hata alanın altına düşsün).
  const [gonderilenSira, setGonderilenSira] = useState<number[]>([]);
  const [gonderilenDegerSira, setGonderilenDegerSira] = useState<number[]>([]);
  const { pf, kaydet } = useKodluForm(
    trendyolHataMetinleri,
    ["ozellikler", "degerler"],
    degisti,
    (alan) => {
      const [kok, sira] = alan.split(".");
      if (kok === "ozellikler" && sira !== undefined) {
        return `ozellikler.${gonderilenSira[Number(sira)] ?? sira}`;
      }
      if (kok === "degerler" && sira !== undefined) {
        return `degerler.${gonderilenDegerSira[Number(sira)] ?? sira}`;
      }
      return alan.split(".").slice(0, 2).join(".");
    },
  );
  const degistir = (ozellik: number, yeni: Partial<Satir>) => {
    setSatirlar((onceki) => ({ ...onceki, [ozellik]: { ...(onceki[ozellik] as Satir), ...yeni } }));
    setDegisti(true);
    degisince(true);
  };
  const eksikSayisi = veri.ozellikler.filter(
    (o) => o.zorunlu && !o.kalkti && satirlar[o.ozellik]?.secim === yok,
  ).length;
  // Değer satırları: elle eşleştirilmiş olanlar ve karşılığı bulunmayanlar.
  const degerSatirlari = veri.ozellikler.flatMap((o) =>
    [...new Set([...o.elleDegerler.map((d) => d.magazaDegeri), ...o.eslesmeyenler])].map((d) => ({
      ozellik: o,
      deger: d,
    })),
  );
  const gonder = () => {
    const sira: number[] = [];
    const ozellikler = veri.ozellikler.flatMap((o, formSirasi) => {
      const s = satirlar[o.ozellik];
      if (s === undefined || s.secim === yok) return [];
      sira.push(formSirasi);
      if (s.secim.startsWith("secenek:")) {
        return [{ ozellik: o.ozellik, kaynak: "secenek", secenekAdi: s.secim.slice(8) }];
      }
      if (s.secim.startsWith("ozellik:")) {
        return [{ ozellik: o.ozellik, kaynak: "ozellik", ozellikKimligi: s.secim.slice(8) }];
      }
      return [
        {
          ozellik: o.ozellik,
          kaynak: "sabit",
          ...(s.sabitDeger === undefined
            ? s.sabitMetin.trim() === ""
              ? {}
              : { sabitMetin: s.sabitMetin }
            : { sabitDeger: Number(s.sabitDeger.kimlik) }),
        },
      ];
    });
    setGonderilenSira(sira);
    const degerSira: number[] = [];
    const govdeDegerleri = degerSatirlari.flatMap(({ ozellik, deger }, formSirasi) => {
      const secilen = degerler[`${ozellik.ozellik}:${deger}`];
      if (secilen === undefined) return [];
      degerSira.push(formSirasi);
      return [
        { ozellik: ozellik.ozellik, magazaDegeri: deger, trendyolDeger: Number(secilen.kimlik) },
      ];
    });
    setGonderilenDegerSira(degerSira);
    void kaydet(
      () =>
        islem(
          trendyolUclari.ozellikEslestir,
          { kategori: veri.kategori.kimlik, ozellikler, degerler: govdeDegerleri },
          "yonetim.trendyol.ozellik.kaydedildi",
          { formda: true },
        ),
      kapat,
    );
  };
  const degerArama =
    (ozellik: number) =>
    async (
      aranan: string,
    ): Promise<
      | { tamam: true; veri: { kayitlar: Secilen[]; dahaVar: boolean } }
      | Exclude<Awaited<ReturnType<typeof panelIstegi>>, { tamam: true }>
    > => {
      const sonuc = await panelIstegi<{ degerler: Deger[] }>(
        `${trendyolUclari.degerAra}?${new URLSearchParams({
          kategori: String(veri.kategori.kimlik),
          ozellik: String(ozellik),
          ara: aranan,
        })}`,
      );
      return sonuc.tamam
        ? {
            tamam: true,
            veri: {
              kayitlar: sonuc.veri.degerler.map((d) => ({ kimlik: String(d.kimlik), ad: d.ad })),
              dahaVar: false,
            },
          }
        : sonuc;
    };
  if (veri.ozellikler.length === 0) {
    return <p>{metin("yonetim.trendyol.ozellik.ozellikYok")}</p>;
  }
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      {veri.kategori.kalkti ? (
        <Uyari tur="uyari">{metin("yonetim.trendyol.ozellik.kalkti")}</Uyari>
      ) : null}
      <p className="text-soluk-yazi">
        {doldur(metin("yonetim.trendyol.ozellik.urunSayisi"), { sayi: String(veri.urunSayisi) })}
      </p>
      <ul
        aria-label={metin("yonetim.trendyol.ozellik.tablo")}
        className="m-0 flex list-none flex-col gap-4 p-0"
      >
        {veri.ozellikler.map((o, sira) => {
          const s = satirlar[o.ozellik] ?? { secim: yok, sabitDeger: undefined, sabitMetin: "" };
          const tur = o.varyant
            ? o.zorunlu
              ? "varyantZorunlu"
              : "varyant"
            : o.zorunlu
              ? "zorunlu"
              : "istegeBagli";
          return (
            <li
              key={o.ozellik}
              className="grid gap-2 border-b border-kenar pb-4 tablet:grid-cols-3"
            >
              <span className="flex flex-wrap items-center gap-2 self-start tablet:flex-col tablet:items-start">
                <span className="font-kalin">{o.ad}</span>
                <Rozet tur={o.zorunlu ? "uyari" : "ikincil"}>
                  {metin(`yonetim.trendyol.ozellik.${tur}`)}
                </Rozet>
                {o.kalkti ? (
                  <Rozet tur="tehlike">{metin("yonetim.trendyol.ozellik.trendyoldaKalkti")}</Rozet>
                ) : null}
              </span>
              <div className="flex min-w-0 flex-col gap-2 tablet:col-span-2">
                <PanelAlani
                  ad={`ozellikler.${sira}`}
                  etiket={doldur(metin("yonetim.trendyol.ozellik.karsilik"), { ad: o.ad })}
                  zorunlu={o.zorunlu}
                >
                  {(alan) => (
                    <SecimKutusu
                      value={s.secim}
                      onValueChange={(yeni) => degistir(o.ozellik, { secim: yeni })}
                    >
                      <SecimTetikleyici {...alan}>
                        <SecimDegeri />
                      </SecimTetikleyici>
                      <SecimListesi>
                        <SecimOgesi value={yok}>
                          {metin(
                            o.zorunlu
                              ? "yonetim.trendyol.ozellik.secin"
                              : "yonetim.trendyol.ozellik.gonderilmez",
                          )}
                        </SecimOgesi>
                        {veri.secenekAdlari.map((ad) => (
                          <SecimOgesi key={`s:${ad}`} value={`secenek:${ad}`}>
                            {doldur(metin("yonetim.trendyol.ozellik.secenek"), { ad })}
                          </SecimOgesi>
                        ))}
                        {/* Kayıtlı seçenek adı artık hiçbir üründe yoksa yine seçili görünür. */}
                        {s.secim.startsWith("secenek:") &&
                        !veri.secenekAdlari.includes(s.secim.slice(8)) ? (
                          <SecimOgesi value={s.secim}>
                            {doldur(metin("yonetim.trendyol.ozellik.secenek"), {
                              ad: s.secim.slice(8),
                            })}
                          </SecimOgesi>
                        ) : null}
                        {veri.magazaOzellikleri.map((m) => (
                          <SecimOgesi key={m.kimlik} value={`ozellik:${m.kimlik}`}>
                            {doldur(metin("yonetim.trendyol.ozellik.magazaOzelligi"), { ad: m.ad })}
                          </SecimOgesi>
                        ))}
                        <SecimOgesi value={sabit}>
                          {metin("yonetim.trendyol.ozellik.sabit")}
                        </SecimOgesi>
                      </SecimListesi>
                    </SecimKutusu>
                  )}
                </PanelAlani>
                {s.secim === sabit ? (
                  <div className="flex flex-col gap-2">
                    <KayitArama
                      etiket={doldur(metin("yonetim.trendyol.ozellik.sabitDeger"), { ad: o.ad })}
                      aciklama={metin("yonetim.trendyol.ozellik.sabitDegerAciklama")}
                      secili={s.sabitDeger}
                      sec={(kayit) => degistir(o.ozellik, { sabitDeger: kayit })}
                      ara={degerArama(o.ozellik)}
                    />
                    {o.eslesme?.sabitDeger?.kalkti === true &&
                    s.sabitDeger?.kimlik === String(o.eslesme.sabitDeger.kimlik) ? (
                      <Uyari tur="uyari">
                        {doldur(metin("yonetim.trendyol.ozellik.sabitKalkti"), {
                          deger: o.eslesme.sabitDeger.ad,
                        })}
                      </Uyari>
                    ) : null}
                    {o.ozelDeger && s.sabitDeger === undefined ? (
                      <PanelAlani
                        ad={`ozellikler.${sira}.sabitMetin`}
                        etiket={doldur(metin("yonetim.trendyol.ozellik.kendiDegeri"), { ad: o.ad })}
                        aciklama={metin("yonetim.trendyol.ozellik.kendiDegeriAciklama")}
                        zorunlu={false}
                      >
                        {(alan) => (
                          <GirisAlani
                            {...alan}
                            value={s.sabitMetin}
                            onChange={(olay) =>
                              degistir(o.ozellik, { sabitMetin: olay.target.value })
                            }
                          />
                        )}
                      </PanelAlani>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
      {degerSatirlari.length === 0 ? null : (
        <section aria-labelledby="trendyol-eslesmeyenler" className="flex flex-col gap-3">
          <h3
            id="trendyol-eslesmeyenler"
            className="font-baslik text-baslik-4 font-baslik-kalinligi"
          >
            {metin("yonetim.trendyol.ozellik.eslesmeyenler")}
          </h3>
          <p className="text-kucuk text-soluk-yazi">
            {metin("yonetim.trendyol.ozellik.eslesmeyenlerAciklama")}
          </p>
          {degerSatirlari.map(({ ozellik, deger }, sira) => {
            const anahtar = `${ozellik.ozellik}:${deger}`;
            return (
              <KayitArama
                key={anahtar}
                etiket={doldur(metin("yonetim.trendyol.ozellik.degerAdli"), {
                  ozellik: ozellik.ad,
                  deger,
                })}
                secili={degerler[anahtar]}
                sec={(kayit) => {
                  setDegerler((onceki) => ({ ...onceki, [anahtar]: kayit }));
                  setDegisti(true);
                  degisince(true);
                }}
                {...(pf.hata(`degerler.${sira}`) === undefined
                  ? {}
                  : { hata: pf.hata(`degerler.${sira}`) as string })}
                ara={degerArama(ozellik.ozellik)}
              />
            );
          })}
        </section>
      )}
      {eksikSayisi > 0 ? (
        <Uyari tur="uyari">
          {doldur(metin("yonetim.trendyol.ozellik.eksikUyari"), { sayi: String(eksikSayisi) })}
        </Uyari>
      ) : null}
      <p className="text-kucuk text-soluk-yazi">{metin("yonetim.trendyol.ozellik.ipucu")}</p>
      <KaydetCubugu vazgec={vazgec} kaydetEtiketi={metin("ortak.islem.kaydet")} />
    </PanelFormu>
  );
}
