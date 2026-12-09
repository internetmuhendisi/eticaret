// Vitrinin bulunamayan adresleri ara katmanda gerçek veritabanıyla (kart 0472, karar 0269): elle yönlendirme 308 ile
// sorguyu taşıyarak, kaldırılan ürün 410 ile aynı adrese ürünün kimliğini taşıyan başlıkla geçer; dışarıdan gelen
// başlık silinir; açık ürün ve sitenin kendi sayfaları dokunulmadan geçer; POST yönlenmez.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { sql } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { kaldirilanUrunBasligi } from "../../kayitlar/yonlendirme.ts";
import { yonlendirmeServisi } from "../../moduller/gorunurluk/yonlendirme.ts";
import { urunServisi } from "../../moduller/urun/servis.ts";
import { proxy } from "../../uygulama/proxy.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";

const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });
const urunSrv = urunServisi(() => "Europe/Istanbul");
let vt: Veritabani;
let sil: () => Promise<void>;

const istek = (
  adres: string,
  secenekler: { method?: string; basliklar?: Record<string, string> } = {},
) =>
  new NextRequest(new URL(adres, "http://site.localhost"), {
    method: secenekler.method ?? "GET",
    headers: secenekler.basliklar ?? {},
  });
const gecenBaslik = (yanit: Response, ad: string) =>
  yanit.headers.get(`x-middleware-request-${ad}`);

beforeAll(async () => {
  const site = await denemeSitesiAc("arakatman");
  vt = site.vt;
  sil = site.sil;
  vi.stubEnv("VERITABANI_ADRESI", site.baglantiAdresi);
  vi.stubEnv(
    "SITE_KLASORU",
    resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler/gecerli"),
  );
  await baglantiyiKapat();
});
afterAll(async () => {
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

describe("vitrinin bulunamayan adresleri", () => {
  it("elle yönlendirme 308 ile, sorgusuyla; POST ve sitenin sayfaları yönlenmez", async () => {
    await yonlendirmeServisi.ekle(vt, yonetici(), {
      kaynak: "/eski-site/termos.html",
      hedef: { tur: "yol", yol: "/arama?ara=termos" },
    });
    const yanit = await proxy(istek("/Eski-Site/termos.html?utm=1"));
    expect(yanit.status).toBe(308);
    expect(new URL(yanit.headers.get("location") ?? "").pathname).toBe("/arama");
    expect(new URL(yanit.headers.get("location") ?? "").search).toBe("?ara=termos&utm=1");
    expect((await proxy(istek("/eski-site/termos.html", { method: "POST" }))).status).toBe(200);
    expect((await proxy(istek("/sepet"))).status).toBe(200);
    expect((await proxy(istek("/olmayan"))).status).toBe(200);
  });

  it("kaldırılan ürün 410 ile başlığını taşır, açık ürün geçer, dışarıdan gelen başlık silinir", async () => {
    const kaldirilan = await urunSrv.urunEkle(vt, yonetici(), {
      ad: "Eski Kandil",
      adresAdi: "eski-kandil",
      vergiSinifi: null,
      durum: "yayinda",
    });
    await vt.execute(
      sql`update urunler set ilk_yayin_zamani = now() - interval '1 day' where kimlik = ${kaldirilan}`,
    );
    await urunSrv.urunSil(vt, yonetici(), kaldirilan);
    const yanit = await proxy(istek("/urun/eski-kandil"));
    expect(yanit.status).toBe(410);
    expect(gecenBaslik(yanit, kaldirilanUrunBasligi)).toBe(kaldirilan);
    expect(yanit.headers.get("x-middleware-rewrite")).toContain("/urun/eski-kandil");

    await urunSrv.urunEkle(vt, yonetici(), {
      ad: "Açık Kandil",
      adresAdi: "acik-kandil",
      vergiSinifi: null,
      durum: "yayinda",
    });
    const acik = await proxy(
      istek("/urun/acik-kandil", { basliklar: { [kaldirilanUrunBasligi]: randomUUID() } }),
    );
    expect(acik.status).toBe(200);
    expect(gecenBaslik(acik, kaldirilanUrunBasligi)).toBeNull();
    // Elle yönlendirme kaldırılan üründen önce gelir.
    await yonlendirmeServisi.ekle(vt, yonetici(), {
      kaynak: "/urun/eski-kandil",
      hedef: { tur: "yol", yol: "/urun/acik-kandil" },
    });
    const yonlenen = await proxy(istek("/urun/eski-kandil"));
    expect(yonlenen.status).toBe(308);
    expect(new URL(yonlenen.headers.get("location") ?? "").pathname).toBe("/urun/acik-kandil");
  });
});
