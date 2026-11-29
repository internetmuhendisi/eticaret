// Sunulan ve yayına giden demo paketlerinin kuralı (kart 0359, karar 0204, 0211).
import { describe, expect, it } from "vitest";
import { demolarAcikMi, sunulanDemoKodlari, yayinaGidenDemoKodlari } from "../sunulan.ts";

const paketler = ["a", "b", "c"];
const ayar = (ek: Partial<Parameters<typeof yayinaGidenDemoKodlari>[0]> = {}) => ({
  demolarEkrani: true,
  temaDemosu: false,
  kullanilabilirDemolar: undefined,
  baslangicDemosu: undefined,
  ...ek,
});

describe("Demolar ekranı", () => {
  it("ayar açıksa açık, kapalıysa ya da tema demosunda kapalı", () => {
    expect(demolarAcikMi(ayar())).toBe(true);
    expect(demolarAcikMi(ayar({ demolarEkrani: false }))).toBe(false);
    expect(demolarAcikMi(ayar({ temaDemosu: true }))).toBe(false);
  });

  it("liste yoksa bütün paketler, varsa yalnız listedekiler paketlerin sırasıyla sunulur", () => {
    expect(sunulanDemoKodlari(ayar(), paketler)).toEqual(["a", "b", "c"]);
    expect(sunulanDemoKodlari(ayar({ kullanilabilirDemolar: ["c", "a"] }), paketler)).toEqual([
      "a",
      "c",
    ]);
    expect(sunulanDemoKodlari(ayar({ kullanilabilirDemolar: [] }), paketler)).toEqual([]);
  });
});

describe("yayına giden paketler", () => {
  it("ekran açık ve liste yokken bütün paketler gider", () => {
    expect(yayinaGidenDemoKodlari(ayar({ baslangicDemosu: "b" }), paketler)).toEqual([
      "a",
      "b",
      "c",
    ]);
  });

  it("listedekiler ve başlangıç demosu gider", () => {
    expect(
      yayinaGidenDemoKodlari(
        ayar({ baslangicDemosu: "b", kullanilabilirDemolar: ["c"] }),
        paketler,
      ),
    ).toEqual(["b", "c"]);
    expect(yayinaGidenDemoKodlari(ayar({ kullanilabilirDemolar: [] }), paketler)).toEqual([]);
  });

  it("ekran kapalıyken yalnız başlangıç demosu ve yazılı liste gider", () => {
    expect(
      yayinaGidenDemoKodlari(ayar({ demolarEkrani: false, baslangicDemosu: "b" }), paketler),
    ).toEqual(["b"]);
    expect(
      yayinaGidenDemoKodlari(ayar({ temaDemosu: true, baslangicDemosu: "a" }), paketler),
    ).toEqual(["a"]);
    expect(
      yayinaGidenDemoKodlari(
        ayar({ demolarEkrani: false, kullanilabilirDemolar: ["c"] }),
        paketler,
      ),
    ).toEqual(["c"]);
    expect(yayinaGidenDemoKodlari(ayar({ demolarEkrani: false }), paketler)).toEqual([]);
  });
});
