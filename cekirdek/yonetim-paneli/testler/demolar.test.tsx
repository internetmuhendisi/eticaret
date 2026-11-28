// @vitest-environment jsdom
// Demolar ekranı (kart 0348): kapalı hâl, demo kartları (içerik, kurulu işareti, izin), içe aktarma penceresinin
// gönderdiği girdi (örnek veri, tema, satıştaki mağaza), hataların yeri, gönderince sonuç adresine geçiş, ilerleme
// (oran, aşamanın duyurusu, düğmelerin kapanması, yenileme), sonuç ve hata hâlleri, son içe aktarma ve geri dönüşün
// onayla ekranın gördüğü içe aktarmayı göndermesi, önizleme penceresinin üç görseli. Uç sahte fetch ile verilir.
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { doldur } from "../../metinler/doldur.ts";
import { MetinSaglayici } from "../../metinler/istemci-metni.tsx";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { demoSonucuAdresi } from "../adresler.ts";
import { DemolarEkrani } from "../demolar/ekran.tsx";
import type { DemolarEkraniVerisi, EkranDemosu } from "../demolar/veri.ts";

const yenile = vi.fn();
const git = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: yenile, replace: git }) }));

const metin = metinOkuyucu("tr");

globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const istekler: { adres: string; govde: unknown }[] = [];
let yanit: () => Response;
beforeEach(() => {
  istekler.length = 0;
  yenile.mockClear();
  git.mockClear();
  yanit = () => Response.json({ basarili: true, veri: { kimlik: "yeni-kimlik" } });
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const demo = (kod: string, degisiklik: Partial<EkranDemosu> = {}): EkranDemosu => ({
  kod,
  ad: `Demo ${kod}`,
  sektor: "Perakende",
  aciklama: `${kod} açıklaması`,
  onerilenTema: "Yumuşak Mevsim",
  temaFarkli: true,
  sayilar: { urun: "21", kategori: "5", blogYazisi: "3", sayfa: "3", kupon: "4" },
  kurulu: false,
  gorseller: {
    onizleme: `/g/${kod}/onizleme`,
    anaSayfa: `/g/${kod}/ana`,
    kategori: `/g/${kod}/kategori`,
    urun: `/g/${kod}/urun`,
  },
  ...degisiklik,
});

type Acik = Extract<DemolarEkraniVerisi, { acik: true }>;
const veri = (degisiklik: Partial<Acik> = {}): Acik => ({
  acik: true,
  izinli: true,
  satista: false,
  temaDegistirilebilir: true,
  suankiTema: "Canlı Çarşı",
  demolar: [demo("bir"), demo("iki")],
  suren: null,
  son: null,
  sonuc: null,
  ornekUrunler: "/yonetim/urunler?ornek=ornek",
  ...degisiklik,
});

const ciz = (v: DemolarEkraniVerisi) =>
  render(
    <MetinSaglayici dil="tr">
      <DemolarEkrani veri={v} />
    </MetinSaglayici>,
  );

const kart = (ad: string) => screen.getByRole("region", { name: ad });
const iceAktarDugmesi = (ad: string) =>
  screen.getByRole("button", { name: doldur(metin("yonetim.demolar.iceAktarEtiketi"), { ad }) });
const pencere = () => screen.getByRole("dialog");
const gonder = async () => {
  await act(async () => {
    fireEvent.click(
      within(pencere()).getByRole("button", { name: metin("yonetim.demolar.iceAktar") }),
    );
  });
};

describe("kapalı ekran ve kartlar", () => {
  it("Demolar kapalıyken nedeni yazar, kart yok", () => {
    ciz({ acik: false });
    expect(
      screen.getByRole("heading", { name: metin("yonetim.demolar.kapali.baslik") }),
    ).toBeDefined();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("kartta ad, sektör ve önerilen tema, içerik sayıları, önizleme görseli; kurulu demoda düğme yerine işaret", () => {
    ciz(veri({ demolar: [demo("bir", { kurulu: true }), demo("iki")] }));
    const bir = kart("Demo bir");
    expect(
      within(bir).getByText(
        doldur(metin("yonetim.demolar.sektorVeTema"), {
          sektor: "Perakende",
          tema: "Yumuşak Mevsim",
        }),
      ),
    ).toBeDefined();
    const icerik = within(bir).getByRole("list", { name: metin("yonetim.demolar.icerikEtiketi") });
    expect(
      within(icerik)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual(["21 ürün", "5 kategori", "3 blog yazısı", "3 sayfa", "4 kupon"]);
    expect(within(bir).getByRole("img").getAttribute("src")).toBe("/g/bir/onizleme");
    expect(within(bir).getByText(metin("yonetim.demolar.kurulu"))).toBeDefined();
    expect(within(bir).queryByRole("button", { name: /İçe aktar/ })).toBeNull();
    expect(iceAktarDugmesi("Demo iki")).toBeDefined();
  });

  it("izni olmayan yönetici yalnız görür: içe aktar ve önceki hâline dön yok, nedeni yazar", () => {
    ciz(
      veri({
        izinli: false,
        son: {
          kimlik: "s",
          ad: "Demo bir",
          zaman: "28.11.2026 14:20",
          isteyen: null,
          ornekVeri: true,
          urun: "2",
        },
      }),
    );
    expect(screen.getByText(metin("yonetim.demolar.yalnizGorur"))).toBeDefined();
    expect(screen.queryByRole("button", { name: /İçe aktar/ })).toBeNull();
    expect(
      screen.queryByRole("button", { name: metin("yonetim.demolar.oncekiHaleDon") }),
    ).toBeNull();
    // Önizleme herkese açıktır.
    expect(
      screen.getByRole("button", {
        name: doldur(metin("yonetim.demolar.onizlemeyeBakEtiketi"), { ad: "Demo bir" }),
      }),
    ).toBeDefined();
  });
});

describe("içe aktarma penceresi", () => {
  it("varsayılan: örnek veriler ve önerilen tema; gönderince sonuç adresine geçer, pencere kapanır", async () => {
    ciz(veri());
    fireEvent.click(iceAktarDugmesi("Demo iki"));
    const p = pencere();
    expect(within(p).getByRole("switch").getAttribute("aria-checked")).toBe("true");
    expect(
      within(p).getByText(doldur(metin("yonetim.demolar.pencere.gelen.urunler"), { sayi: "21" })),
    ).toBeDefined();
    expect(within(p).getByText(metin("yonetim.demolar.pencere.korunan.magaza"))).toBeDefined();
    await gonder();
    expect(istekler).toEqual([
      {
        adres: "/kapi/yonetici/demo-ice-aktar",
        govde: { demo: "iki", ornekVeri: true, temaDegissin: true },
      },
    ]);
    expect(git).toHaveBeenCalledWith(demoSonucuAdresi("yeni-kimlik"));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("örnek veri kapatılınca yalnız düzen ve menüler gelir; şimdiki tema seçilince tema değişmez", async () => {
    ciz(veri());
    fireEvent.click(iceAktarDugmesi("Demo bir"));
    const p = pencere();
    fireEvent.click(within(p).getByRole("switch"));
    expect(
      within(p).queryByText(doldur(metin("yonetim.demolar.pencere.gelen.urunler"), { sayi: "21" })),
    ).toBeNull();
    expect(within(p).getByText(metin("yonetim.demolar.pencere.gelen.duzen"))).toBeDefined();
    fireEvent.click(
      within(p).getByRole("radio", {
        name: doldur(metin("yonetim.demolar.pencere.temaSimdiki"), { tema: "Canlı Çarşı" }),
      }),
    );
    await gonder();
    expect(istekler[0]?.govde).toEqual({ demo: "bir", ornekVeri: false, temaDegissin: false });
  });

  it("önerilen tema şimdikiyle aynıysa ya da tema değiştirilemiyorsa sorulmaz, tema değişmez", async () => {
    for (const v of [
      veri({ demolar: [demo("bir", { temaFarkli: false })] }),
      veri({ temaDegistirilebilir: false, demolar: [demo("bir")] }),
    ]) {
      ciz(v);
      fireEvent.click(iceAktarDugmesi("Demo bir"));
      expect(within(pencere()).queryByRole("radiogroup")).toBeNull();
      expect(
        within(pencere()).getByText(
          doldur(metin("yonetim.demolar.pencere.temaDegismez"), { tema: "Canlı Çarşı" }),
        ),
      ).toBeDefined();
      await gonder();
      expect(istekler.at(-1)?.govde).toMatchObject({ temaDegissin: false });
      cleanup();
    }
  });

  it("satıştaki mağazada örnek veri kapalıdır ve nedeni yazar; sunucunun reddi anahtarın altında", async () => {
    ciz(veri({ satista: true }));
    expect(screen.getByText(metin("yonetim.demolar.satistaBilgi"))).toBeDefined();
    fireEvent.click(iceAktarDugmesi("Demo bir"));
    const anahtar = within(pencere()).getByRole("switch");
    expect(anahtar.getAttribute("aria-checked")).toBe("false");
    expect(anahtar.hasAttribute("disabled")).toBe(true);
    expect(
      within(pencere()).getByText(metin("yonetim.demolar.pencere.ornekVeriSatista")),
    ).toBeDefined();
    yanit = () =>
      Response.json(
        {
          basarili: false,
          hata: { kod: "is-kurali", ayrinti: [{ alan: "ornekVeri", kod: "magaza-satista" }] },
        },
        { status: 422 },
      );
    await gonder();
    expect(istekler[0]?.govde).toMatchObject({ ornekVeri: false });
    expect(
      within(pencere()).getAllByText(metin("yonetim.demolar.hata.satista")).length,
    ).toBeGreaterThan(0);
    expect(git).not.toHaveBeenCalled();
  });

  it("süren iş varken gelen ret pencerede söylenir, pencere açık kalır", async () => {
    ciz(veri());
    fireEvent.click(iceAktarDugmesi("Demo bir"));
    yanit = () =>
      Response.json(
        {
          basarili: false,
          hata: { kod: "cakisma", ayrinti: [{ alan: "demo", kod: "is-suruyor" }] },
        },
        { status: 409 },
      );
    await gonder();
    expect(within(pencere()).getByText(metin("yonetim.demolar.hata.suruyor"))).toBeDefined();
  });
});

describe("odak", () => {
  it("pencereler kapanınca odak açan düğmeye döner", async () => {
    ciz(veri());
    const onizle = screen.getByRole("button", {
      name: doldur(metin("yonetim.demolar.onizlemeyeBakEtiketi"), { ad: "Demo iki" }),
    });
    onizle.focus();
    fireEvent.click(onizle);
    fireEvent.click(within(pencere()).getByRole("button", { name: metin("ortak.parca.kapat") }));
    await act(() => new Promise((cozul) => setTimeout(cozul, 0)));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(onizle);
    iceAktarDugmesi("Demo bir").focus();
    fireEvent.click(iceAktarDugmesi("Demo bir"));
    fireEvent.click(within(pencere()).getByRole("button", { name: metin("ortak.islem.vazgec") }));
    await act(() => new Promise((cozul) => setTimeout(cozul, 0)));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(iceAktarDugmesi("Demo bir"));
  });

  it("yeniden dene ile açılan pencere kapanınca odak yeniden dene düğmesine döner", async () => {
    ciz(
      veri({
        sonuc: {
          tur: "basarisiz",
          demo: "iki",
          ad: "Demo iki",
          hata: "yonetim.demolar.hata.yarimKaldi",
        },
      }),
    );
    const dugme = screen.getByRole("button", { name: metin("yonetim.demolar.sonuc.yenidenDene") });
    dugme.focus();
    fireEvent.click(dugme);
    fireEvent.click(within(pencere()).getByRole("button", { name: metin("ortak.islem.vazgec") }));
    await act(() => new Promise((cozul) => setTimeout(cozul, 0)));
    expect(document.activeElement).toBe(dugme);
  });

  it("izlenen iş bitip sonuç gelince odak sonuca geçer; sayfa sonuçla açılınca odak çekilmez", () => {
    const suren: Acik["suren"] = {
      kimlik: "k",
      ad: "Demo bir",
      asama: "yaziliyor",
      kaydedilen: 3,
      toplam: 3,
      kaydedilenYazisi: "3",
      toplamYazisi: "3",
    };
    const sonuc: Acik["sonuc"] = {
      tur: "tamamlandi",
      ad: "Demo bir",
      ornekVeri: false,
      yazilan: {},
      kaldirilanUrun: null,
    };
    const { rerender } = ciz(veri({ suren }));
    rerender(
      <MetinSaglayici dil="tr">
        <DemolarEkrani veri={veri({ sonuc })} />
      </MetinSaglayici>,
    );
    // Odak sonucun kutusunda (uyarının kabı), gövdede değil.
    const kutu = screen.getByRole("status").parentElement;
    expect(kutu).not.toBe(document.body);
    expect(document.activeElement).toBe(kutu);
    cleanup();
    ciz(veri({ sonuc }));
    expect(document.activeElement).toBe(document.body);
  });
});

describe("ilerleme", () => {
  const suren = (degisiklik: Partial<NonNullable<Acik["suren"]>> = {}): Acik["suren"] => ({
    kimlik: "k",
    ad: "Demo bir",
    asama: "gorseller",
    kaydedilen: 1,
    toplam: 3,
    kaydedilenYazisi: "1",
    toplamYazisi: "3",
    ...degisiklik,
  });

  it("görsellerin oranı ve aşamanın duyurusu; içe aktar düğmeleri kapalı ve nedeni bağlı; sayfa yenilenir", () => {
    vi.useFakeTimers();
    ciz(veri({ suren: suren() }));
    const bolge = screen.getByRole("region", {
      name: doldur(metin("yonetim.demolar.ilerleme.baslik"), { ad: "Demo bir" }),
    });
    expect(within(bolge).getByRole("progressbar").getAttribute("aria-valuenow")).toBe("33");
    expect(within(bolge).getByRole("status").textContent).toBe(
      doldur(metin("yonetim.demolar.ilerleme.gorseller"), { kaydedilen: "1", toplam: "3" }),
    );
    const dugme = iceAktarDugmesi("Demo iki");
    expect(dugme.getAttribute("aria-disabled")).toBe("true");
    expect(document.getElementById(dugme.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      metin("yonetim.demolar.suruyorNedeni"),
    );
    fireEvent.click(dugme);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(yenile).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(yenile).toHaveBeenCalledTimes(1);
  });

  it("yazılırken oran tamdır; sırada beklerken sıfırdır; iş yokken sayfa yenilenmez", () => {
    vi.useFakeTimers();
    const { rerender } = ciz(veri({ suren: suren({ asama: "yaziliyor" }) }));
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("100");
    rerender(
      <MetinSaglayici dil="tr">
        <DemolarEkrani
          veri={veri({ suren: suren({ asama: "bekliyor", kaydedilen: 0, toplam: 0 }) })}
        />
      </MetinSaglayici>,
    );
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("0");
    expect(screen.getByRole("status").textContent).toBe(metin("yonetim.demolar.ilerleme.bekliyor"));
    rerender(
      <MetinSaglayici dil="tr">
        <DemolarEkrani veri={veri()} />
      </MetinSaglayici>,
    );
    yenile.mockClear();
    vi.advanceTimersByTime(6000);
    expect(yenile).not.toHaveBeenCalled();
  });
});

describe("sonuç ve hata", () => {
  it("tamamlanan içe aktarmanın sonucu: gelenler, kaldırılanlar, vitrin ve örnek ürünler bağlantısı", () => {
    ciz(
      veri({
        sonuc: {
          tur: "tamamlandi",
          ad: "Demo bir",
          ornekVeri: true,
          yazilan: { urun: "2", kategori: "1" },
          kaldirilanUrun: "4",
        },
      }),
    );
    const kutu = screen.getByRole("status");
    expect(kutu.textContent).toContain(
      doldur(metin("yonetim.demolar.sonuc.baslik"), { ad: "Demo bir" }),
    );
    expect(kutu.textContent).toContain(
      doldur(metin("yonetim.demolar.sonuc.yazilan"), { liste: "2 örnek ürün, 1 kategori" }),
    );
    expect(kutu.textContent).toContain(
      doldur(metin("yonetim.demolar.sonuc.kaldirilan"), { sayi: "4" }),
    );
    const vitrin = screen.getByRole("link", {
      name: metin("yonetim.demolar.sonuc.vitrindeGorYeniSekme"),
    });
    expect(vitrin.getAttribute("target")).toBe("_blank");
    expect(
      screen
        .getByRole("link", { name: metin("yonetim.demolar.sonuc.ornekUrunler") })
        .getAttribute("href"),
    ).toBe("/yonetim/urunler?ornek=ornek");
  });

  it("örnek verisiz sonuçta örnek ürünler bağlantısı ve kaldırılanlar yok", () => {
    ciz(
      veri({
        sonuc: {
          tur: "tamamlandi",
          ad: "Demo bir",
          ornekVeri: false,
          yazilan: {},
          kaldirilanUrun: null,
        },
      }),
    );
    expect(
      screen.queryByRole("link", { name: metin("yonetim.demolar.sonuc.ornekUrunler") }),
    ).toBeNull();
    expect(screen.getByRole("status").querySelectorAll("li")).toHaveLength(2);
  });

  it("içe aktarılamadı: hatanın metni uyarı olarak; yeniden dene o demonun penceresini açar", () => {
    ciz(
      veri({
        sonuc: {
          tur: "basarisiz",
          demo: "iki",
          ad: "Demo iki",
          hata: "yonetim.demolar.hata.yarimKaldi",
        },
      }),
    );
    const uyari = screen.getByRole("alert");
    expect(uyari.textContent).toContain(metin("yonetim.demolar.hata.yarimKaldi"));
    fireEvent.click(
      screen.getByRole("button", { name: metin("yonetim.demolar.sonuc.yenidenDene") }),
    );
    expect(
      within(pencere()).getByText(
        doldur(metin("yonetim.demolar.pencere.baslik"), { ad: "Demo iki" }),
      ),
    ).toBeDefined();
  });

  it("sunulmayan demonun hatasında yeniden dene yok", () => {
    ciz(
      veri({
        sonuc: {
          tur: "basarisiz",
          demo: "yok",
          ad: "yok",
          hata: "yonetim.demolar.hata.sunulmuyor",
        },
      }),
    );
    expect(
      screen.queryByRole("button", { name: metin("yonetim.demolar.sonuc.yenidenDene") }),
    ).toBeNull();
  });
});

describe("son içe aktarma ve geri dönüş", () => {
  const son = {
    kimlik: "son-kimlik",
    ad: "Demo bir",
    zaman: "28.11.2026 14:20",
    isteyen: "sahip@ornek.test",
    ornekVeri: true,
    urun: "21",
  };

  it("son içe aktarmanın satırı; onaydan sonra ekranın gördüğü içe aktarma gider, Vazgeç bir şey göndermez", async () => {
    ciz(veri({ son }));
    const bolge = screen.getByRole("region", { name: metin("yonetim.demolar.son.baslik") });
    expect(bolge.textContent).toContain(
      [
        "Demo bir",
        "28.11.2026 14:20",
        "sahip@ornek.test",
        "21 örnek ürün, ana sayfa ve menüler",
      ].join(" · "),
    );
    fireEvent.click(
      within(bolge).getByRole("button", { name: metin("yonetim.demolar.oncekiHaleDon") }),
    );
    const onay = screen.getByRole("alertdialog");
    expect(onay.textContent).toContain("28.11.2026 14:20");
    fireEvent.click(within(onay).getByRole("button", { name: metin("ortak.islem.vazgec") }));
    expect(istekler).toEqual([]);
    fireEvent.click(
      within(bolge).getByRole("button", { name: metin("yonetim.demolar.oncekiHaleDon") }),
    );
    await act(async () => {
      fireEvent.click(
        within(screen.getByRole("alertdialog")).getByRole("button", {
          name: metin("yonetim.demolar.geriDonus.onay"),
        }),
      );
    });
    expect(istekler).toEqual([
      { adres: "/kapi/yonetici/demo-geri-al", govde: { iceAktarma: "son-kimlik" } },
    ]);
    expect(yenile).toHaveBeenCalled();
  });

  it("iş sürerken son içe aktarmada geri dönüş düğmesi yok", () => {
    ciz(
      veri({
        son,
        suren: {
          kimlik: "k",
          ad: "Demo iki",
          asama: "bekliyor",
          kaydedilen: 0,
          toplam: 0,
          kaydedilenYazisi: "0",
          toplamYazisi: "0",
        },
      }),
    );
    const bolge = screen.getByRole("region", { name: metin("yonetim.demolar.son.baslik") });
    expect(within(bolge).queryByRole("button")).toBeNull();
  });
});

describe("önizleme", () => {
  it("demonun ana sayfası, kategori ve ürün sayfası görselleri pencerede, adlarıyla", () => {
    ciz(veri());
    fireEvent.click(
      screen.getByRole("button", {
        name: doldur(metin("yonetim.demolar.onizlemeyeBakEtiketi"), { ad: "Demo iki" }),
      }),
    );
    const gorseller = within(pencere()).getAllByRole("img");
    expect(gorseller.map((g) => g.getAttribute("src"))).toEqual([
      "/g/iki/ana",
      "/g/iki/kategori",
      "/g/iki/urun",
    ]);
    expect(gorseller[1]?.getAttribute("alt")).toBe(
      doldur(metin("yonetim.demolar.onizleme.alt"), {
        ad: "Demo iki",
        sayfa: metin("yonetim.demolar.onizleme.kategori"),
      }),
    );
  });
});
