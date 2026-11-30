// @vitest-environment jsdom
// Yasal metinler ekranları (kart 0368, karar 0217): metnin bilgileri düzenleyicide kesik çerçeveli kutu, koşullu parça
// işaretli yazıdır; "Bilgi ekle" imlecin yerine kutu koyar; yayın bilgi işaretli metni, ekranın gördüğü sürümü ve notu
// gönderir; sunucunun metin hatası alanın altında, çakışma özette yazar; izni olmayan yönetici yayın, not ve şablona
// dönüş görmez; şablona dönüş onaydan sonra gider; boş bilgi uyarısı adlarıyla görünür. Sürüm geçmişinde "Oku" sürümü
// uçtan ister ve pencerede gösterir. Uç sahte fetch ile verilir.
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MetinSaglayici } from "../../metinler/istemci-metni.tsx";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { YasalMetinEkrani } from "../yasal-metinler/ekran.tsx";
import { YasalSurumGecmisi } from "../yasal-metinler/gecmis.tsx";
import type { YasalMetinEkraniVerisi, YasalSurumSatiriVerisi } from "../yasal-metinler/veri.ts";

const yenile = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: yenile, push: vi.fn() }),
  usePathname: () => "/yonetim/yasal-metinler/metin",
}));

const metin = metinOkuyucu("tr");

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// Tiptap'ın seçim ölçümü jsdom'da yok.
Range.prototype.getClientRects ??= () =>
  ({
    length: 0,
    item: () => null,
    [Symbol.iterator]: [][Symbol.iterator],
  }) as unknown as DOMRectList;
Range.prototype.getBoundingClientRect ??= () => new DOMRect();
document.elementFromPoint ??= () => null;

