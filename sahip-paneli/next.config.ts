// Sahip panelinin Next.js ayarı (kart 0398). Çekirdeğin uygulamasıyla aynı düzen: kök çalışma alanının köküdür,
// derleme görüntü için tek klasörde toplanır.
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import { govdeSinirlari } from "../cekirdek/kayitlar/kapi";

const calismaAlaniKoku = join(import.meta.dirname, "..");

// Yerelde bağlantı bilgisi kökteki .env dosyasındadır. Sahip panelinin veritabanı ve iki aşamalı giriş anahtarı
// SAHIP_ önekli satırlardadır (sitenin satırları aynı dosyada durur); sunucuda değişkenler kutunun ortamından gelir.
const gizliBilgiDosyasi = join(calismaAlaniKoku, ".env");
if (existsSync(gizliBilgiDosyasi)) {
  process.loadEnvFile(gizliBilgiDosyasi);
  for (const ad of ["VERITABANI_ADRESI", "IKI_ASAMA_ANAHTARI"]) {
    const deger = process.env[`SAHIP_${ad}`];
    if (deger !== undefined) process.env[ad] = deger;
  }
}

const ayar: NextConfig = {
  turbopack: { root: calismaAlaniKoku },
  output: "standalone",
  outputFileTracingRoot: calismaAlaniKoku,
  experimental: { proxyClientMaxBodySize: govdeSinirlari.enCokBayt },
};

export default ayar;
