// Olay kaydının kuralları (kart 0441): notun kişisel veri denetimi ve önem önerisi. Saf işlevler.
import { describe, expect, it } from "vitest";
import { kontroller } from "../../bekci/kontroller";
import { kisiselVeriVarMi, kontrolunTuru, onemOnerisi } from "../kayit";

describe("kişisel veri denetimi", () => {
  it.each([
    "ayse.yilmaz@ornek.com aradı",
    "Müşteri 0532 123 45 67 numarasından yazdı",
    "+90 (532) 123-45-67",
    "05321234567",
    "+4915112345678",
  ])("reddeder: %s", (metin) => {
    expect(kisiselVeriVarMi(metin)).toBe(true);
  });

  it.each([
    "2026-12-07 10.12'de başladı, 10.58'de durdu",
    "07.12.2026 10:12",
    "Kartlar: 0450, 0451",
    "46 dk ödeme alınamadı; 7 sepet ödeme adımında kaldı",
    "Yayın 12 · 0.96.0",
    "paket@1.2.3 sürümü",
    "kimlik 0b6f7a2e-4c1d-4e8a-9f3b-1a2b3c4d5e6f",
  ])("geçirir: %s", (metin) => {
    expect(kisiselVeriVarMi(metin)).toBe(false);
  });
});

describe("önem önerisi ve tür", () => {
  it("her bekçi kontrolünün türü var", () => {
    expect(Object.keys(kontrolunTuru).sort()).toEqual(kontroller.map((k) => k.kod).sort());
  });

  it("tarifin basamakları", () => {
    expect(onemOnerisi("satis-durdu", { satista: true })).toBe("kritik");
    expect(onemOnerisi("yedek-prova", { satista: true })).toBe("yuksek");
    expect(onemOnerisi("site-erisilemez", { satista: false })).toBe("yuksek");
    expect(onemOnerisi("satis-durdu", { satista: false })).toBe("dusuk");
    expect(onemOnerisi("gizli-bilgi", { satista: false })).toBe("kritik");
  });
});
