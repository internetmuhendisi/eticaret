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
  // Sürümler (kart 0402) notları ve değişiklik dosyalarını çalışırken okur; dosyaları görüntü kendisi kopyalar
  // (sunucu/cekirdek/Dockerfile). İzleyici yolu çekirdeğin bütün klasörüne genişletiyordu (79 MB, testler dahil).
  outputFileTracingExcludes: {
    "/surumler": ["../cekirdek/**"],
    "/surumler/**": ["../cekirdek/**"],
  },
  experimental: { proxyClientMaxBodySize: govdeSinirlari.enCokBayt },
};

export default ayar;
