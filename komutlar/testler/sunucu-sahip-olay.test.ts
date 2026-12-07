// Sahip panelinin olay komutu (kart 0443): kabuğa yalnız sabit işler ve biçimi denetlenmiş kimlik girer.
import { describe, expect, it } from "vitest";
import { sahipOlayKomutu } from "../sunucu-sahip-olay.mts";

describe("sahip panelinin olay komutu", () => {
  it("liste ve kapat komutu çalışan kutuda; kimlik küçük harfle", () => {
    expect(sahipOlayKomutu(14, { tur: "liste" })).toBe(
      "docker exec altyapi--sahip-14 node sahip/sunucuda.mjs acik-olaylar",
    );
    expect(
      sahipOlayKomutu(14, { tur: "kapat", kimlik: "0B6D4C6E-3F6B-4B8A-9A1A-2F0C9D7E5A11" }),
    ).toBe(
      "docker exec -i altyapi--sahip-14 node sahip/sunucuda.mjs olay-kapat 0b6d4c6e-3f6b-4b8a-9a1a-2f0c9d7e5a11",
    );
  });

  it("olay açma ve haber komutu girdiyi standart girdiden alır", () => {
    expect(sahipOlayKomutu(14, { tur: "ac" })).toBe(
      "docker exec -i altyapi--sahip-14 node sahip/sunucuda.mjs olay-ac",
    );
    expect(
      sahipOlayKomutu(14, { tur: "haber", kimlik: "0B6D4C6E-3F6B-4B8A-9A1A-2F0C9D7E5A11" }),
    ).toBe(
      "docker exec -i altyapi--sahip-14 node sahip/sunucuda.mjs olay-haberi 0b6d4c6e-3f6b-4b8a-9a1a-2f0c9d7e5a11",
    );
  });

  it("biçimsiz kimlik ve yayın numarası kabuğa gitmez", () => {
    for (const kimlik of ["x; rm -rf /", "0b6d4c6e-3f6b-4b8a-9a1a-2f0c9d7e5a11 && id", ""]) {
      expect(() => sahipOlayKomutu(14, { tur: "kapat", kimlik })).toThrow();
      expect(() => sahipOlayKomutu(14, { tur: "haber", kimlik })).toThrow();
    }
    expect(() => sahipOlayKomutu(0, { tur: "liste" })).toThrow();
  });
});
