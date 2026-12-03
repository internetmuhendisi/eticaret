// Sürüm notunun bir bölümünün çizimi (kart 0402, karar 0243). Notlar sınırlı bir Markdown'la yazılır: paragraf,
// girintili madde listesi, **kalın** ve `kod`. Metin HTML olarak değil, React öğeleriyle çizilir; öteki işaretler
// olduğu gibi yazı kalır.
import { Fragment, type ReactNode } from "react";

// Anahtar, ayrıştırma sırasındaki sayıdır (React'ın öğe anahtarı; metin aynı kalan iki madde de ayrılır).
type Madde = { anahtar: string; metin: string; altlar: Madde[] };
type Blok =
  | { anahtar: string; tur: "paragraf"; metin: string }
  | { anahtar: string; tur: "liste"; maddeler: Madde[] };

const maddeSatiri = /^(\s*)[-*] (.*)$/;

export const bloklaraAyir = (metin: string): Blok[] => {
  const bloklar: Blok[] = [];
  // Açık listenin her girinti düzeyindeki son maddesi (en dıştan içe).
  let yigin: { girinti: number; maddeler: Madde[] }[] = [];
  let paragraf: string[] = [];
  let sayac = 0;
  const yeniAnahtar = () => {
    sayac += 1;
    return `n${sayac}`;
  };
  const paragrafiBitir = () => {
    if (paragraf.length > 0)
      bloklar.push({ anahtar: yeniAnahtar(), tur: "paragraf", metin: paragraf.join(" ") });
    paragraf = [];
  };
  for (const satir of metin.split("\n")) {
    const madde = satir.match(maddeSatiri);
    if (madde) {
      paragrafiBitir();
      const girinti = (madde[1] ?? "").length;
      const yeni: Madde = { anahtar: yeniAnahtar(), metin: madde[2] ?? "", altlar: [] };
      if (yigin.length === 0) {
        const liste: Blok = { anahtar: yeniAnahtar(), tur: "liste", maddeler: [yeni] };
        bloklar.push(liste);
        yigin = [{ girinti, maddeler: liste.maddeler }];
        continue;
      }
      while (yigin.length > 1 && girinti < (yigin.at(-1)?.girinti ?? 0)) yigin.pop();
      const ust = yigin.at(-1) as { girinti: number; maddeler: Madde[] };
      if (girinti > ust.girinti) {
        const sahibi = ust.maddeler.at(-1) as Madde;
        sahibi.altlar.push(yeni);
        yigin.push({ girinti, maddeler: sahibi.altlar });
      } else {
        ust.maddeler.push(yeni);
      }
    } else if (satir.trim() === "") {
      paragrafiBitir();
      yigin = [];
    } else if (yigin.length > 0) {
      // Maddenin devam satırı.
      const son = yigin.at(-1)?.maddeler.at(-1) as Madde;
      son.metin = `${son.metin} ${satir.trim()}`;
    } else {
      paragraf.push(satir.trim());
    }
  }
  paragrafiBitir();
  return bloklar;
};

// **kalın** ve `kod`; kapanmayan işaret yazı kalır.
export const satirIci = (metin: string): ReactNode[] =>
  metin.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).map((parca, i) => {
    const anahtar = `${i}:${parca}`;
    if (parca.startsWith("`") && parca.endsWith("`") && parca.length > 2)
      return (
        <code key={anahtar} className="font-kod">
          {parca.slice(1, -1)}
        </code>
      );
    if (parca.startsWith("**") && parca.endsWith("**") && parca.length > 4)
      return <strong key={anahtar}>{parca.slice(2, -2)}</strong>;
    return <Fragment key={anahtar}>{parca}</Fragment>;
  });

function MaddeListesi({ maddeler }: { maddeler: Madde[] }) {
  return (
    <ul className="flex list-disc flex-col gap-1 ps-5">
      {maddeler.map((m) => (
        <li key={m.anahtar}>
          {satirIci(m.metin)}
          {m.altlar.length > 0 ? <MaddeListesi maddeler={m.altlar} /> : null}
        </li>
      ))}
    </ul>
  );
}

export function NotMetni({ metin }: { metin: string }) {
  return (
    <div className="flex flex-col gap-3 wrap-anywhere">
      {bloklaraAyir(metin).map((blok) =>
        blok.tur === "paragraf" ? (
          <p key={blok.anahtar}>{satirIci(blok.metin)}</p>
        ) : (
          <MaddeListesi key={blok.anahtar} maddeler={blok.maddeler} />
        ),
      )}
    </div>
  );
}
