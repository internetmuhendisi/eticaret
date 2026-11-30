// Panelin kapıya isteği: gövde sınırının 413'ü (kart 0289, karar 0221) zarflı da zarfsız da aynı koda ve her ekranda
// aynı metne çevrilir.
import { afterEach, describe, expect, it, vi } from "vitest";
import { kodluHataMetni } from "../kodlu-form";
import { ortakHataMetni, panelIstegi } from "../panel-istegi";
import { islemHatasiMetni } from "../vitrin-bolumleri/hatalar";

const yanitla = (durum: number, govde: string, tur = "application/json") =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(govde, { status: durum, headers: { "content-type": tur } })),
  );

describe("panel isteği", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("kapının ve ön kapının zarflı 413'ü govde-cok-buyuk olur", async () => {
    yanitla(413, JSON.stringify({ basarili: false, hata: { kod: "govde-cok-buyuk" } }));
    expect(await panelIstegi("urun-degistir", {})).toEqual({
      tamam: false,
      kod: "govde-cok-buyuk",
      ayrinti: [],
    });
  });

  it("zarfsız 413 de govde-cok-buyuk olur; öteki zarfsız yanıt beklenmeyen kalır", async () => {
    yanitla(413, "Request Entity Too Large", "text/plain");
    expect(await panelIstegi("urun-degistir", {})).toMatchObject({ kod: "govde-cok-buyuk" });
    yanitla(502, "Bad Gateway", "text/plain");
    expect(await panelIstegi("urun-degistir", {})).toMatchObject({ kod: "beklenmeyen" });
  });

  it("sınırın metni ekranın kendi eşlemesinden önce gelir", () => {
    const hata = { kod: "govde-cok-buyuk", ayrinti: [] };
    expect(ortakHataMetni(hata)).toBe("yonetim.form.govdeCokBuyuk");
    expect(ortakHataMetni({ kod: "dogrulama", ayrinti: [] })).toBeUndefined();
    expect(kodluHataMetni({})(hata)).toBe("yonetim.form.govdeCokBuyuk");
    expect(islemHatasiMetni(hata)).toBe("yonetim.form.govdeCokBuyuk");
  });
});
