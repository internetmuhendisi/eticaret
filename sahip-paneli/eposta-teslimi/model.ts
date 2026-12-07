// Sahip panelinin e-postaları ve teslim olayları (kart 0430, karar 0254). Sahip panelinin veritabanındadır.
// - sahip_epostalari: sahip panelinin gönderdiği her e-posta (bekçinin uyarısı, denetimin raporu). Hizmet kabul
//   edince yazılır; hizmetin kimliği tekildir, teslim olayı satırı onunla bulur. Durum boşsa yalnız "gönderildi"dir.
//   Alıcı kısaltılmış yazılır (a***@ornek.com): uyarının nedeni onu söyler, tam adres saklanmaz. Aranır: kaynak
//   (denetim ekranı), gönderim anı (bekçinin kuralı ve temizlik).
// - sahip_eposta_olaylari: kabul edilen her olay, Svix kimliğiyle tekil: aynı olay ikinci kez yazılmaz. Olayın
//   gövdesi saklanmaz, yalnız türü ve anı.
// - sahip_eposta_bekleyen_olaylari: e-postanın satırından önce gelen olay (adres engel listesindeyse hizmet olayı
//   hemen üretir). Satır yazılınca uygulanıp silinir; sahip panelinin olmayan iletinin (aynı hesabın sitelerinin
//   e-postası) olayı bir gün sonra silinir. Yalnız ileti kimliği, durum ve an saklanır.
import { sql } from "drizzle-orm";
import { check, index, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../cekirdek/veritabani/turler.ts";

const durumlar = sql.raw(
  "'gecikti', 'teslim-edildi', 'basarisiz', 'engellendi', 'geri-dondu', 'sikayet'",
);

export const sahipEpostalari = pgTable(
  "sahip_epostalari",
  {
    kimlik: kimlik(),
    tur: text().notNull(),
    // Uyarının ya da raporun kimliği.
    kaynak: uuid().notNull(),
    alici: text().notNull(),
    // Hizmetin iletiye verdiği kimlik (SMTP'nin kabul cevabı); yerel kutuda boş.
    hizmet_kimligi: text(),
    gonderim: zaman().notNull().defaultNow(),
    durum: text(),
    durum_ani: zaman(),
  },
  (tablo) => [
    check(
      "sahip_epostalari_tur",
      sql`${tablo.tur} in ('uyari-acilis', 'uyari-kapanis', 'denetim', 'olay-haberi')`,
    ),
    check(
      "sahip_epostalari_durum",
      sql`(${tablo.durum} is null) = (${tablo.durum_ani} is null) and (${tablo.durum} is null or ${tablo.durum} in (${durumlar}))`,
    ),
    uniqueIndex("sahip_epostalari_hizmet_kimligi").on(tablo.hizmet_kimligi),
    index("sahip_epostalari_kaynak").on(tablo.kaynak),
    index("sahip_epostalari_gonderim").on(tablo.gonderim.desc()),
  ],
);

export const sahipEpostaOlaylari = pgTable(
  "sahip_eposta_olaylari",
  {
    // Svix'in olay kimliği (svix-id başlığı).
    olay_kimligi: text().primaryKey(),
    eposta: uuid()
      .notNull()
      .references(() => sahipEpostalari.kimlik, { onDelete: "cascade" }),
    durum: text().notNull(),
    an: zaman().notNull(),
  },
  (tablo) => [
    check("sahip_eposta_olaylari_durum", sql`${tablo.durum} in (${durumlar})`),
    index("sahip_eposta_olaylari_eposta").on(tablo.eposta),
  ],
);

export const sahipEpostaBekleyenOlaylari = pgTable(
  "sahip_eposta_bekleyen_olaylari",
  {
    olay_kimligi: text().primaryKey(),
    hizmet_kimligi: text().notNull(),
    durum: text().notNull(),
    an: zaman().notNull(),
    gelis: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    check("sahip_eposta_bekleyen_olaylari_durum", sql`${tablo.durum} in (${durumlar})`),
    index("sahip_eposta_bekleyen_olaylari_hizmet_kimligi").on(tablo.hizmet_kimligi),
    index("sahip_eposta_bekleyen_olaylari_gelis").on(tablo.gelis),
  ],
);
