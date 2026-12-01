// Tarayıcı dosyalarının içe aktarma zinciri (kart 0253'ten taşındı, kart 0295): hangi kaynak dosyanın tarayıcı koduna
// gittiğini derlemeden, kaynaktan izler. Yalnız göreli içe aktarmalar izlenir (paket adıyla içe aktarma izlenmez);
// yalnız türü alan içe aktarma (`import type`, `export type`) kod taşımaz, izlenmez.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

export const kok = resolve(import.meta.dirname, "../..");

export type Okuyucu = (yol: string) => string;
export const diskten: Okuyucu = (yol) => readFileSync(yol, "utf8");

// Klasördeki .ts ve .tsx dosyaları (testler, node_modules ve derleme çıktısı dışında).
export const kaynakDosyalari = (klasor: string): string[] =>
  readdirSync(klasor).flatMap((ad) => {
    const yol = join(klasor, ad);
    if (ad === "node_modules" || ad === ".next" || ad === "testler") return [];
    if (statSync(yol).isDirectory()) return kaynakDosyalari(yol);
    return /\.(ts|tsx)$/.test(ad) ? [yol] : [];
  });

// Panel ve katalog: vitrine gitmeyen tarayıcı kodu (eklentilerin panel ekranları da, kart 0258).
// Yalnız panelin sayfasının çizdiği eklenti bağlantı noktası (kart 0390: sipariş ayrıntısının eylem düğmeleri panelin
// ikonunu kullanır). Başlangıç sayılmaz; bir vitrin dosyası onu içe aktarırsa zincir onun içinden yine izlenir.
const panelBaglantiNoktalari = ["cekirdek/eklentiler/siparis-ayrintisi-bolumleri.tsx"];

export const panelVeKatalogMu = (goreli: string): boolean =>
  goreli.startsWith("cekirdek/yonetim-paneli/") ||
  goreli.startsWith("cekirdek/katalog/") ||
  /^cekirdek\/eklentiler\/[^/]+\/panel\//.test(goreli) ||
  panelBaglantiNoktalari.includes(goreli);

// Çekirdeğin ve kütüphanenin "use client" dosyaları.
export const istemciDosyalari = (): string[] =>
  [...kaynakDosyalari(join(kok, "cekirdek")), ...kaynakDosyalari(join(kok, "bilesenler"))].filter(
    (yol) => /^\s*["']use client["']/.test(diskten(yol)),
  );

// Göreli içe aktarmanın dosyası (uzantısız yazılmışsa .ts, .tsx ya da klasörün index'i).
export const coz = (kaynak: string, adres: string): string | undefined => {
  const temel = resolve(dirname(kaynak), adres);
  for (const aday of [temel, `${temel}.ts`, `${temel}.tsx`, join(temel, "index.ts")]) {
    if (existsSync(aday) && statSync(aday).isFile()) return aday;
  }
  return undefined;
};

// Kod taşıyan içe aktarmalar ve yeniden aktarmalar: adres ve (varsa) süslü parantezdeki adlar. `import type` ve
// `export type` sayılmaz; süslü parantezde tek tek `type` ile yazılan adlar da sayılmaz. Sonradan yükleme
// (`import("./x")`, `next/dynamic` içindeki de) modülün hepsini alır (kart 0295, bağımsız kontrolün bulgusu).
export const iceAktarmalar = (icerik: string): { adres: string; adlar: string[] | "hepsi" }[] =>
  [
    ...icerik.matchAll(
      /(?:^|\n)\s*(?:import|export)\s+(?!type\s)([^"';]*?\sfrom\s+)?["'](\.{1,2}\/[^"']+)["']/g,
    ),
  ]
    .map((eslesme) => {
      const bas = eslesme[1] ?? "";
      const suslu = bas.match(/\{([^}]*)\}/);
      const adlar =
        suslu === null || /\*/.test(bas)
          ? ("hepsi" as const)
          : (suslu[1] ?? "")
              .split(",")
              .map((ad) => ad.trim())
              .filter((ad) => ad !== "" && !ad.startsWith("type "))
              .map((ad) => (ad.split(/\s+as\s+/)[0] ?? "").trim());
      return { adres: eslesme[2] ?? "", adlar };
    })
    .concat(
      [...icerik.matchAll(/\bimport\(\s*["'](\.{1,2}\/[^"']+)["']\s*\)/g)].map((eslesme) => ({
        adres: eslesme[1] ?? "",
        adlar: "hepsi" as const,
      })),
    );

// Dosyanın çözülmüş içe aktarmaları, okuyucu başına bir kez (kart 0299): bin kadar başlangıçtan yapılan taramalar
// aynı dosyaları yeniden okuyup çözüyordu, yük altında testin süre sınırını aştı. Sıra dosyadaki sıradır; bozuk
// örneklerin sahte okuyucusu her çağrıda yeni olduğu için kendi önbelleğini alır. Taramalar sürerken dosyalar değişmez.
const onbellekler = new WeakMap<Okuyucu, Map<string, readonly string[]>>();
const hedefler = (yol: string, oku: Okuyucu): readonly string[] => {
  let onbellek = onbellekler.get(oku);
  if (onbellek === undefined) {
    onbellek = new Map();
    onbellekler.set(oku, onbellek);
  }
  let sonuc = onbellek.get(yol);
  if (sonuc === undefined) {
    sonuc = iceAktarmalar(oku(yol)).flatMap(({ adres }) => coz(yol, adres) ?? []);
    onbellek.set(yol, sonuc);
  }
  return sonuc;
};

// Başlangıçtan izlenen zincir: her ulaşılan dosya ve ona hangi dosyadan gelindiği.
export const zincirler = (
  baslangic: string,
  oku: Okuyucu = diskten,
): Map<string, string | null> => {
  const onceki = new Map<string, string | null>([[baslangic, null]]);
  const sira = [baslangic];
  for (let i = 0; i < sira.length; i++) {
    const yol = sira[i] as string;
    if (!/\.(ts|tsx)$/.test(yol)) continue;
    for (const hedef of hedefler(yol, oku)) {
      if (onceki.has(hedef)) continue;
      onceki.set(hedef, yol);
      sira.push(hedef);
    }
  }
  return onceki;
};

// Ulaşılan dosyadan başlangıca geri giden zincir, kökten göreli.
export const zinciriYaz = (onceki: Map<string, string | null>, son: string): string[] => {
  const zincir: string[] = [];
  for (let adim: string | null = son; adim !== null; adim = onceki.get(adim) ?? null) {
    zincir.unshift(relative(kok, adim));
  }
  return zincir;
};

// Kaynak koddan başlayıp yasak dosyalardan birine varan ilk zincir (yoksa boş).
export const yasakZincir = (
  baslangic: string,
  yasaklar: readonly string[],
  oku: Okuyucu = diskten,
): string[] => {
  const onceki = zincirler(baslangic, oku);
  const varilan = [...onceki.keys()].find((yol) => yasaklar.includes(relative(kok, yol)));
  return varilan === undefined ? [] : zinciriYaz(onceki, varilan);
};
