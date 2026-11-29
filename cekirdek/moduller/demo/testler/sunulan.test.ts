// Sunulan ve yayına giden demo paketlerinin kuralı (kart 0359, karar 0204, 0211).
import { describe, expect, it } from "vitest";
import {
  demolarAcikMi,
  ekraninSunduklari,
  sunulanDemoKodlari,
  yayinaGidenDemoKodlari,
} from "../sunulan.ts";

const paketler = ["a", "b", "c"];
const ayar = (ek: Partial<Parameters<typeof sunulanDemoKodlari>[0]> = {}) => ({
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

describe("ekranın sunduğu ve yayına giden paketler", () => {
  const tanim = (kod: string, ek: Record<string, unknown> = {}) => ({
    kod,
    dil: "tr",
    paraBirimi: "TRY",
    saatDilimi: "Europe/Istanbul",
    ...ek,
  });
  // c siteye uymaz (para birimi), d'nin tanımı okunamaz, e'nin kodu klasörüyle aynı değil.
  const tanimlar = {
    b: tanim("b"),
    a: tanim("a"),
    c: tanim("c", { paraBirimi: "USD" }),
    d: null,
    e: tanim("baska"),
  };
  type SiteAyari = Parameters<typeof yayinaGidenDemoKodlari>[0];
  const site = (ek: Partial<SiteAyari> = {}): SiteAyari => ({
    ...ayar(),
    dil: "tr",
    paraBirimi: "TRY",
    saatDilimi: "Europe/Istanbul",
    ...ek,
  });

  it("ekran açıkken listesiz sitede uyan paketler sıralı sunulur ve gider", () => {
    expect(ekraninSunduklari(site(), tanimlar)).toEqual(["a", "b"]);
    expect(yayinaGidenDemoKodlari(site(), tanimlar)).toEqual(["a", "b"]);
  });

  it("başlangıç demosu uymasa da gider, ekran onu sunmaz", () => {
    expect(yayinaGidenDemoKodlari(site({ baslangicDemosu: "c" }), tanimlar)).toEqual([
      "a",
      "b",
      "c",
    ]);
    expect(ekraninSunduklari(site({ baslangicDemosu: "c" }), tanimlar)).toEqual(["a", "b"]);
  });

  it("liste yazılmışsa listedekiler ve başlangıç demosu gider, ekran kapalıyken de", () => {
    expect(
      yayinaGidenDemoKodlari(
        site({ baslangicDemosu: "b", kullanilabilirDemolar: ["a"] }),
        tanimlar,
      ),
    ).toEqual(["a", "b"]);
    expect(
      yayinaGidenDemoKodlari(
        site({ demolarEkrani: false, kullanilabilirDemolar: ["a"] }),
        tanimlar,
      ),
    ).toEqual(["a"]);
    expect(yayinaGidenDemoKodlari(site({ kullanilabilirDemolar: [] }), tanimlar)).toEqual([]);
    expect(ekraninSunduklari(site({ kullanilabilirDemolar: ["b"] }), tanimlar)).toEqual(["b"]);
  });

  it("ekran kapalı ve liste yokken yalnız başlangıç demosu gider, ekran hiçbirini sunmaz", () => {
    expect(
      yayinaGidenDemoKodlari(site({ demolarEkrani: false, baslangicDemosu: "b" }), tanimlar),
    ).toEqual(["b"]);
    expect(
      yayinaGidenDemoKodlari(site({ temaDemosu: true, baslangicDemosu: "a" }), tanimlar),
    ).toEqual(["a"]);
    expect(yayinaGidenDemoKodlari(site({ demolarEkrani: false }), tanimlar)).toEqual([]);
    expect(ekraninSunduklari(site({ temaDemosu: true }), tanimlar)).toEqual([]);
  });
});
