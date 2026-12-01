// Hatalı işler ekranının metinleri (kart 0059): her kayıtlı arka plan işinin okunur adı var; kayıttan kalkmış
// türün adı yoksa kodu yazılır.
import { describe, expect, it } from "vitest";
import { kayitliIsler } from "../../arka-plan-isleri/isler.ts";
import { kayitliIsTurleri, yenidenDenenemezIsTurleri } from "../../kayitlar/arka-plan.ts";
import { metinOkuyucu } from "../../metinler/metin.ts";
import tr from "../../metinler/tr.json" with { type: "json" };
import { isTuruAdi } from "../hatali-isler/is-turu.ts";

const metin = metinOkuyucu("tr");

describe("iş türlerinin adları", () => {
  it("her kayıtlı işin adı metin dosyasında var, metin dosyasında kayıtta olmayan tür yok", () => {
    const turler = kayitliIsler.map((is) => is.tur).sort();
    expect(Object.keys(tr.yonetim.hataliIsler.isTuru).sort()).toEqual(turler);
    for (const tur of turler) expect(isTuruAdi(metin, tur)).not.toBe(tur);
  });

  it("ekranın tür listesi kuyruğun kaydıyla aynı; yeniden denenemezler tam olarak son hatada kaydını kapatanlar", () => {
    expect([...kayitliIsTurleri].sort()).toEqual(kayitliIsler.map((is) => is.tur).sort());
    expect([...yenidenDenenemezIsTurleri].sort()).toEqual(
      kayitliIsler
        .filter((is) => is.sonHata !== undefined)
        .map((is) => is.tur)
        .sort(),
    );
  });

  it("adı olmayan tür kodla yazılır", () => {
    expect(isTuruAdi(metin, "kalkmis-is")).toBe("kalkmis-is");
  });
});
