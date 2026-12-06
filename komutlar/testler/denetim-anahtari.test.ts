// Denetimin rapor anahtarının .env'e yazılması (kart 0425): satır yoksa sona eklenir, varsa yalnız o satır değişir,
// öteki satırlar ve benzer adlı satır aynen kalır.
import { describe, expect, it } from "vitest";
import { envSatiriniYaz } from "../sunucu-sahip-denetim-anahtari.mts";

describe("denetimin rapor anahtarı .env'e", () => {
  it("satır yoksa sona eklenir, son satır sonu korunur", () => {
    expect(envSatiriniYaz("A=1\n", "DENETIM_RAPOR_ANAHTARI", "x")).toBe(
      "A=1\nDENETIM_RAPOR_ANAHTARI=x\n",
    );
    expect(envSatiriniYaz("A=1", "DENETIM_RAPOR_ANAHTARI", "x")).toBe(
      "A=1\nDENETIM_RAPOR_ANAHTARI=x\n",
    );
    expect(envSatiriniYaz("", "DENETIM_RAPOR_ANAHTARI", "x")).toBe("DENETIM_RAPOR_ANAHTARI=x\n");
  });

  it("varsa yalnız o satır değişir; benzer adlı satıra dokunulmaz", () => {
    const metin = "A=1\nDENETIM_RAPOR_ANAHTARI=eski\nDENETIM_RAPOR_ANAHTARI_DOSYASI=/d\nB=2\n";
    expect(envSatiriniYaz(metin, "DENETIM_RAPOR_ANAHTARI", "yeni")).toBe(
      "A=1\nDENETIM_RAPOR_ANAHTARI=yeni\nDENETIM_RAPOR_ANAHTARI_DOSYASI=/d\nB=2\n",
    );
    expect(
      envSatiriniYaz("DENETIM_RAPOR_ANAHTARI_DOSYASI=/d\n", "DENETIM_RAPOR_ANAHTARI", "x"),
    ).toBe("DENETIM_RAPOR_ANAHTARI_DOSYASI=/d\nDENETIM_RAPOR_ANAHTARI=x\n");
  });
});
