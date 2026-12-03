"use client";
// Demolar ekranı (kart 0348, karar 0204, 0209; taslak planlar/tasarim-yonu/panel-3.html "Demolar"). Sunulan demolar
// kart kart: önizleme görseli, ad, sektör ve önerilen tema, içerik sayıları, "İçe aktar" (ya da "Bu mağazada kurulu")
// ve "Önizlemeye bak" (ana sayfa, kategori ve ürün sayfasının görselleri pencerede). Altında son içe aktarma ve
// "Önceki hâline dön" (onay penceresiyle).
//
// "İçe aktar" yan pencereyi açar: örnek verileri de aktar (satıştaki mağazada kapalı), tema (demonun önerdiği ya da
// şimdiki; temayı değiştirebilen sitede ve önerilen tema farklıysa), gelecekler ve değişmeyecekler. İstek gönderilince
// ekran o içe aktarmanın sonuç adresine geçer (?sonuc=<kimlik>): iş sürerken ilerleme görünür ve sayfa iki saniyede bir
// yenilenir, bitince sonuç ya da hata. Panel bildirimi de aynı adrese bağlanır.
//
// İçe aktarma ve geri dönüş yalnız demo.ice-aktar izni olana görünür (mağaza sahibi); öteki roller yalnız görür.
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Anahtar } from "../../../bilesenler/parcalar/anahtar";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { BosHal } from "../../../bilesenler/parcalar/bos-hal";
import { useCizimdenSonraOdak } from "../../../bilesenler/parcalar/cizimden-sonra-odak";
import { Dugme } from "../../../bilesenler/parcalar/dugme";
import { IlerlemeCubugu } from "../../../bilesenler/parcalar/ilerleme-cubugu";
import {
  Kart,
  KartAciklamasi,
  KartAlti,
  KartBasligi,
  KartIcerigi,
  KartUstu,
} from "../../../bilesenler/parcalar/kart";
import { OnayPenceresi } from "../../../bilesenler/parcalar/onay-penceresi";
import {
  Pencere,
  PencereAciklamasi,
  PencereBasligi,
  PencereIcerigi,
  PencereUstu,
} from "../../../bilesenler/parcalar/pencere";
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
import { demoGezintiGorselleri, demoIcerikTurleri } from "../../kayitlar/demo-paketi";
import { doldur } from "../../metinler/doldur";
import type { MetinAnahtari } from "../../metinler/metin";
import { usePanelMetni } from "../../metinler/panel-metni";
import { vitrinAdresleri } from "../../vitrin/adresler";
import { demoSonucuAdresi } from "../adresler";
import { EylemBaglantisi } from "../eylem-dugmesi";
import { AlanKabi, KaydetCubugu, PanelFormu, usePanelFormu } from "../form/panel-formu";
import { PanelIkon, panelIkonu } from "../panel-ikon";
import { usePanelIslemi } from "../panel-islemi";
import type { PanelHatasi } from "../panel-istegi";
import type { DemolarEkraniVerisi, EkranDemosu } from "./veri";

type AcikVeri = Extract<DemolarEkraniVerisi, { acik: true }>;

// İlerleme kutusunun başlığı: istek gönderilince odak oraya.
const ilerlemeBasligiKimligi = "demo-ilerleme-baslik";
// "Son içe aktarma" kutusunun başlığı: geri dönüşten sonra kutunun kalktığı bundan anlaşılır (kart 0410).
const sonIceAktarmaBasligi = "demo-son-baslik";

// Pencereler tetikleyicisiz açılır (durumla): açılmadan önceki odak saklanır, kapanınca oraya döner (karttaki düğme
// ya da sonucun "Yeniden dene"si). Gönderimden sonra saklanan odak bırakılır, odak ilerlemenin başlığına gider.
type Acan = { current: HTMLElement | null };
const geriVer = (acan: Acan) => (olay: Event) => {
  olay.preventDefault();
  const hedef = acan.current;
  acan.current = null;
  if (hedef?.isConnected === true) hedef.focus();
};

