// "Bu mağaza bir örnektir" şeridinin kuralı (kart 0477, karar 0271).
import { describe, expect, it } from "vitest";
import { ornekMagazaSeridiGorunurMu, ornekMagazaSeridiSorunlari } from "../ornek-serit";

const site = (tur: "gercek" | "demo", ornekMagazaSeridi?: boolean, temaDemosu = false) => ({
  kimlik: { tur },
  ayarlar: { ornekMagazaSeridi, temaDemosu },
});

describe("örnek site şeridi", () => {
  it("verilmezse demo sitede açık, tema demosunda ve gerçek mağazada kapalı", () => {
    expect(ornekMagazaSeridiGorunurMu(site("demo"))).toBe(true);
    expect(ornekMagazaSeridiGorunurMu(site("demo", undefined, true))).toBe(false);
    expect(ornekMagazaSeridiGorunurMu(site("gercek"))).toBe(false);
  });

  it("ayar verilirse ona uyulur; gerçek mağazada ayar açık yazılsa da çizilmez ve doğrulama reddeder", () => {
    expect(ornekMagazaSeridiGorunurMu(site("demo", false))).toBe(false);
    expect(ornekMagazaSeridiGorunurMu(site("demo", true, true))).toBe(true);
    expect(ornekMagazaSeridiGorunurMu(site("gercek", true))).toBe(false);
    expect(ornekMagazaSeridiSorunlari(site("gercek", true))).toHaveLength(1);
    expect(ornekMagazaSeridiSorunlari(site("gercek", false))).toEqual([]);
    expect(ornekMagazaSeridiSorunlari(site("demo", true))).toEqual([]);
  });
});
