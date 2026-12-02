// Sahip panelinin her kapı adresi kendi uç belgesinde yazar, belgedeki her adres uygulamada vardır (kart 0398).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { uclariOku } from "../../../cekirdek/kapi/testler/erisim-denemesi";

const belge = readFileSync(join(import.meta.dirname, "..", "uclar.md"), "utf8");
const uclar = await uclariOku(join(import.meta.dirname, "..", "..", "app", "kapi"));
const belgedekiBasliklar = [...belge.matchAll(/^### (\S+ \/kapi\/\S+)$/gm)].map(
  (eslesme) => eslesme[1],
);

describe("sahip panelinin uç belgesi", () => {
  it("her uç herkese açık girişte, uç tanımıyla yazılmış; belge ile uygulama aynı", () => {
    expect(uclar.length).toBeGreaterThan(0);
    for (const { giris, uc } of uclar) {
      expect(giris).toBe("herkese-acik");
      expect(uc.tanim?.giris).toBe("herkese-acik");
    }
    expect(belgedekiBasliklar.toSorted()).toEqual(uclar.map(({ baslik }) => baslik).toSorted());
  });
});
