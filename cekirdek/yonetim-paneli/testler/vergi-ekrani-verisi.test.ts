// Vergi ekranının mağaza adresi uyarısı gerçek veritabanıyla (kart 0365, karar 0214): adres yokken tek satış ülkesinde
// vergi ülkenin genel oranıyla hesaplanır (ülkenin adıyla), birden çok satış ülkesinde sepet teslimat adresine kadar
// hesaplanamaz; tek ülkenin genel oranı tabloda yoksa da hesaplanamaz; vergi kapalıysa ve adres girilince uyarı yok.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { doldur } from "../../metinler/doldur.ts";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { siteninServisi } from "../../moduller/magaza-ayarlari/servis.ts";
import { baglantiyiKapat, siteninVeritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { vergiEkraniVerisi } from "../vergi/veri.ts";

const metin = metinOkuyucu("tr");
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as Record<symbol, unknown>;
// Vergi tablosu dolu, mağaza adresi olmayan site; satış ülkesi varsayılanla tek (TR).
const site = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler/vergi-dolu"),
);
let sil: () => Promise<void>;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("vergi-ekrani");
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  await baglantiyiKapat();
  ortak[siteAnahtari] = site;
});

afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

const kur = (satisUlkeleri: string[]) => {
  ortak[siteAnahtari] = { ...site, ayarlar: { ...site.ayarlar, satisUlkeleri } } satisfies Site;
};

describe("vergi ekranının mağaza adresi uyarısı", () => {
  it("adres yokken tek ülkede ülkenin oranı, birden çok ülkede sepet durur; adres girilince uyarı yok", async () => {
    expect(site.baslangic.magazaAdresi).toBeUndefined();
    kur(["TR"]);
    expect((await vergiEkraniVerisi()).magazaAdresiUyarisi).toBe(
      doldur(metin("yonetim.vergi.adresYokUlke"), { ulke: "Türkiye" }),
    );
    // Tek satış ülkesi ama tabloda o ülkenin oranı yok: sepet hesaplanamaz.
    kur(["DE"]);
    expect((await vergiEkraniVerisi()).magazaAdresiUyarisi).toBe(
      metin("yonetim.vergi.adresYokDurur"),
    );
    // Vergi kapalıysa uyarı yok.
    const vt = siteninVeritabani();
    const kim = { tur: "yonetici" as const, kimlik: randomUUID() };
    await siteninServisi(site).degistir(vt, kim, { vergiAcik: false });
    expect((await vergiEkraniVerisi()).magazaAdresiUyarisi).toBeNull();
    await siteninServisi(site).degistir(vt, kim, { vergiAcik: true });
    kur(["TR", "DE"]);
    expect((await vergiEkraniVerisi()).magazaAdresiUyarisi).toBe(
      metin("yonetim.vergi.adresYokDurur"),
    );
    await siteninServisi(site).degistir(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: randomUUID() },
      {
        magazaAdresi: {
          ulke: "TR",
          il: "TR-06",
          ilce: "TR-06-007",
          adres: "Deneme Sokak No: 1",
          postaKodu: "06420",
        },
      },
    );
    expect((await vergiEkraniVerisi()).magazaAdresiUyarisi).toBeNull();
    kur(["TR"]);
    expect((await vergiEkraniVerisi()).magazaAdresiUyarisi).toBeNull();
  });
});
