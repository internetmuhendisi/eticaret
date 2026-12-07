// Olay notlarının tabloları (kart 0441, karar 0257). Sahip panelinin veritabanındadır.
// - olaylar: her olay bir satır. Bekçinin açtığı olayın anahtarı "<tür> <yer>"dır; aynı anahtarla en çok bir açık olay
//   olur (kısmi tekil indeks), elle açılan olayın anahtarı yoktur. Silinmez, kapanınca değişmez (tetikleyici, 0007).
//   Aranır: açık olaylar (kapanma boş), kapanma anı (liste).
// - olay_uyarilari: olaya bağlanan bekçi uyarıları. Uyarı 90 gün sonra silinir (bekçinin temizliği); bağın kendisi
//   uyarının kontrolünü, yerini, ilk nedenini ve açılma anını kopya olarak taşır, uyarının kimliği silinince boşalır.
// - olay_haberleri: mağaza sahibine verilen haberler (kart 0442): site, konu, metin, panel satırının durumu ve
//   e-postayı gönderen. Aranır: olay ve an; panele yazılmayı bekleyenler (yer).
// - haber_alicilari: sitelerin haber alıcıları (karar 0258).
// Tür, önem, haber türü ve kanal denetimleri kayit.ts'in listeleriyle aynıdır (testi servis.test.ts).
// Satırlar gizli değer taşımaz; not alanları kişisel veri taşımaz (servis reddeder, kayit.ts kisiselVeriVarMi).
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../cekirdek/veritabani/turler.ts";
import { bekciUyarilari } from "../bekci/model.ts";
import type { OlayAdimi } from "./kayit.ts";

export const olaylar = pgTable(
  "olaylar",
  {
    kimlik: kimlik(),
    baslik: text().notNull(),
    tur: text().notNull(),
    onem: text().notNull(),
    // Etkilenen yerler: "<ortam>/<kod adı>" ya da "sunucu".
    siteler: text().array().notNull().default(sql`'{}'::text[]`),
    anahtar: text(),
    acan: text().notNull(),
    // Zamanlar (tarifin olay notu): başladığı an (bilinirse), fark edildiği an, kanamanın durduğu an, kapandığı an.
    baslangic: zaman(),
    fark: zaman().notNull().defaultNow(),
    durma: zaman(),
    kapanma: zaman(),
    // İşaretlenen adımlar: adım → işaretlendiği an (ISO).
    adimlar: jsonb().$type<Partial<Record<OlayAdimi, string>>>().notNull().default({}),
    // Kapanış notu. Kapanmış olayda dördü de doludur (denetim).
    ne_oldu: text(),
    neden: text(),
    yapilanlar: text(),
    etkisi: text(),
    acilan_kartlar: text(),
    // Olayı kim kapattı (kart 0443): panelin ekranı ya da sunucu aracı (pnpm sunucu-sahip-olay-kapat). Kart 0443'ten
    // önce kapanan olayda boştur (kapanmış olay tetikleyiciyle değişmez, geriye yazılmaz).
    kapatan: text(),
    // Her değişiklikte artar; ekran gördüğü sürümü gönderir, arada değişen olay çakışır.
    surum: integer().notNull().default(1),
  },
  (tablo) => [
    check(
      "olaylar_tur",
      sql`${tablo.tur} in ('site-erisilemez', 'yedek-prova', 'hata-artisi', 'satis-durdu', 'sunucu-kaynagi', 'koruma', 'gizli-bilgi', 'ana-sunucu')`,
    ),
    check("olaylar_onem", sql`${tablo.onem} in ('kritik', 'yuksek', 'dusuk')`),
    check("olaylar_acan", sql`${tablo.acan} in ('bekci', 'elle')`),
    check(
      "olaylar_kapatan",
      sql`${tablo.kapatan} is null or ${tablo.kapatan} in ('panel', 'sunucu-araci')`,
    ),
    check(
      "olaylar_kapanis_notu",
      sql`${tablo.kapanma} is null or (${tablo.ne_oldu} is not null and ${tablo.neden} is not null and ${tablo.yapilanlar} is not null and ${tablo.etkisi} is not null and ${tablo.acilan_kartlar} is not null)`,
    ),
    uniqueIndex("olaylar_acik_anahtar")
      .on(tablo.anahtar)
      .where(sql`${tablo.kapanma} is null and ${tablo.anahtar} is not null`),
    index("olaylar_acik").on(tablo.fark).where(sql`${tablo.kapanma} is null`),
    index("olaylar_kapanma").on(tablo.kapanma),
  ],
);

export const olayUyarilari = pgTable(
  "olay_uyarilari",
  {
    olay: uuid()
      .notNull()
      .references(() => olaylar.kimlik),
    uyari: uuid().references(() => bekciUyarilari.kimlik, { onDelete: "set null" }),
    kontrol: text().notNull(),
    yer: text().notNull(),
    ilk_neden: text().notNull(),
    acilma: zaman().notNull(),
  },
  (tablo) => [
    uniqueIndex("olay_uyarilari_uyari").on(tablo.uyari),
    index("olay_uyarilari_olay").on(tablo.olay),
  ],
);

export const olayHaberleri = pgTable(
  "olay_haberleri",
  {
    kimlik: kimlik(),
    olay: uuid()
      .notNull()
      .references(() => olaylar.kimlik),
    tur: text().notNull(),
    kanal: text().notNull(),
    an: zaman().notNull().defaultNow(),
    // Kart 0442: haberin gittiği site ("<ortam>/<kod adı>"), mağaza sahibine yazılan konu ve metin, panel satırının
    // durumu (site kapalıyken "bekliyor": site açılınca yazılır) ve e-postayı gönderen (site ya da sahip paneli).
    yer: text().notNull(),
    konu: text().notNull(),
    metin: text().notNull(),
    panel: text().notNull(),
    eposta: text().notNull(),
  },
  (tablo) => [
    check("olay_haberleri_tur", sql`${tablo.tur} in ('acilis', 'guncelleme', 'kapanis')`),
    check("olay_haberleri_kanal", sql`${tablo.kanal} in ('panel-ve-eposta', 'eposta')`),
    check("olay_haberleri_panel", sql`${tablo.panel} in ('yazildi', 'bekliyor', 'yok')`),
    check("olay_haberleri_eposta", sql`${tablo.eposta} in ('site', 'sahip-paneli')`),
    index("olay_haberleri_olay").on(tablo.olay, tablo.an),
    index("olay_haberleri_bekleyen").on(tablo.yer).where(sql`${tablo.panel} = 'bekliyor'`),
  ],
);

// Sitelerin olay haberi alıcıları (kart 0442, karar 0258): tam yetkili yöneticilerin e-postaları, site açıkken
// sitenin ucundan okunur; site kapalıyken haber bunlara gider. Site sunucudan kalkınca satırı silinir. Aranır: yer.
export const haberAlicilari = pgTable("haber_alicilari", {
  yer: text().primaryKey(),
  alicilar: jsonb().$type<string[]>().notNull(),
  an: zaman().notNull(),
});