// İş bitince sonuç kutusu gelir ve odak ona verilir: ekran okuyucu sonucu okur (bağımsız kontrolün bulgusu).
const sonucKimligi = "demo-sonuc";

// İş sürerken sayfa bu aralıkla yenilenir (ms).
const yenilemeAraligi = 2000;

// Uçların hata kodlarının metni (cekirdek/kapi/uclar.md).
const hataMetni = (hata: PanelHatasi): MetinAnahtari => {
  const kodlar = hata.ayrinti.map((sorun) => sorun.kod);
  if (hata.kod === "ag") return "yonetim.demolar.hata.ag";
  if (hata.kod === "oturum-yok") return "yonetim.demolar.hata.oturum";
  if (hata.kod === "yetki") return "yonetim.demolar.hata.yetki";
  if (hata.kod === "bulunamadi") return "yonetim.demolar.hata.sunulmuyor";
  if (kodlar.includes("is-suruyor")) return "yonetim.demolar.hata.suruyor";
  if (kodlar.includes("magaza-satista")) return "yonetim.demolar.hata.satista";
  if (kodlar.includes("tema-degistirilemez")) return "yonetim.demolar.hata.temaDegistirilemez";
  if (kodlar.includes("demo-uygun-degil")) return "yonetim.demolar.hata.uygunDegil";
  if (kodlar.includes("demolar-kapali")) return "yonetim.demolar.hata.kapali";
  if (kodlar.includes("ice-aktarma-degisti")) return "yonetim.demolar.hata.iceAktarmaDegisti";
  if (kodlar.includes("sonra-degisti")) return "yonetim.demolar.hata.sonraDegisti";
  return "yonetim.demolar.hata.genel";
};

const icerikAnahtarlari: Record<(typeof demoIcerikTurleri)[number], MetinAnahtari> = {
  urun: "yonetim.demolar.icerik.urun",
  kategori: "yonetim.demolar.icerik.kategori",
  blogYazisi: "yonetim.demolar.icerik.blogYazisi",
  sayfa: "yonetim.demolar.icerik.sayfa",
  kupon: "yonetim.demolar.icerik.kupon",
};
const gezintiAnahtarlari: Record<(typeof demoGezintiGorselleri)[number], MetinAnahtari> = {
  anaSayfa: "yonetim.demolar.onizleme.anaSayfa",
  kategori: "yonetim.demolar.onizleme.kategori",
  urun: "yonetim.demolar.onizleme.urun",
};

export function DemolarEkrani({ veri }: { veri: DemolarEkraniVerisi }) {
  const metin = usePanelMetni();
  if (!veri.acik) {
    return (
      <BosHal
        ikon={panelIkonu("demolar")}
        baslik={metin("yonetim.demolar.kapali.baslik")}
        aciklama={metin("yonetim.demolar.kapali.aciklama")}
      />
    );
  }
  return <AcikEkran veri={veri} />;
}

