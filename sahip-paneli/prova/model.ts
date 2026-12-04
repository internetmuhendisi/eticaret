// Prova sunucusunun sonuçları (kart 0411, karar 0248). Sahip panelinin veritabanındadır.
// Prova sunucusu her provanın sonucunu sahip panelinin ucuna gönderir (prova-sonucu); satır gizli değer ve kişisel
// veri taşımaz: site anahtarı ("<ortam>/<kod adı>"), yedeğin dosya adı, sonuç, kısa neden ve sayılar.
// Aranır: site, an (bekçinin son provası); an (temizlik). Saklama provaAyari.saklamaGun.
import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../cekirdek/veritabani/turler.ts";

export const provaSonuclari = pgTable(
  "prova_sonuclari",
  {
    kimlik: kimlik(),
    site: text().notNull(),
    yedek: text().notNull(),
    sonuc: text().notNull(),
    // Başarısız provada kısa neden (acilamadi, fark-var); başarılıda boş.
    sebep: text().notNull(),
    // Sayılar ve farkların ilk satırları (provaSonucuSemasi'nın ayrintisi).
    ayrinti: jsonb().notNull(),
    sure_ms: integer().notNull(),
    an: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    check("prova_sonuclari_sonuc", sql`${tablo.sonuc} in ('basarili', 'basarisiz')`),
    index("prova_sonuclari_site_an").on(tablo.site, tablo.an.desc()),
    index("prova_sonuclari_an").on(tablo.an),
  ],
);
