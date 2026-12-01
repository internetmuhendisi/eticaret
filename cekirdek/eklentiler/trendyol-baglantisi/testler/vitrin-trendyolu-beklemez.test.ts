// Vitrin, panel ve uçlar Trendyol'u beklemez (kart 0385, karar 0228): Trendyol'a istek gönderen dosyalara (trendyol.ts,
// istemciyi kuran servis.ts ve işler) uygulamanın adres dosyalarından, kapıdan, vitrin ve panel ekranlarından ve ortak
// bileşenlerden içe aktarma zinciri varmaz. İstekler yalnız arka plan sürecinin işlerinden gider; Trendyol yavaşken ya
// da kapalıyken bir sayfa ya da uç onu bekleyemez. Panel ve uçlar hazırlığı ve durumu durum.ts'ten okur.
// Bozuk örnekler doğrudan ve dolaylı (durum dışı bir yardımcı üzerinden) içe aktarmayı yakalar, durum.ts'i yakalamaz.
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  diskten,
  kaynakDosyalari,
  kok,
  type Okuyucu,
  yasakZincir,
} from "../../../testler/ice-aktarma-zinciri.ts";

const eklenti = "cekirdek/eklentiler/trendyol-baglantisi";
const yasaklar = [`${eklenti}/trendyol.ts`, `${eklenti}/servis.ts`, `${eklenti}/isler.ts`];
const baslangicKlasorleri = [
  "cekirdek/uygulama",
  "cekirdek/kapi",
  "cekirdek/vitrin",
  "cekirdek/yonetim-paneli",
  "bilesenler",
];

const istekBekleyenDosyalar = (): string[] =>
  baslangicKlasorleri
    .flatMap((klasor) => kaynakDosyalari(join(kok, klasor)))
    .filter((yol) => !relative(kok, yol).split("/").includes("testler"));

const ilkZincir = (dosyalar: readonly string[], oku: Okuyucu = diskten): string[] => {
  for (const dosya of dosyalar) {
    const zincir = yasakZincir(dosya, yasaklar, oku);
    if (zincir.length > 0) return zincir;
  }
  return [];
};

describe("vitrin, panel ve uçlar Trendyol'u beklemez", () => {
  it("adres dosyalarından, kapıdan ve ekranlardan Trendyol'a istek gönderen dosyalara zincir varmaz", () => {
    const dosyalar = istekBekleyenDosyalar();
    expect(dosyalar.length).toBeGreaterThan(100);
    expect(ilkZincir(dosyalar)).toEqual([]);
  });

  describe("bozuk örnekler", () => {
    const sahteUc = join(kok, "cekirdek/kapi/yonetici/trendyol-sahte.ts");
    // Yol çözümü dosyanın diskte olmasını ister: ara yardımcı var olan bir dosyanın içeriği değiştirilerek kurulur.
    const sahteYardimci = join(kok, "cekirdek/yonetim-paneli/sayfa-agaci.ts");
    const okuyucu =
      (dosyalar: Record<string, string>): Okuyucu =>
      (yol) =>
        dosyalar[yol] ?? diskten(yol);

    it("doğrudan servis.ts", () => {
      const oku = okuyucu({
        [sahteUc]:
          'import { trendyolServisi } from "../../eklentiler/trendyol-baglantisi/servis.ts";\n',
      });
      expect(ilkZincir([sahteUc], oku)).toEqual([
        "cekirdek/kapi/yonetici/trendyol-sahte.ts",
        `${eklenti}/servis.ts`,
      ]);
    });

    it("bir yardımcı üzerinden trendyol.ts", () => {
      const oku = okuyucu({
        [sahteUc]: 'import { x } from "../../yonetim-paneli/sayfa-agaci.ts";\n',
        [sahteYardimci]:
          'export { trendyolIstemcisi as x } from "../eklentiler/trendyol-baglantisi/trendyol.ts";\n',
      });
      expect(ilkZincir([sahteUc], oku).at(-1)).toBe(`${eklenti}/trendyol.ts`);
    });

    it("işler (sonradan yükleme)", () => {
      const oku = okuyucu({
        [sahteUc]: 'const m = await import("../../eklentiler/trendyol-baglantisi/isler.ts");\n',
      });
      expect(ilkZincir([sahteUc], oku).at(-1)).toBe(`${eklenti}/isler.ts`);
    });

    it("durum.ts ve yalnız tür sayılmaz", () => {
      const oku = okuyucu({
        [sahteUc]:
          'import { trendyolHazirligi } from "../../eklentiler/trendyol-baglantisi/durum.ts";\nimport type { TrendyolHatasi } from "../../eklentiler/trendyol-baglantisi/trendyol.ts";\n',
      });
      expect(ilkZincir([sahteUc], oku)).toEqual([]);
    });
  });
});
