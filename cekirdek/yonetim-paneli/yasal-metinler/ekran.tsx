"use client";
// Bir yasal metnin ekranı (kart 0368, karar 0217; taslak: planlar/tasarim-yonu/yasal.html, "Panel: yasal metinler",
// düzenleme). Solda metin: biçimli metin alanı, mağaza bilgileri kesik çerçeveli kutular ("Bilgi ekle"), sürüm notu;
// sağda mağaza bilgilerinin bugünkü değerleri ve şablon. Tek form: "Yeni sürümü yayınla" ekranın gördüğü sürümle
// gider, arada yayın olduysa çakışır; hata ve odak ortak form yapısındadır (karar 0159). Şablona dönüş onay
// penceresiyle sorulur, yeni sürüm yayınlar.
//
// Metin sunucuda bilgi işaretleriyle saklanır ({bilgi}); ekranda kutulara çevrilir ve gönderilirken geri çevrilir
// (cekirdek/moduller/yasal-metinler/isaretler.ts). Kuralları sunucu uygular.
import { useEffect, useMemo, useRef, useState } from "react";
import { Ikon } from "../../../bilesenler/ikonlar/ikon";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { BicimliMetinAlani } from "../../../bilesenler/parcalar/bicimli-metin-alani";
import { useCizimdenSonraOdak } from "../../../bilesenler/parcalar/cizimden-sonra-odak";
import { Dugme } from "../../../bilesenler/parcalar/dugme";
import { GirisAlani } from "../../../bilesenler/parcalar/giris-alani";
import { Kart } from "../../../bilesenler/parcalar/kart";
import { OnayPenceresi } from "../../../bilesenler/parcalar/onay-penceresi";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import {
  type YasalBilgi,
  yasalBilgiler,
  yasalSurumNotuSiniri,
} from "../../kayitlar/yasal-metinler";
import { doldur } from "../../metinler/doldur";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import { aciklamaBaglantisiGecerliMi } from "../../moduller/urun/aciklama-baglantisi";
import {
  duzenleyicidenIsaretlere,
  isaretlerdenDuzenleyiciye,
} from "../../moduller/yasal-metinler/isaretler";
import { magazaBilgileriAdresi } from "../adresler";
import { KaydetCubugu, PanelAlani, PanelFormu, usePanelFormu } from "../form/panel-formu";
import { usePanelIslemi } from "../panel-islemi";
import { ortakHataMetni, type PanelHatasi } from "../panel-istegi";
import { useSunucuFormu } from "../sunucu-formu";
import { HukukcuUyarisi } from "./liste";
import type { YasalMetinEkraniVerisi } from "./veri";

type YasalForm = { metin: string; not: string };
const bilgiKodlari = Object.keys(yasalBilgiler) as YasalBilgi[];

// Sunucunun hata kodunun metni. Metnin kendi kodları "sablon" alanına, notunki "not" alanına bağlanır.
const alanHatasi = (
  hata: { alan: string; kod: string; bilgi?: string },
  metin: (anahtar: MetinAnahtari) => string,
): string => {
  if (hata.alan === "not") {
    return doldur(metin("yonetim.yasalMetin.hata.notUzun"), {
      sinir: String(yasalSurumNotuSiniri),
    });
  }
  if (hata.kod === "too_small") return metin("yonetim.yasalMetin.hata.bos");
  if (hata.kod === "too_big") return metin("yonetim.yasalMetin.hata.uzun");
  if (hata.kod === "bilgi-bilinmiyor") {
    return doldur(metin("yonetim.yasalMetin.hata.bilgiBilinmiyor"), { bilgi: hata.bilgi ?? "" });
  }
  if (hata.kod === "kosul-bloktan-tasiyor") return metin("yonetim.yasalMetin.hata.kosulTasiyor");
  if (hata.kod === "degisiklik-yok") return metin("yonetim.yasalMetin.hata.degisiklikYok");
  if (hata.kod === "isaret-etikette") return metin("yonetim.yasalMetin.hata.isaretEtikette");
  return metin("yonetim.yasalMetin.hata.kosulBozuk");
};
const genelHata = (hata: PanelHatasi): MetinAnahtari =>
  ortakHataMetni(hata) ??
  (hata.kod === "cakisma" ? "yonetim.yasalMetin.hata.cakisma" : "yonetim.yasalMetin.hata.genel");

