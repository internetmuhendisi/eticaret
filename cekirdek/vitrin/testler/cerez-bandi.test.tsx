// @vitest-environment jsdom
// Çerez bandı (kart 0370, karar 0215, karar 0219):
// - Seçim yokken bant görünür; "Reddet", "Ayarlar" ve "Kabul et" aynı görünüştedir.
// - "Reddet" seçimi çereze politika sürümüyle yazar, bant kalkar, hiçbir ölçüm betiği eklenmez.
// - "Kabul et" izin verilen grubun aracının betiğini ekler (Google Analytics: gtag, Meta: fbevents).
// - Ayarlar penceresinde zorunlu grup kilitli açıktır, yalnız aracı olan gruplar sorulur; "Seçimi kaydet" yalnız
//   seçilen grubun aracını yükler. Alt kısımdaki "Çerez tercihleri" pencereyi açar.
// - Geçerli seçim varken bant görünmez, izinli araç sayfa açılınca yüklenir. Çerezin değeri politika sürümü
//   değişince geçersizdir.
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cerezTercihi } from "../../kayitlar/cerezler.ts";
import { MetinSaglayici } from "../../metinler/istemci-metni.tsx";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { CerezTercihleriDugmesi } from "../cerez-bandi.tsx";
import { CerezBandiIcerigi as CerezBandi, type CerezBandiVerisi } from "../cerez-bandi-icerigi.tsx";
import { cerezBandiMetinleri } from "../cerez-metinleri.ts";
import { cerezSeciminiOku, cerezSecimiYazisi } from "../cerez-tercihi.ts";

const metin = metinOkuyucu("tr");
const ga = "G-7KX2P4QZ1M";
const meta = "123456789012345";

const veri = (ek: Partial<CerezBandiVerisi> = {}): CerezBandiVerisi => ({
  bantGorunur: true,
  araclar: [
    { arac: "google-analytics", kimlik: ga, grup: "olcum" },
    { arac: "meta-piksel", kimlik: meta, grup: "pazarlama" },
  ],
  gruplar: ["olcum", "pazarlama"],
  politikaSurumu: 3,
  politikaAdresi: "/yasal/cerez-politikasi",
  secim: null,
  metinler: cerezBandiMetinleri(metin),
  ...ek,
});

const ciz = (v: CerezBandiVerisi) =>
  render(
    <MetinSaglayici dil="tr">
      <CerezBandi veri={v} />
      <CerezTercihleriDugmesi yazi={metin("cerez.tercihler")} />
    </MetinSaglayici>,
  );

const betikler = () =>
  [...document.head.querySelectorAll("script")].map((betik) => betik.getAttribute("src") ?? "");
const cerez = () =>
  document.cookie
    .split("; ")
    .find((parca) => parca.startsWith(`${cerezTercihi.ad}=`))
    ?.slice(cerezTercihi.ad.length + 1);

beforeEach(() => {
  for (const betik of document.head.querySelectorAll("script")) betik.remove();
  // biome-ignore lint/suspicious/noDocumentCookie: testin başında tercih çerezi silinir.
  document.cookie = `${cerezTercihi.ad}=; Max-Age=0; Path=/`;
});
afterEach(() => {
  cleanup();
});

describe("çerezin değeri", () => {
  it("biçim, politika sürümü ve iki grup; başka sürümde ya da bozuk değerde seçim yok", () => {
    expect(cerezSecimiYazisi({ olcum: true, pazarlama: false }, 3)).toBe("1.3.10");
    expect(cerezSeciminiOku("1.3.10", 3)).toEqual({ olcum: true, pazarlama: false });
    expect(cerezSeciminiOku("1.2.10", 3)).toBeNull();
    expect(cerezSeciminiOku("2.3.10", 3)).toBeNull();
    expect(cerezSeciminiOku("1.3.1", 3)).toBeNull();
    expect(cerezSeciminiOku(undefined, 3)).toBeNull();
  });
});

