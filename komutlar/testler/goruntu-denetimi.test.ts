// Kart 0445: görüntünün sürüm notları denetimi sürüme göre. Notlar görüntüye 0.92.0 ile girdi (kart 0402); daha eski
// sürümün görüntüsü (yedeklerden kurulumda, eski sürümün yayınında) kendi düzeniyle denetlenir.
import { describe, expect, it } from "vitest";
import { notlarGoruntudeMi, notluIlkSurum } from "../cekirdek-goruntusu-denetle.mts";

describe("sürüm notlarının görüntüdeki yeri", () => {
  it.each([
    ["0.85.0", false],
    ["0.91.9", false],
    ["0.92.0", true],
    ["0.101.1", true],
    ["1.0.0", true],
  ])("%s → %s", (surum, beklenen) => {
    expect(notlarGoruntudeMi(surum)).toBe(beklenen);
  });

  it("sınır kart 0402'nin sürümü", () => {
    expect(notluIlkSurum).toBe("0.92.0");
  });
});