function AcikEkran({ veri }: { veri: AcikVeri }) {
  const metin = usePanelMetni();
  const router = useRouter();
  const odakla = useCizimdenSonraOdak();
  const [aktarilacak, setAktarilacak] = useState<EkranDemosu | null>(null);
  const [onizlenen, setOnizlenen] = useState<EkranDemosu | null>(null);
  const [geriDonus, setGeriDonus] = useState(false);
  const islem = usePanelIslemi(hataMetni);
  const acan = useRef<HTMLElement | null>(null);
  const ac =
    <T,>(yaz: (deger: T) => void) =>
    (deger: T) => {
      acan.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      yaz(deger);
    };

  // İş sürerken sayfa yenilenir: ilerleme ve sonuç sunucudan gelir.
  const suruyor = veri.suren !== null;
  // Ekranın izlediği iş bitip sonucu gelince odak sonuca.
  const izlenen = useRef(veri.suren?.kimlik ?? null);
  useEffect(() => {
    if (izlenen.current !== null && veri.suren === null && veri.sonuc !== null) {
      document.getElementById(sonucKimligi)?.focus();
    }
    izlenen.current = veri.suren?.kimlik ?? null;
  }, [veri]);
  useEffect(() => {
    if (!suruyor) return;
    const zamanlayici = setInterval(() => router.refresh(), yenilemeAraligi);
    return () => clearInterval(zamanlayici);
  }, [suruyor, router]);

  const geriAl = async () => {
    if (veri.son === null) return;
    const geriAlinan = veri.son.demo;
    const sonuc = await islem(
      "demo-geri-al",
      { iceAktarma: veri.son.kimlik },
      "yonetim.demolar.geriAlindi",
    );
    // Sonuç kutusu ve son içe aktarma kalkar: odak geri alınan demonun kartının başlığına. Sayfanın yenilenmesi beklenir
    // (kart 0410): onay penceresi kapanırken odağı açan "Önceki hâline dön"e geri verir; yenileme o düğmeyi kaldırınca
    // odak boşa düşüyordu. Odak "Son içe aktarma" kutusu kalktıktan sonra verilir.
    if (sonuc.tamam) {
      odakla(
        () => document.getElementById(`demo-${geriAlinan}`),
        () => document.getElementById(sonIceAktarmaBasligi) === null,
      );
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {veri.izinli ? null : <Uyari tur="bilgi">{metin("yonetim.demolar.yalnizGorur")}</Uyari>}
      {veri.izinli && veri.satista ? (
        <Uyari tur="bilgi">{metin("yonetim.demolar.satistaBilgi")}</Uyari>
      ) : null}
      {veri.suren === null ? null : <Ilerleme veri={veri} />}
      {veri.suren === null && veri.sonuc !== null ? (
        <SonucKutusu
          veri={veri}
          geriAl={() => setGeriDonus(true)}
          yenidenDene={(kod) => ac(setAktarilacak)(veri.demolar.find((d) => d.kod === kod) ?? null)}
        />
      ) : null}
      <section aria-labelledby="demolar-baslik" className="flex flex-col gap-3">
        {/* Taslakta görünür bölüm başlığı yok: kartlar sayfanın başlığının altındadır. */}
        <h2 id="demolar-baslik" className="sr-only">
          {metin("yonetim.demolar.demolar")}
        </h2>
        {veri.demolar.length === 0 ? (
          <BosHal
            ikon={panelIkonu("demolar")}
            duzey={3}
            baslik={metin("yonetim.demolar.bos.baslik")}
            aciklama={metin("yonetim.demolar.bos.aciklama")}
          />
        ) : (
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 tablet:grid-cols-2 masaustu:grid-cols-3">
            {veri.demolar.map((demo) => (
              <li key={demo.kod} className="flex">
                <DemoKarti
                  demo={demo}
                  veri={veri}
                  iceAktar={() => ac(setAktarilacak)(demo)}
                  onizle={() => ac(setOnizlenen)(demo)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      {veri.son === null ? null : <SonIceAktarma veri={veri} geriAl={() => setGeriDonus(true)} />}
      <IceAktarmaPenceresi
        veri={veri}
        demo={aktarilacak}
        acan={acan}
        kapat={() => setAktarilacak(null)}
        gonderildi={(kimlik) => {
          acan.current = null;
          setAktarilacak(null);
          router.replace(demoSonucuAdresi(kimlik));
          // İlerleme kutusu sunucunun cevabıyla çizilir: başlığı gelince odak oraya.
          odakla(
            () => document.getElementById(ilerlemeBasligiKimligi),
            () => document.getElementById(ilerlemeBasligiKimligi) !== null,
          );
        }}
      />
      <OnizlemePenceresi demo={onizlenen} acan={acan} kapat={() => setOnizlenen(null)} />
      {veri.son === null ? null : (
        <OnayPenceresi
          acik={geriDonus}
          acikDegisince={setGeriDonus}
          baslik={metin("yonetim.demolar.geriDonus.baslik")}
          aciklama={doldur(metin("yonetim.demolar.geriDonus.aciklama"), {
            ad: veri.son.ad,
            zaman: veri.son.zaman,
          })}
          onayEtiketi={metin("yonetim.demolar.geriDonus.onay")}
          vazgecEtiketi={metin("ortak.islem.vazgec")}
          onayla={geriAl}
        />
      )}
    </div>
  );
}

function DemoKarti({
  demo,
  veri,
  iceAktar,
  onizle,
}: {
  demo: EkranDemosu;
  veri: AcikVeri;
  iceAktar: () => void;
  onizle: () => void;
}) {
  const metin = usePanelMetni();
  const baslikKimligi = `demo-${demo.kod}`;
  const nedenKimligi = `demo-${demo.kod}-neden`;
  const suruyor = veri.suren !== null;
  return (
    <Kart className="w-full overflow-hidden" aria-labelledby={baslikKimligi} role="region">
      {/* biome-ignore lint/performance/noImgElement: paketin önizlemesi panelin görsel ucundan gelir (özel önbellek). */}
      <img
        src={demo.gorseller.onizleme}
        alt={doldur(metin("yonetim.demolar.onizlemeAlt"), { ad: demo.ad })}
        className="aspect-16/10 w-full rounded-kucuk object-cover"
        loading="lazy"
      />
      <KartUstu>
        <KartBasligi duzey={3} id={baslikKimligi} tabIndex={-1}>
          {demo.ad}
        </KartBasligi>
        <span className="text-kucuk text-soluk-yazi">
          {doldur(metin("yonetim.demolar.sektorVeTema"), {
            sektor: demo.sektor,
            tema: demo.onerilenTema,
          })}
        </span>
      </KartUstu>
      <KartAciklamasi>{demo.aciklama}</KartAciklamasi>
      <KartIcerigi>
        <ul
          aria-label={metin("yonetim.demolar.icerikEtiketi")}
          className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-kucuk"
        >
          {demoIcerikTurleri.map((tur) => {
            // Sayı taslaktaki gibi kalın: metnin {sayi} yeri ayrılır, sözcüğün sırası dilde kalır.
            const [once = "", sonra = ""] = metin(icerikAnahtarlari[tur]).split("{sayi}");
            return (
              <li key={tur}>
                {once}
                <strong>{demo.sayilar[tur]}</strong>
                {sonra}
              </li>
            );
          })}
        </ul>
      </KartIcerigi>
      <KartAlti className="mt-auto flex-wrap">
        {demo.kurulu ? (
          <Rozet tur="basari">{metin("yonetim.demolar.kurulu")}</Rozet>
        ) : veri.izinli ? (
          <>
            <Dugme
              tur="birincil"
              aria-label={doldur(metin("yonetim.demolar.iceAktarEtiketi"), { ad: demo.ad })}
              aria-disabled={suruyor ? true : undefined}
              aria-describedby={suruyor ? nedenKimligi : undefined}
              onClick={() => (suruyor ? undefined : iceAktar())}
            >
              <PanelIkon ad="yukle" />
              {metin("yonetim.demolar.iceAktar")}
            </Dugme>
            {suruyor ? (
              <span id={nedenKimligi} className="sr-only">
                {metin("yonetim.demolar.suruyorNedeni")}
              </span>
            ) : null}
          </>
        ) : null}
        <Dugme
          tur="cerceveli"
          aria-label={doldur(metin("yonetim.demolar.onizlemeyeBakEtiketi"), { ad: demo.ad })}
          onClick={onizle}
        >
          <PanelIkon ad="goster" />
          {metin("yonetim.demolar.onizlemeyeBak")}
        </Dugme>
      </KartAlti>
    </Kart>
  );
}

function Ilerleme({ veri }: { veri: AcikVeri }) {
  const metin = usePanelMetni();
  const suren = veri.suren;
  if (suren === null) return null;
  const oran =
    suren.asama === "yaziliyor"
      ? 1
      : suren.asama === "gorseller" && suren.toplam > 0
        ? suren.kaydedilen / suren.toplam
        : 0;
  const yazi =
    suren.asama === "bekliyor"
      ? metin("yonetim.demolar.ilerleme.bekliyor")
      : suren.asama === "gorseller"
        ? doldur(metin("yonetim.demolar.ilerleme.gorseller"), {
            kaydedilen: suren.kaydedilenYazisi,
            toplam: suren.toplamYazisi,
          })
        : metin("yonetim.demolar.ilerleme.yaziliyor");
  return (
    <Kart role="region" aria-labelledby={ilerlemeBasligiKimligi} className="p-4">
      <KartBasligi duzey={2} id={ilerlemeBasligiKimligi} tabIndex={-1} className="text-baslik-4">
        {doldur(metin("yonetim.demolar.ilerleme.baslik"), { ad: suren.ad })}
      </KartBasligi>
      <div className="mt-3 flex flex-col gap-2">
        <IlerlemeCubugu oran={oran} etiket={metin("yonetim.demolar.ilerleme.etiket")} />
        {/* Aşama değişince ekran okuyucuya söylenir. */}
        <p role="status" className="m-0 text-kucuk">
          {yazi}
        </p>
        <p className="m-0 text-kucuk text-soluk-yazi">{metin("yonetim.demolar.ilerleme.ipucu")}</p>
      </div>
    </Kart>
  );
}

function SonucKutusu({
  veri,
  geriAl,
  yenidenDene,
}: {
  veri: AcikVeri;
  geriAl: () => void;
  yenidenDene: (kod: string) => void;
}) {
  const metin = usePanelMetni();
  const sonuc = veri.sonuc;
  if (sonuc === null) return null;
  if (sonuc.tur === "basarisiz") {
    return (
      <div id={sonucKimligi} tabIndex={-1} className="flex flex-col gap-3">
        <Uyari
          tur="tehlike"
          baslik={doldur(metin("yonetim.demolar.sonuc.hataBaslik"), { ad: sonuc.ad })}
        >
          {metin(sonuc.hata)}
        </Uyari>
        {veri.izinli && veri.demolar.some((d) => d.kod === sonuc.demo) ? (
          <div className="flex flex-wrap gap-2">
            <Dugme tur="cerceveli" onClick={() => yenidenDene(sonuc.demo)}>
              {metin("yonetim.demolar.sonuc.yenidenDene")}
            </Dugme>
          </div>
        ) : null}
      </div>
    );
  }
  const yazilan = demoIcerikTurleri.flatMap((tur) => {
    const sayi = sonuc.yazilan[tur];
    // Gelen ürünler örnek üründür (taslak: "21 örnek ürün").
    const anahtar = tur === "urun" ? "yonetim.demolar.sonuc.urun" : icerikAnahtarlari[tur];
    return sayi === undefined ? [] : [doldur(metin(anahtar), { sayi })];
  });
  return (
    <div id={sonucKimligi} tabIndex={-1} className="flex flex-col gap-3">
      <Uyari tur="basari" baslik={doldur(metin("yonetim.demolar.sonuc.baslik"), { ad: sonuc.ad })}>
        <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
          <li>{metin("yonetim.demolar.sonuc.duzen")}</li>
          {yazilan.length === 0 ? null : (
            <li>
              {doldur(metin("yonetim.demolar.sonuc.yazilan"), {
                liste: yazilan.join(metin("yonetim.demolar.sonuc.ayrac")),
              })}
            </li>
          )}
          {sonuc.kaldirilanUrun === null ? null : (
            <li>
              {doldur(metin("yonetim.demolar.sonuc.kaldirilan"), { sayi: sonuc.kaldirilanUrun })}
            </li>
          )}
          <li>{metin("yonetim.demolar.sonuc.korunan")}</li>
        </ul>
      </Uyari>
      <div className="flex flex-wrap gap-2">
        <EylemBaglantisi
          eylem="vitrinde-gor"
          asil
          href={vitrinAdresleri.anasayfa}
          target="_blank"
          rel="noopener"
          aria-label={metin("yonetim.demolar.sonuc.vitrindeGorYeniSekme")}
        />
        {veri.izinli ? (
          <Dugme tur="cerceveli" onClick={geriAl}>
            <PanelIkon ad="iade" />
            {metin("yonetim.demolar.oncekiHaleDon")}
          </Dugme>
        ) : null}
        {sonuc.ornekVeri ? (
          <Baglanti gorunum="cerceveli" href={veri.ornekUrunler}>
            <PanelIkon ad="urunler" />
            {metin("yonetim.demolar.sonuc.ornekUrunler")}
          </Baglanti>
        ) : null}
      </div>
    </div>
  );
}

function SonIceAktarma({ veri, geriAl }: { veri: AcikVeri; geriAl: () => void }) {
  const metin = usePanelMetni();
  const son = veri.son;
  if (son === null) return null;
  const parcalar = [
    son.ad,
    son.zaman,
    ...(son.isteyen === null ? [] : [son.isteyen]),
    son.ornekVeri
      ? doldur(metin("yonetim.demolar.son.ornekli"), { sayi: son.urun })
      : metin("yonetim.demolar.son.orneksiz"),
  ];
  return (
    <Kart role="region" aria-labelledby={sonIceAktarmaBasligi} className="p-4">
      <KartBasligi duzey={2} id={sonIceAktarmaBasligi}>
        {metin("yonetim.demolar.son.baslik")}
      </KartBasligi>
      <p className="m-0 mt-2">{parcalar.join(metin("yonetim.demolar.son.ayrac"))}</p>
      {veri.izinli && veri.suren === null ? (
        <div className="mt-3">
          <Dugme tur="cerceveli" onClick={geriAl}>
            <PanelIkon ad="iade" />
            {metin("yonetim.demolar.oncekiHaleDon")}
          </Dugme>
        </div>
      ) : null}
    </Kart>
  );
}

function OnizlemePenceresi({
  demo,
  acan,
  kapat,
}: {
  demo: EkranDemosu | null;
  acan: Acan;
  kapat: () => void;
}) {
  const metin = usePanelMetni();
  return (
    <Pencere open={demo !== null} onOpenChange={(acik) => (acik ? undefined : kapat())}>
      {demo === null ? null : (
        <PencereIcerigi
          kapatEtiketi={metin("ortak.parca.kapat")}
          genislik="genis"
          onCloseAutoFocus={geriVer(acan)}
        >
          <PencereUstu>
            <PencereBasligi>
              {doldur(metin("yonetim.demolar.onizleme.baslik"), { ad: demo.ad })}
            </PencereBasligi>
            <PencereAciklamasi>{metin("yonetim.demolar.onizleme.aciklama")}</PencereAciklamasi>
          </PencereUstu>
          <div className="flex flex-col gap-6">
            {demoGezintiGorselleri.map((gorsel) => (
              <figure key={gorsel} className="m-0 flex flex-col gap-2">
                <figcaption className="font-kalin">{metin(gezintiAnahtarlari[gorsel])}</figcaption>
                {/* biome-ignore lint/performance/noImgElement: paketin görseli panelin görsel ucundan gelir. */}
                <img
                  src={demo.gorseller[gorsel]}
                  alt={doldur(metin("yonetim.demolar.onizleme.alt"), {
                    ad: demo.ad,
                    sayfa: metin(gezintiAnahtarlari[gorsel]),
                  })}
                  className="w-full rounded-kucuk border border-kenar"
                />
              </figure>
            ))}
          </div>
        </PencereIcerigi>
      )}
    </Pencere>
  );
}

function IceAktarmaPenceresi({
  veri,
  demo,
  acan,
  kapat,
  gonderildi,
}: {
  veri: AcikVeri;
  demo: EkranDemosu | null;
  acan: Acan;
  kapat: () => void;
  gonderildi: (kimlik: string) => void;
}) {
  const metin = usePanelMetni();
  return (
    <YanPencere open={demo !== null} onOpenChange={(acik) => (acik ? undefined : kapat())}>
      {demo === null ? null : (
        <YanPencereIcerigi
          kapatEtiketi={metin("ortak.parca.kapat")}
          onCloseAutoFocus={geriVer(acan)}
        >
          <YanPencereUstu>
            <YanPencereBasligi>
              {doldur(metin("yonetim.demolar.pencere.baslik"), { ad: demo.ad })}
            </YanPencereBasligi>
            <YanPencereAciklamasi>{demo.sektor}</YanPencereAciklamasi>
          </YanPencereUstu>
          {/* Pencere kapanınca form kalkar: her açılışta varsayılanlarla başlar. */}
          <IceAktarmaFormu veri={veri} demo={demo} kapat={kapat} gonderildi={gonderildi} />
        </YanPencereIcerigi>
      )}
    </YanPencere>
  );
}

function IceAktarmaFormu({
  veri,
  demo,
  kapat,
  gonderildi,
}: {
  veri: AcikVeri;
  demo: EkranDemosu;
  kapat: () => void;
  gonderildi: (kimlik: string) => void;
}) {
  const metin = usePanelMetni();
  const islem = usePanelIslemi(hataMetni);
  // Satıştaki mağazaya örnek veri aktarılmaz (karar 0204).
  const [ornekVeri, setOrnekVeri] = useState(!veri.satista);
  // Tema yalnız temayı değiştirebilen sitede ve önerilen tema şimdikinden farklıysa sorulur; önerilen seçili gelir.
  const temaSorulur = veri.temaDegistirilebilir && demo.temaFarkli;
  const [tema, setTema] = useState<"onerilen" | "simdiki">("onerilen");
  const pf = usePanelFormu({ degisti: false });

  const gelecekler: MetinAnahtari[] = [
    "yonetim.demolar.pencere.gelen.duzen",
    "yonetim.demolar.pencere.gelen.menuler",
    ...(ornekVeri
      ? ([
          "yonetim.demolar.pencere.gelen.urunler",
          "yonetim.demolar.pencere.gelen.kategoriler",
          "yonetim.demolar.pencere.gelen.blog",
          "yonetim.demolar.pencere.gelen.sayfalar",
          "yonetim.demolar.pencere.gelen.kuponlar",
        ] as const)
      : []),
  ];
  const degismeyecekler: MetinAnahtari[] = [
    "yonetim.demolar.pencere.korunan.magaza",
    "yonetim.demolar.pencere.korunan.satici",
    "yonetim.demolar.pencere.korunan.ayarlar",
    "yonetim.demolar.pencere.korunan.ekip",
    "yonetim.demolar.pencere.korunan.kayitlar",
    "yonetim.demolar.pencere.korunan.siparisler",
  ];

  const gonder = async () => {
    const sonuc = await pf.isle(() =>
      islem<{ kimlik: string }>(
        "demo-ice-aktar",
        { demo: demo.kod, ornekVeri, temaDegissin: temaSorulur && tema === "onerilen" },
        "yonetim.demolar.istendi",
        // Sonucu ekranın ilerleme kutusu söyler.
        { formda: true, bildirim: () => null },
      ),
    );
    if (sonuc === undefined) return;
    if (sonuc.tamam) {
      gonderildi(sonuc.veri.kimlik);
      return;
    }
    const kodlar = sonuc.ayrinti.map((sorun) => sorun.kod);
    if (kodlar.includes("magaza-satista")) {
      pf.hatalariGoster({ ornekVeri: metin("yonetim.demolar.hata.satista") });
      return;
    }
    pf.hatalariGoster({}, [metin(hataMetni(sonuc))]);
  };

  const liste = (baslik: MetinAnahtari, ogeler: string[], ikon: "ekle" | "guvenlik") => (
    <section aria-labelledby={`ia-${ikon}`} className="flex flex-col gap-2">
      <h3 id={`ia-${ikon}`} className="font-govde text-govde font-kalin">
        {metin(baslik)}
      </h3>
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {ogeler.map((oge) => (
          <li key={oge} className="flex items-center gap-2">
            <PanelIkon ad={ikon} className="shrink-0 text-soluk-yazi" />
            {oge}
          </li>
        ))}
      </ul>
    </section>
  );

  const ornekHatasi = pf.hata("ornekVeri");
  return (
    <PanelFormu durum={pf} gonder={gonder}>
      <AlanKabi ad="ornekVeri" etiket={metin("yonetim.demolar.pencere.ornekVeri")}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-kalin" id="ia-ornek-ad">
              {metin("yonetim.demolar.pencere.ornekVeri")}
            </span>
            <span id="ia-ornek-aciklama" className="text-kucuk text-soluk-yazi">
              {metin(
                veri.satista
                  ? "yonetim.demolar.pencere.ornekVeriSatista"
                  : "yonetim.demolar.pencere.ornekVeriAciklamasi",
              )}
            </span>
          </div>
          <Anahtar
            etiket={metin("yonetim.demolar.pencere.ornekVeri")}
            acikYazisi={metin("yonetim.demolar.pencere.acik")}
            kapaliYazisi={metin("yonetim.demolar.pencere.kapali")}
            checked={ornekVeri}
            disabled={veri.satista}
            aria-describedby="ia-ornek-aciklama"
            data-hata-odagi=""
            onCheckedChange={(yeni) => {
              setOrnekVeri(yeni);
              pf.alaniTemizle("ornekVeri");
            }}
          />
        </div>
        {ornekHatasi === undefined ? null : (
          <p className="m-0 mt-2 font-kalin text-tehlike-yazi">{ornekHatasi}</p>
        )}
      </AlanKabi>
      {temaSorulur ? (
        <AlanKabi ad="tema" etiket={metin("yonetim.demolar.pencere.tema")}>
          <SecenekGrubu
            baslik={metin("yonetim.demolar.pencere.tema")}
            etiket={metin("yonetim.demolar.pencere.tema")}
            ogeler={[
              {
                deger: "onerilen",
                ad: doldur(metin("yonetim.demolar.pencere.temaOnerilen"), {
                  tema: demo.onerilenTema,
                }),
              },
              {
                deger: "simdiki",
                ad: doldur(metin("yonetim.demolar.pencere.temaSimdiki"), {
                  tema: veri.suankiTema,
                }),
              },
            ]}
            deger={tema}
            onDegerDegisti={(yeni) => setTema(yeni as "onerilen" | "simdiki")}
            secilemezEki=""
            aciklama={metin("yonetim.demolar.pencere.temaAciklamasi")}
          />
        </AlanKabi>
      ) : (
        <p className="m-0 text-kucuk text-soluk-yazi">
          {doldur(metin("yonetim.demolar.pencere.temaDegismez"), { tema: veri.suankiTema })}
        </p>
      )}
      {liste(
        "yonetim.demolar.pencere.gelecekler",
        gelecekler.map((anahtar) => doldur(metin(anahtar), { sayi: demo.sayilar.urun })),
        "ekle",
      )}
      {liste(
        "yonetim.demolar.pencere.degismeyecekler",
        degismeyecekler.map((anahtar) => metin(anahtar)),
        "guvenlik",
      )}
      <Uyari tur="bilgi">{metin("yonetim.demolar.pencere.uyari")}</Uyari>
      <KaydetCubugu kaydetEtiketi={metin("yonetim.demolar.iceAktar")} vazgec={kapat} />
    </PanelFormu>
  );
}
