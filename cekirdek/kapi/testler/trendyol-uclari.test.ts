// Trendyol eşleştirmesinin panel uçları gerçek istek ve veritabanıyla (kart 0386): mağaza sahibi kategoriyi ve markayı
// arar ve eşleştirir, özellik eşleştirmesini kaydeder, yenilemeyi kuyruğa koyar, ayarı kaydeder; görevli, rolsüz
// yönetici, müşteri ve girişsiz ziyaretçi dokuz uçta reddedilir, hiçbir şey yazılmaz; eklenti kapalıyken uçlar
// bulunamadı verir. Trendyol'a istek gitmez (veri sitede). Her rolün erişimini ayrıca rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import { type Site, siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import {
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkaEslesmeleri,
  trendyolMarkalari,
  trendyolOzellikEslesmeleri,
  trendyolOzellikleri,
} from "../../eklentiler/trendyol-baglantisi/model.ts";
import { roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { kategoriler } from "../../moduller/kategori/model.ts";
import { markalar } from "../../moduller/marka/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import {
  trendyolAyarlariUcu,
  trendyolDegerAramaUcu,
  trendyolKategoriAramaUcu,
  trendyolKategoriEslestirUcu,
  trendyolMarkaAramaUcu,
  trendyolMarkaEslestirUcu,
  trendyolOzellikEslestirUcu,
  trendyolOzellikVerisiUcu,
  trendyolYenilemeUcu,
} from "../yonetici/trendyol.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));