const istekler: { adres: string; govde: unknown }[] = [];
let yanit: () => Response;
beforeEach(() => {
  istekler.length = 0;
  yenile.mockClear();
  yanit = () => Response.json({ basarili: true, veri: { kimlik: yeniSurum, sira: 3 } });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (adres: string, secenek?: RequestInit) => {
      istekler.push({
        adres,
        govde: secenek?.body === undefined ? undefined : JSON.parse(String(secenek.body)),
      });
      return yanit();
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const gorulen = "5a0d6c1e-2f3b-4c8d-9e7a-1b2c3d4e5f01";
const yeniSurum = "5a0d6c1e-2f3b-4c8d-9e7a-1b2c3d4e5f02";
const veri = (ek: Partial<YasalMetinEkraniVerisi> = {}): YasalMetinEkraniVerisi => ({
  kod: "mesafeli-satis",
  baslik: "Mesafeli satış sözleşmesi",
  surum: { kimlik: gorulen, sira: 2, kaynak: "magaza", tarih: "30 Kasım 2026" },
  sablon:
    "<h3>Taraflar</h3><p>Satıcı: {saticiUnvani}, {telefon}.{?mersisNumarasi} MERSİS: {mersisNumarasi}.{/}</p>",
  eksikler: ["vergiDairesi"],
  eksikAdlari: ["Vergi dairesi"],
  bilgiler: [
    { bilgi: "saticiUnvani", ad: "satıcının unvanı", deger: "Deneme A.Ş.", zorunlu: true },
    { bilgi: "vergiDairesi", ad: "vergi dairesi", deger: null, zorunlu: true },
    { bilgi: "mersisNumarasi", ad: "MERSİS numarası", deger: null, zorunlu: false },
  ],
  sablonSurumu: "tr-1",
  sablonlaAyni: false,
  sablonunYeniSurumuVar: false,
  vitrinAdresi: "/yasal/mesafeli-satis-sozlesmesi",
  degistirebilir: true,
  ...ek,
});

const ciz = (v = veri()) =>
  render(
    <MetinSaglayici dil="tr">
      <YasalMetinEkrani veri={v} />
    </MetinSaglayici>,
  );

// Metni düzenleyicinin kendisiyle değiştirir: "Bilgi ekle"den telefonu koyar (getHTML'den geçen gerçek gidiş-dönüş).
const bilgiMenusunuAc = async () => {
  const dugme = screen.getByRole("button", { name: metin("yonetim.yasalMetin.bilgiEkle") });
  dugme.focus();
  await act(async () => {
    fireEvent.keyDown(dugme, { key: "Enter" });
  });
  return dugme;
};
const metniDegistir = async () => {
  await bilgiMenusunuAc();
  await act(async () => {
    fireEvent.click(
      await screen.findByRole("menuitem", { name: metin("yonetim.yasalMetin.bilgi.telefon") }),
    );
  });
  await waitFor(() => expect(kutular()).toHaveLength(4));
};

const kutular = () => document.querySelectorAll<HTMLElement>("[contenteditable] [data-bilgi]");

describe("metnin ekranı", () => {
  it("bilgiler kesik çerçeveli kutu, koşullu parça işaretli yazı olarak çizilir", async () => {
    ciz();
    await waitFor(() => expect(kutular()).toHaveLength(3));
    expect([...kutular()].map((k) => k.textContent)).toEqual([
      metin("yonetim.yasalMetin.bilgi.saticiUnvani"),
      metin("yonetim.yasalMetin.bilgi.telefon"),
      metin("yonetim.yasalMetin.bilgi.mersisNumarasi"),
    ]);
    expect(
      document.querySelector('[contenteditable] [data-kosul="mersisNumarasi"]')?.textContent,
    ).toContain("MERSİS");
  });

  it("boş bilgi uyarısı adlarıyla ve mağaza bilgilerine bağlantıyla; değerler sağda, boş zorunlu bilgi işaretli", () => {
    ciz();
    expect(screen.getByText(metin("yonetim.yasalMetin.eksikBaslik"))).toBeTruthy();
    expect(screen.getAllByText(/Vergi dairesi/).length).toBeGreaterThan(0);
    const bilgiler = screen.getByRole("region", {
      name: metin("yonetim.yasalMetin.bolumBilgiler"),
    });
    expect(within(bilgiler).getByText("Deneme A.Ş.")).toBeTruthy();
    expect(within(bilgiler).getByText(metin("yonetim.yasalMetin.bosZorunlu"))).toBeTruthy();
    expect(within(bilgiler).getByText(metin("yonetim.yasalMetin.bosIstegeBagli"))).toBeTruthy();
  });

  it("yayın bilgi işaretli metni, gördüğü sürümü ve notu gönderir; sonra yeni sürümü görür", async () => {
    ciz();
    await waitFor(() => expect(kutular()).toHaveLength(3));
    const yayinla = screen.getByRole("button", { name: metin("yonetim.yasalMetin.yayinla") });
    expect(
      yayinla.hasAttribute("disabled") || yayinla.getAttribute("aria-disabled") === "true",
    ).toBe(true);
    fireEvent.change(screen.getByLabelText(new RegExp(metin("yonetim.yasalMetin.not"))), {
      target: { value: "Cayma eklendi" },
    });
    // Yalnız not yeni sürüm değildir: düğme kapalı kalır.
    expect(
      yayinla.hasAttribute("disabled") || yayinla.getAttribute("aria-disabled") === "true",
    ).toBe(true);
    await metniDegistir();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: metin("yonetim.yasalMetin.yayinla") }));
    });
    const istek = istekler.find((i) => i.adres.endsWith("/kapi/yonetici/yasal-metin-yayinla"));
    const govde = istek?.govde as { kod: string; gorulen: string; sablon: string; not: string };
    expect(govde.kod).toBe("mesafeli-satis");
    expect(govde.gorulen).toBe(gorulen);
    expect(govde.not).toBe("Cayma eklendi");
    expect(govde.sablon).toContain("{saticiUnvani}");
    expect(govde.sablon).toContain("{telefon}");
    expect(govde.sablon).toMatch(/\{\?mersisNumarasi\} MERSİS: \{mersisNumarasi\}\.\{\/\}/);
    expect(govde.sablon).not.toContain("data-bilgi");
    expect(govde.sablon.match(/\{telefon\}/g)).toHaveLength(2);
  });

  it("Bilgi ekle menüsü Escape ile kapanınca odak düğmede kalır", async () => {
    ciz();
    await waitFor(() => expect(kutular()).toHaveLength(3));
    const dugme = await bilgiMenusunuAc();
    const menu = await screen.findByRole("menu");
    await act(async () => {
      fireEvent.keyDown(menu, { key: "Escape" });
    });
    await waitFor(() => expect(document.activeElement).toBe(dugme));
    expect(kutular()).toHaveLength(3);
  });

  it("sunucunun metin hatası alanın altında, çakışma özette yazar", async () => {
    ciz();
    await waitFor(() => expect(kutular()).toHaveLength(3));
    await metniDegistir();
    yanit = () =>
      Response.json(
        {
          basarili: false,
          hata: {
            kod: "dogrulama",
            ayrinti: [{ alan: "sablon", kod: "bilgi-bilinmiyor", bilgi: "uydurma" }],
          },
        },
        { status: 400 },
      );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: metin("yonetim.yasalMetin.yayinla") }));
    });
    expect(screen.getByText(/uydurma/)).toBeTruthy();
    yanit = () => Response.json({ basarili: false, hata: { kod: "cakisma" } }, { status: 409 });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: metin("yonetim.yasalMetin.yayinla") }));
    });
    expect(screen.getAllByText(metin("yonetim.yasalMetin.hata.cakisma")).length).toBeGreaterThan(0);
  });

  it("şablona dönüş onaydan sonra gider; şablonla aynı metinde düğme yok", async () => {
    ciz();
    fireEvent.click(screen.getByRole("button", { name: metin("yonetim.yasalMetin.sablonaDon") }));
    const pencere = await screen.findByRole("alertdialog");
    expect(istekler.some((i) => i.adres.includes("sablona-don"))).toBe(false);
    await act(async () => {
      fireEvent.click(
        within(pencere).getByRole("button", { name: metin("yonetim.yasalMetin.sablonaDon") }),
      );
    });
    const istek = istekler.find((i) => i.adres.endsWith("/kapi/yonetici/yasal-metin-sablona-don"));
    expect(istek?.govde).toEqual({ kod: "mesafeli-satis", gorulen });
    cleanup();
    ciz(
      veri({
        sablonlaAyni: true,
        surum: { kimlik: gorulen, sira: 1, kaynak: "sablon", tarih: "x" },
      }),
    );
    expect(
      screen.queryByRole("button", { name: metin("yonetim.yasalMetin.sablonaDon") }),
    ).toBeNull();
  });

  it("izni olmayan yönetici yayın, not ve şablona dönüş görmez; metin kapalıdır", async () => {
    ciz(veri({ degistirebilir: false }));
    expect(screen.queryByRole("button", { name: metin("yonetim.yasalMetin.yayinla") })).toBeNull();
    expect(screen.queryByLabelText(new RegExp(metin("yonetim.yasalMetin.not")))).toBeNull();
    expect(
      screen.queryByRole("button", { name: metin("yonetim.yasalMetin.sablonaDon") }),
    ).toBeNull();
    await waitFor(() =>
      expect(document.querySelector("[contenteditable]")?.getAttribute("contenteditable")).toBe(
        "false",
      ),
    );
  });

  it("şablonun yeni sürümü varsa söylenir", () => {
    ciz(veri({ sablonunYeniSurumuVar: true }));
    expect(screen.getByText(metin("yonetim.yasalMetin.sablonYeni"))).toBeTruthy();
  });
});

