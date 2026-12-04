// Komutların hat beklemesi ve gönderme kuralı (kart 0364, 0403): hat yalnız gönderilen son kayıtta çalışır; kaydın
// kendi hattı hiç çalışmamışsa ve ana dalın ucu kaydı içeriyorsa ucun hattına bakılır. Ana dalda olup uzakta olmayan
// kayıt gönderilir.
import { describe, expect, it } from "vitest";
import { gonderilmeli, hatAdimKarari } from "../git-kaydi.mts";

const yesil = { yesil: true, neden: "hat yeşil" };
const hicCalismamis = { yesil: false, bekleniyor: true as const, neden: "hiç çalışmamış" };
const suruyor = { yesil: false, bekleniyor: true as const, neden: "sürüyor" };
const kirmizi = { yesil: false, neden: "kırmızı" };
const g = { kayit: "k", bas: "b", basIceriyor: true };

describe("hat adımı", () => {
  it("kaydın hattı yeşilse kayıtla biter", () => {
    expect(hatAdimKarari({ ...g, kayitHat: yesil, basHat: kirmizi })).toEqual({
      tur: "bitti",
      kayit: "k",
    });
  });

  it("kaydın hattı hiç çalışmamış, uç kaydı içeriyor: ucun hattıyla biter ya da onu bekler", () => {
    expect(hatAdimKarari({ ...g, kayitHat: hicCalismamis, basHat: yesil })).toEqual({
      tur: "bitti",
      kayit: "b",
    });
    expect(hatAdimKarari({ ...g, kayitHat: hicCalismamis, basHat: suruyor })).toEqual({
      tur: "bekle",
      neden: "sürüyor",
    });
  });

  it("kaydın hattı kırmızı, uç yeşil: uçla sürer (düzeltme gönderildi)", () => {
    expect(hatAdimKarari({ ...g, kayitHat: kirmizi, basHat: yesil })).toEqual({
      tur: "bitti",
      kayit: "b",
    });
  });

  it("uç kaydı içermiyorsa ya da uç kaydın kendisiyse yalnız kaydın hattı", () => {
    expect(hatAdimKarari({ ...g, basIceriyor: false, kayitHat: hicCalismamis })).toEqual({
      tur: "bekle",
      neden: "hiç çalışmamış",
    });
    expect(hatAdimKarari({ ...g, bas: "k", kayitHat: kirmizi, basHat: yesil })).toMatchObject({
      hata: expect.stringContaining("kırmızı"),
    });
    expect(hatAdimKarari({ ...g, kayitHat: kirmizi, basHat: kirmizi })).toMatchObject({
      hata: expect.stringContaining("kırmızı"),
    });
  });

  it("ana dalda olup uzakta olmayan kayıt gönderilir", () => {
    expect(gonderilmeli({ kayitAnaDalda: true, kayitUzakta: false })).toBe(true);
    expect(gonderilmeli({ kayitAnaDalda: true, kayitUzakta: true })).toBe(false);
    expect(gonderilmeli({ kayitAnaDalda: false, kayitUzakta: false })).toBe(false);
  });
});
