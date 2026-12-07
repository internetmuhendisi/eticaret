// Birim ve entegrasyon testleri (karar 0018, .claude/rules/test.md).
// Tarayıcı testleri (uctan-uca/) Playwright'ındır, burada çalışmaz.
import { existsSync } from "node:fs";
import { configDefaults, defineConfig } from "vitest/config";
import { vitestRaporculari } from "./cekirdek/testler/test-gecmisi-raporcusu.ts";

// Veritabanı testleri bağlantı bilgisini kökteki .env dosyasından alır (karar 0022).
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  // tsconfig JSX'i Next.js'e bırakır (preserve); bileşen testlerinde JSX'i Vite çevirir.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    include: ["**/*.test.ts", "**/*.test.tsx"],
    // Tarayıcı testleri (uctan-uca/) ve hız ölçümü (hiz/) Playwright'ındır.
    exclude: [...configDefaults.exclude, "**/uctan-uca/**", "**/hiz/**", ".claude/**"],
    passWithNoTests: false,
    // Hata katmanının tekrar penceresi her testten önce boşalır (kart 0050).
    setupFiles: ["cekirdek/testler/vitest-hazirlik.ts"],
    // Kart 0133: Vitest'in varsayılanı 5 saniyedir. Deneme sitesi açan testlerin süresi işten
    // gelir, kilit beklemesinden değil: bir deneme sitesi yüksüz makinede ~0,5 sn (veritabanı
    // 0,13, değişiklikler 0,38). Kontrol hattının olağan çalışmalarında süre ayarı olmayan
    // dosyalardaki en uzun test 2,85 sn; bazı çalışmalarda hattın makinesi bütünüyle yavaş
    // (takım 815 yerine 1510 sn, 1242 testin ortancası 2,1–2,2 kat, en çok 4,3 kat) ve 23 test
    // 3–5,4 sn'ye çıkıp en uzunları sınıra takılıyordu (hatlar 46671212006, 46748571920,
    // 46874847408). 2,85 × 4,3 ≈ 12,2 sn; sınır 15 sn. Kendi sınırını veren dosya onu kullanır.
    testTimeout: 15_000,
    // Hatta ekrana yazmanın yanında testlerin sonuç ve süre geçmişi (kart 0421).
    ...vitestRaporculari(),
  },
});
