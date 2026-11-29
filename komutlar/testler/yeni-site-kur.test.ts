// "Yeni site kur" komutunun tarifle aynılığı (kart 0350): tarifin her adımının yürütücüsü var, fazlası yok; siteye
// değen testler projede duruyor.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { kurulusAdimlari } from "../kurulus-tarifi.mts";
import { kok } from "../sunucu.mts";
import { siteTestleri, yurutuculer } from "../yeni-site-kur.mts";

describe("yeni site kur", () => {
  it("tarifin her adımının yürütücüsü var, tarifte olmayan yürütücü yok", () => {
    expect(Object.keys(yurutuculer).sort()).toEqual(kurulusAdimlari.map((a) => a.kod).sort());
  });

  it("siteye değen testler projede", () => {
    for (const test of siteTestleri) expect(existsSync(join(kok, test)), test).toBe(true);
  });
});