export function YasalMetinEkrani({ veri }: { veri: YasalMetinEkraniVerisi }) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(genelHata);
  const izinli = veri.degistirebilir;
  const etiket = (bilgi: YasalBilgi) => metin(`yonetim.yasalMetin.bilgi.${bilgi}`);
  // Formun başlangıcı yalnız sunucunun metni değişince yeniden kurulur: her çizimde yeni nesne sonsuz çizim olurdu.
  // biome-ignore lint/correctness/useExhaustiveDependencies: etiketler sitenin dilinden, çizimler arasında değişmez.
  const baslangic = useMemo<YasalForm>(
    () => ({ metin: isaretlerdenDuzenleyiciye(veri.sablon, etiket), not: "" }),
    [veri.sablon],
  );
  const { form, setForm, bilinen, kaydedildi, vazgec } = useSunucuFormu<YasalForm>(baslangic);
  // Yalnız metin yeni sürümdür: not tek başına yayınlanmaz (bağımsız kontrolün bulgusu).
  const metinDegisti = form.metin !== bilinen.metin;
  const pf = usePanelFormu({ degisti: izinli && metinDegisti, kaydet: () => yayinla() });
  const odakla = useCizimdenSonraOdak();
  const sablonBasligi = useRef<HTMLHeadingElement>(null);
  const [sablonOnayi, setSablonOnayi] = useState(false);
  // Ekranın gördüğü sürüm: yayından dönen yeni kimlik hemen kullanılır, sayfa yenilenince sunucununki gelir.
  const gorulen = useRef(veri.surum.kimlik);
  useEffect(() => {
    gorulen.current = veri.surum.kimlik;
  }, [veri.surum.kimlik]);

  const yayinla = async (): Promise<boolean> => {
    const gonderilen = form;
    const sonuc = await pf.isle(() =>
      islem<{ kimlik: string }>(
        "yasal-metin-yayinla",
        {
          kod: veri.kod,
          gorulen: gorulen.current,
          sablon: duzenleyicidenIsaretlere(gonderilen.metin),
          ...(gonderilen.not.trim() === "" ? {} : { not: gonderilen.not }),
        },
        "yonetim.yasalMetin.yayinlandi",
        { formda: true },
      ),
    );
    if (sonuc === undefined) return false;
    if (sonuc.tamam) {
      gorulen.current = sonuc.veri.kimlik;
      kaydedildi(gonderilen);
      pf.temizle();
      return true;
    }
    const alanlar = (sonuc.ayrinti ?? []) as { alan: string; kod: string; bilgi?: string }[];
    // Aynı alana birden çok hata düşebilir (iki bilinmeyen bilgi): hepsi alanın altında yazar.
    const alanHatalari: Record<string, string> = {};
    for (const h of alanlar) {
      if (h.alan !== "sablon" && h.alan !== "not") continue;
      const alan = h.alan === "sablon" ? "metin" : "not";
      alanHatalari[alan] = [alanHatalari[alan], alanHatasi(h, metin)].filter(Boolean).join(" ");
    }
    pf.hatalariGoster(
      alanHatalari,
      Object.keys(alanHatalari).length > 0 ? [] : [metin(genelHata(sonuc))],
    );
    return false;
  };

  const sablonaDon = async () => {
    const sonuc = await islem<{ kimlik: string }>(
      "yasal-metin-sablona-don",
      { kod: veri.kod, gorulen: gorulen.current },
      "yonetim.yasalMetin.sablonaDonuldu",
    );
    if (sonuc.tamam) {
      gorulen.current = sonuc.veri.kimlik;
      vazgec();
      pf.temizle();
      // "Şablona dön" düğmesi kalkar: odak bölümün başlığına geçer (kart 0307'nin kancası).
      odakla(() => sablonBasligi.current);
    }
  };

  const metinBolumu = (
    <Kart
      role="region"
      aria-labelledby="yasal-metin-baslik"
      className="flex min-w-0 flex-col gap-5 p-4 tablet:p-6"
    >
      <h2 id="yasal-metin-baslik" className="font-baslik text-baslik-4 font-baslik-kalinligi">
        {metin("yonetim.yasalMetin.bolumMetin")}
      </h2>
      <PanelAlani
        ad="metin"
        etiket={metin("yonetim.yasalMetin.metin")}
        aciklama={metin("yonetim.yasalMetin.kutuAciklamasi")}
        zorunlu
      >
        {(baglanti) => (
          <BicimliMetinAlani
            {...baglanti}
            etiket={metin("yonetim.yasalMetin.metin")}
            deger={form.metin}
            onDegerDegisti={(html) => setForm((onceki) => ({ ...onceki, metin: html }))}
            baglantiGecerliMi={aciklamaBaglantisiGecerliMi}
            disabled={!izinli}
            bilgiler={{
              ogeler: bilgiKodlari.map((ad) => ({ ad, etiket: etiket(ad) })),
              ekleEtiketi: metin("yonetim.yasalMetin.bilgiEkle"),
            }}
            metinler={{
              aracCubugu: doldur(metin("yonetim.bicimliMetin.aracCubugu"), {
                alan: metin("yonetim.yasalMetin.metin"),
              }),
              kalin: metin("yonetim.bicimliMetin.kalin"),
              egik: metin("yonetim.bicimliMetin.egik"),
              araBaslik: metin("yonetim.bicimliMetin.araBaslik"),
              maddeListesi: metin("yonetim.bicimliMetin.maddeListesi"),
              siraliListe: metin("yonetim.bicimliMetin.siraliListe"),
              baglanti: metin("yonetim.bicimliMetin.baglanti"),
              baglantiAdresi: metin("yonetim.bicimliMetin.baglantiAdresi"),
              baglantiUygula: metin("yonetim.bicimliMetin.baglantiUygula"),
              baglantiKaldir: metin("yonetim.bicimliMetin.baglantiKaldir"),
              baglantiGecersiz: metin("yonetim.bicimliMetin.baglantiGecersiz"),
            }}
          />
        )}
      </PanelAlani>
      {izinli ? (
        <PanelAlani
          ad="not"
          etiket={metin("yonetim.yasalMetin.not")}
          aciklama={metin("yonetim.yasalMetin.notAciklamasi")}
          zorunlu={false}
        >
          {(baglanti) => (
            <GirisAlani
              {...baglanti}
              name="not"
              autoComplete="off"
              maxLength={yasalSurumNotuSiniri}
              value={form.not}
              onChange={(olay) => setForm((onceki) => ({ ...onceki, not: olay.target.value }))}
            />
          )}
        </PanelAlani>
      ) : null}
    </Kart>
  );

  const bilgilerBolumu = (
    <Kart
      role="region"
      aria-labelledby="yasal-bilgiler-baslik"
      className="flex flex-col gap-3 p-4 tablet:p-6"
    >
      <h2 id="yasal-bilgiler-baslik" className="font-baslik text-baslik-4 font-baslik-kalinligi">
        {metin("yonetim.yasalMetin.bolumBilgiler")}
      </h2>
      <p className="m-0 text-kucuk text-soluk-yazi">
        {metin("yonetim.yasalMetin.bilgilerAciklamasi")}
      </p>
      <dl className="m-0 flex flex-col gap-3">
        {veri.bilgiler.map((b) => (
          <div key={b.bilgi} className="flex flex-col gap-1 break-words">
            <dt className="text-soluk-yazi">{etiket(b.bilgi)}</dt>
            <dd
              className={
                b.deger === null && b.zorunlu
                  ? "m-0 font-kalin text-tehlike-yazi"
                  : "m-0 font-kalin"
              }
            >
              {b.deger ??
                metin(
                  b.zorunlu ? "yonetim.yasalMetin.bosZorunlu" : "yonetim.yasalMetin.bosIstegeBagli",
                )}
            </dd>
          </div>
        ))}
      </dl>
      <Baglanti
        href={magazaBilgileriAdresi}
        target="_blank"
        gorunum="cerceveli"
        className="self-start"
      >
        <Ikon ad="yeni-sekme" />
        {metin("yonetim.yasalMetin.magazaBilgileriniAc")}
      </Baglanti>
    </Kart>
  );

  const sablonBolumu = (
    <Kart
      role="region"
      aria-labelledby="yasal-sablon-baslik"
      className="flex flex-col gap-3 p-4 tablet:p-6"
    >
      <h2
        ref={sablonBasligi}
        id="yasal-sablon-baslik"
        tabIndex={-1}
        className="font-baslik text-baslik-4 font-baslik-kalinligi"
      >
        {metin("yonetim.yasalMetin.bolumSablon")}
      </h2>
      <p className="m-0">
        {veri.sablonlaAyni
          ? metin("yonetim.yasalMetin.sablonAyni")
          : doldur(metin("yonetim.yasalMetin.sablonDegisti"), { sira: String(veri.surum.sira) })}
      </p>
      {veri.sablonunYeniSurumuVar ? (
        <Uyari tur="uyari">{metin("yonetim.yasalMetin.sablonYeni")}</Uyari>
      ) : null}
      {izinli && !veri.sablonlaAyni && veri.sablonSurumu !== null ? (
        <>
          <Dugme tur="cerceveli" className="self-start" onClick={() => setSablonOnayi(true)}>
            <Ikon ad="iade" />
            {metin("yonetim.yasalMetin.sablonaDon")}
          </Dugme>
          <p className="m-0 text-kucuk text-soluk-yazi">
            {metin("yonetim.yasalMetin.sablonaDonAciklamasi")}
          </p>
        </>
      ) : null}
    </Kart>
  );

  return (
    <div className="flex flex-col gap-6">
      <HukukcuUyarisi />
      {veri.eksikAdlari.length > 0 ? (
        <Uyari tur="tehlike" baslik={metin("yonetim.yasalMetin.eksikBaslik")}>
          {doldur(metin("yonetim.yasalMetin.eksik"), { bilgiler: veri.eksikAdlari.join(", ") })}{" "}
          <Baglanti href={magazaBilgileriAdresi}>
            {metin("yonetim.yasalMetin.magazaBilgileriniAc")}
          </Baglanti>
        </Uyari>
      ) : null}
      <PanelFormu
        durum={pf}
        gonder={async () => {
          await yayinla();
        }}
      >
        <div className="grid gap-6 masaustu:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-6 masaustu:col-span-2">
            {metinBolumu}
            {izinli ? (
              <KaydetCubugu
                sayfada
                durumYazisi
                degisiklikGerekli
                kaydetEtiketi={metin("yonetim.yasalMetin.yayinla")}
                vazgec={() => {
                  vazgec();
                  pf.temizle();
                }}
              />
            ) : null}
          </div>
          <div className="flex flex-col gap-6 masaustu:sticky masaustu:top-4 masaustu:self-start">
            {bilgilerBolumu}
            {sablonBolumu}
          </div>
        </div>
      </PanelFormu>
      <OnayPenceresi
        acik={sablonOnayi}
        acikDegisince={setSablonOnayi}
        baslik={metin("yonetim.yasalMetin.sablonOnayBaslik")}
        aciklama={metin("yonetim.yasalMetin.sablonOnayAciklama")}
        onayEtiketi={metin("yonetim.yasalMetin.sablonaDon")}
        vazgecEtiketi={metin("ortak.islem.vazgec")}
        onayla={sablonaDon}
      />
    </div>
  );
}
