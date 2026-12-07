"use client";
// Olay ekranlarının tarayıcıdaki parçaları (kart 0441; taslak planlar/tasarim-yonu/olay.html). Kurallar sunucudadır
// (sahip-paneli/olaylar/servis.ts): ekran yalnız boş alanı göndermeden söyler, sunucunun alan kodlarını metne çevirir.
// Değişiklik ekranın gördüğü sürümü gönderir; arada değişen olayda sayfa yenilenir ve çakışma söylenir.
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Dugme } from "../../bilesenler/parcalar/dugme";
import { GirisAlani } from "../../bilesenler/parcalar/giris-alani";
import { SecenekGrubu } from "../../bilesenler/parcalar/secenek-grubu";
import {
  SecimDegeri,
  SecimKutusu,
  SecimListesi,
  SecimOgesi,
  SecimTetikleyici,
} from "../../bilesenler/parcalar/secim-kutusu";
import { UzunMetinAlani } from "../../bilesenler/parcalar/uzun-metin-alani";
import {
  YanPencere,
  YanPencereAciklamasi,
  YanPencereBasligi,
  YanPencereIcerigi,
  YanPencereUstu,
} from "../../bilesenler/parcalar/yan-pencere";
import { doldur } from "../../cekirdek/metinler/doldur";
import type { MetinAnahtari } from "../../cekirdek/metinler/metin";
import { usePanelMetni } from "../../cekirdek/metinler/panel-metni";
import {
  AlanKabi,
  KaydetCubugu,
  PanelAlani,
  PanelFormu,
  usePanelFormu,
} from "../../cekirdek/yonetim-paneli/form/panel-formu";
import { useKapatmaSorusu } from "../../cekirdek/yonetim-paneli/kapatma-sorusu";
import { kodluAlanHatalari, kodluHataMetni } from "../../cekirdek/yonetim-paneli/kodlu-form";
import { usePanelIslemi } from "../../cekirdek/yonetim-paneli/panel-islemi";
import type { PanelHatasi } from "../../cekirdek/yonetim-paneli/panel-istegi";
import { olayAcUcu, olayAdresi, olayDegistirUcu, olayKapatUcu } from "../adresler";
import { type OlayAdimi, type OlayOnemi, type OlayTuru, olayOnemleri, olayTurleri } from "./kayit";

const kodMetinleri = {
  too_small: "sahip.olay.hata.gerekli",
  too_big: "sahip.olay.hata.uzun",
  "kisisel-veri": "sahip.olay.hata.kisiselVeri",
  "zaman-gecersiz": "sahip.olay.hata.zamanGecersiz",
  gelecekte: "sahip.olay.hata.gelecekte",
  "olay-degisti": "sahip.olay.ekran.degisti",
  "olay-kapandi": "sahip.olay.hata.kapandi",
  "kapanis-notuyla": "sahip.olay.hata.kapanisNotuyla",
} as const satisfies Record<string, MetinAnahtari>;
const hataMetni = (hata: PanelHatasi): MetinAnahtari =>
  hata.kod === "bulunamadi" ? "sahip.olay.ekran.bulunamadi" : kodluHataMetni(kodMetinleri)(hata);

// Sunucunun alan kodları alanın altına, ötekiler özete.
const hatalariGoster = (
  pf: ReturnType<typeof usePanelFormu>,
  metin: ReturnType<typeof usePanelMetni>,
  sonuc: PanelHatasi,
  alanlar: readonly string[],
) => {
  const alanHatalari = kodluAlanHatalari(kodMetinleri, sonuc, alanlar);
  pf.hatalariGoster(
    Object.fromEntries(Object.entries(alanHatalari).map(([alan, a]) => [alan, metin(a)])),
    Object.keys(alanHatalari).length > 0 ? [] : [metin(hataMetni(sonuc))],
  );
};

const virgulle = (yazi: string) =>
  yazi
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s !== "");

// --- Olay aç ---

const acmaAlanlari = ["baslik", "tur", "onem", "siteler", "baslangic"] as const;

