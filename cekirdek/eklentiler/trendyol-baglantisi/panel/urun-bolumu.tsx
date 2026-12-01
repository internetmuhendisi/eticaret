"use client";
// Ürün ekranının Trendyol bölümü (kart 0387, karar 0232; taslak "Ekran: ürün ekranının Trendyol bölümü"): sağ
// sütunda durum rozeti, reddin ya da eşitleme hatasının Trendyol'un metniyle nedeni, gönderilememe nedenleri, Trendyol
// kategorisi (ürüne özel seçim yan pencerede), barkod, Trendyol'a gidecek fiyat ve stok, son eşitleme. Eylemler:
// Trendyol'a gönder (ya da yeniden gönder), Trendyol'da gör, Trendyol'da satıştan kaldır (onayla). Değişiklikler
// uçlara gider (Trendyol'a istek göndermez), sonra sayfa yenilenir. Bölüm ürünün formunun dışındaki işlemlerdir:
// düğmeler formu göndermez.
import { useState } from "react";
import { Baglanti } from "../../../../bilesenler/parcalar/baglanti";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import { Kart } from "../../../../bilesenler/parcalar/kart";
import { OnayPenceresi } from "../../../../bilesenler/parcalar/onay-penceresi";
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
import { usePanelIslemi } from "../../../yonetim-paneli/panel-islemi";
import { panelIstegi } from "../../../yonetim-paneli/panel-istegi";
import type { TrendyolUrunBolumuVerisi } from "../urun-bolumu-verisi";
import { trendyolHataMetinleri, trendyolUclari } from "./tanimlar";
import { trendyolDurumAdi, trendyolRozetleri } from "./urun-listesi";

type Secilen = { kimlik: string; ad: string };

