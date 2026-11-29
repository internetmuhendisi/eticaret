// Yayın komutunun sitenin demo paketlerini site klasörüyle aynı kayıttan çıkarması (kart 0345, 0359, karar 0203,
// 0211): başlangıç demosu ve Demolar ekranının sunduğu paketler site klasörünün iki üstündeki cekirdek/demolar altına
// gelir, site doğrulaması, ekran ve yayının yüklemesi onları orada bulur.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { siteKlasorunuDogrula } from "../../cekirdek/ayar-semasi/site-klasoru.ts";
import { kok } from "../sunucu.mts";
import { kayittanSiteKlasoru, yayinaGidenDemolar } from "../yayin-hazirligi.mts";

const kayit = spawnSync("git", ["-C", kok, "rev-parse", "HEAD"], {
  encoding: "utf8",
}).stdout.trim();
const geciciler: string[] = [];
afterAll(() => {
  for (const klasor of geciciler) rmSync(klasor, { recursive: true, force: true });
});

describe("kayıttan çıkarılan site klasörü ve paketleri", () => {
  // Kayıttaki bütün paketler: Örnek Mağaza'nın Demolar ekranı açık ve listesiz (karar 0204), hepsi gider; Tema
  // Galerisi tema demosudur (ekran kapalı), yalnız başlangıç demosu gider (karar 0211).
  const hepsi = spawnSync(
    "git",
    ["-C", kok, "ls-tree", "-d", "--name-only", `${kayit}:cekirdek/demolar`],
    {
      encoding: "utf8",
    },
  )
    .stdout.split("\n")
    .filter(Boolean)
    .sort();

  it("kayıtta birden çok paket var", () => {
    expect(hepsi).toEqual(expect.arrayContaining(["demo1", "demo2"]));
  });

  it.each([
    ["siteler/ornek-magaza", hepsi],
    ["siteler/tema-galerisi", ["demo1"]],
  ])("%s: yayına giden paketler yanında çıkar, site doğrulamadan geçer", (klasor, beklenen) => {
    const yerel = kayittanSiteKlasoru(kayit, klasor);
    geciciler.push(dirname(dirname(yerel)));
    const demolar = join(yerel, "..", "..", "cekirdek", "demolar");
    expect(readdirSync(demolar).sort()).toEqual(beklenen);
    for (const kod of beklenen) {
      expect(existsSync(join(demolar, kod, "baslangic", "katalog.json"))).toBe(true);
    }
    expect(yayinaGidenDemolar(kayit, yerel)).toEqual(beklenen);
    const sonuc = siteKlasorunuDogrula(yerel);
    expect(sonuc.gecerli ? [] : sonuc.hatalar).toEqual([]);
  });

  // Sitenin ayarı geçici bir klasörde değiştirilerek: liste, kapalı ekran ve şemaya uymayan ayar.
  const ayarliSite = (ayarlar: Record<string, unknown>) => {
    const klasor = mkdtempSync(join(tmpdir(), "yayin-paketi-"));
    geciciler.push(klasor);
    const asil = JSON.parse(
      readFileSync(join(kok, "siteler", "ornek-magaza", "ayarlar.json"), "utf8"),
    );
    writeFileSync(join(klasor, "ayarlar.json"), JSON.stringify({ ...asil, ...ayarlar }));
    return klasor;
  };

  it("listesi olan sitede başlangıç demosu ve listedekiler, kapalı ekranda yalnız başlangıç demosu", () => {
    expect(yayinaGidenDemolar(kayit, ayarliSite({ kullanilabilirDemolar: ["demo2"] }))).toEqual([
      "demo1",
      "demo2",
    ]);
    expect(yayinaGidenDemolar(kayit, ayarliSite({ kullanilabilirDemolar: [] }))).toEqual(["demo1"]);
    expect(yayinaGidenDemolar(kayit, ayarliSite({ demolarEkrani: false }))).toEqual(["demo1"]);
  });

  it("okunamayan ya da nesne olmayan ayar dosyası anlaşılır hatayla durur", () => {
    for (const [icerik, hata] of [
      ["{bozuk", "ayarlar.json okunamadı"],
      ["null", "ayarlar.json bir nesne olmalı."],
      ["[]", "ayarlar.json bir nesne olmalı."],
    ]) {
      const klasor = mkdtempSync(join(tmpdir(), "yayin-paketi-"));
      geciciler.push(klasor);
      writeFileSync(join(klasor, "ayarlar.json"), icerik ?? "");
      expect(() => yayinaGidenDemolar(kayit, klasor)).toThrow(hata);
    }
  });

  it("şemaya uymayan ayarda yalnız başlangıç demosu, geçersiz başlangıç kodunda durur", () => {
    expect(yayinaGidenDemolar(kayit, ayarliSite({ demolarEkrani: "evet" }))).toEqual(["demo1"]);
    expect(() => yayinaGidenDemolar(kayit, ayarliSite({ baslangicDemosu: "../x" }))).toThrow(
      "baslangicDemosu geçersiz",
    );
  });
});
