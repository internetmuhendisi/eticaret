"use client";
// Yönlendirmeler ekranı (kart 0472, karar 0269; taslak: planlar/tasarim-yonu/gorunurluk.html "Panel: yönlendirmeler").
// Liste motoruyla: eski adres, gittiği yer, nasıl oluştuğu (Elle, Ad değişince), eklendiği gün; masaüstünde tablo,
// telefonda her yönlendirme bir kart. Elle eklenen yönlendirme yan pencerede eklenir ve düzenlenir, onay
// penceresiyle kaldırılır; ad değişince oluşanın düğmesi yoktur (kaldırılamaz). Kurallar servistedir: ekran yalnız
// gönderir, hatayı alanın altında söyler.
import { createContext, type ReactNode, useContext, useRef, useState } from "react";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { useCizimdenSonraOdak } from "../../../bilesenler/parcalar/cizimden-sonra-odak";
import { IkonDugmesi } from "../../../bilesenler/parcalar/dugme";
import { GirisAlani } from "../../../bilesenler/parcalar/giris-alani";
import { OnayPenceresi } from "../../../bilesenler/parcalar/onay-penceresi";
import { Rozet } from "../../../bilesenler/parcalar/rozet";
import { SecenekGrubu } from "../../../bilesenler/parcalar/secenek-grubu";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import {
  YanPencere,
  YanPencereAciklamasi,
  YanPencereBasligi,
  YanPencereIcerigi,
  YanPencereUstu,
} from "../../../bilesenler/parcalar/yan-pencere";
import type { AdresliKayitTuru } from "../../kayitlar/adres";
import {
  type YonlendirmeHatasi,
  yonlendirmeHatalari,
  yonlendirmeSinirlari,
} from "../../kayitlar/yonlendirme";
import { doldur } from "../../metinler/doldur";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import type { BulunanKayit } from "../../moduller/urun/kayit-arama";
import { EylemDugmesi } from "../eylem-dugmesi";
import { AlanKabi, KaydetCubugu, PanelAlani, PanelFormu, usePanelFormu } from "../form/panel-formu";
import { useKapatmaSorusu } from "../kapatma-sorusu";
import { KayitArama } from "../kayit-arama";
import { Liste, type SutunTanimi } from "../liste/liste";
import type { ListeDurumu, ListeVerisi } from "../liste/tanim";
import { usePanelIslemi } from "../panel-islemi";
import type { PanelHatasi } from "../panel-istegi";
import { type YonlendirmeNasil, yonlendirmeListesiTanimi } from "./liste-tanimi";
import type { YonlendirmeSatiri } from "./veri";

export const yonlendirmeUclari = {
  ekle: "yonlendirme-ekle",
  degistir: "yonlendirme-degistir",
  sil: "yonlendirme-sil",
} as const;

// Formdaki hedef seçimi: kaydın türü ya da sitede bir adres.
const hedefSecimleri = [
  "urun",
  "kategori",
  "marka",
  "etiket",
  "sayfa",
  "blog-yazisi",
  "yol",
] as const;
type HedefSecimi = (typeof hedefSecimleri)[number];

type Pencere = { tur: "ekle" } | { tur: "duzenle"; satir: YonlendirmeSatiri } | null;
const EkranBaglami = createContext<{ ac: () => void } | null>(null);

// Hata kodunun metni; sınırlar kayıttan doldurulur, "kaynak-kayit" kaydın türüyle ve adıyla.
const hataYazisi = (
  metin: (anahtar: MetinAnahtari) => string,
  kod: YonlendirmeHatasi,
  kayit?: { kayitTuru?: AdresliKayitTuru; ad?: string },
): string =>
  doldur(
    metin(
      kod === "kaynak-kayit"
        ? `yonetim.yonlendirme.hata.kaynak-kayit.${kayit?.kayitTuru ?? "urun"}`
        : `yonetim.yonlendirme.hata.${kod}`,
    ),
    {
      sayi: String(kod === "sinir" ? yonlendirmeSinirlari.enCok : yonlendirmeSinirlari.yolEnCok),
      ad: kayit?.ad ?? "",
    },
  );
