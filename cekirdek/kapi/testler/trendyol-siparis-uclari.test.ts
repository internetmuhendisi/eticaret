// Trendyol siparişinin uçları gerçek istek ve veritabanıyla (kart 0390, karar 0235): mağaza sahibi hazırlar, stoğu
// düzeltip hazırlar ve tedarik edilemedi bildirir (bildirim satırı ve iş yazılır, Trendyol'a istek gitmez); görevli
// hazırlar ama tedarik edilemedi bildiremez; rolsüz yönetici, müşteri ve girişsiz ziyaretçi üç uçta reddedilir,
// hiçbir şey yazılmaz; eklenti kapalıyken uçlar bulunamadı verir. Herkese açık fatura bağlantısı faturanın PDF'ini
// indirilecek dosya olarak verir, eklenti kapalıyken de; yanlış belirteç bulunamadı. Her rolün erişimini ayrıca
// rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import { type Site, siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import {
  trendyolFaturaBaglantilari,
  trendyolSiparisBildirimleri,
} from "../../eklentiler/trendyol-baglantisi/model.ts";
import { teslimatiCevir } from "../../eklentiler/trendyol-baglantisi/siparisler.ts";
import { dosyaKlasoruDegiskeni } from "../../kayitlar/dosya.ts";
import { belgeKaydet } from "../../moduller/dosya/servis.ts";
import { roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { birimFiyatlari } from "../../moduller/fiyat/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { siparisFaturaServisi } from "../../moduller/siparis/fatura.ts";
import { kanalSiparisi } from "../../moduller/siparis/kanal.ts";
import { siparisGecmisi, siparisler } from "../../moduller/siparis/model.ts";
import { birimStoklari } from "../../moduller/stok/model.ts";
import { urunBirimleri, urunler } from "../../moduller/urun/model.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { trendyolFaturaUcu } from "../herkese-acik/trendyol-fatura.ts";
import {
  trendyolSiparisHazirlaUcu,
  trendyolStokTamamlaUcu,
  trendyolTedarikEdilemediUcu,
} from "../yonetici/trendyol.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const acikSite: Site = {
  ...site,
  ayarlar: { ...site.ayarlar, eklentiler: ["trendyol-baglantisi"] },
};
const kapaliSite: Site = { ...site, ayarlar: { ...site.ayarlar, eklentiler: [] } };

let vt: Veritabani;
let sil: () => Promise<void>;
let dosyaKlasoru: string;
let sayac = 0;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("trendyol-siparis-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  dosyaKlasoru = mkdtempSync(join(tmpdir(), "trendyol-siparis-uclari-"));
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  vi.stubEnv("SITE_ADRESI", "https://magaza.ornek.test");
  vi.stubEnv(dosyaKlasoruDegiskeni, dosyaKlasoru);
  await baglantiyiKapat();
}, 60_000);
beforeEach(async () => {
  ortak[siteAnahtari] = acikSite;
  await vt.execute(sql`truncate trendyol_siparis_bildirimleri, arka_plan_isleri`);
});
afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  rmSync(dosyaKlasoru, { recursive: true, force: true });
  await sil();
});

// Kurulmuş Trendyol siparişi; stok yetmezse "stok yetmedi" işaretlidir.
const siparisAc = async (stok: number) => {
  sayac += 1;
  const [u] = await vt
    .insert(urunler)
    .values({
      ad: "Deneme Atkı",
      adres_adi: `u-${randomBytes(4).toString("hex")}`,
      durum: "yayinda",
    })
    .returning({ kimlik: urunler.kimlik });
  const [b] = await vt
    .insert(urunBirimleri)
    .values({ urun_kimligi: u?.kimlik as string })
    .returning({ kimlik: urunBirimleri.kimlik });
  const birim = b?.kimlik as string;
  await vt
    .insert(birimFiyatlari)
    .values({ birim_kimligi: birim, satis_fiyati: 5000, para_birimi: site.ayarlar.paraBirimi });
  await vt.insert(birimStoklari).values({ birim_kimligi: birim, miktar: stok });
  const paket = String(9_100_000 + sayac + Math.floor(Math.random() * 10_000));
  const kurulan = await kanalSiparisi(acikSite).kur(vt, {
    kanal: "trendyol",
    kanalNumarasi: paket,
    siparisAni: new Date(),
    teslimat: teslimatiCevir(acikSite, {}),
    fatura: { tur: "bireysel", adresAyni: true },
    kalemler: [{ birim, adet: 1, birimTutari: 5000, tutar: 5000 }],
  });
  const [s] = await vt.select().from(siparisler).where(eq(siparisler.kimlik, kurulan.kimlik));
  return { numara: s?.numara as string, kimlik: kurulan.kimlik, paket, birim };
};

