"use client";
// Ürünler listesinin Trendyol eki, ekranı (kart 0387, karar 0232; taslak "Ekran: ürünlerde Trendyol durumu ve
// gönderme"): Trendyol sütunu (durum rozeti ve altında kısa neden), süzgecin adları ve toplu işlemler. "Trendyol'a
// gönder" penceresi önce önizler (gönderilecekler, gönderilemeyenler nedenleriyle ve eşleştirmeye bağlantıyla,
// sonucu beklenenler), sonra yalnız gönderilebilenleri gönderir; gönderilemeyenler listenin sonucunda nedeniyle
// söylenir. "Trendyol'da satıştan kaldır" onay sorar.
import { useEffect, useRef, useState } from "react";
import { Baglanti } from "../../../../bilesenler/parcalar/baglanti";
import { Dugme } from "../../../../bilesenler/parcalar/dugme";
import {
  Pencere,
  PencereAciklamasi,
  PencereAlti,
  PencereBasligi,
  PencereIcerigi,
  PencereUstu,
} from "../../../../bilesenler/parcalar/pencere";
import { Rozet } from "../../../../bilesenler/parcalar/rozet";
import { Uyari } from "../../../../bilesenler/parcalar/uyari";
import { YukleniyorGostergesi } from "../../../../bilesenler/parcalar/yukleniyor";
import type { TrendyolUrunSuzgeci } from "../../../kayitlar/eklentiler";
import type { TopluSonuc } from "../../../kayitlar/liste";
import { doldur } from "../../../metinler/doldur";
import type { MetinAnahtari } from "../../../metinler/metin";
import { usePanelMetni } from "../../../metinler/panel-metni";
import { trendyolKategorileriAdresi } from "../../../yonetim-paneli/adresler";
import type { SutunTanimi, TopluIslemTanimi } from "../../../yonetim-paneli/liste/liste";
import { panelIstegi } from "../../../yonetim-paneli/panel-istegi";
import type { UrunSatiri } from "../../../yonetim-paneli/urunler/veri";
import type { TrendyolSatirBilgisi } from "../urun-listesi-verisi";
import { trendyolUclari } from "./tanimlar";

// Durumun rozeti: renk ve yazı birlikte.
export const trendyolRozetleri = {
  satista: "basari",
  "onay-bekliyor": "uyari",
  gonderiliyor: "birincil",
  reddedildi: "tehlike",
  "esitleme-hatasi": "tehlike",
  gonderilemez: "ikincil",
  gonderilmedi: "cerceveli",
  "satistan-kaldirildi": "cerceveli",
} as const satisfies Record<
  TrendyolUrunSuzgeci,
  "basari" | "uyari" | "birincil" | "tehlike" | "ikincil" | "cerceveli"
>;
export const trendyolDurumAdi = (durum: TrendyolUrunSuzgeci): MetinAnahtari =>
  `yonetim.trendyol.urunDurumu.${durum}`;

const bilgisi = (satir: UrunSatiri): TrendyolSatirBilgisi | undefined =>
  satir.ekler["trendyol"] as TrendyolSatirBilgisi | undefined;

function TrendyolHucresi({ satir, telefon }: { satir: UrunSatiri; telefon?: boolean }) {
  const metin = usePanelMetni();
  const b = bilgisi(satir);
  if (b === undefined) return null;
  return (
    <span className={telefon ? "flex flex-col items-end gap-1" : "flex flex-col items-start gap-1"}>
      <Rozet tur={trendyolRozetleri[b.durum]}>
        {telefon
          ? doldur(metin("yonetim.trendyol.urunListesi.telefonDurum"), {
              durum: metin(trendyolDurumAdi(b.durum)),
            })
          : metin(trendyolDurumAdi(b.durum))}
      </Rozet>
      {b.stok === undefined ? null : (
        <span className="text-kucuk text-soluk-yazi">
          {doldur(metin("yonetim.trendyol.urunListesi.stok"), { sayi: b.stok })}
        </span>
      )}
      {b.neden === undefined ? null : (
        <span className="text-kucuk break-words text-soluk-yazi">{b.neden}</span>
      )}
    </span>
  );
}

type Onizleme = {
  gonderilecek: { kimlik: string; ad: string; yeniden: boolean }[];
  gonderilemez: { kimlik: string; ad: string; nedenler: string[] }[];
  bekleyen: { kimlik: string; ad: string }[];
};

