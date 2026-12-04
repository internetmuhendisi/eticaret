// Güncelleme saati (kart 0403, karar 0236): satıştaki mağaza yalnız pencerede (sitenin saat diliminde, başlangıç
// dahil, bitiş hariç, gece yarısını aşabilir) güncellenir; demo site ve satışa açılmamış gerçek mağaza her saat.
import { describe, expect, it } from "vitest";
import { ayarSemasi } from "../ayarlar.ts";
import {
  type GuncellemeSitesi,
  guncellemeSaatiSemasi,
  guncellenebilirMi,
  saatAraligindaMi,
} from "../guncelleme-saati.ts";

const site = (
  tur: "gercek" | "demo",
  satis: "acik" | "kapali",
  ek: Partial<GuncellemeSitesi["ayarlar"]> = {},
): GuncellemeSitesi => ({
  kimlik: { tur },
  ayarlar: {
    satisaAcilis: { durum: satis },
    saatDilimi: "Europe/Istanbul",
    guncellemeSaati: { baslangic: 2, bitis: 5 },
    ...ek,
  },
});

// İstanbul UTC+3: 01.59, 02.00, 04.59, 05.00 yerel.
const an = (utc: string) => new Date(`2026-12-04T${utc}:00Z`);

describe("güncelleme saati", () => {
  it("satıştaki mağaza yalnız 02.00–05.00'te (başlangıç dahil, bitiş hariç)", () => {
    const s = site("gercek", "acik");
    expect(guncellenebilirMi(s, an("22:59")).evet).toBe(false);
    expect(guncellenebilirMi(s, an("23:00")).evet).toBe(true);
    expect(guncellenebilirMi(s, an("01:59")).evet).toBe(true);
    const disarida = guncellenebilirMi(s, an("02:00"));
    expect(disarida.evet).toBe(false);
    if (!disarida.evet) expect(disarida.neden).toContain("şimdi 5.00");
  });

  it("satışta olmayan gerçek mağaza ve demo site her saat", () => {
    expect(guncellenebilirMi(site("gercek", "kapali"), an("12:00")).evet).toBe(true);
    expect(guncellenebilirMi(site("demo", "acik"), an("12:00")).evet).toBe(true);
  });

  it("sitenin saat diliminde", () => {
    const s = site("gercek", "acik", { saatDilimi: "America/New_York" });
    // New York UTC-5: 07.00 UTC yerel 02.00.
    expect(guncellenebilirMi(s, an("07:00")).evet).toBe(true);
    expect(guncellenebilirMi(s, an("23:00")).evet).toBe(false);
  });

  it("gece yarısını aşan pencere", () => {
    const aralik = { baslangic: 23, bitis: 2 };
    expect([22, 23, 0, 1, 2].map((saat) => saatAraligindaMi(saat, aralik))).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
  });

  it("şema: aynı saat, sınır dışı ve fazla alan geçmez; varsayılan 02.00–05.00", () => {
    expect(guncellemeSaatiSemasi.safeParse({ baslangic: 3, bitis: 3 }).success).toBe(false);
    expect(guncellemeSaatiSemasi.safeParse({ baslangic: 24, bitis: 3 }).success).toBe(false);
    expect(guncellemeSaatiSemasi.safeParse({ baslangic: 1.5, bitis: 3 }).success).toBe(false);
    expect(guncellemeSaatiSemasi.safeParse({ baslangic: 1, bitis: 3, x: 1 }).success).toBe(false);
    expect(ayarSemasi.shape.guncellemeSaati.parse(undefined)).toEqual({ baslangic: 2, bitis: 5 });
  });
});
