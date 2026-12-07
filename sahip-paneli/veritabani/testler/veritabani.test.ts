// Sahip panelinin veritabanı (kart 0398, karar 0237): değişiklikler kendi klasöründen sırayla ve bir kez uygulanır,
// sitelerin veritabanlarıyla birbirine karışmaz. Yerel veritabanı kutusu açık olmalı (pnpm veritabani-baslat).
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { baglan, type Veritabani } from "../../../cekirdek/veritabani/baglanti.ts";
import {
  degisiklikDosyalari,
  notuOlmayanlar,
  siraHatalari,
  siteVeritabaniniGuncelle,
} from "../../../cekirdek/veritabani/guncelle.ts";
import { adres } from "../../../cekirdek/veritabani/testler/adresler.ts";
import {
  denemeSitesiAc,
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi.ts";
import { sahipPaneliAdi } from "../../ad.ts";
import ayar from "../../drizzle.config.ts";
import { sahipDegisiklikKlasoru, sahipVeritabaniniGuncelle } from "../guncelle.ts";

describe("değişiklik klasörü", () => {
  it("araç ile uygulama aynı klasörü kullanır, her dosyada geri dönüş notu var, sıra doğru", () => {
    const kok = join(import.meta.dirname, "..", "..", "..");
    expect(resolve(kok, ayar.out ?? "")).toBe(sahipDegisiklikKlasoru);
    expect(notuOlmayanlar(sahipDegisiklikKlasoru)).toEqual([]);
    const dosyalar = degisiklikDosyalari(sahipDegisiklikKlasoru);
    expect(dosyalar.length).toBeGreaterThan(0);
    expect(siraHatalari(dosyalar)).toEqual([]);
  });

  it("sahip panelinin adı hiçbir sitenin kod adı olamaz", () => {
    expect(sahipPaneliAdi).toContain("--");
  });
});

describe("sahip panelinin veritabanı", () => {
  const ad = `sahip_deneme_${randomBytes(4).toString("hex")}`;
  const sifre = randomBytes(24).toString("base64url");
  let vt: Veritabani;

  const tablolar = async (veritabani: Veritabani) =>
    (
      await veritabani.execute<{ ad: string }>(
        sql`select tablename as ad from pg_tables where schemaname = 'public' order by 1`,
      )
    ).rows.map((satir) => satir.ad);

  beforeAll(async () => {
    await denemeVeritabaniAc(ad, sifre);
    vt = baglan(adres(ad, sifre, ad));
  });

  afterAll(async () => {
    await vt?.$client.end();
    await denemeVeritabaniniKaldir(ad);
  });

  it("boş veritabanına uygulanır, ikinci çalıştırmada bir şey değişmez", async () => {
    const ilk = await sahipVeritabaniniGuncelle(vt);
    expect(ilk.once).toBe(0);
    expect(ilk.sonra).toBe(degisiklikDosyalari(sahipDegisiklikKlasoru).length);
    expect(await tablolar(vt)).toEqual([
      "bekci_raporlari",
      "bekci_uyarilari",
      "denetim_raporlari",
      "haber_alicilari",
      "hata_sayimlari",
      "olay_haberleri",
      "olay_uyarilari",
      "olaylar",
      "prova_sonuclari",
      "sahip_eposta_bekleyen_olaylari",
      "sahip_eposta_olaylari",
      "sahip_epostalari",
      "site_durumlari",
      "uygulanan_degisiklikler",
      "veritabani_kimligi",
      "yonetici_giris_adimlari",
      "yonetici_iki_asama",
      "yonetici_oturumlari",
      "yonetici_yedek_kodlari",
      "yoneticiler",
    ]);
    const ikinci = await sahipVeritabaniniGuncelle(vt);
    expect(ikinci).toEqual({ once: ilk.sonra, sonra: ilk.sonra });
  });

  it("sitenin değişiklikleri sahip panelinin veritabanına uygulanmaz", async () => {
    await sahipVeritabaniniGuncelle(vt);
    const once = await tablolar(vt);
    await expect(siteVeritabaniniGuncelle(vt, "ornek-magaza")).rejects.toThrow(
      "başka bir siteye ait (sahip--paneli)",
    );
    expect(await tablolar(vt)).toEqual(once);
  });

  it("sahip panelinin değişiklikleri bir sitenin veritabanına uygulanmaz", async () => {
    const site = await denemeSitesiAc("sahip-ayrimi");
    try {
      await expect(sahipVeritabaniniGuncelle(site.vt)).rejects.toThrow("başka bir siteye ait");
    } finally {
      await site.sil();
    }
  });
});
