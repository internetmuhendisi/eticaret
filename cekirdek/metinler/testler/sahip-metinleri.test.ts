// Sahip panelinin tarayıcı koduna yalnız kendi metinleri gider (kart 0413):
// - sahip-metinleri.json, sahip panelinin tarayıcı zincirinde yazılı anahtarlardan üretilenle aynıdır (yeni anahtar
//   yazılıp `pnpm vitrin-metinleri` çalıştırılmadıysa kırmızı).
// - Zincir bütün metin dosyasına (metin.ts, tr.json) ya da mağaza panelinin sözlüğüne (panel-sozlugu.tsx) varmaz.
// - Panelin okuyucusu sözlüğü düzenden alır: sahip panelinin kök düzeni `SahipPanelSozlugu`'nu, mağaza panelinin ve
//   kataloğun düzeni `TamPanelSozlugu`'nu çizer.
// Bozuk örnekler: başka bölümün anahtarı üretilenle dosyayı ayırır, zincirden metin.ts'e varış yakalanır.
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { diskten, kok, yasakZincir } from "../../testler/ice-aktarma-zinciri.ts";
import sahipMetinleri from "../sahip-metinleri.json" with { type: "json" };
import {
  sahipIstemciZinciri,
  sahipMetinleriniUret,
  yaziliAnahtarlar,
} from "../sahip-metinleri-uret.ts";

const yasaklar = [
  "cekirdek/metinler/metin.ts",
  "cekirdek/metinler/tr.json",
  "cekirdek/metinler/panel-sozlugu.tsx",
];

describe("sahip panelinin metinleri", () => {
  it("sahip-metinleri.json zincirdeki anahtarlardan üretilenle aynı", () => {
    expect(sahipMetinleri).toEqual(sahipMetinleriniUret());
    // Bölümler: sahip panelinin kendi metinleri, paylaşılan panel parçalarınınkiler ve ortak parçalarınkiler.
    expect(Object.keys(sahipMetinleri.tr).sort()).toEqual(["ortak", "sahip", "yonetim"]);
  });

  it("sahip panelinin tarayıcı zinciri bütün metin dosyasına ve mağaza panelinin sözlüğüne varmaz", () => {
    const zincir = sahipIstemciZinciri();
    expect(zincir.map((yol) => relative(kok, yol))).toContain("cekirdek/metinler/panel-metni.tsx");
    expect(zincir.length).toBeGreaterThan(50);
    expect(zincir.map((yol) => relative(kok, yol)).filter((yol) => yasaklar.includes(yol))).toEqual(
      [],
    );
  });

  it("düzenler sözlüğü verir: sahip paneli kendi metinlerini, mağaza paneli ve katalog bütün dosyayı", () => {
    const oku = (yol: string) => readFileSync(join(kok, yol), "utf8");
    expect(oku("sahip-paneli/app/layout.tsx")).toMatch(/<SahipPanelSozlugu>/);
    expect(oku("sahip-paneli/app/layout.tsx")).not.toMatch(/TamPanelSozlugu/);
    for (const duzen of [
      "cekirdek/uygulama/app/yonetim/layout.tsx",
      "cekirdek/uygulama/app/gelistirme/bilesenler/layout.tsx",
    ]) {
      expect(oku(duzen), duzen).toMatch(/<TamPanelSozlugu>/);
    }
  });

  it("bozuk örnekler: yeni anahtar ve şablon başı alınır, metin.ts'e varan zincir yakalanır", () => {
    const istemci = join(kok, "sahip-paneli/ornek-istemci.tsx");
    const sahte =
      (icerik: string) =>
      (yol: string): string =>
        yol === istemci ? icerik : diskten(yol);
    const yeni = sahte(
      `"use client";\nconst a = metin("yonetim.ekip.sen");\nconst b = metin(\`sahip.olay.tur.\${t}\`);\n`,
    );
    expect(yaziliAnahtarlar([istemci], yeni)).toEqual(["sahip.olay.tur", "yonetim.ekip.sen"]);
    // Zincirde olmayan bir başka bölümün anahtarı dosyada yok: üretilen dosyadan ayrılır.
    expect((sahipMetinleri.tr.yonetim as Record<string, unknown>)["ekip"]).toBeUndefined();
    const dogrudan = sahte(
      `"use client";\nimport { metinOkuyucu } from "../cekirdek/metinler/metin";\n`,
    );
    expect(yasakZincir(istemci, yasaklar, dogrudan)).toEqual([
      "sahip-paneli/ornek-istemci.tsx",
      "cekirdek/metinler/metin.ts",
    ]);
    // Yalnız tür alan içe aktarma kod taşımaz.
    const tur = sahte(
      `"use client";\nimport type { MetinAnahtari } from "../cekirdek/metinler/metin";\n`,
    );
    expect(yasakZincir(istemci, yasaklar, tur)).toEqual([]);
  });
});
