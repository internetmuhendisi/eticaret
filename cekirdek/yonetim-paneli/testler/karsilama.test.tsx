// @vitest-environment jsdom
// Panelin karşılaması (kart 0459, karar 0262): kart başlığıyla adlı bölgedir, maddeleri ve eylemleri sunucunun
// verisidir. Kendiliğinden gösterilince ilk çizimden sonra bir kez "görüldü" isteği gider (yeniden çizim ikincisini
// göndermez); Yardım'dan açılınca istek gitmez. Kapatınca kart kalkar, odak panonun içeriğine geçer; Yardım'dan
// açıldıysa adresteki parametre temizlenir. Çerçevenin Yardım menüsü "Karşılamayı yeniden aç" ile karşılamanın
// adresine gider; sahip panelinde (yardim yok) menü yoktur.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetinSaglayici } from "../../metinler/istemci-metni.tsx";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { karsilamaAdresi } from "../adresler.ts";
import { PanelCercevesi } from "../panel-cercevesi.tsx";
import { Karsilama, type KarsilamaVerisi } from "../pano/karsilama.tsx";
import { panoIcerigiKimligi } from "../pano/karsilama-tanim.ts";

const degistir = vi.fn();
let sorgu = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: degistir, refresh: vi.fn() }),
  usePathname: () => "/yonetim",
  useSearchParams: () => new URLSearchParams(sorgu),
}));

const metin = metinOkuyucu("tr");
const istekler: string[] = [];

beforeEach(() => {
  sorgu = "";
  istekler.length = 0;
  degistir.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string) => {
      istekler.push(new URL(adres, "http://magaza.test").pathname);
      return Response.json({ basarili: true, veri: { yazildi: true } });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const veri = (ilkKez: boolean): KarsilamaVerisi => ({
  ilkKez,
  maddeler: [
    { ikon: "magaza", baslik: "İlk iş", metin: "Mağaza bilgileri" },
    { ikon: "yardim", baslik: "Yardım", metin: "Yeniden açılır" },
  ],
  eylemler: [
    { metin: "Mağaza bilgilerini doldur", adres: "/yonetim/magaza-bilgileri", asil: true },
  ],
});
// StrictMode etkiyi iki kez çalıştırır: "görüldü" isteği yine bir kez gider.
const ciz = (ilkKez: boolean) =>
  render(
    <StrictMode>
      <MetinSaglayici dil="tr">
        <div id={panoIcerigiKimligi} tabIndex={-1}>
          <Karsilama veri={veri(ilkKez)} />
        </div>
      </MetinSaglayici>
    </StrictMode>,
  );
const bekle = () => act(() => new Promise((r) => setTimeout(r, 0)));

describe("karşılama", () => {
  it("başlığıyla adlı bölge, maddeler ve eylemler; ilk gösterimde bir kez görüldü isteği", async () => {
    const { rerender } = ciz(true);
    const bolge = screen.getByRole("region", { name: metin("yonetim.karsilama.baslik") });
    expect(bolge.textContent).toContain("Mağaza bilgileri");
    expect(
      screen.getByRole("link", { name: "Mağaza bilgilerini doldur" }).getAttribute("href"),
    ).toBe("/yonetim/magaza-bilgileri");
    await bekle();
    rerender(
      <StrictMode>
        <MetinSaglayici dil="tr">
          <div id={panoIcerigiKimligi} tabIndex={-1}>
            <Karsilama veri={veri(true)} />
          </div>
        </MetinSaglayici>
      </StrictMode>,
    );
    await bekle();
    expect(istekler).toEqual(["/kapi/yonetici/karsilama-goruldu"]);
  });

  it("Yardım'dan açılınca istek gitmez; kapatınca kart kalkar, odak panoda, adres temizlenir", async () => {
    sorgu = "karsilama=ac";
    ciz(false);
    await bekle();
    expect(istekler).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: metin("yonetim.karsilama.kapat") }));
    await bekle();
    expect(screen.queryByRole("region")).toBeNull();
    expect(document.activeElement?.id).toBe(panoIcerigiKimligi);
    expect(degistir).toHaveBeenCalledWith("/yonetim", { scroll: false });
  });

  it("kendiliğinden gösterilen kart kapatılınca adres değişmez", async () => {
    ciz(true);
    fireEvent.click(screen.getByRole("button", { name: metin("yonetim.karsilama.kapat") }));
    await bekle();
    expect(degistir).not.toHaveBeenCalled();
  });
});

describe("Yardım menüsü", () => {
  const cerceve = (yardim: { karsilamaAdresi: string } | null) =>
    render(
      <MetinSaglayici dil="tr">
        <PanelCercevesi
          magaza={{ ad: "Mağaza" }}
          eposta=""
          gruplar={[]}
          altyapiAdi=""
          aramaTurleri={[]}
          bildirimler={null}
          yardim={yardim}
        >
          {null}
        </PanelCercevesi>
      </MetinSaglayici>,
    );

  it("menü karşılamanın adresine gider; yardım yoksa menü yok", async () => {
    cerceve({ karsilamaAdresi });
    const dugmeler = screen.getAllByRole("button", { name: metin("yonetim.yardim.menu") });
    expect(dugmeler.length).toBeGreaterThan(0);
    const [dugme] = dugmeler;
    if (dugme === undefined) throw new Error("Yardım düğmesi yok.");
    fireEvent.pointerDown(dugme, { button: 0, ctrlKey: false });
    const oge = await screen.findByRole("menuitem", { name: metin("yonetim.yardim.karsilama") });
    expect(oge.getAttribute("href")).toBe(karsilamaAdresi);
    cleanup();
    cerceve(null);
    expect(screen.queryByRole("button", { name: metin("yonetim.yardim.menu") })).toBeNull();
  });
});
