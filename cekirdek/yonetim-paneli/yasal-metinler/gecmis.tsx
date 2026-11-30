"use client";
// Yasal metnin sürüm geçmişi (kart 0368, karar 0217; taslak: planlar/tasarim-yonu/yasal.html, "Sürüm geçmişi" ve
// "Eski sürümü oku"). Her sürüm en yeni önce: sıra, yayında işareti, zaman, yayınlayan ya da şablon, onay sayısı ve not.
// "Oku" sürümü pencerede açar; metin yasal-metin-surumu ucundan bugünkü mağaza bilgileriyle dolu gelir. Sürüm
// değişmez, silinmez: ekranda değiştiren bir şey yoktur.
import { useRef, useState } from "react";
import { Dugme } from "../../../bilesenler/parcalar/dugme";
import {
  Pencere,
  PencereAciklamasi,
  PencereAlti,
  PencereBasligi,
  PencereIcerigi,
  PencereKapat,
  PencereUstu,
} from "../../../bilesenler/parcalar/pencere";
import { Rozet } from "../../../bilesenler/parcalar/rozet";
import { Uyari } from "../../../bilesenler/parcalar/uyari";
import { YukleniyorGostergesi } from "../../../bilesenler/parcalar/yukleniyor";
import type { YasalMetinKodu } from "../../kayitlar/yasal-metinler";
import { doldur } from "../../metinler/doldur";
import { usePanelMetni } from "../../metinler/panel-metni";
import { panelIstegi } from "../panel-istegi";
import type { YasalSurumSatiriVerisi } from "./veri";

type Okunan = { durum: "yukleniyor" } | { durum: "hata" } | { durum: "tamam"; html: string };

export function YasalSurumGecmisi({
  kod,
  ad,
  surumler,
}: {
  kod: YasalMetinKodu;
  ad: string;
  surumler: YasalSurumSatiriVerisi[];
}) {
  const metin = usePanelMetni();
  const [acik, setAcik] = useState<YasalSurumSatiriVerisi | null>(null);
  const [okunan, setOkunan] = useState<Okunan>({ durum: "yukleniyor" });
  // Pencere tetikleyicisiz açılır: kapanınca odak açan "Oku" düğmesine döner.
  const acan = useRef<HTMLElement | null>(null);
  const ayrac = metin("yonetim.sabitSayfa.bilgiAyraci");
  // Yayınlayan yoksa: ilk sürüm kurulumun şablonu, sonraki şablon sürümü sistemin, mağazanınki kapatılmış hesabın.
  const yayinlayanYazisi = (surum: YasalSurumSatiriVerisi) =>
    surum.kaynak === "magaza"
      ? metin("yonetim.yasalMetin.gecmis.yonetici")
      : surum.sira === 1
        ? metin("yonetim.yasalMetin.gecmis.sablonKurulum")
        : doldur(metin("yonetim.yasalMetin.gecmis.sablon"), { surum: surum.sablonSurumu ?? "" });

  const oku = async (surum: YasalSurumSatiriVerisi, dugme: HTMLElement) => {
    acan.current = dugme;
    setAcik(surum);
    setOkunan({ durum: "yukleniyor" });
    const sonuc = await panelIstegi<{ html: string }>(
      `yasal-metin-surumu?kod=${encodeURIComponent(kod)}&kimlik=${encodeURIComponent(surum.kimlik)}`,
    );
    setOkunan(sonuc.tamam ? { durum: "tamam", html: sonuc.veri.html } : { durum: "hata" });
  };

  return (
    <>
      <ul
        aria-label={metin("yonetim.yasalMetin.gecmis.liste")}
        className="m-0 flex list-none flex-col rounded-orta border border-kenar bg-zemin p-0"
      >
        {surumler.map((surum, sira) => (
          <li
            key={surum.kimlik}
            data-yasal-surum={surum.sira}
            className="flex min-w-0 items-center gap-3 border-b border-kenar p-3 last:border-b-0 tablet:px-4"
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1 break-words">
              <span className="flex flex-wrap items-center gap-2 font-kalin">
                {doldur(metin("yonetim.yasalMetin.surum"), { sira: String(surum.sira) })}
                {sira === 0 ? (
                  <Rozet tur="basari">{metin("yonetim.yasalMetin.gecmis.yayinda")}</Rozet>
                ) : null}
              </span>
              <span className="text-kucuk text-soluk-yazi">
                {[
                  surum.zaman,
                  surum.yayinlayan ?? yayinlayanYazisi(surum),
                  doldur(metin("yonetim.yasalMetin.gecmis.onay"), { sayi: surum.onaySayisi }),
                ].join(ayrac)}
              </span>
              {surum.not === null ? null : <span className="text-kucuk">{surum.not}</span>}
            </div>
            <Dugme
              tur="cerceveli"
              aria-label={doldur(metin("yonetim.yasalMetin.gecmis.okuEtiketi"), {
                sira: String(surum.sira),
              })}
              onClick={(olay) => oku(surum, olay.currentTarget)}
            >
              {metin("yonetim.yasalMetin.gecmis.oku")}
            </Dugme>
          </li>
        ))}
      </ul>
      <Pencere open={acik !== null} onOpenChange={(deger) => (deger ? undefined : setAcik(null))}>
        <PencereIcerigi
          kapatEtiketi={metin("ortak.parca.kapat")}
          genislik="genis"
          onCloseAutoFocus={(olay) => {
            olay.preventDefault();
            const hedef = acan.current;
            acan.current = null;
            if (hedef?.isConnected === true) hedef.focus();
          }}
        >
          <PencereUstu>
            <PencereBasligi>
              {doldur(metin("yonetim.yasalMetin.gecmis.pencereBaslik"), {
                ad,
                sira: String(acik?.sira ?? ""),
              })}
            </PencereBasligi>
            <PencereAciklamasi>
              {acik?.bitis === null || acik === null
                ? doldur(metin("yonetim.yasalMetin.gecmis.aralikSon"), {
                    baslangic: acik?.baslangic ?? "",
                  })
                : doldur(metin("yonetim.yasalMetin.gecmis.aralik"), {
                    baslangic: acik.baslangic,
                    bitis: acik.bitis ?? "",
                  })}
            </PencereAciklamasi>
          </PencereUstu>
          <p className="m-0 text-kucuk text-soluk-yazi">
            {metin("yonetim.yasalMetin.gecmis.bugunkuBilgiler")}
          </p>
          {okunan.durum === "yukleniyor" ? (
            <YukleniyorGostergesi etiket={metin("ortak.parca.yukleniyor")} />
          ) : okunan.durum === "hata" ? (
            <Uyari tur="tehlike">{metin("yonetim.yasalMetin.gecmis.okunamadi")}</Uyari>
          ) : (
            <div
              data-slot="bicimli-metin"
              className="bicimli-metin text-govde wrap-anywhere"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: metin sunucuda aciklamayiTemizle'den geçmiştir (karar 0108).
              dangerouslySetInnerHTML={{ __html: okunan.html }}
            />
          )}
          <PencereAlti>
            <PencereKapat asChild>
              <Dugme tur="cerceveli">{metin("yonetim.yasalMetin.gecmis.kapat")}</Dugme>
            </PencereKapat>
          </PencereAlti>
        </PencereIcerigi>
      </Pencere>
    </>
  );
}
