// Ödeme sayfası (kart 0373, karar 0223): satışa açılmamış gerçek mağazada form yerine açıklama; veritabanına
// gidilmez. Satıştaki mağazanın formu öteki testlerde (tarayıcıda) ölçülür.
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { metinOkuyucu } from "../../../metinler/metin.ts";
import { OdemeSayfasi } from "../odeme-sayfasi.tsx";

vi.mock("../../../veritabani/baglanti.ts", async (asil) => ({
  ...(await asil<object>()),
  siteninVeritabani: () => {
    throw new Error("Satışa açılmamış mağazada veritabanına gidilmemeli.");
  },
}));

const metin = metinOkuyucu("tr");
const ornek = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
beforeAll(() => {
  ortak[siteAnahtari] = {
    ...ornek,
    ayarlar: { ...ornek.ayarlar, satisaAcilis: { durum: "kapali" } },
  };
});
afterAll(() => {
  delete ortak[siteAnahtari];
});

describe("ödeme sayfası", () => {
  it("satışa açılmamış gerçek mağazada form yoktur, Yakında satışta ve ana sayfaya bağlantı vardır", async () => {
    const html = renderToStaticMarkup(await OdemeSayfasi());
    expect(html).toContain(metin("vitrin.sepet.yakindaSatista"));
    expect(html).toContain(metin("vitrin.sepet.yakindaSatistaAciklama"));
    expect(html).not.toContain("<form");
    expect(html).toContain('href="/"');
  });
});
