// "Yeni site kur" komutunun tarifle aynılığı (kart 0350): tarifin her adımının yürütücüsü var, fazlası yok; siteye
// değen testler projede duruyor.
import { existsSync, readFileSync } from "node:fs";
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

  // Sunucu denemesinin bulgusu: komutun yazdığı JSON kayıt öncesi kontrolün biçimine uymuyordu. Komut dosyaları
  // biçimleyiciden geçirir, doğrulama adımı kontrolü gönderme onayından önce çalıştırır (yazıyla denetlenir).
  it("site dosyaları kaydedilmeden önce biçimlenir, biçim denetimi doğrulamadadır", () => {
    const kaynak = readFileSync(join(import.meta.dirname, "..", "yeni-site-kur.mts"), "utf8");
    const govde = (adim: string) =>
      kaynak.slice(kaynak.indexOf(adim), kaynak.indexOf("  },", kaynak.indexOf(adim)));
    expect(govde('"site-klasoru": (b) =>')).toContain("siteyiBicimle(b)");
    expect(govde("dogrulama: (b) =>")).toContain('"biome", "check"');
    // Kayıt ortak dosyada (git-kaydi.mts, kart 0403): kaydedilen dosyalar önce biçimlenir.
    expect(govde("const kaydet = (b: Baglam)")).toContain("dosyalar: bicimlenecekler(b)");
    const ortak = readFileSync(join(import.meta.dirname, "..", "git-kaydi.mts"), "utf8");
    const kaydet = ortak.slice(ortak.indexOf('if (islem === "kaydet")'));
    expect(kaydet.indexOf('"biome", "format"')).toBeLessThan(kaydet.indexOf('"commit"'));
  });
});
