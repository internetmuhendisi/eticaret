import { existsSync } from "node:fs";
import { join } from "node:path";
import type { NextConfig } from "next";
import {
  siteHaritasiAdresi,
  siteHaritasiAdresleri,
  siteHaritasiParcaYolu,
} from "../kayitlar/arama-motoru";
import { govdeSinirlari } from "../kayitlar/kapi";

const calismaAlaniKoku = join(import.meta.dirname, "../..");

// Yerelde bağlantı bilgisi kökteki .env dosyasındadır (karar 0022). Sunucuda bu dosya yoktur,
// değişkenler kutunun ortamından gelir. Ortamda zaten olan değişkenin üzerine yazılmaz.
const gizliBilgiDosyasi = join(calismaAlaniKoku, ".env");
if (existsSync(gizliBilgiDosyasi)) process.loadEnvFile(gizliBilgiDosyasi);

// Bileşen kataloğu (kart 0104, karar 0078) canlı derlemeye girer, açık olup olmadığına istekte karar verilir
// (cekirdek/katalog/acik-mi.ts).
const ayar: NextConfig = {
  // Uygulama çekirdeğin öteki klasörlerinden (metinler/, moduller/...) dosya alır,
  // bu yüzden kök, çalışma alanının köküdür.
  turbopack: { root: calismaAlaniKoku },
  // Docker görüntüsü için derleme, çalışmaya gereken dosyaları tek klasörde toplar
  // (.next/standalone, kart 0015, karar 0027). İz, çalışma alanının kökünden sürülür.
  output: "standalone",
  outputFileTracingRoot: calismaAlaniKoku,
  // Ara katmanın eşlediği adreslerde (kapı dışındaki vitrin ve panel sayfaları) Next.js gövdeyi bu sınıra kadar belleğe
  // alır, fazlasını keser (varsayılanı 10 MB). Bu sayfalara gerçek gövde gitmez; sınır kapınınkiyle aynıdır (kart 0289,
  // karar 0221). Kapı ara katmanın dışındadır, dosya yüklemesi etkilenmez.
  experimental: { proxyClientMaxBodySize: govdeSinirlari.enCokBayt },
  // Arama motorlarının bildiği adresler kapının uçlarına gider (kart 0372, karar 0222): uç kapının dışında yazılmaz.
  // Dosyalardan önce: vitrinin her adresi yakalayan sayfası ([...adres]) onları almasın.
  rewrites: async () => ({
    beforeFiles: [
      { source: siteHaritasiAdresleri.robots, destination: siteHaritasiAdresleri.robotsUcu },
      { source: siteHaritasiAdresi, destination: siteHaritasiAdresleri.haritaUcu },
      // Parçanın adı yolda kalır: uç onu isteğin özgün adresinden okur.
      { source: `${siteHaritasiParcaYolu}/:parca`, destination: siteHaritasiAdresleri.haritaUcu },
    ],
    afterFiles: [],
    fallback: [],
  }),
};

export default ayar;
