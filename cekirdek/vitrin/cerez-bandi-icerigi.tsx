"use client";
// Çerez bandı (kart 0370, karar 0215, karar 0219; taslak: planlar/tasarim-yonu/yasal.html, "Vitrin: çerez bandı").
// - Sayfanın altında sabit şerit; sayfanın sonundaki görünmez kopyası bant kadar yer açar, alt kısmın içeriğini
//   örtmez, sayfanın akışında durmadığı için yükleme sırasında sayfayı kaydırmaz. Telefonda "Çerez politikası" kendi
//   satırındadır: yazı tipi yüklenince cümle yeniden dizilir, satır içindeki bağlantı satırdan satıra atlayıp sayfayı
//   kaydırmış sayılıyordu (hız ölçümünde kayma 0,05'ten 0,2'ye çıkıyordu). Sayfayı kapatmaz, ziyaretçi seçmeden
//   gezebilir. "Reddet", "Ayarlar" ve "Kabul et" aynı
//   görünüştedir: kabul etmek reddetmekten kolay değildir.
// - Ayarlar penceresinde zorunlu grup kilitli açıktır; ölçüm ve pazarlama grubu yalnız o gruptan bir araç varken
//   sorulur. "Seçimi kaydet" ve "Hepsini kabul et".
// - Seçim zorunlu çerezde 12 ay saklanır (cerez-tercihi.ts); politika yeni sürümle değişince sunucu seçimi geçersiz
//   sayar, bant yeniden çıkar. Alt kısımdaki "Çerez tercihleri" pencereyi yeniden açar.
// - Ölçüm aracının betiği yalnız grubuna izin verilince istenir (olcum-araclari.ts). Seçimden sonra odak alt kısımdaki
//   "Çerez tercihleri"ne geçer (bant kalkar, odak kaybolmaz).
// Bandın görünüp görünmeyeceğini ve araçları sunucu verir (cekirdek/moduller/gorunurluk/olcum.ts). Bu dosya yalnız bant
// çizilince yüklenir (cerez-bandi.tsx): bandı olmayan sitenin sayfalarına gitmez.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Baglanti } from "../../bilesenler/parcalar/baglanti";
import { useCizimdenSonraOdak } from "../../bilesenler/parcalar/cizimden-sonra-odak";
import { Dugme } from "../../bilesenler/parcalar/dugme";
import { sinif } from "../../bilesenler/parcalar/sinif";
import type { OlcumAraci, SecimliCerezGrubu } from "../kayitlar/cerezler";
import { doldur } from "../metinler/doldur";
import type { CerezBandiMetinleri } from "./cerez-metinleri";
import { cerezAyarlariOlayi, cerezTercihleriDugmesiKimligi } from "./cerez-olayi";
import { type CerezSecimi, cerezSeciminiYaz } from "./cerez-tercihi";

const AyarlarPenceresi = lazy(() =>
  import("./cerez-ayarlari-penceresi").then((parca) => ({ default: parca.CerezAyarlariPenceresi })),
);

const bantKabi = "px-2 pb-2 tablet:px-4 tablet:pb-4";

export type CerezBandiVerisi = {
  bantGorunur: boolean;
  araclar: { arac: OlcumAraci; kimlik: string; grup: SecimliCerezGrubu }[];
  gruplar: SecimliCerezGrubu[];
  politikaSurumu: number;
  politikaAdresi: string;
  // Sunucunun çerezden okuduğu, bu politika sürümü için geçerli seçim; yoksa null.
  secim: CerezSecimi | null;
  // Bandın metinleri sunucudan (vitrinin metin dosyasında değil, cerez-metinleri.ts).
  metinler: CerezBandiMetinleri;
  // Satış olaylarının para birimi ve ondalık sayısı (kart 0474).
  para: { kod: string; ondalikSayisi: number };
};

export type Ad = keyof CerezBandiMetinleri;
const aracAdlari: Record<OlcumAraci, Ad> = {
  "google-analytics": "googleAnalytics",
  "meta-piksel": "metaPiksel",
};
const grupAdlari: Record<SecimliCerezGrubu, Ad> = { olcum: "olcum", pazarlama: "pazarlama" };
const grupAciklamalari: Record<SecimliCerezGrubu, Ad> = {
  olcum: "olcumAciklamasi",
  pazarlama: "pazarlamaAciklamasi",
};
const bantMetinleri = {
  ikisi: "bantIkisi",
  olcum: "bantOlcum",
  pazarlama: "bantPazarlama",
  yok: "bantYok",
} as const satisfies Record<string, Ad>;

const hepsi = (deger: boolean): CerezSecimi => ({ olcum: deger, pazarlama: deger });