const hesap = async (kisi: "magaza-sahibi" | "gorevli" | "rolsuz" | "musteri") => {
  sayac += 1;
  const tur = kisi === "musteri" ? "musteri" : "yonetici";
  const eposta = `trendyol-siparis${sayac}-${randomBytes(3).toString("hex")}@ornek.test`;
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
  return await oturumCerezi(vt, tur, hesapKimligi);
};

const istek = (yol: string, oturum: string | undefined, govde: unknown) =>
  new Request(`http://magaza.ornek.test/kapi/yonetici/${yol}`, {
    method: "POST",
    headers: {
      "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}::1`,
      ...(oturum === undefined ? {} : { cookie: oturum }),
    },
    body: JSON.stringify(govde),
  });
const hazirla = (oturum: string | undefined, numara: string) =>
  trendyolSiparisHazirlaUcu(istek("trendyol-siparis-hazirla", oturum, { numara }));
const tedarik = (oturum: string | undefined, numara: string) =>
  trendyolTedarikEdilemediUcu(istek("trendyol-tedarik-edilemedi", oturum, { numara }));
const stokTamamla = (oturum: string | undefined, numara: string) =>
  trendyolStokTamamlaUcu(istek("trendyol-stok-tamamla", oturum, { numara }));
const yazilanlar = async (kimlik: string) => ({
  bildirimler: await vt.select().from(trendyolSiparisBildirimleri),
  // Siparişin kurulması kuyruğa yöneticinin yeni sipariş bildirimini de koyar: yalnız Trendyol'un işi sayılır.
  isler: await vt
    .select()
    .from(arkaPlanIsleri)
    .where(eq(arkaPlanIsleri.tur, "trendyol-siparis-bildirimi")),
  gecmis: (
    await vt
      .select({ neden: siparisGecmisi.neden })
      .from(siparisGecmisi)
      .where(eq(siparisGecmisi.siparis_kimligi, kimlik))
  ).map((x) => x.neden),
});

describe("Trendyol siparişinin uçları", () => {
  it.each([
    ["rolsüz yönetici", "rolsuz", 403, "yetki"],
    ["müşteri", "musteri", 401, "oturum-yok"],
    ["girişsiz ziyaretçi", "girissiz", 401, "oturum-yok"],
  ] as const)("%s üç uçta reddedilir, hiçbir şey yazılmaz", async (_ad, kisi, kod, hata) => {
    const s = await siparisAc(0);
    const oturum = kisi === "girissiz" ? undefined : await hesap(kisi);
    for (const yanit of await Promise.all([
      hazirla(oturum, s.numara),
      tedarik(oturum, s.numara),
      stokTamamla(oturum, s.numara),
    ])) {
      expect(yanit.status).toBe(kod);
      expect(await yanit.json()).toMatchObject({ basarili: false, hata: { kod: hata } });
    }
    expect(await yazilanlar(s.kimlik)).toEqual({
      bildirimler: [],
      isler: [],
      gecmis: ["kanaldan-geldi", "stok-yetmedi"],
    });
  });

  it("görevli hazırlar, tedarik edilemedi bildiremez", async () => {
    const s = await siparisAc(3);
    const oturum = await hesap("gorevli");
    const red = await tedarik(oturum, s.numara);
    expect(red.status).toBe(403);
    expect(
      (await vt.select().from(siparisler).where(eq(siparisler.kimlik, s.kimlik)))[0]?.durum,
    ).toBe("hazirlaniyor");
    const yanit = await hazirla(oturum, s.numara);
    expect(yanit.status).toBe(200);
    expect(yanit.headers.get("cache-control")).toBe("no-store");
    const y = await yazilanlar(s.kimlik);
    expect(y.bildirimler.map((x) => [x.paket_kimligi, x.tur, x.durum])).toEqual([
      [s.paket, "hazirla", "bekliyor"],
    ]);
    expect(y.isler.map((x) => x.tur)).toEqual(["trendyol-siparis-bildirimi"]);
    expect(y.gecmis).toContain("hazirlamaya-alindi");
  });

  it("mağaza sahibi stoğu düzeltip hazırlar ve tedarik edilemedi bildirir; kodlar zarfta", async () => {
    const s = await siparisAc(0);
    const oturum = await hesap("magaza-sahibi");
    const stokYok = await stokTamamla(oturum, s.numara);
    expect(stokYok.status).toBe(422);
    expect(await stokYok.json()).toMatchObject({
      hata: { kod: "is-kurali", ayrinti: [{ kod: "stok-yetmiyor" }] },
    });
    const hazirlanmaz = await hazirla(oturum, s.numara);
    expect(await hazirlanmaz.json()).toMatchObject({
      hata: { kod: "is-kurali", ayrinti: [{ kod: "stok-yetmedi" }] },
    });
    await vt
      .update(birimStoklari)
      .set({ miktar: 2 })
      .where(eq(birimStoklari.birim_kimligi, s.birim));
    expect((await stokTamamla(oturum, s.numara)).status).toBe(200);
    expect(
      (await vt.select().from(birimStoklari).where(eq(birimStoklari.birim_kimligi, s.birim)))[0]
        ?.miktar,
    ).toBe(1);
    expect((await tedarik(oturum, s.numara)).status).toBe(200);
    const ikinci = await tedarik(oturum, s.numara);
    expect(ikinci.status).toBe(409);
    expect((await yazilanlar(s.kimlik)).bildirimler.map((x) => x.tur).sort()).toEqual([
      "hazirla",
      "tedarik-edilemedi",
    ]);
    const olmayan = await hazirla(oturum, s.numara.replace(/\d+$/, "999999999"));
    expect(olmayan.status).toBe(404);
  });

  it("eklenti kapalıyken mağaza sahibine de bulunamadı verir", async () => {
    const s = await siparisAc(3);
    const oturum = await hesap("magaza-sahibi");
    ortak[siteAnahtari] = kapaliSite;
    for (const yanit of await Promise.all([
      hazirla(oturum, s.numara),
      tedarik(oturum, s.numara),
      stokTamamla(oturum, s.numara),
    ])) {
      expect(yanit.status).toBe(404);
    }
    expect((await yazilanlar(s.kimlik)).bildirimler).toEqual([]);
  });
});

