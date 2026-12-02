// Sahip panelinin tarayıcı testleri ve hız ölçümünün sunucusu (kart 0398): sahip panelini canlıdaki gibi derler
// (next build) ve Next.js'in canlı sunucusuyla açar (next start), çekirdeğin tarayıcı sunucusu gibi
// (komutlar/tarayici-sunucusu.mts). Veritabanı adresi ve iki aşamalı giriş anahtarı Playwright ayarından gelir
// (playwright.sahip.config.ts); sahip panelinin ayarı onları .env'deki değerle ezmez.
// Çalıştırma: node komutlar/sahip-tarayici-sunucusu.mts

import { spawn, spawnSync } from "node:child_process";
import { join } from "node:path";

const kok = join(import.meta.dirname, "..");
const { SAHIP_TARAYICI_PORTU: port = "3401" } = process.env;

const derleme = spawnSync("pnpm", ["--filter", "./sahip-paneli", "derle"], {
  cwd: kok,
  stdio: ["ignore", process.stderr, process.stderr],
});
if (derleme.status !== 0) {
  console.error("Sahip paneli derlenemedi.");
  process.exit(1);
}

const sunucu = spawn(
  "pnpm",
  ["--filter", "./sahip-paneli", "exec", "next", "start", "--port", port],
  {
    cwd: kok,
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
  },
);

for (const sinyal of ["SIGINT", "SIGTERM"] as const) process.on(sinyal, () => sunucu.kill(sinyal));
sunucu.on("exit", (kod) => process.exit(kod ?? 0));
