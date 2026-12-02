// Kategori kutularının ortak kısmı ve ızgara görünümü (kart 0110; Canlı Çarşı taslağı). Her kutu kategorinin sayfasına
// gider: kare, renkli kutuda görsel (kutunun dörtte üçü), altında adı. Görseli olmayan kategoride yalnız renkli kutu
// ve ad görünür. Bağlamda olmayan (silinmiş, olmayan) kategori çizilmez; hiçbiri kalmazsa bölüm çizilmez.
//
// Kaydırmalı görünümün şeridi gorunum.tsx'tedir (kart 0392): bulunamadı sayfası her vitrin sayfasının ağacındadır ve
// yalnız ızgarayı çizer; şerit (embla) bu dosyaya girerse her vitrin sayfasıyla iner.
import Link from "next/link";
import type { ReactNode } from "react";
import { sinif } from "../../../../bilesenler/parcalar/sinif";
import { metin } from "../../../metinler/site-metni";
import type { VitrinBaglami } from "../../bolum-kutuphanesi/baglam";
import type { BolumGorunumuOzellikleri } from "../../bolum-kutuphanesi/cerceve-gorunumleri";
import { BolumGorseli } from "../../bolum-kutuphanesi/gorsel";
import type { BolumDegerleri } from "../../bolum-kutuphanesi/tarif";
import { metinMi } from "../ortak/deger";
import { siradakiKutuRengi, zeminSiniflari } from "../ortak/zemin";

// Bağlamda olan (silinmemiş) seçili kategoriler. Panel de bölümün boş olup olmadığını bununla bulur (kart 0172).
export const kategoriKutulari = (ham: BolumDegerleri, baglam: VitrinBaglami) => {
  const degerler = ham as { kategoriler?: unknown };
  return (
    Array.isArray(degerler.kategoriler)
      ? (degerler.kategoriler as { kategori?: unknown; zemin?: unknown }[])
      : []
  ).flatMap((oge, sira) => {
    // Kimlik tarifin şemasından geçmiştir; bağlamda olmayan kategori silinmiş ya da yoktur.
    const kategori =
      typeof oge.kategori === "string" ? baglam.kategoriler[oge.kategori] : undefined;
    return kategori === undefined
      ? []
      : [
          {
            anahtar: `${sira}`,
            kategori,
            zemin: zeminSiniflari(oge.zemin, siradakiKutuRengi(sira)),
          },
        ];
  });
};

// Kaydırmalı görünümün çizimi: kutular (anahtarıyla) ve şeridin adı.
export type KategoriSeridi = (
  kutular: readonly { anahtar: string; icerik: ReactNode }[],
  etiket: string,
) => ReactNode;

// Ortak kısım: başlık, kutular; görünüm "kaydirmali" ve şerit verilmişse şerit, yoksa ızgara.
export function KategoriKutulariIzgarasi({
  gorunum,
  degerler: ham,
  baglam,
  serit,
}: BolumGorunumuOzellikleri & { serit?: KategoriSeridi }) {
  // Değerler tarifin şemasından geçmiştir (kart 0106); türleri tarifteki alanlardır.
  const degerler = ham as { baslik?: unknown; kategoriler?: unknown };
  const kutular = kategoriKutulari(ham, baglam);
  if (kutular.length === 0) return null;
  const baslik = metinMi(degerler.baslik) ? degerler.baslik : undefined;
  const etiket = baslik ?? metin("vitrin.bolum.kategoriKutulari.etiket");
  const kutu = ({ kategori, zemin }: (typeof kutular)[number]) => (
    <Link
      href={kategori.adres}
      className="flex min-w-0 flex-col items-center gap-2 text-center font-kalin text-yazi no-underline hover:underline"
    >
      <span
        className={sinif(
          "flex aspect-square w-full items-center justify-center overflow-hidden rounded-orta",
          zemin,
        )}
      >
        <BolumGorseli
          baglam={baglam}
          gorsel={kategori.gorsel}
          genislik="besteBir"
          className="size-3/4 object-contain"
        />
      </span>
      <span className="min-w-0 wrap-anywhere">{kategori.ad}</span>
    </Link>
  );
  return (
    <section
      aria-label={etiket}
      className="mx-auto flex w-full max-w-icerik flex-col gap-4 px-4 tablet:px-6"
    >
      {baslik === undefined ? null : (
        <h2 className="font-baslik text-baslik-3 font-baslik-kalinligi tablet:text-baslik-2">
          {baslik}
        </h2>
      )}
      {gorunum === "kaydirmali" && serit !== undefined ? (
        serit(
          kutular.map((oge) => ({ anahtar: oge.anahtar, icerik: kutu(oge) })),
          etiket,
        )
      ) : (
        <ul className="grid grid-cols-3 gap-4 masaustu:grid-cols-5">
          {kutular.map((oge) => (
            <li key={oge.anahtar} className="min-w-0">
              {kutu(oge)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