const bilinenKod = (kod: string): kod is YonlendirmeHatasi =>
  (yonlendirmeHatalari as readonly string[]).includes(kod);

const genelHata = (hata: PanelHatasi): MetinAnahtari =>
  hata.kod === "ag"
    ? "yonetim.katalogEkrani.hata.ag"
    : hata.kod === "oturum-yok"
      ? "yonetim.katalogEkrani.hata.oturum"
      : hata.kod === "yetki"
        ? "yonetim.katalogEkrani.hata.yetki"
        : hata.kod === "bulunamadi"
          ? "yonetim.yonlendirme.hata.bulunamadi"
          : "yonetim.katalogEkrani.hata.genel";

export function YonlendirmelerSaglayici({ children }: { children: ReactNode }) {
  const [pencere, setPencere] = useState<Pencere>(null);
  return (
    <EkranBaglami.Provider value={{ ac: () => setPencere({ tur: "ekle" }) }}>
      <PencereBaglami.Provider value={{ pencere, setPencere }}>{children}</PencereBaglami.Provider>
    </EkranBaglami.Provider>
  );
}
const PencereBaglami = createContext<{
  pencere: Pencere;
  setPencere: (pencere: Pencere) => void;
} | null>(null);
const usePencere = () => {
  const baglam = useContext(PencereBaglami);
  if (baglam === null) throw new Error("YonlendirmelerSaglayici yok.");
  return baglam;
};

// Komut çubuğunun asıl eylemi.
export function YonlendirmeEkleDugmesi() {
  const baglam = useContext(EkranBaglami);
  return (
    <EylemDugmesi
      eylem="yonlendirme-ekle"
      asil
      data-yonlendirme-ekle=""
      onClick={() => baglam?.ac()}
    />
  );
}

function Hedef({ satir }: { satir: YonlendirmeSatiri }) {
  const metin = usePanelMetni();
  return (
    <span className="flex min-w-0 flex-col break-words">
      <span>
        <span aria-hidden="true">{metin("yonetim.yonlendirme.ok")}</span>
        {satir.hedefAdresi === null ? (
          satir.hedefYazisi
        ) : (
          <Baglanti href={satir.hedefAdresi} target="_blank" rel="noopener" className="min-h-11">
            {satir.hedefYazisi}
          </Baglanti>
        )}
      </span>
    </span>
  );
}

function NasilRozeti({ nasil }: { nasil: YonlendirmeNasil }) {
  const metin = usePanelMetni();
  return (
    <Rozet tur={nasil === "elle" ? "birincil" : "ikincil"}>
      {metin(`yonetim.yonlendirme.nasil.${nasil}`)}
    </Rozet>
  );
}

function SatirUyarisi({ satir }: { satir: YonlendirmeSatiri }) {
  const metin = usePanelMetni();
  if (satir.uyari === null) return null;
  return (
    <span className="text-kucuk text-tehlike-yazi">
      {doldur(metin(`yonetim.yonlendirme.uyari.${satir.uyari.kod}`), {
        ad: satir.uyari.kod === "etkisiz" ? satir.uyari.ad : "",
      })}
    </span>
  );
}

