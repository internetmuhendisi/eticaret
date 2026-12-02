// Sahip panelinin veritabanı değişikliklerini üreten aracın ayarı (kart 0398). Sitelerinkinden ayrı klasördür.
// Üretmek: pnpm sahip-veritabani-degisikligi-uret --name <kisa-ad>; ilk satıra geri dönüş notu elle yazılır.
import { defineConfig } from "drizzle-kit";
import { uygulananDegisiklikTablosu } from "../cekirdek/veritabani/degisiklik-ayari.ts";

export default defineConfig({
  dialect: "postgresql",
  schema: ["./sahip-paneli/veritabani/tablolar.ts"],
  // sahip-paneli/veritabani/guncelle.ts dosyasındaki sahipDegisiklikKlasoru ile aynıdır (testle denetlenir).
  out: "./sahip-paneli/veritabani/degisiklikler",
  migrations: {
    table: uygulananDegisiklikTablosu.tablo,
    schema: uygulananDegisiklikTablosu.sema,
  },
});