export function CerezBandiIcerigi({ veri }: { veri: CerezBandiVerisi }) {
  const metin = (ad: Ad) => veri.metinler[ad];
  const odakla = useCizimdenSonraOdak();
  const [secim, setSecim] = useState<CerezSecimi | null>(veri.secim);
  const [ayarlarAcik, setAyarlarAcik] = useState(false);
  // Ayarlar penceresinin kodu ilk açılışta iner (vitrinin kod sınırı, kart 0370); kapanış ve odak dönüşü için
  // kurulduktan sonra yerinde kalır.
  const [pencereKuruldu, setPencereKuruldu] = useState(false);
  const [taslak, setTaslak] = useState<CerezSecimi>(veri.secim ?? hepsi(false));

  // İzin verilen grubun araçları yüklenir; izin yoksa betik hiç istenmez.
  useEffect(() => {
    if (secim === null) return;
    const izinliler = veri.araclar.filter(({ grup }) => secim[grup]);
    if (izinliler.length === 0) return;
    // Aracı yükleyen kod ayrı parçadadır: bant görünürken (izin yokken) sayfanın koduna girmez.
    void import("./olcum-araclari").then(({ olcumAraciniYukle }) => {
      for (const { arac, kimlik } of izinliler) olcumAraciniYukle(arac, kimlik, veri.para);
    });
  }, [secim, veri.araclar, veri.para]);

  useEffect(() => {
    window.addEventListener(cerezAyarlariOlayi, ayarlariAc);
    return () => window.removeEventListener(cerezAyarlariOlayi, ayarlariAc);
  });

  const kaydet = (yeni: CerezSecimi) => {
    cerezSeciminiYaz(yeni, veri.politikaSurumu);
    // İzni geri alınan grubun aracı bu sayfada yüklenmişse çalışmaya devam ederdi (site içi geçişte sayfa yenilenmez):
    // aracın çerezleri silinir, sayfa yeniden yüklenir, araç bir daha istenmez.
    const geriAlinanlar = veri.araclar.filter(({ grup }) => secim?.[grup] === true && !yeni[grup]);
    if (geriAlinanlar.length > 0) {
      void import("./olcum-araclari").then(({ olcumAracininCerezleriniSil }) => {
        for (const { arac } of geriAlinanlar) olcumAracininCerezleriniSil(arac);
        window.location.reload();
      });
      return;
    }
    setSecim(yeni);
    setAyarlarAcik(false);
    odakla(() => document.getElementById(cerezTercihleriDugmesiKimligi));
  };
  // Pencereyi açan öğe: kapanınca odak ona döner (bantın "Ayarlar"ı ya da alt kısmın "Çerez tercihleri").
  const acan = useRef<HTMLElement | null>(null);
  const ayarlariAc = () => {
    acan.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setTaslak(secim ?? hepsi(false));
    setPencereKuruldu(true);
    setAyarlarAcik(true);
  };

  const araclari = (grup: SecimliCerezGrubu) =>
    veri.araclar
      .filter((a) => a.grup === grup)
      .map((a) => metin(aracAdlari[a.arac]))
      .join(", ");
  const bantMetni =
    veri.gruplar.length === 2
      ? bantMetinleri.ikisi
      : veri.gruplar[0] === undefined
        ? bantMetinleri.yok
        : bantMetinleri[veri.gruplar[0]];
  const politika = (
    <Baglanti href={veri.politikaAdresi} className="font-kalin">
      {metin("politika")}
    </Baglanti>
  );

  // Taslaktaki gibi kenarlardan içeride, yuvarlak köşeli kart; kartın dışı tıklamayı alttaki sayfaya geçirir. Kopyada
  // başlığın kimliği yoktur.
  const bantKarti = (asil: boolean) => (
    <div className="pointer-events-auto mx-auto flex max-w-icerik flex-col gap-3 rounded-orta border border-kenar bg-zemin p-4 text-yazi shadow-pencere tablet:flex-row tablet:items-center tablet:gap-6 tablet:px-5">
      <h2 {...(asil ? { id: "cerez-bandi-basligi" } : {})} className="sr-only">
        {metin("baslik")}
      </h2>
      <p className="flex flex-1 flex-col items-start gap-1 text-kucuk tablet:block">
        <span>{metin(bantMetni)}</span> {politika}
      </p>
      <div className="grid grid-cols-3 gap-2 tablet:flex tablet:shrink-0">
        <Dugme tur="cerceveli" className="px-3" onClick={() => kaydet(hepsi(false))}>
          {metin("reddet")}
        </Dugme>
        <Dugme tur="cerceveli" className="px-3" onClick={ayarlariAc}>
          {metin("ayarlar")}
        </Dugme>
        <Dugme tur="cerceveli" className="px-3" onClick={() => kaydet(hepsi(true))}>
          {metin("kabul")}
        </Dugme>
      </div>
    </div>
  );

  return (
    <>
      {veri.bantGorunur && secim === null ? (
        <>
          {/* Yer tutucu: bandın görünmez kopyası sayfanın sonunda bant kadar yer açar, sabit bant alt kısmın son
              satırını örtmez. Bant sayfanın akışında durmaz: yazı tipi yüklenirken sayfayı kaydırmaz (hız ölçümü,
              kart 0370). Kopya klavyeden ve ekran okuyucudan gizlidir. */}
          <div aria-hidden="true" inert className={sinif(bantKabi, "invisible")}>
            {bantKarti(false)}
          </div>
          <section
            aria-labelledby="cerez-bandi-basligi"
            className={sinif(bantKabi, "pointer-events-none fixed inset-x-0 bottom-0 z-ust-kisim")}
          >
            {bantKarti(true)}
          </section>
        </>
      ) : null}
      {pencereKuruldu ? (
        <Suspense fallback={null}>
          <AyarlarPenceresi
            acik={ayarlarAcik}
            acikDegisti={setAyarlarAcik}
            metinler={veri.metinler}
            gruplar={veri.gruplar.map((grup) => ({
              grup,
              ad: metin(grupAdlari[grup]),
              aciklama: doldur(metin(grupAciklamalari[grup]), { araclar: araclari(grup) }),
            }))}
            taslak={taslak}
            taslakDegisti={setTaslak}
            politika={politika}
            kaydet={() => kaydet(taslak)}
            hepsiniKabulEt={() => kaydet(hepsi(true))}
            kapaninca={(olay) => {
              // Pencere tetikleyicisiz açılır: kapanınca odak açan öğeye (bant kalktıysa alt kısımdaki "Çerez
              // tercihleri"ne) döner.
              const hedef = acan.current?.isConnected
                ? acan.current
                : document.getElementById(cerezTercihleriDugmesiKimligi);
              if (hedef !== null) {
                olay.preventDefault();
                hedef.focus();
              }
            }}
          />
        </Suspense>
      ) : null}
    </>
  );
}
