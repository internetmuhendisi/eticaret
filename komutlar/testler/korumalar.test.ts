// Korumaların kaydı ve bozma örneklemesinin kuralları (kart 0422): kaydın denetimi bozuk örnekleriyle, bozmanın
// uygulanması, sonucun ayrılması, haftalık örneğin seçimi. Gerçek kayıt da denetlenir.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { isoHafta, kayitDosyasi } from "../bozma-orneklemesi.mts";
import {
  bozmayiUygula,
  type Koruma,
  kayitHatalari,
  kayitSemasi,
  ornekAgirligi,
  ornekSec,
  playwrightSayilari,
  testSonucundan,
  vitestSayilari,
} from "../korumalar.mts";

const kok = join(import.meta.dirname, "..", "..");
const diskten = (y: string) =>
  existsSync(join(kok, y)) ? readFileSync(join(kok, y), "utf8") : undefined;

const koruma = (ek: Partial<Koruma> = {}): Koruma => ({
  kod: "ornek",
  kart: "0001",
  alan: "oteki",
  kural: "Örnek koruma kuralı yazısı.",
  dosya: "a.ts",
  bul: "return dogru;",
  yerine: "return yanlis;",
  test: { dosya: "a.test.ts" },
  agirlik: "hafif",
  ...ek,
});
const sahteDisk: Record<string, string> = {
  "a.ts": "x\nreturn dogru;\n",
  "a.test.ts": "",
  "b.ts": "",
  "u/uctan-uca/b.test.ts": "",
};
const sahteOku = (y: string) => sahteDisk[y];

describe("gerçek kayıt", () => {
  test("şemaya uyar, dosyaları ve testleri var, tekrar yok", () => {
    expect(kayitHatalari(JSON.parse(readFileSync(kayitDosyasi, "utf8")), diskten)).toEqual([]);
  });
  test("önemli alanların hepsinde koruma var", () => {
    const { korumalar } = kayitSemasi.parse(JSON.parse(readFileSync(kayitDosyasi, "utf8")));
    const alanlar = new Set(korumalar.map((k) => k.alan));
    for (const alan of ["yetki", "veri-ayrimi", "odeme", "stok", "vergi", "yedek", "gizli-bilgi"]) {
      expect(alanlar.has(alan as Koruma["alan"]), alan).toBe(true);
    }
  });
});

describe("kaydın denetimi", () => {
  test("geçerli kayıt hatasızdır", () => {
    expect(kayitHatalari({ korumalar: [koruma()] }, sahteOku)).toEqual([]);
  });
  test("testi olmayan koruma", () => {
    expect(
      kayitHatalari({ korumalar: [koruma({ test: { dosya: "yok.test.ts" } })] }, sahteOku),
    ).toEqual(["ornek: test dosyası yok (yok.test.ts)"]);
    const { test: _, ...testsiz } = koruma();
    expect(kayitHatalari({ korumalar: [testsiz] }, sahteOku)[0]).toMatch(/^korumalar\.0\.test:/);
  });
  test("olmayan dosya", () => {
    expect(kayitHatalari({ korumalar: [koruma({ dosya: "yok.ts" })] }, sahteOku)).toEqual([
      "ornek: korunan dosya yok (yok.ts)",
    ]);
  });
  test("tekrarlanan bozma ve tekrarlanan kod", () => {
    expect(kayitHatalari({ korumalar: [koruma(), koruma({ kod: "ikinci" })] }, sahteOku)).toEqual([
      "ikinci: aynı bozma iki kez yazılmış",
    ]);
    expect(
      kayitHatalari({ korumalar: [koruma(), koruma({ yerine: "return 0;" })] }, sahteOku),
    ).toEqual(["ornek: kod iki kez yazılmış"]);
  });
  test("kodu değiştirmeyen bozma, bilinmeyen alan, depodan çıkan yol", () => {
    expect(kayitHatalari({ korumalar: [koruma({ yerine: "return dogru;" })] }, sahteOku)).toEqual([
      "korumalar.0.yerine: bozma kodu değiştirmiyor",
    ]);
    expect(kayitHatalari({ korumalar: [{ ...koruma(), fazla: 1 }] }, sahteOku)).toHaveLength(1);
    expect(
      kayitHatalari({ korumalar: [koruma({ dosya: "a/../../disari.ts" })] }, sahteOku)[0],
    ).toMatch(/depodan çıkamaz/);
  });
  test("tarayıcı testinin ağırlığı tarayıcıdır", () => {
    expect(
      kayitHatalari(
        { korumalar: [koruma({ test: { dosya: "u/uctan-uca/b.test.ts" } })] },
        sahteOku,
      ),
    ).toEqual(['ornek: tarayıcı testinin ağırlığı "tarayici" olmalı']);
    expect(kayitHatalari({ korumalar: [koruma({ agirlik: "tarayici" })] }, sahteOku)).toEqual([
      'ornek: tarayıcı testinin ağırlığı "tarayici" olmalı',
    ]);
  });
});

