// Hatalı işlerin toplu ucu gerçek istek ve veritabanıyla (kart 0059): mağaza sahibi hatalı işi yeniden kuyruğa alır ve
// siler; görevli, rolsüz yönetici, müşteri ve girişsiz ziyaretçi reddedilir, iş değişmez. Her rolün erişimini ayrıca
// rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { isDurumu } from "../../kayitlar/arka-plan.ts";
import { roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { hataliIsTopluIslemUcu } from "../yonetici/hatali-is.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));

let vt: Veritabani;
let sil: () => Promise<void>;
let sayac = 0;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("hatali-is-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  await baglantiyiKapat();
}, 60_000);
beforeEach(() => {
  ortak[siteAnahtari] = site;
});
afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

const hesap = async (kisi: "magaza-sahibi" | "gorevli" | "rolsuz" | "musteri") => {
  sayac += 1;
  const tur = kisi === "musteri" ? "musteri" : "yonetici";
  const eposta = `hatali-is-ucu${sayac}-${randomBytes(3).toString("hex")}@ornek.test`;
  const { hesapKimligi } = await hesapAc(vt, tur, { eposta, sifre: "uzun-bir-deneme-sifresi" });
  if (kisi === "magaza-sahibi" || kisi === "gorevli") {
    const [rol] = await vt
      .select({ kimlik: roller.kimlik })
      .from(roller)
      .where(eq(roller.kod, kisi));
    if (rol === undefined) throw new Error(`${kisi} rolü yok.`);
    await vt
      .insert(yoneticiRolleri)
      .values({ yonetici_kimligi: hesapKimligi, rol_kimligi: rol.kimlik });
  }
  return { oturum: await oturumCerezi(vt, tur, hesapKimligi), hesapKimligi, eposta };
};

const istek = (yol: string, oturum: string | undefined, govde?: unknown) =>
  new Request(`http://magaza.ornek.test/kapi/yonetici/${yol}`, {
    method: govde === undefined ? "GET" : "POST",
    headers: {
      "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}::1`,
      ...(oturum === undefined ? {} : { cookie: oturum }),
    },
    ...(govde === undefined ? {} : { body: JSON.stringify(govde) }),
  });

const hataliIs = async () => {
  const [satir] = await vt
    .insert(arkaPlanIsleri)
    .values({
      tur: "trendyol-baglanti-yoklamasi",
      girdi: {},
      durum: isDurumu.hata,
      deneme_sayisi: 3,
      en_cok_deneme: 3,
      bitis_zamani: new Date(),
    })
    .returning({ kimlik: arkaPlanIsleri.kimlik });
  if (satir === undefined) throw new Error("İş yazılmadı.");
  return satir.kimlik;
};
const durumu = async (kimlik: string) =>
  (await vt.select().from(arkaPlanIsleri).where(eq(arkaPlanIsleri.kimlik, kimlik)))[0]?.durum;

describe("hatalı işlerin toplu ucu", () => {
  it("mağaza sahibi yeniden dener ve siler; geçersiz işlem 400", async () => {
    const sahip = await hesap("magaza-sahibi");
    const a = await hataliIs();
    const b = await hataliIs();
    const dene = await hataliIsTopluIslemUcu(
      istek("hatali-isler-toplu", sahip.oturum, { islem: "yeniden-dene", isler: [a] }),
    );
    expect(await dene.json()).toEqual({
      basarili: true,
      veri: { islenen: [a], islenemeyen: [] },
    });
    expect(await durumu(a)).toBe(isDurumu.bekliyor);
    const silindi = await hataliIsTopluIslemUcu(
      istek("hatali-isler-toplu", sahip.oturum, { islem: "sil", isler: [a, b] }),
    );
    expect(await silindi.json()).toEqual({
      basarili: true,
      veri: { islenen: [b], islenemeyen: [{ anahtar: a, kod: "is-yok" }] },
    });
    expect(await durumu(b)).toBeUndefined();
    const gecersiz = await hataliIsTopluIslemUcu(
      istek("hatali-isler-toplu", sahip.oturum, { islem: "calistir", isler: [a] }),
    );
    expect(gecersiz.status).toBe(400);
  });

  it.each([
    ["görevli", "gorevli", 403, "yetki"],
    ["rolsüz yönetici", "rolsuz", 403, "yetki"],
    ["müşteri", "musteri", 401, "oturum-yok"],
    ["girişsiz ziyaretçi", "girissiz", 401, "oturum-yok"],
  ] as const)("%s reddedilir, iş değişmez", async (_ad, kisi, kod, hata) => {
    const is = await hataliIs();
    const oturum = kisi === "girissiz" ? undefined : (await hesap(kisi)).oturum;
    for (const islem of ["yeniden-dene", "sil"]) {
      const yanit = await hataliIsTopluIslemUcu(
        istek("hatali-isler-toplu", oturum, { islem, isler: [is] }),
      );
      expect(yanit.status).toBe(kod);
      expect(await yanit.json()).toMatchObject({ basarili: false, hata: { kod: hata } });
    }
    expect(await durumu(is)).toBe(isDurumu.hata);
  });
});
