// Sitenin durum ucu gerçek istek ve veritabanıyla (kart 0399, karar 0239): yalnız sitenin sahip anahtarıyla gelen istek
// geçer. Anahtarsız, yanlış, başka sitenin anahtarı, bozuk başlık, yöneticinin oturumu ve anahtarı olmayan site
// `oturum-yok` alır. Her kişinin erişimini ayrıca rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { siteDurumuSemasi } from "../../moduller/site-durumu/sema.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { durumUcu } from "../sahip/durum.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const anahtar = randomBytes(32).toString("hex");

let vt: Veritabani;
let sil: () => Promise<void>;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("site-durumu-ucu");
  vt = deneme.vt;
  sil = deneme.sil;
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

const iste = async (basliklar: Record<string, string>, sorgu = "") => {
  const yanit = await durumUcu(
    new Request(`http://magaza.ornek.test/kapi/sahip/durum${sorgu}`, {
      headers: { "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}::1`, ...basliklar },
    }),
  );
  const govde = (await yanit.json()) as {
    veri?: unknown;
    hata?: { kod: string };
  };
  return { durum: yanit.status, kod: govde.hata?.kod, veri: govde.veri };
};

describe("sitenin durum ucu", () => {
  it("sitenin anahtarıyla durumu verir", async () => {
    const { durum, veri } = await iste({ authorization: `Bearer ${anahtar}` });
    expect(durum).toBe(200);
    expect(siteDurumuSemasi.safeParse(veri).success).toBe(true);
  });

  it("anahtarsız, yanlış, başka sitenin anahtarı ve bozuk başlık reddedilir", async () => {
    const baskasi = randomBytes(32).toString("hex");
    for (const basliklar of [
      {},
      { authorization: `Bearer ${baskasi}` },
      { authorization: `Bearer ${anahtar.slice(0, -1)}` },
      { authorization: `Bearer ${anahtar}x` },
      { authorization: `Basic ${anahtar}` },
      { authorization: `Bearer ${anahtar} ${anahtar}` },
      { authorization: anahtar },
      { authorization: "Bearer " },
      { authorization: `Bearer ${"a".repeat(5000)}` },
    ]) {
      const { durum, kod, veri } = await iste(basliklar);
      expect({ durum, kod }, JSON.stringify(basliklar).slice(0, 60)).toEqual({
        durum: 401,
        kod: "oturum-yok",
      });
      expect(veri).toBeUndefined();
    }
  });

  it("yöneticinin oturumu sahip girişinden geçmez", async () => {
    const { hesapKimligi } = await hesapAc(vt, "yonetici", {
      eposta: `sahip-ucu-${randomBytes(3).toString("hex")}@ornek.test`,
      sifre: "uzun-bir-deneme-sifresi",
    });
    const cerez = await oturumCerezi(vt, "yonetici", hesapKimligi);
    expect(await iste({ cookie: cerez })).toMatchObject({ durum: 401, kod: "oturum-yok" });
  });

  it("anahtarı olmayan sitede sahip girişi kapalıdır", async () => {
    vi.stubEnv("SAHIP_DURUM_ANAHTARI", "");
    expect(await iste({ authorization: "Bearer " })).toMatchObject({ durum: 401 });
    expect(await iste({ authorization: `Bearer ${anahtar}` })).toMatchObject({
      durum: 401,
      kod: "oturum-yok",
    });
  });

  it("adres parametresi doğrulamadan geçmez, ama önce anahtar sorulur", async () => {
    expect(await iste({}, "?a=1")).toMatchObject({ durum: 401, kod: "oturum-yok" });
    expect(await iste({ authorization: `Bearer ${anahtar}` }, "?a=1")).toMatchObject({
      durum: 400,
      kod: "dogrulama",
    });
  });
});