export function YonlendirmeListesi({
  durum,
  veri,
  degistirebilir,
}: {
  durum: ListeDurumu;
  veri: ListeVerisi<YonlendirmeSatiri> | null;
  // Yöneticinin yonlendirme.degistir izni (sunucudan).
  degistirebilir: boolean;
}) {
  const metin = usePanelMetni();
  const { pencere, setPencere } = usePencere();
  const islem = usePanelIslemi(genelHata);
  const [onay, setOnay] = useState<YonlendirmeSatiri | null>(null);
  const odakla = useCizimdenSonraOdak();
  // Odağın beklediği yeni liste: kaldırılan satır sunucunun cevabıyla kalkar.
  const satirlar = useRef(veri?.satirlar ?? []);
  satirlar.current = veri?.satirlar ?? [];
  const { kapat, kapatmayiIste, degisince, soru } = useKapatmaSorusu(() => setPencere(null));
  const duzenlenen = pencere?.tur === "duzenle" ? pencere.satir : undefined;
  const eylemler = (satir: YonlendirmeSatiri) =>
    degistirebilir && satir.nasil === "elle" ? (
      <span className="flex shrink-0 items-center">
        <IkonDugmesi
          ikon="duzenle"
          etiket={doldur(metin("yonetim.yonlendirme.duzenle"), { kaynak: satir.kaynak })}
          onClick={() => setPencere({ tur: "duzenle", satir })}
        />
        <IkonDugmesi
          ikon="sil"
          etiket={doldur(metin("yonetim.yonlendirme.sil"), { kaynak: satir.kaynak })}
          onClick={() => setOnay(satir)}
        />
      </span>
    ) : null;
  const kaynak = (satir: YonlendirmeSatiri) => (
    <span className="flex min-w-0 flex-col gap-1 break-all">
      {satir.kaynak}
      <SatirUyarisi satir={satir} />
    </span>
  );
  const sutunlar: SutunTanimi<YonlendirmeSatiri>[] = [
    { kod: "kaynak", baslik: metin("yonetim.yonlendirme.sutun.kaynak"), hucre: kaynak },
    {
      kod: "hedef",
      baslik: metin("yonetim.yonlendirme.sutun.hedef"),
      hucre: (satir) => <Hedef satir={satir} />,
    },
    {
      kod: "nasil",
      baslik: metin("yonetim.yonlendirme.sutun.nasil"),
      hucre: (satir) => <NasilRozeti nasil={satir.nasil} />,
    },
    {
      kod: "eklendi",
      baslik: metin("yonetim.yonlendirme.sutun.eklendi"),
      hucre: (satir) => satir.eklendi,
    },
    ...(degistirebilir
      ? [
          {
            kod: "islemler",
            baslik: metin("yonetim.yonlendirme.sutun.islemler"),
            sag: true,
            hucre: eylemler,
          },
        ]
      : []),
  ];
  return (
    <>
      <Liste
        tanim={yonlendirmeListesiTanimi}
        durum={durum}
        veri={veri}
        ad={metin("yonetim.yonlendirme.liste")}
        sutunlar={sutunlar}
        telefon={(satir) => (
          <span className="flex min-w-0 flex-col gap-1">
            {kaynak(satir)}
            <Hedef satir={satir} />
            <span className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex flex-wrap items-center gap-2 text-kucuk text-soluk-yazi">
                <NasilRozeti nasil={satir.nasil} />
                {satir.eklendi}
              </span>
              {eylemler(satir)}
            </span>
          </span>
        )}
        anahtar={(satir) => satir.kimlik}
        satirAdi={(satir) => satir.kaynak}
        suzgecAdlari={{
          nasil: {
            ad: metin("yonetim.yonlendirme.suzgec.nasil"),
            secenek: (deger) => metin(`yonetim.yonlendirme.nasil.${deger as YonlendirmeNasil}`),
          },
        }}
        kayitSecenekleri={{}}
        siralamaAdi={() => metin("yonetim.yonlendirme.siralama.yeni")}
        arama={{
          etiket: metin("yonetim.yonlendirme.ara"),
          yerTutucu: metin("yonetim.yonlendirme.araYer"),
        }}
        bos={{
          ikon: "yonlendirme",
          baslik: metin("yonetim.yonlendirme.bos.baslik"),
          aciklama: metin("yonetim.yonlendirme.bos.metin"),
          ...(degistirebilir ? { eylem: <YonlendirmeEkleDugmesi /> } : {}),
        }}
        topluIslemler={[]}
      />
      <YanPencere
        open={pencere !== null}
        onOpenChange={(acik) => (acik ? undefined : kapatmayiIste())}
      >
        {pencere === null ? null : (
          <YanPencereIcerigi
            kapatEtiketi={metin("ortak.parca.kapat")}
            className="tablet:max-w-metin"
          >
            <YanPencereUstu>
              <YanPencereBasligi>
                {metin(
                  duzenlenen === undefined
                    ? "yonetim.yonlendirme.form.yeni"
                    : "yonetim.yonlendirme.form.duzenleBaslik",
                )}
              </YanPencereBasligi>
              <YanPencereAciklamasi>
                {duzenlenen === undefined
                  ? metin("yonetim.yonlendirme.form.aciklama")
                  : duzenlenen.kaynak}
              </YanPencereAciklamasi>
            </YanPencereUstu>
            {soru}
            <YonlendirmeFormu
              key={duzenlenen?.kimlik ?? "yeni"}
              {...(duzenlenen === undefined ? {} : { satir: duzenlenen })}
              islem={islem}
              kapat={kapat}
              vazgec={kapatmayiIste}
              degisince={degisince}
            />
          </YanPencereIcerigi>
        )}
      </YanPencere>
      <OnayPenceresi
        acik={onay !== null}
        acikDegisince={(acik) => (acik ? undefined : setOnay(null))}
        baslik={metin("yonetim.yonlendirme.silOnay.baslik")}
        aciklama={doldur(metin("yonetim.yonlendirme.silOnay.aciklama"), {
          kaynak: onay?.kaynak ?? "",
        })}
        onayEtiketi={metin("yonetim.yonlendirme.silOnay.onay")}
        vazgecEtiketi={metin("ortak.islem.vazgec")}
        onayla={async () => {
          if (onay === null) return;
          const kimlik = onay.kimlik;
          const sonuc = await islem(
            yonlendirmeUclari.sil,
            { kimlik },
            "yonetim.yonlendirme.silindi",
          );
          // Satır kalkınca odak listenin başındaki "Yönlendirme ekle"ye geçer.
          if (sonuc.tamam) {
            odakla(
              () => document.querySelector<HTMLElement>("[data-yonlendirme-ekle]"),
              () => satirlar.current.every((s) => s.kimlik !== kimlik),
            );
          }
        }}
      />
    </>
  );
}

