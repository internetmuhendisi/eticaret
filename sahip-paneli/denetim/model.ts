// Haftalık denetimin raporları (kart 0425, karar 0249). Sahip panelinin veritabanındadır.
// - denetim_raporlari: gelen her rapor, raporun biçiminde (komutlar/denetim-raporu.mts) jsonb olarak. Aynı rapor ikinci
//   kez gelirse yeni satır yazılmaz: gövdenin özeti tekildir. Aranır: rapor anı, en yeni önce (liste, "rapor gelmedi"
//   kontrolü, temizlik). Saklama denetimAyari.saklamaHafta.
// - sayilar: listenin küçük özeti (ekran 52 raporun gövdesini okumaz).
// - Özetin e-postası satırdadır: bekliyor, gonderildi, gidemedi. Gidemeyen bir sonraki bekçi çalışmasında yeniden denenir.
// Rapor gizli değer ve kişisel veri taşımaz (raporun şeması); kartların metni güvenlik bulgusunu da taşıyabilir, bu
// yüzden yalnız oturumlu ekranda ve altyapı sahibinin e-postasında görünür (karar 0249).
import { sql } from "drizzle-orm";
import { check, index, integer, jsonb, pgTable, text, uniqueIndex } from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../cekirdek/veritabani/turler.ts";

export const denetimRaporlari = pgTable(
  "denetim_raporlari",
  {
    kimlik: kimlik(),
    // Gövdenin SHA-256 özeti (onaltılık): tekrarı tanır.
    ozet: text().notNull(),
    hafta: text().notNull(),
    sonuc: text().notNull(),
    // Denetimin bitiş anı (raporun "bitis"i); liste ve "rapor gelmedi" bununla sıralanır.
    rapor_ani: zaman().notNull(),
    gelis: zaman().notNull().defaultNow(),
    rapor: jsonb().notNull(),
    // Listenin satırı (raporSatiri): önem ve duruma göre bulgu sayıları, süre ve harcama. Liste raporu okumaz.
    sayilar: jsonb().notNull(),
    eposta: text().notNull().default("bekliyor"),
    eposta_hatasi: text(),
    eposta_denemesi: integer().notNull().default(0),
  },
  (tablo) => [
    check(
      "denetim_raporlari_sonuc",
      sql`${tablo.sonuc} in ('tamam', 'yarida-kaldi', 'calisamadi')`,
    ),
    check(
      "denetim_raporlari_eposta",
      sql`${tablo.eposta} in ('bekliyor', 'gonderildi', 'gidemedi')`,
    ),
    check("denetim_raporlari_ozet", sql`${tablo.ozet} ~ '^[0-9a-f]{64}$'`),
    uniqueIndex("denetim_raporlari_ozet_tekil").on(tablo.ozet),
    index("denetim_raporlari_rapor_ani").on(tablo.rapor_ani.desc()),
  ],
);
