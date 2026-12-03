// Yoklamanın tablosu (kart 0399, karar 0012 ve 0239): her sitenin son sorulma sonucu ve son geçerli cevabı. Site
// kapandığında son bilinen durum (cevap, cevabın anı) yerinde kalır; sonuç ve deneme anı yeni denemeyi söyler.
import { sql } from "drizzle-orm";
import { check, integer, jsonb, pgTable, text } from "drizzle-orm/pg-core";
import { zaman } from "../../cekirdek/veritabani/turler.ts";

export const siteDurumlari = pgTable(
  "site_durumlari",
  {
    // "<ortam>/<kod adı>" (sunucudaki yayın klasörünün adı).
    site: text().primaryKey(),
    // sahip-paneli/yoklama/kayit.ts'teki yoklamaSonuclari.
    sonuc: text().notNull(),
    // Hatanın kısa ayrıntısı (kişisel veri ve anahtar taşımaz).
    ayrinti: text(),
    deneme_zamani: zaman().notNull(),
    sure_ms: integer().notNull(),
    // Son geçerli cevap (siteDurumuSemasi) ve anı; site hiç cevap vermediyse null.
    cevap: jsonb(),
    cevap_zamani: zaman(),
  },
  (tablo) => [
    check(
      "site_durumlari_sonuc",
      sql`${tablo.sonuc} in ('tamam', 'durum-ucu-yok', 'reddedildi', 'bakimda', 'ulasilamadi', 'gecersiz-cevap')`,
    ),
  ],
);