describe("herkese açık fatura bağlantısı", () => {
  const faturaIste = (b: string) =>
    trendyolFaturaUcu(
      new Request(`http://magaza.ornek.test/kapi/herkese-acik/trendyol-fatura?b=${b}`, {
        headers: { "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}::1` },
      }),
    );

  it("belirteçle faturanın PDF'i indirilir; eklenti kapalıyken de; yanlış belirteç bulunamadı", async () => {
    const s = await siparisAc(3);
    const icerik = Buffer.from(`%PDF-1.7\n${randomBytes(4).toString("hex")}\n%%EOF\n`, "latin1");
    const kayit = await belgeKaydet(vt, icerik);
    if (!kayit.tamam) throw new Error(kayit.hata);
    await siparisFaturaServisi(acikSite).yaz(
      vt,
      { tur: "yonetici", kimlik: s.kimlik },
      {
        numara: s.numara,
        gorulen: null,
        fatura: { numara: "ABC2026000000777", tarih: "2026-12-01", dosya: kayit.dosya.kimlik },
        eposta: false,
      },
    );
    const [baglanti] = await vt
      .select()
      .from(trendyolFaturaBaglantilari)
      .where(eq(trendyolFaturaBaglantilari.siparis_kimligi, s.kimlik));
    const belirtec = baglanti?.belirtec as string;
    const yanit = await faturaIste(belirtec);
    expect(yanit.status).toBe(200);
    expect(yanit.headers.get("content-type")).toBe("application/pdf");
    expect(yanit.headers.get("content-disposition")).toContain("attachment");
    expect(yanit.headers.get("cache-control")).toContain("no-store");
    expect(Buffer.from(await yanit.arrayBuffer()).equals(icerik)).toBe(true);
    ortak[siteAnahtari] = kapaliSite;
    expect((await faturaIste(belirtec)).status).toBe(200);
    ortak[siteAnahtari] = acikSite;
    for (const yanlis of [
      `${belirtec.slice(0, 42)}${belirtec.endsWith("A") ? "B" : "A"}`,
      "kisa",
    ]) {
      const red = await faturaIste(yanlis);
      expect(red.status).toBe(404);
      expect(await red.json()).toMatchObject({ basarili: false, hata: { kod: "bulunamadi" } });
    }
  });
});
