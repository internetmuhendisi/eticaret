// Sayı kutusu (kart 0317, 0186; kart 0401'de raporların dosyasından alındı: sahip paneli de kullanır ve sitenin metin
// okuyucusunu içe aktarmamalı). Kutunun adı, değeri, isteğe bağlı farkı (okla ve yazıyla) ve alt yazısı.
import Link from "next/link";
import { Kart } from "../../bilesenler/parcalar/kart";
import { sinif } from "../../bilesenler/parcalar/sinif";

export type SayiKutusuVerisi = {
  kod: string;
  ad: string;
  deger: string;
  // Değişim ve önceki değer ("▲ yüzde 12 artış · önceki …"); karşılaştırma yoksa yok.
  fark: string | null;
  yon: "arti" | "eksi" | "esit" | null;
  // Değişim iyi mi: fark yeşil ya da kırmızı yazılır, anlamı okla ve yazıyla da verilir.
  iyi: boolean | null;
  alt: string | null;
};

const yonIsareti = { arti: "▲", eksi: "▼", esit: "=" } as const;

// Sayı kutusu; adres verilirse kutunun adı bağlantıdır ve bütün kutuya basılır (pano, kart 0186).
export function SayiKutusu({ kutu, adres }: { kutu: SayiKutusuVerisi; adres?: string }) {
  const kimlik = `rapor-kutu-${kutu.kod}`;
  return (
    <Kart role="group" aria-labelledby={kimlik} className="relative gap-1 p-4">
      {adres === undefined ? (
        <span id={kimlik} className="text-kucuk text-soluk-yazi">
          {kutu.ad}
        </span>
      ) : (
        <Link
          id={kimlik}
          href={adres}
          className="text-kucuk text-soluk-yazi no-underline after:absolute after:inset-0 after:rounded-orta hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-odak focus-visible:after:outline-solid"
        >
          {kutu.ad}
        </Link>
      )}
      <strong className="font-baslik text-baslik-4">{kutu.deger}</strong>
      {kutu.fark === null ? null : (
        <span
          className={sinif(
            "text-kucuk font-kalin",
            kutu.iyi === null
              ? "text-soluk-yazi"
              : kutu.iyi
                ? "text-basari-yazi"
                : "text-tehlike-yazi",
          )}
        >
          {kutu.yon === null ? null : <span aria-hidden="true">{yonIsareti[kutu.yon]} </span>}
          {kutu.fark}
        </span>
      )}
      {kutu.alt === null ? null : <span className="text-kucuk text-soluk-yazi">{kutu.alt}</span>}
    </Kart>
  );
}

export function SayiKutulari({ kutular }: { kutular: SayiKutusuVerisi[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2 masaustu:grid-cols-4">
      {kutular.map((kutu) => (
        <SayiKutusu key={kutu.kod} kutu={kutu} />
      ))}
    </div>
  );
}
