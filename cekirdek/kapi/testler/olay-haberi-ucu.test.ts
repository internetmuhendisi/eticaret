// Olay haberinin iki ucu gerçek istek ve veritabanıyla (kart 0442, karar 0253, 0258): yalnız sitenin sahip anahtarıyla
// gelen istek yazar ve okur; anahtarsız, yanlış ve başka sitenin anahtarı `oturum-yok` alır ve hiçbir şey yazılmaz.
// Girdi şemadan geçer (tür, konu satır sonu, sınırlar); demo sitede is-kurali. Kişinin erişimini ayrıca
// rol-uc-erisimi.test.ts dener.
import { randomBytes, randomUUID } from "node:crypto";
import { join, resolve } from "node:path";
import { count, like } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { tamYetkiliYoneticiAc } from "../../moduller/ekip/servis.ts";
import { panelBildirimleri } from "../../moduller/yonetici-bildirimi/model.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { olayHaberiAlicilariUcu, olayHaberiUcu } from "../sahip/olay-haberi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const anahtar = randomBytes(32).toString("hex");
let sahipEpostasi = "";

let vt: Veritabani;
let sil: () => Promise<void>;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("olay-haberi-ucu");
  vt = deneme.vt;
  sil = deneme.sil;
  sahipEpostasi = `sahip-${randomUUID().slice(0, 8)}@ornek.test`;
  await tamYetkiliYoneticiAc(
    vt,
    { eposta: sahipEpostasi, sifre: "uzun-bir-sifre-123" },
    { tur: "yonetici", kimlik: randomUUID() },
  );
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  await baglantiyiKapat();
}, 60_000);
beforeEach(() => {
  ortak[siteAnahtari] = site;
  vi.stubEnv("SAHIP_DURUM_ANAHTARI", anahtar);
});
afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

const ip = () => `2001:db8:${randomBytes(2).toString("hex")}::1`;
const cevap = async (yanit: Response) => {
  const govde = (await yanit.json()) as { veri?: Record<string, unknown>; hata?: { kod: string } };
  return { durum: yanit.status, kod: govde.hata?.kod, veri: govde.veri };
};
const yaz = async (basliklar: Record<string, string>, girdi: unknown) =>
  cevap(
    await olayHaberiUcu(
      new Request("http://magaza.ornek.test/kapi/sahip/olay-haberi", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...basliklar },
        body: JSON.stringify(girdi),
      }),
    ),
  );
const alicilar = async (basliklar: Record<string, string>, sorgu = "") =>
  cevap(
    await olayHaberiAlicilariUcu(
      new Request(`http://magaza.ornek.test/kapi/sahip/olay-haberi-alicilari${sorgu}`, {
        headers: { "x-forwarded-for": ip(), ...basliklar },
      }),
    ),
  );
const haber = (kimlik = randomUUID()) => ({
  kimlik,
  tur: "guncelleme",
  konu: "Ödeme adımındaki sorun: güncelleme",
  metin: "Sorun sürüyor.\n\nBir sonraki bilgi en geç 13.00'te gelecek.",
  eposta: false,
});
const satirSayisi = async (kimlik: string) =>
  (
    await vt
      .select({ sayi: count() })
      .from(panelBildirimleri)
      .where(like(panelBildirimleri.anahtar, `olay-haberi:${kimlik}`))
  )[0]?.sayi ?? 0;

describe("olay haberinin uçları", () => {
  it("sitenin anahtarıyla haberi yazar ve alıcıları verir", async () => {
    const g = haber();
    const yazildi = await yaz({ authorization: `Bearer ${anahtar}` }, g);
    expect(yazildi).toMatchObject({
      durum: 200,
      veri: { panel: "yazildi", eposta: "istenmedi", alicilar: [sahipEpostasi] },
    });
    expect(await satirSayisi(g.kimlik)).toBe(1);
    expect(await yaz({ authorization: `Bearer ${anahtar}` }, g)).toMatchObject({
      durum: 200,
      veri: { panel: "zaten-yazildi" },
    });
    expect(await alicilar({ authorization: `Bearer ${anahtar}` })).toMatchObject({
      durum: 200,
      veri: { alicilar: [sahipEpostasi] },
    });
  });

  it("anahtarsız, yanlış ve başka sitenin anahtarıyla hiçbir şey yazılmaz ve okunmaz", async () => {
    for (const basliklar of [
      {},
      { authorization: `Bearer ${randomBytes(32).toString("hex")}` },
      { authorization: `Bearer ${anahtar.slice(0, -1)}` },
      { authorization: `Basic ${anahtar}` },
    ]) {
      const g = haber();
      expect(await yaz(basliklar, g)).toMatchObject({ durum: 401, kod: "oturum-yok" });
      expect(await satirSayisi(g.kimlik)).toBe(0);
      const okunan = await alicilar(basliklar);
      expect(okunan).toMatchObject({ durum: 401, kod: "oturum-yok" });
      expect(okunan.veri).toBeUndefined();
    }
  });

  it("girdi şemadan geçer, önce anahtar sorulur", async () => {
    expect(await yaz({}, { kimlik: "x" })).toMatchObject({ durum: 401 });
    const yanlislar = [
      { ...haber(), tur: "baska" },
      { ...haber(), kimlik: "kimlik-degil" },
      { ...haber(), konu: "İki\nsatır" },
      { ...haber(), konu: "" },
      { ...haber(), konu: "a".repeat(121) },
      { ...haber(), metin: "a".repeat(2001) },
      { ...haber(), metin: "denetim\u0007karakteri" },
      { ...haber(), fazla: 1 },
    ];
    for (const g of yanlislar) {
      expect(await yaz({ authorization: `Bearer ${anahtar}` }, g), JSON.stringify(g)).toMatchObject(
        { durum: 400, kod: "dogrulama" },
      );
      expect(await satirSayisi(g.kimlik)).toBe(0);
    }
    expect(await alicilar({ authorization: `Bearer ${anahtar}` }, "?a=1")).toMatchObject({
      durum: 400,
      kod: "dogrulama",
    });
  });

  it("demo sitede is-kurali", async () => {
    ortak[siteAnahtari] = {
      ...site,
      kimlik: { ...site.kimlik, tur: "demo" },
    } as Site;
    const g = haber();
    expect(await yaz({ authorization: `Bearer ${anahtar}` }, g)).toMatchObject({
      durum: 422,
      kod: "is-kurali",
    });
    expect(await satirSayisi(g.kimlik)).toBe(0);
    expect(await alicilar({ authorization: `Bearer ${anahtar}` })).toMatchObject({
      kod: "is-kurali",
    });
  });
});
