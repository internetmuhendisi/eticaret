// Yasal metinlerin sürümleri (kart 0368, karar 0217).
//
// yasal_metin_surumleri: her metnin her yayınlanmış sürümü. Metin bilgi işaretleriyle ({bilgi}, {?bilgi}...{/})
// saklanır, gösterilirken mağaza bilgileriyle dolar. En büyük sıradaki sürüm geçerlidir. Bir metnin hiç sürümü yoksa
// ilk okumada ülkenin şablonu sıra 1 olarak bir kez yazılır; çekirdekteki şablon sonradan değişirse siteye
// kendiliğinden geçmez, mağaza sahibi "Şablona dön" ile alır. Satırlar sonradan değiştirilemez ve silinemez
// (tetikleyici, değişiklik dosyası 0076). Yayınlayan değişiklik kaydındadır (kayıt kimliği sürümün kimliği).
// Aranan alanlar: metin ve sira (tekil indeks; son sürüm ve sürüm geçmişi).
//
// yasal_metin_kopyalari: müşterinin onay anında gördüğü, mağaza bilgileriyle dolu metin. Aynı sürümün aynı dolu
// hâli bir kez yazılır (sürüm ve içeriğin SHA-256 özeti tekil). Onay satırı kopyanın kimliğini taşır: mağaza
// bilgileri sonradan değişse de eski onaydan o günkü metin aynen okunur. Müşterinin kişisel bilgisi buraya yazılmaz
// (siparişin bilgileriyle dolu metin siparişin kendi saklanan verisinden kurulur, kart 0369). Satırlar değiştirilemez.
// Aranan alanlar: surum_kimligi ve ozet (tekil indeks).
import { sql } from "drizzle-orm";
import { check, integer, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../veritabani/turler.ts";

export const yasalMetinSurumleri = pgTable(
  "yasal_metin_surumleri",
  {
    kimlik: kimlik(),
    // cekirdek/kayitlar/yasal-metinler.ts dosyasındaki metnin kodu.
    metin: text().notNull(),
    // Metin başına 1'den başlayıp birer artar.
    sira: integer().notNull(),
    // Bilgi işaretli HTML.
    sablon: text().notNull(),
    // "sablon" ya da "magaza" (yasalMetinKaynaklari).
    kaynak: text().notNull(),
    // Kaynak şablonsa şablonun sürümü ("tr-1"), değilse boş.
    sablon_surumu: text(),
    // Yayınlayanın isteğe bağlı notu.
    not: text(),
    zaman: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    uniqueIndex("yasal_metin_surumleri_sira").on(tablo.metin, tablo.sira),
    check("yasal_metin_surumleri_sira_pozitif", sql`${tablo.sira} > 0`),
    check("yasal_metin_surumleri_kaynak", sql`${tablo.kaynak} in ('sablon', 'magaza')`),
    check(
      "yasal_metin_surumleri_sablon_surumu",
      sql`(${tablo.kaynak} = 'sablon') = (${tablo.sablon_surumu} is not null)`,
    ),
  ],
);

export const yasalMetinKopyalari = pgTable(
  "yasal_metin_kopyalari",
  {
    kimlik: kimlik(),
    surum_kimligi: uuid()
      .notNull()
      .references(() => yasalMetinSurumleri.kimlik),
    ozet: text().notNull(),
    html: text().notNull(),
    zaman: zaman().notNull().defaultNow(),
  },
  (tablo) => [uniqueIndex("yasal_metin_kopyalari_ozet").on(tablo.surum_kimligi, tablo.ozet)],
);