export function OlayAc() {
  const metin = usePanelMetni();
  const [acik, setAcik] = useState(false);
  const { kapatmayiIste, degisince, soru } = useKapatmaSorusu(() => {
    setAcik(false);
    window.setTimeout(() => document.querySelector<HTMLElement>("[data-olay-ac]")?.focus(), 0);
  });
  return (
    <>
      <Dugme tur="cerceveli" data-olay-ac="" onClick={() => setAcik(true)}>
        {metin("sahip.olay.olayAc")}
      </Dugme>
      <YanPencere open={acik} onOpenChange={(yeni) => (yeni ? setAcik(true) : kapatmayiIste())}>
        {acik ? (
          <YanPencereIcerigi
            kapatEtiketi={metin("ortak.parca.kapat")}
            className="tablet:max-w-form"
          >
            <YanPencereUstu>
              <YanPencereBasligi>{metin("sahip.olay.acmaPenceresi.baslik")}</YanPencereBasligi>
              <YanPencereAciklamasi>
                {metin("sahip.olay.acmaPenceresi.aciklama")}
              </YanPencereAciklamasi>
            </YanPencereUstu>
            {soru}
            <OlayAcFormu degisince={degisince} vazgec={kapatmayiIste} />
          </YanPencereIcerigi>
        ) : null}
      </YanPencere>
    </>
  );
}

function OlayAcFormu({
  degisince,
  vazgec,
}: {
  degisince: (d: boolean) => void;
  vazgec: () => void;
}) {
  const metin = usePanelMetni();
  const router = useRouter();
  const islem = usePanelIslemi(hataMetni);
  const [deger, setDeger] = useState({
    baslik: "",
    tur: "gizli-bilgi" as OlayTuru,
    onem: "kritik" as OlayOnemi,
    siteler: "",
    baslangic: "",
  });
  const degisti = deger.baslik !== "" || deger.siteler !== "" || deger.baslangic !== "";
  const pf = usePanelFormu({ degisti });
  const degistir = <K extends keyof typeof deger>(alan: K, yeni: (typeof deger)[K]) => {
    setDeger((onceki) => ({ ...onceki, [alan]: yeni }));
    degisince(true);
    pf.alaniTemizle(alan);
  };
  const gonder = async () => {
    if (deger.baslik.trim() === "") {
      pf.hatalariGoster({ baslik: metin("sahip.olay.hata.gerekli") });
      return;
    }
    const sonuc = await pf.isle(() =>
      islem<{ kimlik: string }>(
        olayAcUcu,
        { ...deger, siteler: virgulle(deger.siteler) },
        "sahip.olay.ekran.kaydedildi",
        { formda: true },
      ),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      pf.temizle();
      degisince(false);
      router.push(olayAdresi(sonuc.veri.kimlik));
      return;
    }
    hatalariGoster(pf, metin, sonuc, acmaAlanlari);
  };
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <PanelAlani ad="baslik" etiket={metin("sahip.olay.alan.baslik")} zorunlu>
        {(o) => (
          <GirisAlani
            {...o}
            value={deger.baslik}
            onChange={(e) => degistir("baslik", e.target.value)}
          />
        )}
      </PanelAlani>
      <PanelAlani ad="tur" etiket={metin("sahip.olay.alan.tur")} zorunlu>
        {(o) => (
          <SecimKutusu value={deger.tur} onValueChange={(y) => degistir("tur", y as OlayTuru)}>
            <SecimTetikleyici {...o}>
              <SecimDegeri />
            </SecimTetikleyici>
            <SecimListesi>
              {olayTurleri.map((tur) => (
                <SecimOgesi key={tur} value={tur}>
                  {metin(`sahip.olay.tur.${tur}`)}
                </SecimOgesi>
              ))}
            </SecimListesi>
          </SecimKutusu>
        )}
      </PanelAlani>
      <OnemSecimi deger={deger.onem} degistir={(y) => degistir("onem", y)} />
      <PanelAlani
        ad="siteler"
        etiket={metin("sahip.olay.alan.siteler")}
        aciklama={metin("sahip.olay.alan.sitelerAciklama")}
        zorunlu={false}
      >
        {(o) => (
          <GirisAlani
            {...o}
            value={deger.siteler}
            onChange={(e) => degistir("siteler", e.target.value)}
          />
        )}
      </PanelAlani>
      <ZamanAlani
        ad="baslangic"
        deger={deger.baslangic}
        degistir={(y) => degistir("baslangic", y)}
        aciklama="sahip.olay.alan.baslangicAciklama"
      />
      <KaydetCubugu kaydetEtiketi={metin("sahip.olay.acmaPenceresi.ac")} vazgec={vazgec} />
    </PanelFormu>
  );
}

function OnemSecimi({ deger, degistir }: { deger: OlayOnemi; degistir: (y: OlayOnemi) => void }) {
  const metin = usePanelMetni();
  return (
    <AlanKabi ad="onem" etiket={metin("sahip.olay.alan.onem")}>
      <SecenekGrubu
        baslik={metin("sahip.olay.alan.onem")}
        etiket={metin("sahip.olay.alan.onem")}
        ogeler={olayOnemleri.map((onem) => ({
          deger: onem,
          ad: metin(`sahip.olay.onem.${onem}`),
          aciklama: metin(`sahip.olay.onemAciklamasi.${onem}`),
        }))}
        gorunum="kart"
        secilemezEki=""
        deger={deger}
        onDegerDegisti={(y) => degistir(y as OlayOnemi)}
      />
    </AlanKabi>
  );
}

