// Yasal metnin penceresi (kart 0369; taslak: planlar/tasarim-yonu/yasal.html, "Vitrin: ödeme, pencere"). Ödeme
// adımında müşterinin onaylayacağı metni, siparişin ayrıntısında (vitrin ve panel) onaylanan metni gösterir:
// başlık, sürüm satırı, mağaza bilgileriyle dolu metin ve isteğe bağlı siparişin bilgileri (ek). Metin
// aciklamayiTemizle'den geçmiş gelir (yasalMetniDoldur ya da onayın kopyası). Bütün yazılar kullanandan gelir: pencere
// vitrinde de panelde de çizilir, metin okuyucusu taşımaz.
import type { ReactNode } from "react";
import { Dugme } from "../../../bilesenler/parcalar/dugme";
import {
  Pencere,
  PencereAlti,
  PencereBasligi,
  PencereIcerigi,
  PencereKapat,
  PencereTetikleyici,
  PencereUstu,
} from "../../../bilesenler/parcalar/pencere";

// Dolu yasal metnin gövdesi: vitrinin yasal sayfası ve pencereler aynı stille çizer.
export function YasalMetinGovdesi({ html }: { html: string }) {
  return (
    <div
      data-slot="bicimli-metin"
      className="bicimli-metin text-govde wrap-anywhere"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: metin aciklamayiTemizle'den geçmiştir (karar 0108).
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function YasalMetinPenceresi({
  tetikleyici,
  tetikleyiciEtiketi,
  baslik,
  surum,
  html,
  yoksa,
  ek,
  kapat,
  kapatEtiketi,
  metinEtiketi,
}: {
  // Pencereyi açan bağlantı görünümlü düğmenin yazısı.
  tetikleyici: string;
  // Yazı tek başına yetmiyorsa (tablodaki "Sürüm 2") düğmenin ekran okuyucu adı; yazıyı içerir.
  tetikleyiciEtiketi?: string;
  baslik: string;
  // "Sürüm 2 · 30 Kasım 2026"; metin yoksa verilmez.
  surum?: string | undefined;
  // Dolu metin; yoksa (şablonu olmayan ülke) yerine "yoksa" yazısı.
  html: string | undefined;
  yoksa: string;
  // Metnin altında siparişin bilgileri (ödeme adımı).
  ek?: ReactNode;
  kapat: string;
  kapatEtiketi: string;
  // Kayan metin bölgesinin ekran okuyucudaki adı (bölge odak alır, klavyeyle kaydırılır).
  metinEtiketi: string;
}) {
  // Tetikleyiciyle açılır: kapanınca odak açan düğmeye döner.
  return (
    <Pencere>
      <PencereTetikleyici asChild>
        <Dugme
          tur="baglanti"
          className="self-start text-left"
          {...(tetikleyiciEtiketi === undefined ? {} : { "aria-label": tetikleyiciEtiketi })}
        >
          {tetikleyici}
        </Dugme>
      </PencereTetikleyici>
      {/* Taslaktaki gibi başlık üstte, Kapat altta durur; yalnız metin ve siparişin bilgileri kayar. */}
      <PencereIcerigi
        kapatEtiketi={kapatEtiketi}
        genislik="orta"
        aria-describedby={undefined}
        className="gap-0 overflow-hidden p-0"
      >
        <PencereUstu className="border-b border-kenar px-6 pt-6 pr-12 pb-4">
          <PencereBasligi>{baslik}</PencereBasligi>
          {surum === undefined ? null : <p className="text-kucuk text-soluk-yazi">{surum}</p>}
        </PencereUstu>
        <section
          aria-label={metinEtiketi}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: kayan bölge klavyeyle kaydırılabilmeli (WCAG 2.1.1).
          tabIndex={0}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6"
        >
          {html === undefined ? <p>{yoksa}</p> : <YasalMetinGovdesi html={html} />}
          {ek}
        </section>
        <PencereAlti className="mt-0 border-t border-kenar p-4 tablet:px-6">
          <PencereKapat asChild>
            <Dugme tur="cerceveli">{kapat}</Dugme>
          </PencereKapat>
        </PencereAlti>
      </PencereIcerigi>
    </Pencere>
  );
}
