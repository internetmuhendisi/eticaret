// Kart 0406: bozulan anahtar, son harfi ne olursa olsun asıl anahtardan farklıdır ve aynı uzunluktadır.
import { describe, expect, it } from "vitest";
import { sonHarfiDegistir } from "./anahtari-boz.ts";

describe("sonHarfiDegistir", () => {
  it.each(["abcA", "abcx", "abcB", "a-_9"])("%s başka bir anahtara döner", (anahtar) => {
    const bozuk = sonHarfiDegistir(anahtar);
    expect(bozuk).not.toBe(anahtar);
    expect(bozuk).toHaveLength(anahtar.length);
    expect(bozuk.slice(0, -1)).toBe(anahtar.slice(0, -1));
  });
});
