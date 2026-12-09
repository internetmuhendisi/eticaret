// Eski adresler (kart 0135, karar 0103). Kategori, marka, etiket ya da ürünün adres adı değişince ya da kayıt
// silinince ad burada saklanır (kayıt adı bırakmış sayılır); vitrin eski adrese geleni kaydın bugünkü adresine
// kalıcı olarak yönlendirir.
//
// Satırları yalnız veritabanındaki tetikleyici yazar (eski_adresi_sakla, değişiklikler 0031 ve 0032): adres adı
// hangi yoldan değişirse değişsin eski ad kaybolmaz. Servisler bu tabloya yazmaz.
//
// - Bir eski ad, bir türde tek kayda yönlenir. Ad sonradan başka bir kaydın eski adı olursa satır o kayda
//   geçer (en son bırakan kazanır).
// - Eski ad bugün yaşayan bir kaydın adıysa yaşayan kayıt kazanır: çözücü önce yaşayan kayıtlara bakar. Servisler
//   yaşayan kaydın eski adını başka kayda vermez (adres-adi-kullanimi.ts, karar 0193); bu yalnız doğrudan yazıda olur.
// - Çözücü silinmiş kayda yönlendirmez: eski adres "bulunamadı"ya düşer. Silme adı en son bırakan olarak
//   silinen kaydı yazar; böylece silinen kaydın adresi adın daha eski sahibine de yönlenmez.
// - Yönlendirme her zaman kaydın bugünkü adına gider, zincir kurulmaz.
//
// Aranan alanlar:
// - (kayit_turu, adres_adi): vitrinde bulunamayan adres adı burada aranır. Tekil indeks aramayı da karşılar.
// Kayıt başına eski adlar okunmaz; kaydın kimliğine göre indeks yoktur.
import { sql } from "drizzle-orm";
import { check, index, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { kimlik, zaman } from "../../veritabani/turler.ts";

export const eskiAdresler = pgTable(
  "eski_adresler",
  {
    kimlik: kimlik(),
    kayit_turu: text().notNull(),
    // Adres adını bırakan kayıt. Tür birden çok tabloya baktığı için yabancı anahtar yoktur.
    kayit_kimligi: uuid().notNull(),
    adres_adi: text().notNull(),
    // Adın en son bırakıldığı an.
    olusturma_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    uniqueIndex("eski_adresler_adres").on(tablo.kayit_turu, tablo.adres_adi),
    // Liste cekirdek/kayitlar/adres.ts ile aynıdır (testler/eski-adres.test.ts ölçer).
    check(
      "eski_adresler_tur",
      sql`${tablo.kayit_turu} in ('kategori', 'marka', 'etiket', 'urun', 'blog-yazisi', 'sayfa')`,
    ),
  ],
);

// Elle yönlendirmeler (kart 0472, karar 0269). Mağaza sahibinin eklediği eski yol ve gideceği yer: bir kayıt (kimliğiyle,
// kaydın adı değişse de bugünkü adresine) ya da sitenin bir yolu. Kurallar servistedir
// (cekirdek/moduller/gorunurluk/yonlendirme.ts); ara katman tabloyu süreçte tutar.
//
// - kaynak_anahtari: eşleşmenin anahtarı (yolAnahtari: çözülmüş, NFC, küçük harf, sonda / yok); tekildir.
// - Hedef yolu başka bir elle yönlendirmenin kaynağı olamaz (zincir tek adıma indirilir): servis yazarken çözer.
// Aranan alanlar:
// - kaynak_anahtari: tekil indeks. hedef_yolu_anahtari: zinciri kısaltırken bu kaynağa giden yönlendirmeler.
export const yonlendirmeler = pgTable(
  "yonlendirmeler",
  {
    kimlik: kimlik(),
    kaynak_yolu: text().notNull(),
    kaynak_anahtari: text().notNull(),
    hedef_turu: text().notNull(),
    hedef_kayit_turu: text(),
    hedef_kayit_kimligi: uuid(),
    hedef_yolu: text(),
    // Hedef yolunun yol kısmının anahtarı (zincir aramaları); hedef kayıtsa boş.
    hedef_yolu_anahtari: text(),
    olusturma_zamani: zaman().notNull().defaultNow(),
    degisme_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    uniqueIndex("yonlendirmeler_kaynak").on(tablo.kaynak_anahtari),
    index("yonlendirmeler_hedef_yolu").on(tablo.hedef_yolu_anahtari),
    // Liste cekirdek/kayitlar/yonlendirme.ts ve adres.ts ile aynıdır (test ölçer).
    check(
      "yonlendirmeler_hedef",
      sql`(${tablo.hedef_turu} = 'kayit' and ${tablo.hedef_kayit_turu} in ('kategori', 'marka', 'etiket', 'urun', 'blog-yazisi', 'sayfa') and ${tablo.hedef_kayit_kimligi} is not null and ${tablo.hedef_yolu} is null and ${tablo.hedef_yolu_anahtari} is null) or (${tablo.hedef_turu} = 'yol' and ${tablo.hedef_yolu} is not null and ${tablo.hedef_yolu_anahtari} is not null and ${tablo.hedef_kayit_turu} is null and ${tablo.hedef_kayit_kimligi} is null)`,
    ),
    check(
      "yonlendirmeler_uzunluk",
      sql`char_length(${tablo.kaynak_yolu}) <= 500 and char_length(coalesce(${tablo.hedef_yolu}, '')) <= 500`,
    ),
    check("yonlendirmeler_kaynak_bicimi", sql`left(${tablo.kaynak_yolu}, 1) = '/'`),
  ],
);