function ZamanAlani({
  ad,
  deger,
  degistir,
  aciklama,
}: {
  ad: "baslangic" | "durma";
  deger: string;
  degistir: (y: string) => void;
  aciklama?: MetinAnahtari;
}) {
  const metin = usePanelMetni();
  return (
    <PanelAlani
      ad={ad}
      etiket={metin(`sahip.olay.alan.${ad}`)}
      {...(aciklama === undefined ? {} : { aciklama: metin(aciklama) })}
      zorunlu={false}
    >
      {(o) => (
        <GirisAlani
          {...o}
          type="datetime-local"
          value={deger}
          onChange={(e) => degistir(e.target.value)}
          className="max-w-form"
        />
      )}
    </PanelAlani>
  );
}

// --- Adımın işareti ---

export function AdimIsareti({
  kimlik,
  surum,
  adim,
  adi,
  isaretli,
}: {
  kimlik: string;
  surum: number;
  adim: OlayAdimi;
  adi: string;
  isaretli: boolean;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(hataMetni);
  const [suruyor, setSuruyor] = useState(false);
  return (
    <Dugme
      tur="cerceveli"
      aria-disabled={suruyor}
      onClick={async () => {
        if (suruyor) return;
        setSuruyor(true);
        await islem(
          olayDegistirUcu,
          { kimlik, surum, adim: { kod: adim, isaretli: !isaretli } },
          "sahip.olay.ekran.kaydedildi",
          { bildirim: () => null },
        );
        setSuruyor(false);
      }}
    >
      {doldur(metin(isaretli ? "sahip.olay.ekran.isaretiKaldir" : "sahip.olay.ekran.isaretle"), {
        adim: adi,
      })}
    </Dugme>
  );
}

// --- Kapsamı düzenle ---

export type KapsamDegerleri = {
  onem: OlayOnemi;
  siteler: string;
  baslangic: string;
  durma: string;
};

export function KapsamDuzenle({
  kimlik,
  surum,
  degerler,
}: {
  kimlik: string;
  surum: number;
  degerler: KapsamDegerleri;
}) {
  const metin = usePanelMetni();
  const [acik, setAcik] = useState(false);
  const { kapat, kapatmayiIste, degisince, soru } = useKapatmaSorusu(() => {
    setAcik(false);
    window.setTimeout(
      () => document.querySelector<HTMLElement>("[data-kapsam-duzenle]")?.focus(),
      0,
    );
  });
  return (
    <>
      <Dugme tur="cerceveli" data-kapsam-duzenle="" onClick={() => setAcik(true)}>
        {metin("sahip.olay.ekran.duzenle")}
      </Dugme>
      <YanPencere open={acik} onOpenChange={(yeni) => (yeni ? setAcik(true) : kapatmayiIste())}>
        {acik ? (
          <YanPencereIcerigi
            kapatEtiketi={metin("ortak.parca.kapat")}
            className="tablet:max-w-form"
          >
            <YanPencereUstu>
              <YanPencereBasligi>{metin("sahip.olay.duzenlemePenceresi.baslik")}</YanPencereBasligi>
            </YanPencereUstu>
            {soru}
            <KapsamFormu
              kimlik={kimlik}
              surum={surum}
              ilk={degerler}
              degisince={degisince}
              vazgec={kapatmayiIste}
              bitti={kapat}
            />
          </YanPencereIcerigi>
        ) : null}
      </YanPencere>
    </>
  );
}

const kapsamAlanlari = ["onem", "siteler", "baslangic", "durma"] as const;

function KapsamFormu({
  kimlik,
  surum,
  ilk,
  degisince,
  vazgec,
  bitti,
}: {
  kimlik: string;
  surum: number;
  ilk: KapsamDegerleri;
  degisince: (d: boolean) => void;
  vazgec: () => void;
  bitti: () => void;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(hataMetni);
  const [deger, setDeger] = useState(ilk);
  const degisti = kapsamAlanlari.some((a) => deger[a] !== ilk[a]);
  const pf = usePanelFormu({ degisti });
  const degistir = <K extends keyof KapsamDegerleri>(alan: K, yeni: KapsamDegerleri[K]) => {
    setDeger((onceki) => ({ ...onceki, [alan]: yeni }));
    degisince(true);
    pf.alaniTemizle(alan);
  };
  const gonder = async () => {
    const sonuc = await pf.isle(() =>
      islem(
        olayDegistirUcu,
        { kimlik, surum, ...deger, siteler: virgulle(deger.siteler) },
        "sahip.olay.ekran.kaydedildi",
        { formda: true },
      ),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      pf.temizle();
      degisince(false);
      bitti();
      return;
    }
    hatalariGoster(pf, metin, sonuc, kapsamAlanlari);
  };
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <OnemSecimi deger={deger.onem} degistir={(y) => degistir("onem", y)} />
      <PanelAlani
        ad="siteler"
        etiket={metin("sahip.olay.alan.siteler")}
        aciklama={metin("sahip.olay.alan.sitelerAciklama")}
        zorunlu={false}
      >
        {(o) => (
          <GirisAlani
            {...o}
            value={deger.siteler}
            onChange={(e) => degistir("siteler", e.target.value)}
          />
        )}
      </PanelAlani>
      <ZamanAlani
        ad="baslangic"
        deger={deger.baslangic}
        degistir={(y) => degistir("baslangic", y)}
        aciklama="sahip.olay.alan.baslangicAciklama"
      />
      <ZamanAlani ad="durma" deger={deger.durma} degistir={(y) => degistir("durma", y)} />
      <KaydetCubugu
        kaydetEtiketi={metin("sahip.olay.duzenlemePenceresi.kaydet")}
        vazgec={vazgec}
        degisiklikGerekli
      />
    </PanelFormu>
  );
}

// --- Kapanış notu ---

const notAlanlari = ["neOldu", "neden", "yapilanlar", "etkisi", "acilanKartlar"] as const;
type NotAlani = (typeof notAlanlari)[number];
const aciklamalar: Partial<Record<NotAlani, MetinAnahtari>> = {
  neden: "sahip.olay.alan.nedenAciklama",
  yapilanlar: "sahip.olay.alan.yapilanlarAciklama",
  etkisi: "sahip.olay.alan.etkisiAciklama",
  acilanKartlar: "sahip.olay.alan.acilanKartlarAciklama",
};

export function KapanisFormu({ kimlik, surum }: { kimlik: string; surum: number }) {
  const metin = usePanelMetni();
  const router = useRouter();
  const islem = usePanelIslemi(hataMetni);
  const [deger, setDeger] = useState<Record<NotAlani, string>>({
    neOldu: "",
    neden: "",
    yapilanlar: "",
    etkisi: "",
    acilanKartlar: "",
  });
  const degisti = notAlanlari.some((a) => deger[a] !== "");
  const pf = usePanelFormu({ degisti });
  const gonder = async () => {
    const bos = notAlanlari.filter((a) => deger[a].trim() === "");
    if (bos.length > 0) {
      pf.hatalariGoster(Object.fromEntries(bos.map((a) => [a, metin("sahip.olay.hata.gerekli")])));
      return;
    }
    const sonuc = await pf.isle(() =>
      islem(olayKapatUcu, { kimlik, surum, ...deger }, "sahip.olay.kapanis.kapandi", {
        formda: true,
      }),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      pf.temizle();
      router.push(olayAdresi(kimlik));
      return;
    }
    hatalariGoster(pf, metin, sonuc, notAlanlari);
  };
  return (
    <PanelFormu durum={pf} gonder={gonder} className="gap-4">
      <p className="m-0 text-soluk-yazi">{metin("sahip.olay.kapanis.kisiselUyari")}</p>
      {notAlanlari.map((alan) => {
        const aciklama = aciklamalar[alan];
        return (
          <PanelAlani
            key={alan}
            ad={alan}
            etiket={metin(`sahip.olay.alan.${alan}`)}
            {...(aciklama === undefined ? {} : { aciklama: metin(aciklama) })}
            zorunlu
          >
            {(o) =>
              alan === "acilanKartlar" ? (
                <GirisAlani
                  {...o}
                  value={deger[alan]}
                  onChange={(e) => {
                    setDeger((onceki) => ({ ...onceki, [alan]: e.target.value }));
                    pf.alaniTemizle(alan);
                  }}
                />
              ) : (
                <UzunMetinAlani
                  {...o}
                  value={deger[alan]}
                  onChange={(e) => {
                    setDeger((onceki) => ({ ...onceki, [alan]: e.target.value }));
                    pf.alaniTemizle(alan);
                  }}
                />
              )
            }
          </PanelAlani>
        );
      })}
      <KaydetCubugu kaydetEtiketi={metin("sahip.olay.kapanis.kaydet")} sayfada />
    </PanelFormu>
  );
}
