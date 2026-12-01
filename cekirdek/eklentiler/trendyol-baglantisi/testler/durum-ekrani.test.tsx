// @vitest-environment jsdom
// Trendyol Durum sekmesinin stok ve fiyat eşitlemesi kartı (kart 0388, karar 0233): son gönderim ve bekleyen
// değişiklik, henüz gönderim yokken yazısı, son taramanın farkı, hatalı iş bağlantısı (yokken "Yok"), kartın rozeti
// (güncel, gönderiliyor, bekliyor) ve Trendyol'a ulaşılamazken uyarıda sıradaki değişiklik sayısı.
import { join, resolve } from "node:path";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { MetinSaglayici } from "../../../metinler/istemci-metni.tsx";
import { hataliIslerAdresi } from "../../../yonetim-paneli/adresler.ts";
import { TrendyolDurumu } from "../panel/durum.tsx";
import type { TrendyolDurumVerisi } from "../panel/veri.ts";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => undefined }) }));

const site = siteKlasorunuOku(
  join(resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler"), "gecerli"),
);
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
beforeEach(() => {
  ortak[siteAnahtari] = site;
});
afterEach(() => {
  cleanup();
  delete ortak[siteAnahtari];
});

const veri = (
  degisiklik: Partial<TrendyolDurumVerisi["esitleme"]> = {},
  baglanti: TrendyolDurumVerisi["baglanti"] = "bagli",
): TrendyolDurumVerisi => ({
  hazirlik: "hazir",
  baglanti,
  sonBasarili: "1 Aralık 2026 10.42",
  kategoriler: null,
  markalar: null,
  esitleme: {
    stok: { son: "1 Aralık 2026 10.40", bekleyen: 0, bekleyenYazi: "0" },
    fiyat: { son: null, bekleyen: 0, bekleyenYazi: "0" },
    tarama: { an: "1 Aralık 2026 10.45", uyusmazlik: "2" },
    hataliIs: 0,
    hataliIsYazi: "0",
    bekleyenToplamYazi: "0",
    siparisler: {
      son: "1 Aralık 2026 10.50",
      bugunYazi: "3",
      kurulamayan: 0,
      kurulamayanYazi: "0",
    },
    ...degisiklik,
  },
});

const ciz = (v: TrendyolDurumVerisi) =>
  render(
    <MetinSaglayici dil="tr">
      <TrendyolDurumu veri={v} yenileyebilir={false} />
    </MetinSaglayici>,
  );
const kart = () => screen.getByRole("region", { name: "Stok ve fiyat eşitlemesi" });

describe("Durum sekmesinin eşitleme kartı", () => {
  it("son gönderim, henüz gönderim yok, son tarama ve hatalı iş yok; rozet güncel", () => {
    ciz(veri());
    const k = within(kart());
    expect(k.getByText("Son gönderim 1 Aralık 2026 10.40")).toBeDefined();
    expect(k.getByText("Henüz yok")).toBeDefined();
    expect(k.getByText("1 Aralık 2026 10.45 · 2 fark bulundu")).toBeDefined();
    expect(k.getByText("Yok")).toBeDefined();
    expect(k.getByText("Güncel")).toBeDefined();
    expect(k.queryByRole("link")).toBeNull();
    // Siparişler (kart 0389): son çekme ve bugünkü sipariş sayısı; kurulamayan paket yokken uyarı yok.
    expect(k.getByText("Son çekme 1 Aralık 2026 10.50 · bugün 3 sipariş")).toBeDefined();
    expect(k.queryByText(/siparişe çevrilemedi/)).toBeNull();
  });

  it("siparişe çevrilemeyen paketlerin sayısını ve ne yapılacağını söyler", () => {
    const v = veri();
    v.esitleme.siparisler = { son: null, bugunYazi: "0", kurulamayan: 2, kurulamayanYazi: "2" };
    ciz(v);
    expect(within(kart()).getByText(/^2 Trendyol paketi siparişe çevrilemedi/)).toBeDefined();
  });

  it("bekleyen değişiklik ve hatalı iş bağlantısı; rozet gönderiliyor", () => {
    ciz(
      veri({
        stok: { son: "1 Aralık 2026 10.40", bekleyen: 21, bekleyenYazi: "21" },
        hataliIs: 1,
        hataliIsYazi: "1",
        bekleyenToplamYazi: "21",
      }),
    );
    const k = within(kart());
    expect(k.getByText("Son gönderim 1 Aralık 2026 10.40 · 21 değişiklik bekliyor")).toBeDefined();
    expect(k.getByRole("link", { name: "1 iş" }).getAttribute("href")).toBe(hataliIslerAdresi);
    expect(k.getByText("Gönderiliyor")).toBeDefined();
  });

  it("Trendyol'a ulaşılamazken uyarı sıradaki değişiklik sayısını söyler; rozet bekliyor", () => {
    ciz(
      veri(
        {
          stok: { son: null, bekleyen: 21, bekleyenYazi: "21" },
          fiyat: { son: null, bekleyen: 16, bekleyenYazi: "16" },
          bekleyenToplamYazi: "37",
        },
        "ulasilamiyor",
      ),
    );
    expect(screen.getByText(/Sırada 37 stok ve fiyat değişikliği bekliyor/)).toBeDefined();
    expect(within(kart()).getByText("Bekliyor")).toBeDefined();
  });

  it("bekleyen yokken uyarı sayı söylemez", () => {
    ciz(veri({}, "ulasilamiyor"));
    expect(screen.queryByText(/stok ve fiyat değişikliği bekliyor/)).toBeNull();
  });
});
