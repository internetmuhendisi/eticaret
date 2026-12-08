// Sahip panelinin tarayıcı metinlerinin üretimi (kart 0413). Sahip panelinin kaynağından ulaşılan her "use client"
// dosyasından içe aktarma zinciri izlenir (cekirdek/testler/ice-aktarma-zinciri.ts); zincirdeki dosyalarda yazılı her
// metin anahtarı ve şablonla kurulan anahtarın sabit başı (`sahip.olay.tur.${tur}` → `sahip.olay.tur`) alınır,
// sözlükten yalnız onlar çıkar. Değişkenden kurulan anahtar görülmez (yalnız disiplin): sahip panelinin tarayıcı
// testleri her ekranı açar, eksik anahtar "Metin bulunamadı" hatası verir. Komut (komutlar/vitrin-metinleri.mts)
// dosyayı yazar, test üretilenle dosyayı karşılaştırır.
import { join } from "node:path";
import {
  diskten,
  kaynakDosyalari,
  kok,
  type Okuyucu,
  zincirler,
} from "../testler/ice-aktarma-zinciri.ts";
import { sozlukler } from "./metin.ts";

const istemciMi = (yol: string, oku: Okuyucu) =>
  /\.(ts|tsx)$/.test(yol) && /^\s*["']use client["']/.test(oku(yol));

// Sahip panelinin tarayıcı koduna giden kaynak dosyalar.
export const sahipIstemciZinciri = (oku: Okuyucu = diskten): string[] => {
  const ulasilan = new Set<string>();
  for (const bas of kaynakDosyalari(join(kok, "sahip-paneli"))) {
    for (const yol of zincirler(bas, oku).keys()) ulasilan.add(yol);
  }
  const istemci = new Set<string>();
  for (const bas of [...ulasilan].filter((yol) => istemciMi(yol, oku))) {
    for (const yol of zincirler(bas, oku).keys()) istemci.add(yol);
  }
  return [...istemci].filter((yol) => /\.(ts|tsx)$/.test(yol)).sort();
};

// Dosyalarda yazılı anahtarlar ve şablonların sabit başları.
export const yaziliAnahtarlar = (dosyalar: readonly string[], oku: Okuyucu = diskten) => {
  const bolumler = Object.keys(sozlukler.tr).join("|");
  const tam = new RegExp(`["'\`]((?:${bolumler})\\.[A-Za-z0-9_.-]+)["'\`]`, "g");
  const sablon = new RegExp(`\`((?:${bolumler})\\.[A-Za-z0-9_.-]*?)\\.?\\$\\{`, "g");
  const anahtarlar = new Set<string>();
  for (const yol of dosyalar) {
    const icerik = oku(yol);
    for (const eslesme of icerik.matchAll(tam)) anahtarlar.add(eslesme[1] ?? "");
    for (const eslesme of icerik.matchAll(sablon)) anahtarlar.add(eslesme[1] ?? "");
  }
  anahtarlar.delete("");
  return [...anahtarlar].sort();
};

const dali = (sozluk: unknown, anahtar: string): unknown =>
  anahtar
    .split(".")
    .reduce<unknown>(
      (dal, parca) =>
        typeof dal === "object" && dal !== null
          ? (dal as Record<string, unknown>)[parca]
          : undefined,
      sozluk,
    );

const koy = (hedef: Record<string, unknown>, anahtar: string, deger: unknown) => {
  const parcalar = anahtar.split(".");
  let dal = hedef;
  for (const parca of parcalar.slice(0, -1)) {
    dal[parca] ??= {};
    dal = dal[parca] as Record<string, unknown>;
  }
  dal[parcalar.at(-1) ?? ""] = deger;
};

// Sözlükte olmayan yazı (anahtara benzeyen adres, alan adı) alınmaz. Daha geniş bir dal alınmışsa içindeki anahtar
// zaten oradadır.
export const sahipMetinleriniUret = (oku: Okuyucu = diskten) => {
  const anahtarlar = yaziliAnahtarlar(sahipIstemciZinciri(oku), oku);
  return Object.fromEntries(
    Object.entries(sozlukler).map(([dil, sozluk]) => {
      const alt: Record<string, unknown> = {};
      for (const anahtar of anahtarlar) {
        const deger = dali(sozluk, anahtar);
        if (deger !== undefined && dali(alt, anahtar) === undefined) koy(alt, anahtar, deger);
      }
      return [dil, alt];
    }),
  );
};