describe("sürüm geçmişi", () => {
  const surumler: YasalSurumSatiriVerisi[] = [
    {
      kimlik: yeniSurum,
      sira: 2,
      kaynak: "magaza",
      sablonSurumu: null,
      zaman: "30.11.2026 14:20",
      not: "Cayma eklendi",
      yayinlayan: "sahip@ornek.test",
      onaySayisi: "6",
      baslangic: "30.11.2026 14:20",
      bitis: null,
    },
    {
      kimlik: gorulen,
      sira: 1,
      kaynak: "sablon",
      sablonSurumu: "tr-1",
      zaman: "27.11.2026 09:00",
      not: null,
      yayinlayan: null,
      onaySayisi: "41",
      baslangic: "27.11.2026 09:00",
      bitis: "30.11.2026 14:20",
    },
  ];
  const cizGecmis = () =>
    render(
      <MetinSaglayici dil="tr">
        <YasalSurumGecmisi
          kod="mesafeli-satis"
          ad="Mesafeli satış sözleşmesi"
          surumler={surumler}
        />
      </MetinSaglayici>,
    );

  it("en yeni önce, yayında işareti, yayınlayan, şablon (kurulum), onay sayısı ve not", () => {
    cizGecmis();
    const satirlar = screen.getAllByRole("listitem");
    expect(satirlar[0]?.textContent).toContain(metin("yonetim.yasalMetin.gecmis.yayinda"));
    expect(satirlar[0]?.textContent).toContain("sahip@ornek.test");
    expect(satirlar[0]?.textContent).toContain("Cayma eklendi");
    expect(satirlar[1]?.textContent).toContain(metin("yonetim.yasalMetin.gecmis.sablonKurulum"));
    expect(satirlar[1]?.textContent).toContain("41");
  });

  it("Oku sürümü uçtan ister ve aralığıyla pencerede gösterir; okunamazsa söyler", async () => {
    yanit = () => Response.json({ basarili: true, veri: { sira: 1, html: "<p>Eski metin</p>" } });
    cizGecmis();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Sürüm 1 metnini oku/ }));
    });
    const pencere = await screen.findByRole("dialog");
    expect(within(pencere).getByText("Eski metin")).toBeTruthy();
    expect(pencere.textContent).toContain("27.11.2026 09:00 – 30.11.2026 14:20");
    expect(istekler.at(-1)?.adres).toContain(`kod=mesafeli-satis&kimlik=${gorulen}`);
    // Pencere kapanınca odak açan düğmeye döner.
    fireEvent.keyDown(pencere, { key: "Escape" });
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /Sürüm 1 metnini oku/ }),
      ),
    );
    cleanup();
    yanit = () => Response.json({ basarili: false, hata: { kod: "bulunamadi" } }, { status: 404 });
    cizGecmis();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Sürüm 2 metnini oku/ }));
    });
    expect(await screen.findByText(metin("yonetim.yasalMetin.gecmis.okunamadi"))).toBeTruthy();
  });
});