export function TrendyolUrunBolumu({
  veri,
  gonderebilir,
}: {
  veri: TrendyolUrunBolumuVerisi;
  gonderebilir: boolean;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const [kategoriAcik, setKategoriAcik] = useState(false);
  const [kaldirOnayi, setKaldirOnayi] = useState(false);
  const [suruyor, setSuruyor] = useState(false);
  const gonder = async () => {
    if (suruyor) return;
    setSuruyor(true);
    const sonuc = await islem<{ islenen: string[]; islenemeyen: { kod: string }[] }>(
      trendyolUclari.gonder,
      { urunler: [veri.urun] },
      "yonetim.trendyol.urunBolumu.gonderildi",
      {
        bildirim: (s) =>
          s.islenen.length > 0
            ? { tur: "basari", metin: "yonetim.trendyol.urunBolumu.gonderildi" }
            : { tur: "tehlike", metin: "yonetim.trendyol.urunBolumu.gonderilemedi" },
      },
    );
    void sonuc;
    setSuruyor(false);
  };
  const kaldir = async () => {
    await islem(
      trendyolUclari.kaldir,
      { urunler: [veri.urun] },
      "yonetim.trendyol.urunBolumu.kaldirildi",
    );
  };
  const satistaGorunur = veri.durum === "satista" && veri.adres !== null;
  const kaldirilabilir =
    gonderebilir && veri.olusturuldu && veri.durum !== "satistan-kaldirildi" && !veri.bekliyor;
  const gonderilebilir = gonderebilir && !veri.bekliyor && veri.eksikler.length === 0;
  return (
    <Kart
      role="region"
      aria-labelledby="trendyol-bolumu-baslik"
      id="trendyol"
      className="flex min-w-0 scroll-mt-4 flex-col gap-4 p-4 tablet:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="trendyol-bolumu-baslik" className="font-baslik text-baslik-4 font-baslik-kalinligi">
          {metin("yonetim.trendyol.urunBolumu.baslik")}
        </h2>
        <Rozet tur={trendyolRozetleri[veri.durum]}>{metin(trendyolDurumAdi(veri.durum))}</Rozet>
      </div>
      {veri.durum === "reddedildi" || veri.durum === "esitleme-hatasi" ? (
        <Uyari
          tur="tehlike"
          baslik={metin(
            veri.durum === "reddedildi"
              ? "yonetim.trendyol.urunBolumu.reddedildi"
              : "yonetim.trendyol.urunBolumu.esitlemeHatasi",
          )}
        >
          <span className="flex flex-col gap-1">
            {veri.durumZamani === null ? null : <span>{veri.durumZamani}</span>}
            {veri.nedenler.length === 0 ? (
              <span>{metin("yonetim.trendyol.urunBolumu.nedenYok")}</span>
            ) : (
              <ul className="list-disc ps-5">
                {veri.nedenler.map((neden, sira) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: aynı metin iki kez gelebilir, sıra değişmez.
                  <li key={sira}>{neden}</li>
                ))}
              </ul>
            )}
            <span>{metin("yonetim.trendyol.urunBolumu.duzeltipGonder")}</span>
          </span>
        </Uyari>
      ) : null}
      {veri.eksikler.length === 0 ? null : (
        <Uyari tur="uyari" baslik={metin("yonetim.trendyol.urunBolumu.gonderilemez")}>
          <ul className="list-disc ps-5">
            {veri.eksikler.map((eksik, sira) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: aynı metin iki kez gelebilir, sıra değişmez.
              <li key={sira}>{eksik}</li>
            ))}
          </ul>
        </Uyari>
      )}
      <dl className="grid grid-cols-1 gap-x-4 gap-y-2 text-kucuk">
        <dt className="text-soluk-yazi">{metin("yonetim.trendyol.urunBolumu.kategori")}</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <span>
            {veri.kategori === null
              ? metin(
                  veri.belirsiz
                    ? "yonetim.trendyol.urunBolumu.kategoriBelirsiz"
                    : "yonetim.trendyol.urunBolumu.kategoriYok",
                )
              : doldur(
                  metin(
                    veri.kategori.ozel
                      ? "yonetim.trendyol.urunBolumu.kategoriOzel"
                      : "yonetim.trendyol.urunBolumu.kategoriKategoriden",
                  ),
                  { yol: veri.kategori.yol },
                )}
          </span>
          {gonderebilir ? (
            <Dugme tur="sade" onClick={() => setKategoriAcik(true)}>
              {metin("yonetim.trendyol.urunBolumu.kategoriDegistir")}
            </Dugme>
          ) : null}
        </dd>
        <dt className="text-soluk-yazi">{metin("yonetim.trendyol.urunBolumu.barkod")}</dt>
        <dd>
          {veri.barkodlar.length === 0
            ? metin("yonetim.trendyol.urunBolumu.yok")
            : veri.barkodlar.length === 1
              ? veri.barkodlar[0]
              : doldur(metin("yonetim.trendyol.urunBolumu.barkodSayisi"), {
                  sayi: String(veri.barkodlar.length),
                })}
        </dd>
        <dt className="text-soluk-yazi">{metin("yonetim.trendyol.urunBolumu.fiyat")}</dt>
        <dd>{veri.fiyat ?? metin("yonetim.trendyol.urunBolumu.yok")}</dd>
        <dt className="text-soluk-yazi">{metin("yonetim.trendyol.urunBolumu.stok")}</dt>
        <dd>{veri.stok ?? metin("yonetim.trendyol.urunBolumu.yok")}</dd>
        <dt className="text-soluk-yazi">{metin("yonetim.trendyol.urunBolumu.sonEsitleme")}</dt>
        <dd>{veri.sonEsitleme ?? metin("yonetim.trendyol.urunBolumu.henuzYok")}</dd>
      </dl>
      <div className="flex flex-wrap gap-2">
        {gonderilebilir ? (
          <Dugme
            tur={veri.durum === "satista" ? "cerceveli" : "birincil"}
            aria-disabled={suruyor}
            onClick={() => void gonder()}
          >
            {metin(
              veri.olusturuldu
                ? "yonetim.trendyol.urunBolumu.yenidenGonder"
                : "yonetim.trendyol.urunBolumu.gonder",
            )}
          </Dugme>
        ) : null}
        {satistaGorunur ? (
          <Baglanti href={veri.adres as string} target="_blank" rel="noopener noreferrer">
            {metin("yonetim.trendyol.urunBolumu.trendyoldaGor")}
          </Baglanti>
        ) : null}
        {kaldirilabilir ? (
          <Dugme tur="sade" onClick={() => setKaldirOnayi(true)}>
            {metin("yonetim.trendyol.urunBolumu.kaldir")}
          </Dugme>
        ) : null}
      </div>
      <p className="text-kucuk text-soluk-yazi">{metin("yonetim.trendyol.urunBolumu.ipucu")}</p>
      <OnayPenceresi
        acik={kaldirOnayi}
        acikDegisince={setKaldirOnayi}
        baslik={metin("yonetim.trendyol.urunBolumu.kaldirOnay")}
        aciklama={metin("yonetim.trendyol.toplu.kaldirAciklama")}
        onayEtiketi={metin("yonetim.trendyol.urunBolumu.kaldir")}
        vazgecEtiketi={metin("ortak.islem.vazgec")}
        onayla={kaldir}
        tur="tehlike"
      />
      <UrunKategoriPenceresi
        acik={kategoriAcik}
        kapat={() => setKategoriAcik(false)}
        urun={veri.urun}
        secili={veri.kategori?.ozel === true ? { kimlik: "", ad: veri.kategori.yol } : undefined}
        ozel={veri.kategori?.ozel === true}
      />
    </Kart>
  );
}

