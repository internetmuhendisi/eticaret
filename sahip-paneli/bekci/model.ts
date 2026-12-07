// Bekçilerin tabloları (kart 0400, karar 0241). Sahip panelinin veritabanındadır.
// - bekci_raporlari: her çalışmada her kontrolün sonucu. Aranır: kontrol ve yer, en yeni önce (uyarının art arda iki
//   kuralı, ekranın son raporu); an (temizlik). Saklama bekciAyari.raporSaklamaGun.
// - bekci_uyarilari: açık ve kapanmış uyarılar. Bir kontrolün bir yerde en çok bir açık uyarısı olur (tekil indeks).
//   Aranır: açık uyarılar (kapanma boş), kapanma anı (ekranın son günleri ve temizlik). Bildirimin durumu satırdadır:
//   gidemeyen bildirim nedeniyle yazılır, sonraki çalışmada yeniden denenir.
// - hata_sayimlari: hata izleme aracının her bekçi çalışmasındaki sayıları (kart 0440): bir yerde, bir anda projenin
//   bugüne kadar işlenmiş olay sayısı ve son 70 dakikada görülen sorunların sayıları (kimlik ve sayı). Tekil (yer, an):
//   aynı ölçüm iki çalışmada okunursa bir kez yazılır. Aranır: yer ve an (son saat ve geçmiş günler), an (temizlik).
//   Saklama bekciAyari.hataArtisiGecmisGun'den bir gün fazla.
// Satırlar gizli değer ve kişisel veri taşımaz: kontrolün kodu, site anahtarı ("<ortam>/<kod adı>") ya da "sunucu",
// kuralın yazdığı neden.
import { sql } from "drizzle-orm";
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../cekirdek/veritabani/turler.ts";

export const bekciRaporlari = pgTable(
  "bekci_raporlari",
  {
    kimlik: kimlik(),
    kontrol: text().notNull(),
    yer: text().notNull(),
    sonuc: text().notNull(),
    neden: text(),
    an: zaman().notNull().defaultNow(),
    sure_ms: integer().notNull(),
  },
  (tablo) => [
    check("bekci_raporlari_sonuc", sql`${tablo.sonuc} in ('tamam', 'sorun', 'olculemedi')`),
    index("bekci_raporlari_kontrol_yer_an").on(tablo.kontrol, tablo.yer, tablo.an.desc()),
    index("bekci_raporlari_an").on(tablo.an),
  ],
);

export const bekciUyarilari = pgTable(
  "bekci_uyarilari",
  {
    kimlik: kimlik(),
    kontrol: text().notNull(),
    yer: text().notNull(),
    // Açılıştaki neden ve son "sorun" çalışmasının nedeni.
    ilk_neden: text().notNull(),
    son_neden: text().notNull(),
    acilma: zaman().notNull().defaultNow(),
    kapanma: zaman(),
    // Neden kapandı: kontrol yeşile döndü (duzeldi) ya da yer artık sunucuda yok (site-yok: site kaldırıldı).
    kapanma_nedeni: text(),
    // Bildirimlerin durumu: bekliyor, gonderildi, gidemedi; e-postayla bildirilmeyen kontrolde gonderilmez (kart 0430).
    // Kapanış bildirimi uyarı kapanınca başlar.
    acilis_bildirimi: text().notNull().default("bekliyor"),
    kapanis_bildirimi: text(),
    bildirim_hatasi: text(),
    bildirim_denemesi: integer().notNull().default(0),
  },
  (tablo) => [
    check(
      "bekci_uyarilari_bildirim",
      sql`${tablo.acilis_bildirimi} in ('bekliyor', 'gonderildi', 'gidemedi', 'gonderilmez') and (${tablo.kapanis_bildirimi} is null or ${tablo.kapanis_bildirimi} in ('bekliyor', 'gonderildi', 'gidemedi', 'gonderilmez'))`,
    ),
    check(
      "bekci_uyarilari_kapanis",
      sql`(${tablo.kapanma} is null) = (${tablo.kapanis_bildirimi} is null) and (${tablo.kapanma} is null) = (${tablo.kapanma_nedeni} is null) and (${tablo.kapanma_nedeni} is null or ${tablo.kapanma_nedeni} in ('duzeldi', 'site-yok'))`,
    ),
    uniqueIndex("bekci_uyarilari_acik")
      .on(tablo.kontrol, tablo.yer)
      .where(sql`${tablo.kapanma} is null`),
    index("bekci_uyarilari_kapanma").on(tablo.kapanma),
  ],
);

export const hataSayimlari = pgTable(
  "hata_sayimlari",
  {
    yer: text().notNull(),
    an: zaman().notNull(),
    toplam: bigint({ mode: "number" }).notNull(),
    sorunlar: jsonb().$type<{ kimlik: string; sayi: number }[]>().notNull(),
  },
  (tablo) => [
    uniqueIndex("hata_sayimlari_yer_an").on(tablo.yer, tablo.an),
    index("hata_sayimlari_an").on(tablo.an),
  ],
);