describe("bozmanın uygulanması ve sonuç", () => {
  test("metin bir kez geçiyorsa değişir, yoksa ya da birden çoksa kayıt bayattır", () => {
    expect(bozmayiUygula("a\nreturn dogru;\nb", koruma())).toEqual({
      durum: "uygulandi",
      metin: "a\nreturn yanlis;\nb",
    });
    expect(bozmayiUygula("a", koruma())).toEqual({
      durum: "bayat",
      neden: "bozulacak metin dosyada yok",
    });
    expect(bozmayiUygula("return dogru;return dogru;", koruma())).toEqual({
      durum: "bayat",
      neden: "bozulacak metin dosyada birden çok",
    });
    expect(bozmayiUygula(undefined, koruma())).toEqual({ durum: "bayat", neden: "dosya yok" });
  });
  test("düşen test kırmızı, hepsi geçerse koruma kayıp, sonuç yoksa ölçülemedi", () => {
    expect(testSonucundan({ gecen: 3, dusen: 1 })).toBe("kirmizi");
    expect(testSonucundan({ gecen: 3, dusen: 0 })).toBe("koruma-kayip");
    expect(testSonucundan({ gecen: 0, dusen: 0 })).toBe("olculemedi");
    expect(testSonucundan(undefined)).toBe("olculemedi");
  });
  test("araçların sayıları: yüklenemeyen dosya test saymaz, Playwright'ın yeniden denemede geçeni geçer", () => {
    expect(
      vitestSayilari({
        testResults: [
          { assertionResults: [{ status: "passed" }, { status: "failed" }, { status: "skipped" }] },
        ],
      }),
    ).toEqual({ gecen: 1, dusen: 1 });
    expect(vitestSayilari({ testResults: [{ assertionResults: [] }] })).toEqual({
      gecen: 0,
      dusen: 0,
    });
    expect(playwrightSayilari({ stats: { expected: 2, unexpected: 0, flaky: 1 } })).toEqual({
      gecen: 3,
      dusen: 0,
    });
  });
});

describe("haftalık örnek", () => {
  const simdi = new Date("2026-12-06T00:00:00Z");
  const havuz: Koruma[] = Array.from({ length: 60 }, (_, i) =>
    koruma({
      kod: `k${i}`,
      alan: i % 3 === 0 ? "odeme" : "oteki",
      agirlik: i % 10 === 0 ? "tarayici" : i % 2 ? "veritabani" : "hafif",
      ...(i % 10 === 0 ? { test: { dosya: "u/uctan-uca/b.test.ts" } } : {}),
    }),
  );
  test("aynı hafta aynı örneği verir, başka hafta başkasını", () => {
    const a = ornekSec(havuz, {}, "2026-49", simdi).map((k) => k.kod);
    expect(ornekSec(havuz, {}, "2026-49", simdi).map((k) => k.kod)).toEqual(a);
    expect(ornekSec(havuz, {}, "2026-50", simdi).map((k) => k.kod)).not.toEqual(a);
  });
  test("en çok 20 bozma, en çok 2 tarayıcı, tekrarsız, ağırlar sonda", () => {
    for (const hafta of ["2026-01", "2026-20", "2026-49"]) {
      const ornek = ornekSec(havuz, {}, hafta, simdi);
      expect(ornek).toHaveLength(20);
      expect(ornek.filter((k) => k.agirlik === "tarayici").length).toBeLessThanOrEqual(2);
      expect(new Set(ornek.map((k) => k.kod)).size).toBe(20);
      const sira = ornek.map((k) => ["hafif", "veritabani", "tarayici"].indexOf(k.agirlik));
      expect(sira).toEqual([...sira].sort((x, y) => x - y));
    }
    expect(ornekSec(havuz.slice(0, 5), {}, "2026-49", simdi)).toHaveLength(5);
    // Havuzun çoğu tarayıcı bozması olsa da örnekte en çok ikisi bulunur.
    const tarayiciHavuzu = havuz.map((k, i) =>
      i % 4 === 0
        ? k
        : { ...k, agirlik: "tarayici" as const, test: { dosya: "u/uctan-uca/b.test.ts" } },
    );
    for (const hafta of ["2026-01", "2026-20", "2026-49"]) {
      const ornek = ornekSec(tarayiciHavuzu, {}, hafta, simdi);
      expect(ornek.filter((k) => k.agirlik === "tarayici")).toHaveLength(2);
      expect(ornek).toHaveLength(tarayiciHavuzu.filter((k) => k.agirlik !== "tarayici").length + 2);
    }
  });
  test("kritik alan üç kat, uzun süre denenmeyen daha ağır; dün denenen az seçilir", () => {
    const [oteki, kritik] = [koruma({ alan: "oteki" }), koruma({ alan: "stok" })];
    expect(ornekAgirligi(kritik, undefined, simdi)).toBe(
      3 * ornekAgirligi(oteki, undefined, simdi),
    );
    expect(ornekAgirligi(oteki, "2026-12-05T00:00:00Z", simdi)).toBe(2);
    expect(ornekAgirligi(oteki, "2020-01-01T00:00:00Z", simdi)).toBe(
      ornekAgirligi(oteki, undefined, simdi),
    );
    // 52 haftada kritik alandakiler ötekilerden çok seçilir; geçen hafta denenenler o hafta az seçilir.
    let kritikSayi = 0;
    let otekiSayi = 0;
    let dunDenenen = 0;
    const sonDeneme = Object.fromEntries(
      havuz.slice(0, 30).map((k) => [k.kod, "2026-12-05T00:00:00Z"]),
    );
    for (let h = 1; h <= 52; h++) {
      for (const k of ornekSec(havuz, sonDeneme, `2026-${h}`, simdi)) {
        if (k.alan === "odeme") kritikSayi++;
        else otekiSayi++;
        if (k.kod in sonDeneme) dunDenenen++;
      }
    }
    expect(kritikSayi / 20).toBeGreaterThan(otekiSayi / 40);
    expect(dunDenenen).toBeLessThan((52 * 20) / 4);
  });
  test("ISO hafta", () => {
    expect(isoHafta(new Date("2026-12-06T00:00:00Z"))).toBe("2026-49");
    expect(isoHafta(new Date("2027-01-01T00:00:00Z"))).toBe("2026-53");
    expect(isoHafta(new Date("2026-01-01T00:00:00Z"))).toBe("2026-01");
  });
});
