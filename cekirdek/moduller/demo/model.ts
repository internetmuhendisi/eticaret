// Demo içe aktarmaları (kart 0347, karar 0204, 0208). Her içe aktarma bir satırdır; aktarılan kayıtlar (ürün, kategori,
// marka, etiket, özellik, blog yazısı ve kategorisi, sabit sayfa, menü, kupon) hangi içe aktarmadan geldiğini kendi
// ice_aktarma_kimligi alanında taşır (iceAktarmaKimligi). Bu alan örnek işaretidir: bir yönetici kaydı değiştirince
// kalkar (cekirdek/moduller/degisiklik-kaydi/servis.ts), kayıt mağazanın olur, geçişte ve geri dönüşte kaldırılmaz.
//
// Aranan alanlar:
// - durum: son tamamlanmış içe aktarma ve süren iş bulunurken. Tablo içe aktarma sayısı kadardır, indeks gerekmez.
// - <tablo>.ice_aktarma_kimligi: geçişte ve geri dönüşte bir içe aktarmanın kayıtları aranırken. Tablolar katalog
//   büyüklüğündedir, işlem nadirdir: indeks yoktur.
import { sql } from "drizzle-orm";
import { boolean, check, integer, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../veritabani/turler.ts";

// Kayıt türlerine göre sayılar (urun, kategori, menu, ...): yalnız sıfırdan büyükler.
export type DemoOzeti = {
  yazilan: Record<string, number>;
  kaldirilan: Record<string, number>;
};

export const demoIceAktarmalari = pgTable(
  "demo_ice_aktarmalari",
  {
    kimlik: kimlik(),
    // Paketin kodu (cekirdek/demolar/<kod>).
    demo: text().notNull(),
    // "Örnek verileri de aktar": ürünler, kategoriler, markalar, blog, sayfalar, kuponlar. Yoksa yalnız düzen ve menüler.
    ornek_veri: boolean().notNull(),
    // Seçilen tema: paketin önerdiği tema; null ise şimdiki tema kaldı.
    tema: text(),
    durum: text().notNull(),
    // Süren işin aşaması ve görsellerin ilerlemesi (kart 0348): ekran ilerlemeyi bunlarla gösterir. Görseller işlemden
    // önce tek tek kaydedilir, her biri ayrı bir yazımla sayılır; aşama "yaziliyor" tek işlemin başında yazılır.
    // cekirdek/kayitlar/demo.ts: demoIceAktarmaAsamalari.
    asama: text(),
    gorsel_kaydedilen: integer().notNull().default(0),
    gorsel_toplam: integer().notNull().default(0),
    // Tamamlanan içe aktarmanın sayıları (kart 0348): türlere göre yazılan ve geçişte kaldırılan kayıtlar. Değişiklik
    // kaydının özet satırıyla aynıdır; ekran sonucu ve son içe aktarmayı bununla yazar.
    ozet: jsonb().$type<DemoOzeti>(),
    // Başarısız işin nedeni: bilinen hata kodu ya da "beklenmeyen". Ayrıntı günlüktedir.
    hata: text(),
    // İsteyen yönetici.
    isteyen: uuid().notNull(),
    // İçe aktarmadan önceki düzen ve tema sürümü: geri dönüş onlara döner. Tamamlanınca yazılır.
    onceki_duzen_surumu: integer(),
    onceki_tema_surumu: integer(),
    // İçe aktarmanın yazdığı düzen sürümü: geri dönüş, sonra yazılan düzen değişikliğini ezmemek için denetler.
    duzen_surumu: integer(),
    istek_zamani: zaman().notNull().defaultNow(),
    bitis_zamani: zaman(),
    geri_alinma_zamani: zaman(),
  },
  (tablo) => [
    check(
      "demo_ice_aktarmalari_asama",
      sql`${tablo.asama} is null or ${tablo.asama} in ('gorseller', 'yaziliyor')`,
    ),
    check(
      "demo_ice_aktarmalari_durum",
      sql`${tablo.durum} in ('bekliyor', 'calisiyor', 'tamamlandi', 'basarisiz', 'geri-alindi')`,
    ),
  ],
);

// Aktarılan kaydın örnek işareti: hangi içe aktarmadan geldiği. Mağazanın kendi kaydında boştur. Varsayılanı işlemin
// altyapi.ice_aktarma ayarıdır: içe aktarma işleminin başında yazar (set local), kurulum yazıcıları değişmeden işaretli
// yazar; başka her işlemde ayar yoktur, alan boş kalır.
export const iceAktarmaAyari = "altyapi.ice_aktarma";
export const iceAktarmaKimligi = () =>
  uuid()
    .references(() => demoIceAktarmalari.kimlik, { onDelete: "restrict" })
    .default(sql`nullif(current_setting('altyapi.ice_aktarma', true), '')::uuid`);