describe("çerez bandı", () => {
  it("seçim yokken görünür; Reddet seçimi yazar, bant kalkar, betik eklenmez, odak Çerez tercihleri'ne geçer", () => {
    ciz(veri());
    const bant = screen.getByRole("region", { name: metin("cerez.baslik") });
    expect(bant.textContent).toContain(metin("cerez.bant.ikisi"));
    const dugmeler = [...bant.querySelectorAll("button")];
    expect(dugmeler.map((d) => d.textContent)).toEqual([
      metin("cerez.reddet"),
      metin("cerez.ayarlar"),
      metin("cerez.kabul"),
    ]);
    // Üçü aynı görünüştedir: kabul etmek reddetmekten kolay değildir.
    expect(new Set(dugmeler.map((d) => d.className)).size).toBe(1);
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.reddet") }));
    expect(cerez()).toBe("1.3.00");
    expect(screen.queryByRole("region", { name: metin("cerez.baslik") })).toBeNull();
    expect(betikler()).toEqual([]);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: metin("cerez.tercihler") }),
    );
  });

  it("Kabul et izin verilen grupların araçlarını yükler; yeniden kabulde araç ikinci kez eklenmez", async () => {
    ciz(veri());
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.kabul") }));
    expect(cerez()).toBe("1.3.11");
    await waitFor(() => expect(betikler()).toHaveLength(2));
    const beklenen = [
      `https://www.googletagmanager.com/gtag/js?id=${ga}`,
      "https://connect.facebook.net/en_US/fbevents.js",
    ];
    expect(betikler()).toEqual(beklenen);
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.tercihler") }));
    await screen.findByRole("dialog", { name: metin("cerez.ayarlarBasligi") });
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.hepsi") }));
    expect(betikler()).toEqual(beklenen);
  });

  it("ayarlar penceresinde zorunlu kilitli açık; yalnız seçilen grubun aracı yüklenir", async () => {
    ciz(
      veri({
        araclar: [{ arac: "google-analytics", kimlik: ga, grup: "olcum" }],
        gruplar: ["olcum"],
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.ayarlar") }));
    const pencere = await screen.findByRole("dialog", {
      name: metin("cerez.ayarlarBasligi"),
    });
    const zorunlu = screen.getByRole("switch", { name: metin("cerez.grup.zorunlu") });
    expect(zorunlu.getAttribute("aria-checked")).toBe("true");
    expect(zorunlu).toHaveProperty("disabled", true);
    // Aracı olmayan grup (pazarlama) sorulmaz.
    expect(screen.queryByRole("switch", { name: metin("cerez.grup.pazarlama") })).toBeNull();
    expect(pencere.textContent).toContain("Google Analytics");
    const olcum = screen.getByRole("switch", { name: metin("cerez.grup.olcum") });
    expect(olcum.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(olcum);
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.kaydet") }));
    expect(cerez()).toBe("1.3.10");
    await waitFor(() =>
      expect(betikler()).toEqual([`https://www.googletagmanager.com/gtag/js?id=${ga}`]),
    );
  });

  it("geçerli seçim varken bant görünmez, izinli araç yüklenir; Çerez tercihleri pencereyi açar", async () => {
    ciz(veri({ secim: { olcum: false, pazarlama: true } }));
    expect(screen.queryByRole("region", { name: metin("cerez.baslik") })).toBeNull();
    await waitFor(() =>
      expect(betikler()).toEqual(["https://connect.facebook.net/en_US/fbevents.js"]),
    );
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: metin("cerez.tercihler") }));
    });
    await screen.findByRole("dialog", { name: metin("cerez.ayarlarBasligi") });
    // Pencere bugünkü seçimle açılır.
    expect(
      screen
        .getByRole("switch", { name: metin("cerez.grup.pazarlama") })
        .getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("ayarlar penceresi kapanınca odak açan düğmeye döner", async () => {
    ciz(veri());
    const ayarlar = screen.getByRole("button", { name: metin("cerez.ayarlar") });
    ayarlar.focus();
    fireEvent.click(ayarlar);
    await screen.findByRole("dialog", { name: metin("cerez.ayarlarBasligi") });
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    await waitFor(() => expect(document.activeElement).toBe(ayarlar));
  });

  it("yüklenmiş aracın izni geri alınınca aracın çerezleri silinir, sayfa yeniden yüklenir", async () => {
    const yenile = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload: yenile, hostname: "localhost" });
    // biome-ignore lint/suspicious/noDocumentCookie: aracın yazdığı çerezler kurulur.
    document.cookie = "_ga=GA1.1.1; Path=/";
    // biome-ignore lint/suspicious/noDocumentCookie: aracın yazdığı çerezler kurulur.
    document.cookie = "_fbp=fb.1.1; Path=/";
    ciz(veri({ secim: { olcum: true, pazarlama: true } }));
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.tercihler") }));
    await screen.findByRole("dialog", { name: metin("cerez.ayarlarBasligi") });
    fireEvent.click(screen.getByRole("switch", { name: metin("cerez.grup.olcum") }));
    fireEvent.click(screen.getByRole("button", { name: metin("cerez.kaydet") }));
    expect(cerez()).toBe("1.3.01");
    await waitFor(() => expect(yenile).toHaveBeenCalledTimes(1));
    expect(document.cookie).not.toContain("_ga=");
    // İzni süren aracın çerezi kalır.
    expect(document.cookie).toContain("_fbp=");
    expect(yenile).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("bant görünmeyen sitede (araç yok, ayar ölçüm varken) hiçbir şey çizilmez", () => {
    ciz(veri({ bantGorunur: false, araclar: [], gruplar: [] }));
    expect(screen.queryByRole("region")).toBeNull();
    expect(betikler()).toEqual([]);
  });
});