function YonlendirmeFormu({
  satir,
  islem,
  kapat,
  vazgec,
  degisince,
}: {
  satir?: YonlendirmeSatiri;
  islem: ReturnType<typeof usePanelIslemi>;
  kapat: () => void;
  vazgec: () => void;
  degisince: (degisti: boolean) => void;
}) {
  const metin = usePanelMetni();
  const hedef = satir?.hedef;
  const [kaynak, setKaynak] = useState(satir?.kaynak ?? "");
  const [secim, setSecim] = useState<HedefSecimi>(
    hedef === undefined ? "urun" : hedef.tur === "yol" ? "yol" : hedef.kayitTuru,
  );
  const [kayit, setKayit] = useState<BulunanKayit | undefined>(
    hedef?.tur === "kayit" && hedef.ad !== null
      ? { kimlik: hedef.kimlik, ad: hedef.ad }
      : undefined,
  );
  const [yol, setYol] = useState(hedef?.tur === "yol" ? hedef.yol : "");
  const [degisti, setDegisti] = useState(false);
  const pf = usePanelFormu({ degisti });
  const degistir =
    <T,>(ayarla: (deger: T) => void) =>
    (deger: T) => {
      ayarla(deger);
      setDegisti(true);
      degisince(true);
    };
  const hedefAlani = secim === "yol" ? "hedef.yol" : "hedef.kimlik";
  const kayitHatasi = pf.hata("hedef.kimlik");
  const gonder = async () => {
    if (secim !== "yol" && kayit === undefined) {
      pf.hatalariGoster({ "hedef.kimlik": metin("yonetim.yonlendirme.form.kayitSecin") });
      return;
    }
    const govde = {
      kaynak,
      hedef:
        secim === "yol"
          ? { tur: "yol" as const, yol }
          : {
              tur: "kayit" as const,
              kayitTuru: secim as AdresliKayitTuru,
              kimlik: kayit?.kimlik ?? "",
            },
    };
    const sonuc = await pf.isle(() =>
      satir === undefined
        ? islem(
            yonlendirmeUclari.ekle,
            { yonlendirme: govde },
            "yonetim.yonlendirme.eklendiBildirimi",
            {
              formda: true,
            },
          )
        : islem(
            yonlendirmeUclari.degistir,
            { kimlik: satir.kimlik, yonlendirme: govde },
            "yonetim.yonlendirme.kaydedildi",
            { formda: true },
          ),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      pf.temizle();
      kapat();
      return;
    }
    // Servisin kodu alanın altında; "hedef" hatası seçili hedefin alanına.
    const alanlar: Record<string, string> = {};
    for (const sorun of sonuc.ayrinti) {
      if (!bilinenKod(sorun.kod)) continue;
      const alan = sorun.alan.startsWith("hedef") ? hedefAlani : "kaynak";
      alanlar[alan] ??= hataYazisi(
        metin,
        sorun.kod,
        sorun as { kayitTuru?: AdresliKayitTuru; ad?: string },
      );
    }
    pf.hatalariGoster(alanlar, Object.keys(alanlar).length > 0 ? [] : [metin(genelHata(sonuc))]);
  };
  return (
    <PanelFormu durum={pf} gonder={() => void gonder()}>
      <PanelAlani
        ad="kaynak"
        etiket={metin("yonetim.yonlendirme.form.kaynak")}
        aciklama={metin("yonetim.yonlendirme.form.kaynakIpucu")}
        zorunlu
      >
        {(alan) => (
          <GirisAlani
            {...alan}
            required
            autoComplete="off"
            spellCheck={false}
            value={kaynak}
            onChange={(olay) => degistir(setKaynak)(olay.target.value)}
          />
        )}
      </PanelAlani>
      <AlanKabi ad="hedef.tur" etiket={metin("yonetim.yonlendirme.form.hedefTuru")}>
        <SecenekGrubu
          baslik={metin("yonetim.yonlendirme.form.hedefTuru")}
          etiket={metin("yonetim.yonlendirme.form.hedefTuru")}
          ogeler={hedefSecimleri.map((deger) => ({
            deger,
            ad:
              deger === "yol"
                ? metin("yonetim.yonlendirme.form.hedefTuruYol")
                : metin(`yonetim.yonlendirme.tur.${deger}`),
          }))}
          deger={secim}
          onDegerDegisti={(yeni) => {
            degistir(setSecim)(yeni as HedefSecimi);
            setKayit(undefined);
          }}
          secilemezEki=""
        />
      </AlanKabi>
      {secim === "yol" ? (
        <PanelAlani
          ad="hedef.yol"
          etiket={metin("yonetim.yonlendirme.form.hedefYol")}
          aciklama={metin("yonetim.yonlendirme.form.hedefYolIpucu")}
          zorunlu
        >
          {(alan) => (
            <GirisAlani
              {...alan}
              required
              autoComplete="off"
              spellCheck={false}
              value={yol}
              onChange={(olay) => degistir(setYol)(olay.target.value)}
            />
          )}
        </PanelAlani>
      ) : (
        <AlanKabi ad="hedef.kimlik" etiket={metin(`yonetim.yonlendirme.tur.${secim}`)}>
          <KayitArama
            tur={secim}
            etiket={metin(`yonetim.yonlendirme.tur.${secim}`)}
            secili={kayit}
            sec={degistir(setKayit)}
            {...(kayitHatasi === undefined ? {} : { hata: kayitHatasi })}
          />
        </AlanKabi>
      )}
      <Uyari tur="bilgi">{metin("yonetim.yonlendirme.form.kalici")}</Uyari>
      <KaydetCubugu vazgec={vazgec} kaydetEtiketi={metin("ortak.islem.kaydet")} />
    </PanelFormu>
  );
}
