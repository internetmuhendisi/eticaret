// Satışa açılış (kart 0373, karar 0223): tek kural, üç değer, demo site.
import { describe, expect, it } from "vitest";
import { ayarSemasi } from "../ayarlar.ts";
import { satistaMi, siparisAlinirMi } from "../satis.ts";

const site = (
  tur: "gercek" | "demo",
  satisaAcilis: Parameters<typeof satistaMi>[0]["ayarlar"]["satisaAcilis"],
) => ({
  kimlik: { tur },
  ayarlar: { satisaAcilis },
});
const an = "2026-12-01T09:00:00+03:00";
const acilis = new Date(an).getTime();

describe("satışa açılış", () => {
  it("gerçek mağaza kapalıyken satışta değildir ve vitrinden sipariş almaz", () => {
    const kapali = site("gercek", { durum: "kapali" });
    expect(satistaMi(kapali)).toBe(false);
    expect(siparisAlinirMi(kapali)).toBe(false);
  });

  it("açıkken satıştadır", () => {
    const acik = site("gercek", { durum: "acik" });
    expect(satistaMi(acik)).toBe(true);
    expect(siparisAlinirMi(acik)).toBe(true);
  });

  it("belirli bir anda açılan mağaza o andan bir milisaniye önce kapalı, o anda açıktır", () => {
    const zamanli = site("gercek", { durum: "zamanli", an });
    expect(satistaMi(zamanli, new Date(acilis - 1))).toBe(false);
    expect(siparisAlinirMi(zamanli, new Date(acilis - 1))).toBe(false);
    expect(satistaMi(zamanli, new Date(acilis))).toBe(true);
    expect(siparisAlinirMi(zamanli, new Date(acilis))).toBe(true);
  });

  it("demo site hiçbir değerde satışta sayılmaz ama sipariş alır (bugünkü davranışı)", () => {
    for (const deger of [
      { durum: "kapali" },
      { durum: "acik" },
      { durum: "zamanli", an },
    ] as const) {
      expect(satistaMi(site("demo", deger), new Date(acilis + 1))).toBe(false);
      expect(siparisAlinirMi(site("demo", deger))).toBe(true);
    }
  });

  it("ayar varsayılan olarak kapalıdır; saat dilimsiz an ve bilinmeyen değer geçmez", () => {
    expect(ayarSemasi.parse({ paraBirimi: "XTS" }).satisaAcilis).toEqual({ durum: "kapali" });
    for (const satisaAcilis of [
      { durum: "zamanli", an: "2026-12-01T09:00:00" },
      { durum: "zamanli" },
      { durum: "acik", an },
      { durum: "yakinda" },
    ]) {
      expect(
        ayarSemasi.safeParse({ paraBirimi: "XTS", satisaAcilis }).success,
        JSON.stringify(satisaAcilis),
      ).toBe(false);
    }
  });
});
