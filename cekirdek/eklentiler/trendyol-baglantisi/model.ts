// Trendyol bağlantısının durumu (kart 0385, karar 0228). Tek satırdır: son başarılı ve son başarısız istek, son
// hatanın türü ve ucu, son yoklama. Panelin Durum sekmesi ("Trendyol'a ulaşılamıyor") buradan okur. Anahtar, satıcı
// numarası ve Trendyol'un yanıt gövdesi yazılmaz. Başarı son hatayı silmez: bağlantının bugünkü hâli son başarılı ve
// son başarısız anın hangisinin yeni olduğuyla okunur. Değişiklik kaydına girmez: mağazanın verisi değildir.
//
// Aranan alan yok: tek satır `tek` ile okunur.
import { sql } from "drizzle-orm";
import { boolean, check, pgTable, text } from "drizzle-orm/pg-core";
import { zaman } from "../../veritabani/turler.ts";

export const trendyolBaglantiDurumu = pgTable(
  "trendyol_baglanti_durumu",
  {
    // Tek satır: birincil anahtar her zaman true.
    tek: boolean().primaryKey().default(true),
    son_basarili_zaman: zaman(),
    son_basarisiz_zaman: zaman(),
    // trendyolHataTurleri (kayıt); servis testi denetimin kayıtla aynı olduğunu denetler.
    son_hata_turu: text(),
    son_hata_ucu: text(),
    son_yoklama_zaman: zaman(),
  },
  (tablo) => [
    check("trendyol_baglanti_durumu_tek", sql`${tablo.tek}`),
    check(
      "trendyol_baglanti_durumu_hata_turu",
      sql`${tablo.son_hata_turu} is null or ${tablo.son_hata_turu} in ('ulasilamadi', 'yetki', 'sinir', 'istek', 'sunucu', 'yanit')`,
    ),
  ],
);
