// Testlerin sonuç ve süre geçmişi için raporcular (kart 0421). Yalnız kontrol hattında açıktır: hat
// TEST_GECMISI=1 verir, test araçları ekrandaki çıktılarının yanında JSON çıktısını bu klasöre yazar. Yerelde hiçbir
// şey değişmez. Hattın sonunda komutlar/test-gecmisi-yaz.mts bu dosyalardan tek kaydı kurar.
import { join } from "node:path";

export const testGecmisiAcik = (): boolean => process.env["TEST_GECMISI"] === "1";
export const testGecmisiHamKlasoru = join(
  import.meta.dirname,
  "..",
  "..",
  "sunucu",
  "olusan",
  "test-gecmisi",
  "ham",
);

// Ham dosyanın adı test adımının adıdır (komutlar/test-gecmisi.mts, testAdimlari).
export const hamDosya = (adim: string): string => join(testGecmisiHamKlasoru, `${adim}.json`);

type PlaywrightRaporcusu = ["list"] | ["json", { outputFile: string }];
export const playwrightRaporculari = (adim: string): PlaywrightRaporcusu[] =>
  testGecmisiAcik() ? [["list"], ["json", { outputFile: hamDosya(adim) }]] : [["list"]];

export const vitestRaporculari = (): {
  reporters: (string | [string, { outputFile: string }])[];
} =>
  testGecmisiAcik()
    ? { reporters: ["default", ["json", { outputFile: hamDosya("birim") }]] }
    : { reporters: ["default"] };
