// Yasal metinlere giden bağlantılar (kart 0369, karar 0216): yer tutucu sayfaya giden bağlantı kalmadı.
// - Vitrinde yasal metnin tek sayfası /yasal/[adresAdi]'dır; başka yasal sayfa (kart 0063'ten önceki yer tutucular
//   /yasal/kvkk-aydinlatma, /yasal/uyelik-sozlesmesi gibi ayrı klasörler) yoktur.
// - Kod yasal sayfanın adresini yalnız yasalAdresi ile kurar: çekirdekte ve bileşenlerde "/yasal/" ile başlayan yazı
//   yalnız adresler dosyasında geçer (testler ve belgeler dışında).
// - Formların bağlantıları (kayıt, bülten, stoğa gelince haber ver, ödeme) kayıttaki metinlerin adresine gider.
// - Ödeme adımının yer tutucu sözleşme penceresi ve "taslak yer tutucu" uyarısı kalmadı.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { yasalMetinKodlari } from "../kayitlar/yasal-metinler";
import { vitrinAdresleri, yasalAdresi } from "../vitrin/adresler";

const kok = join(import.meta.dirname, "..", "..");
const atlananlar = new Set(["node_modules", ".next", "test-results", "testler", "demolar"]);

const dosyalar = (klasor: string): string[] =>
  readdirSync(klasor, { withFileTypes: true }).flatMap((girdi) => {
    if (atlananlar.has(girdi.name)) return [];
    const yol = join(klasor, girdi.name);
    return girdi.isDirectory() ? dosyalar(yol) : [yol];
  });

const kodDosyasi = (dosya: string) => /\.(ts|tsx|mts)$/.test(dosya);
const adresDosyasi = join(kok, "cekirdek", "vitrin", "adresler.ts");

// Kodda yasal sayfanın adresini elle yazan yerler: "/yasal/ ile başlayan dize ya da şablon.
const elleYasalAdresleri = (icerik: string): string[] =>
  icerik.match(/["'`]\/yasal\/[^"'`]*/g) ?? [];

describe("yasal bağlantılar", () => {
  it("elle yazılmış adres bulunur (bozuk örnekler)", () => {
    expect(elleYasalAdresleri('<Baglanti href="/yasal/kvkk-aydinlatma">')).toHaveLength(1);
    expect(elleYasalAdresleri("const a = `/yasal/\u0024{kod}`;")).toHaveLength(1);
    expect(elleYasalAdresleri("href={yasalAdresi('kvkk-aydinlatma')}")).toEqual([]);
  });

  it("çekirdekte ve bileşenlerde adres yalnız yasalAdresi ile kurulur", () => {
    const bulgular = ["cekirdek", "bilesenler"]
      .flatMap((klasor) => dosyalar(join(kok, klasor)))
      .filter((dosya) => kodDosyasi(dosya) && dosya !== adresDosyasi)
      .flatMap((dosya) =>
        elleYasalAdresleri(readFileSync(dosya, "utf8")).map(
          (adres) => `${relative(kok, dosya)}: ${adres}`,
        ),
      );
    expect(bulgular).toEqual([]);
  });

  it("vitrinde yasal metnin tek sayfası /yasal/[adresAdi]'dır", () => {
    const klasor = join(kok, "cekirdek", "uygulama", "app", "(vitrin)", "yasal");
    expect(readdirSync(klasor)).toEqual(["[adresAdi]"]);
  });

  it("vitrinin yasal adresleri kayıttaki metinlere gider", () => {
    const yasalAdresler = new Set(yasalMetinKodlari.map(yasalAdresi));
    const vitrinYasalAdresleri = Object.values(vitrinAdresleri).filter(
      (adres): adres is string => typeof adres === "string" && adres.startsWith("/yasal/"),
    );
    expect(vitrinYasalAdresleri.length).toBeGreaterThan(0);
    for (const adres of vitrinYasalAdresleri) expect(yasalAdresler.has(adres)).toBe(true);
  });

  it("formların yasal bağlantıları adresler dosyasından gelir", () => {
    for (const dosya of [
      "cekirdek/vitrin/kayit-formu.tsx",
      "cekirdek/vitrin/bulten-formu.tsx",
      "cekirdek/vitrin/kvkk-bilgisi.tsx",
      "cekirdek/eklentiler/stoga-gelince-haber-ver/form.tsx",
      "cekirdek/vitrin/odeme/odeme-formu.tsx",
    ]) {
      const icerik = readFileSync(join(kok, dosya), "utf8");
      expect(
        /vitrinAdresleri\.(kvkkAydinlatma|uyelikSozlesmesi)|yasalAdresi\(|<KvkkBilgisi/.test(
          icerik,
        ),
        dosya,
      ).toBe(true);
    }
  });

  it("ödeme adımında yer tutucu sözleşme kalmadı: pencere yasal metni gösterir", () => {
    const form = readFileSync(join(kok, "cekirdek/vitrin/odeme/odeme-formu.tsx"), "utf8");
    expect(form).toContain("<YasalMetinPenceresi");
    expect(form).not.toMatch(/vitrin\.yasal\.taslak|sozlesme\.bilinmiyor/);
  });
});