let vt: Veritabani;
let sil: () => Promise<void>;
let sayac = 0;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("trendyol-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  await baglantiyiKapat();
}, 60_000);
const acikSite: Site = {
  ...site,
  ayarlar: { ...site.ayarlar, eklentiler: ["trendyol-baglantisi"] },
};
const kapaliSite: Site = { ...site, ayarlar: { ...site.ayarlar, eklentiler: [] } };
beforeEach(() => {
  ortak[siteAnahtari] = acikSite;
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
  const eposta = `trendyol-ucu${sayac}-${randomBytes(3).toString("hex")}@ornek.test`;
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

let kategori: string;
let marka: string;

// Trendyol'un verisi (tazelenmiş gibi) ve mağazanın bir kategorisi ve markası.
beforeAll(async () => {
  await vt.insert(trendyolKategorileri).values([
    {
      kimlik: 411,
      ad: "Giyim",
      ust_kimligi: null,
      yaprak: false,
      yol: "Giyim",
      arama_anahtari: "giyim",
    },
    {
      kimlik: 600,
      ad: "Tişört",
      ust_kimligi: 411,
      yaprak: true,
      yol: "Giyim › Tişört",
      arama_anahtari: "giyim › tisort",
      ozellik_alinma_zamani: new Date(),
    },
  ]);
  await vt.insert(trendyolOzellikleri).values({
    kategori: 600,
    ozellik: 22,
    ad: "Kalıp",
    zorunlu: true,
    varyant: false,
    ozel_deger: false,
    coklu: false,
    sira: 0,
  });
  await vt.execute(
    sql`insert into trendyol_ozellik_degerleri (kategori, ozellik, deger, ad, arama_anahtari) values (600, 22, 4001, 'Regular', 'regular')`,
  );
  await vt
    .insert(trendyolMarkalari)
    .values({ kimlik: 10, ad: "Deneme Ses", arama_anahtari: "deneme ses" });
  const [k] = await vt
    .insert(kategoriler)
    .values({ ad: "Giyim", adres_adi: `giyim-${randomBytes(3).toString("hex")}` })
    .returning({ kimlik: kategoriler.kimlik });
  const [m] = await vt
    .insert(markalar)
    .values({ ad: "Deneme Ses", adres_adi: `ses-${randomBytes(3).toString("hex")}` })
    .returning({ kimlik: markalar.kimlik });
  kategori = k?.kimlik ?? "";
  marka = m?.kimlik ?? "";
}, 60_000);

const istekler = (oturum: string | undefined) => [
  trendyolKategoriAramaUcu(istek("trendyol-kategorileri?ara=tisort", oturum)),
  trendyolKategoriEslestirUcu(
    istek("trendyol-kategori-eslestir", oturum, { kategori, trendyolKategori: 600 }),
  ),
  trendyolOzellikVerisiUcu(istek("trendyol-ozellikleri?kategori=600", oturum)),
  trendyolDegerAramaUcu(istek("trendyol-ozellik-degerleri?kategori=600&ozellik=22&ara=", oturum)),
  trendyolOzellikEslestirUcu(
    istek("trendyol-ozellik-eslestir", oturum, {
      kategori: 600,
      ozellikler: [{ ozellik: 22, kaynak: "sabit", sabitDeger: 4001 }],
      degerler: [],
    }),
  ),
  trendyolMarkaAramaUcu(istek("trendyol-markalari?ara=deneme", oturum)),
  trendyolMarkaEslestirUcu(istek("trendyol-marka-eslestir", oturum, { marka, trendyolMarka: 10 })),
  trendyolYenilemeUcu(istek("trendyol-yenile", oturum, { ne: "kategoriler" })),
  trendyolAyarlariUcu(istek("trendyol-ayarlari", oturum, { varsayilanMarka: 10 })),
];

const yazilanlar = async () => ({
  kategori: await vt.select().from(trendyolKategoriEslesmeleri),
  ozellik: await vt.select().from(trendyolOzellikEslesmeleri),
  marka: await vt.select().from(trendyolMarkaEslesmeleri),
  isler: await vt.select().from(arkaPlanIsleri).where(sql`${arkaPlanIsleri.tur} like 'trendyol-%'`),
});

describe("Trendyol eşleştirmesinin uçları", () => {
  it.each([
    ["görevli", "gorevli", 403, "yetki"],
    ["rolsüz yönetici", "rolsuz", 403, "yetki"],
    ["müşteri", "musteri", 401, "oturum-yok"],
    ["girişsiz ziyaretçi", "girissiz", 401, "oturum-yok"],
  ] as const)("%s dokuz uçta reddedilir, hiçbir şey yazılmaz", async (_ad, kisi, kod, hata) => {
    const oturum = kisi === "girissiz" ? undefined : (await hesap(kisi)).oturum;
    for (const yanit of await Promise.all(istekler(oturum))) {
      expect(yanit.status).toBe(kod);
      expect(await yanit.json()).toMatchObject({ basarili: false, hata: { kod: hata } });
    }
    expect(await yazilanlar()).toEqual({ kategori: [], ozellik: [], marka: [], isler: [] });
  });

  it("eklenti kapalıyken mağaza sahibine de bulunamadı verir", async () => {
    const sahip = await hesap("magaza-sahibi");
    ortak[siteAnahtari] = kapaliSite;
    for (const yanit of await Promise.all(istekler(sahip.oturum))) {
      expect(yanit.status).toBe(404);
    }
    expect(await yazilanlar()).toEqual({ kategori: [], ozellik: [], marka: [], isler: [] });
  });

  it("mağaza sahibi arar, eşleştirir, özellikleri kaydeder, yenilemeyi kuyruğa koyar, ayarı kaydeder", async () => {
    const sahip = await hesap("magaza-sahibi");
    const yanitlar = await Promise.all(
      istekler(sahip.oturum).map(async (y) => {
        const yanit = await y;
        return { durum: yanit.status, govde: await yanit.json() };
      }),
    );
    for (const y of yanitlar) expect(y.durum).toBe(200);
    expect(yanitlar[0]?.govde).toMatchObject({
      veri: { kategoriler: [{ kimlik: 600, yol: "Giyim › Tişört" }] },
    });
    expect(yanitlar[3]?.govde).toMatchObject({
      veri: { degerler: [{ kimlik: 4001, ad: "Regular" }] },
    });
    expect(yanitlar[5]?.govde).toMatchObject({ veri: { markalar: [{ kimlik: 10 }] } });
    const y = await yazilanlar();
    expect(y.kategori).toMatchObject([{ kategori_kimligi: kategori, trendyol_kategori: 600 }]);
    expect(y.marka).toMatchObject([{ marka_kimligi: marka, trendyol_marka: 10 }]);
    expect(y.ozellik).toMatchObject([
      { kategori: 600, ozellik: 22, kaynak: "sabit", sabit_deger: 4001 },
    ]);
    expect(y.isler.map((i) => i.tur)).toEqual(["trendyol-kategori-tazeleme"]);
    // En alt olmayan kategori alanın koduyla 400 alır, eşleştirme değişmez.
    const hatali = await trendyolKategoriEslestirUcu(
      istek("trendyol-kategori-eslestir", sahip.oturum, { kategori, trendyolKategori: 411 }),
    );
    expect(hatali.status).toBe(400);
    expect(await hatali.json()).toMatchObject({
      hata: {
        kod: "dogrulama",
        ayrinti: [{ alan: "trendyolKategori", kod: "trendyol-kategori-yok" }],
      },
    });
    expect(
      (
        await vt
          .select()
          .from(trendyolKategoriEslesmeleri)
          .where(eq(trendyolKategoriEslesmeleri.kategori_kimligi, kategori))
      )[0]?.trendyol_kategori,
    ).toBe(600);
  });
});