function GonderimPenceresi({
  urunler,
  kapat,
  bitti,
}: {
  urunler: readonly { kimlik: string; ad: string }[];
  kapat: () => void;
  bitti: (sonuc: TopluSonuc) => void;
}) {
  const metin = usePanelMetni();
  const [onizleme, setOnizleme] = useState<Onizleme | null>(null);
  const [hata, setHata] = useState(false);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const bitiyor = useRef(false);
  const kimlikler = urunler.map((u) => u.kimlik).join(",");
  useEffect(() => {
    let iptal = false;
    void panelIstegi<Onizleme>(trendyolUclari.onizle, { urunler: kimlikler.split(",") }).then(
      (sonuc) => {
        if (iptal) return;
        if (sonuc.tamam) setOnizleme(sonuc.veri);
        else setHata(true);
      },
    );
    return () => {
      iptal = true;
    };
  }, [kimlikler]);
  const gonder = async () => {
    if (onizleme === null || gonderiliyor) return;
    setGonderiliyor(true);
    setHata(false);
    const islenemeyen = [
      ...onizleme.gonderilemez.map((u) => ({ anahtar: u.kimlik, kod: "gonderilemez" })),
      ...onizleme.bekleyen.map((u) => ({ anahtar: u.kimlik, kod: "bekliyor" })),
    ];
    if (onizleme.gonderilecek.length === 0) {
      bitiyor.current = true;
      bitti({ islenen: [], islenemeyen });
      return;
    }
    const sonuc = await panelIstegi<TopluSonuc>(trendyolUclari.gonder, {
      urunler: onizleme.gonderilecek.map((u) => u.kimlik),
    });
    setGonderiliyor(false);
    if (!sonuc.tamam) {
      setHata(true);
      return;
    }
    bitiyor.current = true;
    bitti({
      islenen: sonuc.veri.islenen,
      islenemeyen: [...islenemeyen, ...sonuc.veri.islenemeyen],
    });
  };
  const ad = (kimlik: string) => urunler.find((u) => u.kimlik === kimlik)?.ad ?? "";
  return (
    <Pencere open onOpenChange={(acik) => (acik ? undefined : kapat())}>
      <PencereIcerigi
        kapatEtiketi={metin("ortak.parca.kapat")}
        genislik="orta"
        // İşlem bitince odak listedeki sonuca gider (liste verir).
        onCloseAutoFocus={(olay) => {
          if (bitiyor.current) olay.preventDefault();
        }}
      >
        <PencereUstu>
          <PencereBasligi>
            {doldur(metin("yonetim.trendyol.gonderim.baslik"), { sayi: String(urunler.length) })}
          </PencereBasligi>
          <PencereAciklamasi>{metin("yonetim.trendyol.gonderim.aciklama")}</PencereAciklamasi>
        </PencereUstu>
        {hata ? <Uyari tur="tehlike">{metin("yonetim.trendyol.hata.genel")}</Uyari> : null}
        {onizleme === null ? (
          hata ? null : (
            <YukleniyorGostergesi etiket={metin("yonetim.trendyol.gonderim.hazirlaniyor")} />
          )
        ) : (
          <div className="flex flex-col gap-4">
            {onizleme.gonderilecek.length === 0 ? null : (
              <section aria-labelledby="ty-gonderilecek" className="flex flex-col gap-2">
                <h3 id="ty-gonderilecek" className="font-govde text-govde font-kalin">
                  {doldur(metin("yonetim.trendyol.gonderim.gonderilecek"), {
                    sayi: String(onizleme.gonderilecek.length),
                  })}
                </h3>
                <ul className="flex flex-col gap-1">
                  {onizleme.gonderilecek.map((u) => (
                    <li key={u.kimlik}>
                      {u.yeniden
                        ? doldur(metin("yonetim.trendyol.gonderim.yeniden"), { ad: u.ad })
                        : u.ad}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {onizleme.gonderilemez.length === 0 ? null : (
              <section aria-labelledby="ty-gonderilemez" className="flex flex-col gap-2">
                <h3 id="ty-gonderilemez" className="font-govde text-govde font-kalin">
                  {doldur(metin("yonetim.trendyol.gonderim.gonderilemez"), {
                    sayi: String(onizleme.gonderilemez.length),
                  })}
                </h3>
                <ul className="flex flex-col gap-2">
                  {onizleme.gonderilemez.map((u) => (
                    <li key={u.kimlik} className="flex flex-col">
                      <span className="font-kalin">{u.ad || ad(u.kimlik)}</span>
                      <span className="text-kucuk text-soluk-yazi">
                        {u.nedenler.join(metin("yonetim.trendyol.gonderim.ayrac"))}
                      </span>
                    </li>
                  ))}
                </ul>
                <Baglanti href={trendyolKategorileriAdresi} className="self-start">
                  {metin("yonetim.trendyol.gonderim.eslestir")}
                </Baglanti>
              </section>
            )}
            {onizleme.bekleyen.length === 0 ? null : (
              <p className="text-kucuk text-soluk-yazi">
                {doldur(metin("yonetim.trendyol.gonderim.bekleyen"), {
                  sayi: String(onizleme.bekleyen.length),
                })}
              </p>
            )}
            <p className="text-kucuk text-soluk-yazi">{metin("yonetim.trendyol.gonderim.ipucu")}</p>
          </div>
        )}
        <PencereAlti>
          <Dugme tur="cerceveli" onClick={kapat}>
            {metin("ortak.islem.vazgec")}
          </Dugme>
          <Dugme
            aria-disabled={onizleme === null || onizleme.gonderilecek.length === 0 || gonderiliyor}
            onClick={() => {
              if (onizleme !== null && onizleme.gonderilecek.length > 0) void gonder();
            }}
          >
            {onizleme === null
              ? metin("yonetim.trendyol.gonderim.gonder")
              : doldur(metin("yonetim.trendyol.gonderim.gonderSayili"), {
                  sayi: String(onizleme.gonderilecek.length),
                })}
          </Dugme>
        </PencereAlti>
      </PencereIcerigi>
    </Pencere>
  );
}

const nedenler: Record<string, MetinAnahtari> = {
  gonderilemez: "yonetim.trendyol.toplu.neden.gonderilemez",
  bekliyor: "yonetim.trendyol.toplu.neden.bekliyor",
  gonderilmedi: "yonetim.trendyol.toplu.neden.gonderilmedi",
  kaldirildi: "yonetim.trendyol.toplu.neden.kaldirildi",
  onaylanmadi: "yonetim.trendyol.toplu.neden.onaylanmadi",
  bulunamadi: "yonetim.trendyol.toplu.neden.bulunamadi",
};

// Ekin ekranı: sütun, telefon satırı, süzgecin adları ve toplu işlemler (izni olanlar).
export const useTrendyolUrunListesiEki = (topluIslemler: readonly string[]) => {
  const metin = usePanelMetni();
  const neden = (kod: string) => metin(nedenler[kod] ?? "yonetim.trendyol.toplu.neden.genel");
  const sutun: SutunTanimi<UrunSatiri> = {
    kod: "trendyol",
    baslik: metin("yonetim.trendyol.urunListesi.sutun"),
    hucre: (satir) => <TrendyolHucresi satir={satir} />,
  };
  const islemler: TopluIslemTanimi<UrunSatiri>[] = [];
  if (topluIslemler.includes("trendyol-gonder")) {
    islemler.push({
      tur: "pencere",
      kod: "trendyol-gonder",
      ad: metin("yonetim.trendyol.toplu.gonder"),
      pencere: ({ satirlar, kapat, bitti }) => (
        <GonderimPenceresi
          urunler={satirlar.map((s) => ({ kimlik: s.kimlik, ad: s.ad }))}
          kapat={kapat}
          bitti={bitti}
        />
      ),
      basari: (sayi) =>
        doldur(metin("yonetim.trendyol.toplu.gonderBasari"), { sayi: String(sayi) }),
      neden,
    });
  }
  if (topluIslemler.includes("trendyol-kaldir")) {
    islemler.push({
      kod: "trendyol-kaldir",
      ad: metin("yonetim.trendyol.toplu.kaldir"),
      onay: (sayi) => ({
        baslik: doldur(metin("yonetim.trendyol.toplu.kaldirBaslik"), { sayi: String(sayi) }),
        aciklama: metin("yonetim.trendyol.toplu.kaldirAciklama"),
        onayEtiketi: metin("yonetim.trendyol.toplu.kaldir"),
      }),
      uc: trendyolUclari.kaldir,
      govde: (satirlar) => ({ urunler: satirlar.map((s) => s.kimlik) }),
      basari: (sayi) =>
        doldur(metin("yonetim.trendyol.toplu.kaldirBasari"), { sayi: String(sayi) }),
      neden,
    });
  }
  return {
    sutun,
    telefon: (satir: UrunSatiri) => <TrendyolHucresi satir={satir} telefon />,
    suzgecAdi: {
      ad: metin("yonetim.trendyol.urunListesi.suzgec"),
      secenek: (deger: string) => metin(trendyolDurumAdi(deger as TrendyolUrunSuzgeci)),
    },
    topluIslemler: islemler,
  };
};
