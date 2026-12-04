// Sahip panelinin tarayıcı testleri ve hız ölçümü (kart 0398, karar 0237). Çekirdeğin tarayıcı testlerinden ayrıdır:
// sahip paneli kendi uygulamasıdır, kendi veritabanıyla açılır. Her çalışma geçici bir sahip veritabanı kurar
// (hazırlık: sahip-paneli/testler/uctan-uca/hazirlik.ts), altyapı sahibinin hesabını açar ve paneli canlıdaki gibi
// derlenmiş hâliyle o veritabanına bağlar. Hız ölçümü tarayıcı testlerinden sonra kendi aşamasında, tek işçiyle çalışır.
// Çalıştırma: pnpm sahip-tarayici-testleri
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { defineConfig, devices } from "@playwright/test";
import { playwrightRaporculari } from "./cekirdek/testler/test-gecmisi-raporcusu.ts";

// Ayar her işçide yeniden okunur: değerler ilk okumada ortama yazılır, işçiler aynı değerleri alır.
const port = process.env["SAHIP_TARAYICI_PORTU"] ?? "3401";
if (process.env["SAHIP_TARAYICI_SIFRESI"] === undefined) {
  const veritabaniPortu =
    process.env["VERITABANI_PORTU"] ??
    (existsSync(".env") ? parseEnv(readFileSync(".env", "utf8"))["VERITABANI_PORTU"] : undefined);
  const ad = "sahip_tarayici";
  const sifre = randomBytes(24).toString("base64url");
  const adres = new URL("postgres://localhost");
  adres.username = ad;
  adres.password = sifre;
  adres.port = veritabaniPortu ?? "";
  adres.pathname = `/${ad}`;
  Object.assign(process.env, {
    SAHIP_TARAYICI_PORTU: port,
    SAHIP_TARAYICI_VERITABANI: ad,
    SAHIP_TARAYICI_SIFRESI: sifre,
    // Sahip panelinin ayarı .env'deki SAHIP_ satırlarını okur; burada verilen değer ezilmez (next.config.ts).
    SAHIP_VERITABANI_ADRESI: adres.href,
    SAHIP_IKI_ASAMA_ANAHTARI: randomBytes(32).toString("hex"),
    SAHIP_TARAYICI_EPOSTA: "altyapi@sahip.test",
    SAHIP_TARAYICI_HESAP_SIFRESI: randomBytes(24).toString("base64url"),
    // Sunucunun kayıtlarının kökü (kart 0401): Siteler testi sahte siteleri buraya yazar, panel buradan okur.
    SUNUCU_KAYITLARI: join(tmpdir(), `sahip-tarayici-kayitlari-${randomBytes(6).toString("hex")}`),
  });
}

const tarayiciTestleri = "sahip-paneli/testler/uctan-uca/**/*.test.ts";
const hizOlcumu = "sahip-paneli/testler/hiz/**/*.test.ts";

export default defineConfig({
  testDir: ".",
  testIgnore: ["**/node_modules/**", `${import.meta.dirname}/.claude/**`],
  globalSetup: "./sahip-paneli/testler/uctan-uca/hazirlik.ts",
  // Testler tek hesabı sırayla kullanır (sahip panelinde tek hesap vardır).
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  forbidOnly: true,
  // Hatta ekrana yazmanın yanında testlerin sonuç ve süre geçmişi (kart 0421).
  reporter: playwrightRaporculari("sahip"),
  use: { baseURL: `http://localhost:${port}`, trace: "retain-on-failure" },
  webServer: {
    command: "node komutlar/sahip-tarayici-sunucusu.mts",
    // Sunucu hazırlıktan önce açılır (Playwright'ın sırası): hazır olduğu veritabanına dokunmayan adresle anlaşılır.
    url: `http://localhost:${port}/robots.txt`,
    // Testin veritabanına bağlı sunucu her çalışmada yeniden açılır: açık bir sunucu başka veritabanını gösterebilir.
    reuseExistingServer: false,
    timeout: 600_000,
  },
  projects: [
    { name: "sahip-tarayici", use: { ...devices["Desktop Chrome"] }, testMatch: tarayiciTestleri },
    {
      name: "sahip-hiz",
      testMatch: hizOlcumu,
      timeout: 300_000,
      dependencies: ["sahip-tarayici"],
    },
  ],
});