function UrunKategoriPenceresi({
  acik,
  kapat,
  urun,
  secili,
  ozel,
}: {
  acik: boolean;
  kapat: () => void;
  urun: string;
  secili: Secilen | undefined;
  ozel: boolean;
}) {
  const metin = usePanelMetni();
  return (
    <YanPencere open={acik} onOpenChange={(a) => (a ? undefined : kapat())}>
      {acik ? (
        <YanPencereIcerigi kapatEtiketi={metin("ortak.parca.kapat")} className="tablet:max-w-form">
          <YanPencereUstu>
            <YanPencereBasligi>
              {metin("yonetim.trendyol.urunBolumu.kategoriBaslik")}
            </YanPencereBasligi>
            <YanPencereAciklamasi>
              {metin("yonetim.trendyol.urunBolumu.kategoriAciklama")}
            </YanPencereAciklamasi>
          </YanPencereUstu>
          <UrunKategoriFormu urun={urun} secili={secili} ozel={ozel} kapat={kapat} />
        </YanPencereIcerigi>
      ) : null}
    </YanPencere>
  );
}

function UrunKategoriFormu({
  urun,
  secili,
  ozel,
  kapat,
}: {
  urun: string;
  secili: Secilen | undefined;
  ozel: boolean;
  kapat: () => void;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(kodluHataMetni(trendyolHataMetinleri));
  const [secilen, setSecilen] = useState<Secilen | undefined>(secili);
  const [degisti, setDegisti] = useState(false);
  const { pf, kaydet } = useKodluForm(trendyolHataMetinleri, ["trendyolKategori"], degisti);
  const yaz = (trendyolKategori: number | null, basari: "kaydedildi" | "kaldirildi") =>
    void kaydet(
      () =>
        islem(
          trendyolUclari.urunKategorisi,
          { urun, trendyolKategori },
          `yonetim.trendyol.urunBolumu.kategori${basari === "kaydedildi" ? "Kaydedildi" : "Kaldirildi"}`,
          { formda: true },
        ),
      kapat,
    );
  return (
    <PanelFormu
      durum={pf}
      gonder={() => {
        if (secilen === undefined) {
          pf.hatalariGoster({ trendyolKategori: metin("yonetim.trendyol.hata.kategori-gerekli") });
          return;
        }
        yaz(Number(secilen.kimlik), "kaydedildi");
      }}
    >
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
      {ozel ? (
        <Dugme tur="cerceveli" className="self-start" onClick={() => yaz(null, "kaldirildi")}>
          {metin("yonetim.trendyol.urunBolumu.kategoriKaldir")}
        </Dugme>
      ) : null}
      <KaydetCubugu vazgec={kapat} kaydetEtiketi={metin("ortak.islem.kaydet")} />
    </PanelFormu>
  );
}
