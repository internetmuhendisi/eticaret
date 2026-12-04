// Hattın sonunda testlerin sonuç ve süre geçmişini tek kayda yazar (kart 0421). Test araçlarının JSON çıktılarını
// (sunucu/olusan/test-gecmisi/ham/) okur, tek biçime çevirir, sunucu/olusan/test-gecmisi/gecmis.json'a yazar; hat
// onu saklar. Hata iletisi kayda hiç girmez. Adında ya da dosya yolunda hattın .env'indeki bir gizli değer geçen
// kayıt yazılmaz; günlüğe yalnız sayılar yazılır.
// Çalıştırma: node komutlar/test-gecmisi-yaz.mts (hatta; yerelde ham dosya yoksa adımlar "calismadi" yazılır).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { gizliGeciyor } from "../cekirdek/testler/gizli-deger.ts";
import { hamDosya, testGecmisiHamKlasoru } from "../cekirdek/testler/test-gecmisi-raporcusu.ts";
import {
  type AdimDurumu,
  type HatGecmisi,
  playwrightRaporunuCevir,
  type TestAdimi,
  type TestKaydi,
  testAdimlariSirasi,
  vitestRaporunuCevir,
  yalnizKayitAlanlari,
} from "./test-gecmisi.mts";

const kok = join(import.meta.dirname, "..");
export const gecmisDosyasi = join(testGecmisiHamKlasoru, "..", "gecmis.json");
const birimSiniri = 15_000; // vitest.config.ts, testTimeout

// Gizli sayılan değerler: .env'deki sekiz harften uzun her değer (rastgele şifreler, anahtarlar).
export const gizliDegerler = (env: Record<string, string | undefined>): string[] =>
  Object.values(env).filter((d): d is string => typeof d === "string" && d.length >= 8);

export const gizlileriAyikla = (
  kayitlar: TestKaydi[],
  gizliler: string[],
): { kalan: TestKaydi[]; ayiklanan: number } => {
  const kalan = kayitlar.filter(
    (t) => !gizliler.some((g) => gizliGeciyor(`${t.dosya}\n${t.ad}`, g)),
  );
  return { kalan, ayiklanan: kayitlar.length - kalan.length };
};

export const adimDurumu = (kayitlar: TestKaydi[] | undefined): AdimDurumu => {
  if (kayitlar === undefined) return "calismadi";
  // Son denemesi düşen test varsa adım düşmüştür; yeniden denemede geçen testin önceki düşüşü adımı düşürmez.
  const son = new Map<string, TestKaydi>();
  for (const t of kayitlar) {
    const k = `${t.dosya} > ${t.ad}`;
    const o = son.get(k);
    if (o === undefined || t.deneme > o.deneme) son.set(k, t);
  }
  return [...son.values()].some((t) => t.sonuc === "dustu") ? "dustu" : "tamam";
};

export const gecmisiKur = (
  hamlar: Partial<Record<TestAdimi, unknown>>,
  kimlik: Pick<HatGecmisi, "hat" | "deneme" | "kayit" | "an">,
  gizliler: string[],
): { gecmis: HatGecmisi; ayiklanan: number } => {
  const adimlar: Partial<Record<TestAdimi, AdimDurumu>> = {};
  const hepsi: TestKaydi[] = [];
  for (const adim of testAdimlariSirasi) {
    const ham = hamlar[adim];
    if (ham === undefined) {
      adimlar[adim] = "calismadi";
      continue;
    }
    const kayitlar =
      adim === "birim"
        ? vitestRaporunuCevir(ham as Parameters<typeof vitestRaporunuCevir>[0], kok, birimSiniri)
        : playwrightRaporunuCevir(ham as Parameters<typeof playwrightRaporunuCevir>[0], adim, kok);
    adimlar[adim] = adimDurumu(kayitlar);
    hepsi.push(...kayitlar.map(yalnizKayitAlanlari));
  }
  const { kalan, ayiklanan } = gizlileriAyikla(hepsi, gizliler);
  return { gecmis: { surum: 1, ...kimlik, kaynak: "kayit", adimlar, testler: kalan }, ayiklanan };
};

if (import.meta.main) {
  const hamlar: Partial<Record<TestAdimi, unknown>> = {};
  for (const adim of testAdimlariSirasi) {
    const dosya = hamDosya(adim);
    if (!existsSync(dosya)) continue;
    try {
      hamlar[adim] = JSON.parse(readFileSync(dosya, "utf8"));
    } catch {
      console.log(`${adim}: ham dosya okunamadı, adım "calismadi" yazıldı`);
    }
  }
  const ortam = existsSync(join(kok, ".env"))
    ? parseEnv(readFileSync(join(kok, ".env"), "utf8"))
    : {};
  const { gecmis, ayiklanan } = gecmisiKur(
    hamlar,
    {
      hat: Number(process.env["GITHUB_RUN_ID"] ?? 0),
      deneme: Number(process.env["GITHUB_RUN_ATTEMPT"] ?? 1),
      kayit: process.env["GITHUB_SHA"] ?? "",
      an: new Date().toISOString(),
    },
    gizliDegerler(ortam),
  );
  mkdirSync(join(gecmisDosyasi, ".."), { recursive: true });
  writeFileSync(gecmisDosyasi, `${JSON.stringify(gecmis)}\n`);
  const sayi = (s: string) => gecmis.testler.filter((t) => t.sonuc === s).length;
  console.log(
    `test geçmişi: ${gecmis.testler.length} kayıt (geçti ${sayi("gecti")}, düştü ${sayi("dustu")}, atlandı ${sayi("atlandi")}), gizli değer taşıdığı için yazılmayan ${ayiklanan}`,
  );
  for (const adim of testAdimlariSirasi) console.log(`  ${adim}: ${gecmis.adimlar[adim]}`);
}
