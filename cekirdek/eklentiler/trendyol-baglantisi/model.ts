// Trendyol bağlantısının durumu (kart 0385, karar 0228). Tek satırdır: son başarılı ve son başarısız istek, son
// hatanın türü ve ucu, son yoklama. Panelin Durum sekmesi ("Trendyol'a ulaşılamıyor") buradan okur. Anahtar, satıcı
// numarası ve Trendyol'un yanıt gövdesi yazılmaz. Başarı son hatayı silmez: bağlantının bugünkü hâli son başarılı ve
// son başarısız anın hangisinin yeni olduğuyla okunur. Değişiklik kaydına girmez: mağazanın verisi değildir.
//
// Aranan alan yok: tek satır `tek` ile okunur.
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { adAnahtariSql } from "../../metinler/ad-anahtari.ts";
import { kategoriler } from "../../moduller/kategori/model.ts";
import { markalar } from "../../moduller/marka/model.ts";
import { ozellikler } from "../../moduller/ozellik/model.ts";
import { siparisler } from "../../moduller/siparis/model.ts";
import { urunler } from "../../moduller/urun/model.ts";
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
    // Stok ve fiyat eşitlemesi (kart 0388): son başarılı stok ve fiyat gönderimi, son taramanın anı ve uyuşmazlık
    // sayısı (sitedeki değerin son gönderilenden farklı bulunduğu, izi olmayan birim).
    son_stok_zamani: zaman(),
    son_fiyat_zamani: zaman(),
    son_stok_taramasi_zamani: zaman(),
    son_stok_taramasi_uyusmazlik: integer(),
    // Siparişlerin çekilmesi (kart 0389): son başarılı çekmenin penceresinin sonu (bir sonraki çekme oradan, örtüşerek
    // başlar).
    son_siparis_cekme_zamani: zaman(),
  },
  (tablo) => [
    check("trendyol_baglanti_durumu_tek", sql`${tablo.tek}`),
    check(
      "trendyol_baglanti_durumu_hata_turu",
      sql`${tablo.son_hata_turu} is null or ${tablo.son_hata_turu} in ('ulasilamadi', 'yetki', 'sinir', 'istek', 'sunucu', 'yanit')`,
    ),
  ],
);

// --- Trendyol'un verisi (kart 0386, karar 0231) ---
// Trendyol'dan arka plan işleriyle alınır, sitede saklanır; panel Trendyol'a istek göndermez. Trendyol'da kalkan kayıt
// silinmez, kalkma_zamani alır: eşleştirmesi korunur ve ekranda uyarı olur. Trendyol'un kimlikleri tam sayıdır.
// Değişiklik kaydına girmez: mağazanın verisi değildir.
//
// Aranan alanlar:
// - trendyol_kategoriler.arama_anahtari, trendyol_markalar.arama_anahtari: panelde aramalı seçim (uygulamada
//   aramaAnahtari ile yazılır; tam tarama, satır sayısı sınırlıdır: kategoriler binlerle, markalar yüz binlerle).
// - trendyol_kategoriler.ust_kimligi: alt kategoriler (yol kurulurken bellekte; indeks yok).

export const trendyolKategorileri = pgTable("trendyol_kategoriler", {
  kimlik: integer().primaryKey(),
  // Değişiklik kaydında kategorinin özellik eşleştirmesinin kimliği (kayıt uuid ister).
  kayit_kimligi: uuid().notNull().defaultRandom().unique(),
  ad: text().notNull(),
  ust_kimligi: integer(),
  // Ürün yalnız en alt kategoriye bağlanır (Trendyol'un kuralı).
  yaprak: boolean().notNull(),
  // Kökten kendisine adlar, " › " ile (ekranda ve aramada).
  yol: text().notNull(),
  arama_anahtari: text().notNull(),
  kalkma_zamani: zaman(),
  // Özellikler ve değerleri en son ne zaman alındı; boşsa henüz alınmadı (eşleştirilen kategoriler için alınır).
  ozellik_alinma_zamani: zaman(),
  guncellenme_zamani: zaman().notNull().defaultNow(),
});

export const trendyolOzellikleri = pgTable(
  "trendyol_ozellikleri",
  {
    kategori: integer()
      .notNull()
      .references(() => trendyolKategorileri.kimlik, { onDelete: "restrict" }),
    ozellik: integer().notNull(),
    ad: text().notNull(),
    zorunlu: boolean().notNull(),
    // Varyant özelliği (renk, beden): ürünün seçeneğiyle eşleşir.
    varyant: boolean().notNull(),
    // Trendyol listesinde olmayan değer kendi adıyla gidebilir mi (allowCustom).
    ozel_deger: boolean().notNull(),
    coklu: boolean().notNull(),
    sira: integer().notNull(),
    kalkma_zamani: zaman(),
  },
  (tablo) => [primaryKey({ columns: [tablo.kategori, tablo.ozellik] })],
);

export const trendyolOzellikDegerleri = pgTable(
  "trendyol_ozellik_degerleri",
  {
    kategori: integer().notNull(),
    ozellik: integer().notNull(),
    deger: integer().notNull(),
    ad: text().notNull(),
    arama_anahtari: text().notNull(),
    kalkma_zamani: zaman(),
  },
  (tablo) => [
    primaryKey({ columns: [tablo.kategori, tablo.ozellik, tablo.deger] }),
    foreignKey({
      name: "trendyol_ozellik_degerleri_ozellik",
      columns: [tablo.kategori, tablo.ozellik],
      foreignColumns: [trendyolOzellikleri.kategori, trendyolOzellikleri.ozellik],
    }).onDelete("restrict"),
    // Aynı adlı değer kendiliğinden eşleşir (ad anahtarıyla).
    index("trendyol_ozellik_degerleri_ad").on(
      tablo.kategori,
      tablo.ozellik,
      adAnahtariSql(tablo.ad),
    ),
  ],
);

export const trendyolMarkalari = pgTable("trendyol_markalar", {
  kimlik: integer().primaryKey(),
  ad: text().notNull(),
  arama_anahtari: text().notNull(),
  kalkma_zamani: zaman(),
  guncellenme_zamani: zaman().notNull().defaultNow(),
});

// --- Eşleştirme (kart 0386, karar 0228, 0231): mağaza sahibinin verisi, değişiklik kaydına girer. ---

// Mağaza kategorisi → en alt Trendyol kategorisi.
export const trendyolKategoriEslesmeleri = pgTable("trendyol_kategori_eslesmeleri", {
  kategori_kimligi: uuid()
    .primaryKey()
    .references(() => kategoriler.kimlik, { onDelete: "restrict" }),
  trendyol_kategori: integer()
    .notNull()
    .references(() => trendyolKategorileri.kimlik, { onDelete: "restrict" }),
  guncellenme_zamani: zaman().notNull().defaultNow(),
});

// Ürüne özel Trendyol kategorisi (karar 0228): mağaza kategorisinin eşleşmesinden önce gelir. Ürün ekranındaki seçim
// kart 0387'nin Trendyol bölümüyle gelir.
export const trendyolUrunKategorileri = pgTable("trendyol_urun_kategorileri", {
  urun_kimligi: uuid()
    .primaryKey()
    .references(() => urunler.kimlik, { onDelete: "restrict" }),
  trendyol_kategori: integer()
    .notNull()
    .references(() => trendyolKategorileri.kimlik, { onDelete: "restrict" }),
  guncellenme_zamani: zaman().notNull().defaultNow(),
});

// Trendyol kategorisinin özelliği → mağazadaki karşılığı. Eşleştirme Trendyol kategorisi başınadır: aynı Trendyol
// kategorisine bağlanan mağaza kategorileri aynı eşleştirmeyi kullanır.
// - secenek: ürünün seçeneği (adıyla; varyant özelliği için).
// - ozellik: mağazanın özelliği (ürünün o özellikteki değeri).
// - sabit: her ürüne aynı değer: Trendyol'un değeri ya da (özel değere izin varsa) kendi metni.
export const trendyolOzellikEslesmeleri = pgTable(
  "trendyol_ozellik_eslesmeleri",
  {
    kategori: integer().notNull(),
    ozellik: integer().notNull(),
    kaynak: text().notNull(),
    secenek_adi: text(),
    ozellik_kimligi: uuid().references(() => ozellikler.kimlik, { onDelete: "restrict" }),
    sabit_deger: integer(),
    sabit_metin: text(),
    guncellenme_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    primaryKey({ columns: [tablo.kategori, tablo.ozellik] }),
    foreignKey({
      name: "trendyol_ozellik_eslesmeleri_ozellik",
      columns: [tablo.kategori, tablo.ozellik],
      foreignColumns: [trendyolOzellikleri.kategori, trendyolOzellikleri.ozellik],
    }).onDelete("restrict"),
    // Kayıtla aynı olduğunu servis testi denetler (trendyolOzellikKaynaklari).
    check(
      "trendyol_ozellik_eslesmeleri_kaynak",
      sql`(${tablo.kaynak} = 'secenek' and ${tablo.secenek_adi} is not null and ${tablo.ozellik_kimligi} is null and ${tablo.sabit_deger} is null and ${tablo.sabit_metin} is null)
        or (${tablo.kaynak} = 'ozellik' and ${tablo.ozellik_kimligi} is not null and ${tablo.secenek_adi} is null and ${tablo.sabit_deger} is null and ${tablo.sabit_metin} is null)
        or (${tablo.kaynak} = 'sabit' and ${tablo.secenek_adi} is null and ${tablo.ozellik_kimligi} is null and ((${tablo.sabit_deger} is null) <> (${tablo.sabit_metin} is null)))`,
    ),
  ],
);

// Mağazadaki değer (seçenek değeri ya da özellik değeri, adıyla) → Trendyol'un değeri. Yalnız adı Trendyol'un
// listesindekiyle aynı olmayan değerler için yazılır; aynı adlı değer kendiliğinden eşleşir.
export const trendyolDegerEslesmeleri = pgTable(
  "trendyol_deger_eslesmeleri",
  {
    kategori: integer().notNull(),
    ozellik: integer().notNull(),
    magaza_degeri: text().notNull(),
    trendyol_deger: integer().notNull(),
    guncellenme_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    uniqueIndex("trendyol_deger_eslesmeleri_deger").on(
      tablo.kategori,
      tablo.ozellik,
      adAnahtariSql(tablo.magaza_degeri),
    ),
    foreignKey({
      name: "trendyol_deger_eslesmeleri_ozellik",
      columns: [tablo.kategori, tablo.ozellik],
      foreignColumns: [trendyolOzellikleri.kategori, trendyolOzellikleri.ozellik],
    }).onDelete("restrict"),
  ],
);

// Mağazanın markası → Trendyol'un markası.
export const trendyolMarkaEslesmeleri = pgTable("trendyol_marka_eslesmeleri", {
  marka_kimligi: uuid()
    .primaryKey()
    .references(() => markalar.kimlik, { onDelete: "restrict" }),
  trendyol_marka: integer()
    .notNull()
    .references(() => trendyolMarkalari.kimlik, { onDelete: "restrict" }),
  guncellenme_zamani: zaman().notNull().defaultNow(),
});

// --- Ürünlerin Trendyol'daki durumu (kart 0387, karar 0232) ---
// Gönderilmiş ya da gönderilmesi istenmiş her ürünün bir satırı vardır; satırı olmayan ürün "gönderilmedi"dir.
// Trendyol'da ürün birimin barkoduyla tanınır: her birim bir kalemdir, ürünün ana kodu (productMainId) ürünün
// kimliğidir. Durumu yalnız eklentinin ürün servisi (urunler.ts) yazar, değişiklik kaydı ile.
// - durum: trendyolUrunDurumlari (kayıt; denetim aynıdır, servis testi denetler).
// - islem: bekleyen istek (trendyolUrunIslemleri): gönderim işi alır, Trendyol'a gönderince toplu isteğe bağlar.
// - nedenler: ret ya da eşitleme hatasının Trendyol'un yazdığı metinleri, sırasıyla.
// - kalemler: son gönderilen birimler ve barkodları ([{birim, barkod}]): sonuç ve onay barkoddan ürüne bulunur.
// - icerik_ozeti: son gönderilen içeriğin özeti; aynı içerik yeniden gönderilmez.
// - olusturuldu: Trendyol ürünü aldı (oluşturma başarılı): sonraki gönderim güncellemedir.
// - icerik_kimligi: onaylı ürünün Trendyol içerik kimliği (contentId), içerik güncellemesi onunla gider.
// - adres: onaylı ürünün Trendyol'daki sayfası (productUrl).
//
// Aranan alanlar: durum (ürünler listesinin süzgeci, panel), toplu_istek (sonucu beklenenler), islem (bekleyenler).
// Satır sayısı ürün sayısıyla sınırlıdır; durum ve islem için indeks.
export const trendyolUrunleri = pgTable(
  "trendyol_urunleri",
  {
    urun_kimligi: uuid()
      .primaryKey()
      .references(() => urunler.kimlik, { onDelete: "restrict" }),
    durum: text().notNull(),
    islem: text(),
    // Bekleyen işlemin istendiği an (sırayla gönderilir).
    istek_zamani: zaman(),
    toplu_istek: text(),
    toplu_istek_zamani: zaman(),
    nedenler: text().array().notNull().default(sql`'{}'::text[]`),
    kalemler: text().notNull().default("[]"),
    icerik_ozeti: text(),
    olusturuldu: boolean().notNull().default(false),
    icerik_kimligi: integer(),
    adres: text(),
    son_esitleme_zamani: zaman(),
    durum_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    check(
      "trendyol_urunleri_durum",
      sql`${tablo.durum} in ('gonderiliyor', 'onay-bekliyor', 'satista', 'reddedildi', 'esitleme-hatasi', 'satistan-kaldirildi')`,
    ),
    check(
      "trendyol_urunleri_islem",
      sql`${tablo.islem} is null or ${tablo.islem} in ('gonder', 'kaldir')`,
    ),
    index("trendyol_urunleri_durum_dizini").on(tablo.durum),
    index("trendyol_urunleri_islem_dizini")
      .on(tablo.istek_zamani)
      .where(sql`${tablo.islem} is not null`),
    index("trendyol_urunleri_toplu_istek")
      .on(tablo.toplu_istek)
      .where(sql`${tablo.toplu_istek} is not null`),
  ],
);

// Ürün değişikliğinin izi (kart 0387): çekirdeğin ürün kancası (cekirdek/eklentiler/urun-kancalari.ts) değişen ürünü
// değişiklikle aynı işlemde yazar; eşitleme işi okur ve siler. Aynı ürün bir kez durur (son an kazanır).
export const trendyolUrunDegisiklikleri = pgTable("trendyol_urun_degisiklikleri", {
  urun_kimligi: uuid().primaryKey(),
  zaman: zaman().notNull().defaultNow(),
});

// --- Stok ve fiyat eşitlemesi (kart 0388, karar 0233) ---
// Stok ve fiyat değişikliğinin izi: çekirdeğin stok ve fiyat kancaları (cekirdek/eklentiler/stok-kancalari.ts,
// fiyat-kancalari.ts) değişen birimi değişiklikle aynı işlemde yazar; yalnız Trendyol'un aldığı ürünün birimi. Değeri
// iş okur. Satırlar yalnız eklenir (tekil anahtar yok): aynı birimi aynı anda değiştiren iki işlem birbirini iz satırı
// için beklemez (sipariş ile panel kilitlenmesin, bağımsız kontrolün bulgusu). Eşitleme okuduğu satırları kimliğiyle
// siler. tur: trendyolStokFiyatTurleri (stok, fiyat): ekranın "bekleyen değişiklik" sayıları (birim başına).
export const trendyolStokFiyatDegisiklikleri = pgTable(
  "trendyol_stok_fiyat_degisiklikleri",
  {
    kimlik: uuid().primaryKey().defaultRandom(),
    birim_kimligi: uuid().notNull(),
    tur: text().notNull(),
    zaman: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    check("trendyol_stok_fiyat_degisiklikleri_tur", sql`${tablo.tur} in ('stok', 'fiyat')`),
  ],
);

// Trendyol'a son gönderilen stok ve fiyat (barkod başına). Aynı değer yeniden gönderilmez; tarama sitedeki değerle
// karşılaştırır (uyuşmazlık). Fiyatlar kuruş, vergi dahil ve fiyat farkı eklenmiş (Trendyol'a giden tutar × 100);
// fiyatı gidemeyen birimde boş. toplu_istek: sonucu beklenen isteğin numarası; nedenler: Trendyol'un kalem hatası.
// Aranan alanlar: urun_kimligi (ürünün Trendyol stoğu), toplu_istek (sonucu beklenenler), kontrol_zamani (tarama sırası).
export const trendyolStokFiyatlari = pgTable(
  "trendyol_stok_fiyatlari",
  {
    barkod: text().primaryKey(),
    urun_kimligi: uuid().notNull(),
    birim_kimligi: uuid().notNull(),
    miktar: integer().notNull(),
    liste_fiyati: integer(),
    satis_fiyati: integer(),
    gonderilme_zamani: zaman().notNull().defaultNow(),
    toplu_istek: text(),
    toplu_istek_zamani: zaman(),
    nedenler: text().array().notNull().default(sql`'{}'::text[]`),
    kontrol_zamani: zaman(),
  },
  (tablo) => [
    index("trendyol_stok_fiyatlari_urun").on(tablo.urun_kimligi),
    index("trendyol_stok_fiyatlari_toplu_istek")
      .on(tablo.toplu_istek)
      .where(sql`${tablo.toplu_istek} is not null`),
  ],
);

// Gönderilen stok ve fiyat isteklerinin gövdesinin özeti (Trendyol aynı isteği 15 dakika içinde tekrar kabul etmez,
// belge). İstek gönderilmeden önce yazılır: zaman aşımına uğrayıp Trendyol'a ulaşmış istek de sayılır (ağa hiç çıkmayan
// istekte önceki hâline döner). is_kimligi: gönderen iş (aynı işin yeniden denemesi bu kayıtla ertelenmez, hata verir:
// kuyruk yeniden dener, deneme hakkı sayılır). kabul: Trendyol isteği aldı (numara verdi); yalnız alınmış gövdenin reddi
// "tekrar" sayılır. Bir günden eski satırlar taramada silinir.
export const trendyolStokIstekleri = pgTable("trendyol_stok_istekleri", {
  ozet: text().primaryKey(),
  zaman: zaman().notNull().defaultNow(),
  is_kimligi: text(),
  kabul: boolean().notNull().default(false),
});

// --- Siparişler (kart 0389, karar 0234) ---
// Trendyol'un her sipariş paketinin bir satırı vardır: siparişin kendisi çekirdeğin siparişidir (kaynak "trendyol",
// kanal numarası paketin numarası); bu satır Trendyol'un numaralarını ve durumunu tutar. Kişisel veri yoktur (ad, adres,
// e-posta, kimlik numarası siparişin teslimatında ya da hiç saklanmaz).
// - paket_kimligi: Trendyol'un paket numarası (shipmentPackageId), tekil.
// - trendyol_numarasi: Trendyol'un sipariş numarası (orderNumber); bir sipariş birden çok pakete bölünebilir.
// - durum: Trendyol'daki son durum (Trendyol'un yazdığı gibi: Created, Picking, Cancelled...).
// - siparis_kimligi: kurulan sipariş; kurulamadıysa (eşleşmeyen barkod, para birimi, beklenmeyen hata) boş ve hata
//   yazılır. Kurulamayan paket her çekmede yeniden denenir: çekmenin penceresi en eski kurulamayan paketin anından
//   başlar (en çok siparisGeriGun geriye).
// - paket_zamani: paketin Trendyol'daki son değişme anı (yoksa sipariş anı), pencerenin hesabı için.
// Aranan alanlar: siparis_kimligi (ayrıntının kartı; tekil indeks), hata (Durum sekmesinin sayısı; satır az).
export const trendyolSiparisleri = pgTable(
  "trendyol_siparisleri",
  {
    paket_kimligi: text().primaryKey(),
    trendyol_numarasi: text().notNull(),
    durum: text().notNull(),
    paket_zamani: zaman().notNull(),
    siparis_kimligi: uuid().references(() => siparisler.kimlik, { onDelete: "restrict" }),
    // trendyolSiparisHatalari (kayıt).
    hata: text(),
    hata_ayrintisi: text(),
    ilk_gorulme_zamani: zaman().notNull().defaultNow(),
    guncellenme_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [
    uniqueIndex("trendyol_siparisleri_siparis").on(tablo.siparis_kimligi),
    check(
      "trendyol_siparisleri_hata",
      sql`${tablo.hata} is null or ${tablo.hata} in ('barkod-yok', 'para-birimi', 'kalem-yok', 'kurulamadi')`,
    ),
    check(
      "trendyol_siparisleri_kurulum",
      sql`(${tablo.siparis_kimligi} is null) or (${tablo.hata} is null)`,
    ),
  ],
);

// --- Siparişin işlenmesi (kart 0390, karar 0235) ---
// Paketin Trendyol satırları: tedarik edilemedi bildirimi satırın kimliğiyle ve adediyle gider, iade satırın
// kimliğiyle siparişin kalemine bağlanır. Paket kurulunca yazılır (siparisler.ts). sira: çekirdeğin sipariş kaleminin
// sırası. Aranan alan: paket_kimligi (birincil anahtarın başı).
export const trendyolSiparisSatirlari = pgTable(
  "trendyol_siparis_satirlari",
  {
    paket_kimligi: text().notNull(),
    satir_kimligi: text().notNull(),
    sira: integer().notNull(),
    adet: integer().notNull(),
  },
  (tablo) => [primaryKey({ columns: [tablo.paket_kimligi, tablo.satir_kimligi] })],
);

// Trendyol'a gidecek sipariş bildirimleri (tekrarsız): paket ve tür başına bir satır. Panelin işi siparişi kendi
// tarafında hemen değiştirir, bildirimi bu satıra yazar ve işi kuyruğa koyar; iş Trendyol'a gönderir. Trendyol'a
// ulaşılamazsa satır bekler, kuyruk yeniden dener, hakkı bitince hatalı işlere düşer; zamanlı tarama bekleyenleri bulur.
// - tur: trendyolSiparisBildirimTurleri (hazirla, fatura, faturalandi, tedarik-edilemedi; denetim kayıtla aynı, test).
// - durum: trendyolSiparisBildirimDurumlari: bekliyor, gonderiliyor (fatura bağlantısı yoldayken), gonderildi, hata
//   (Trendyol isteği reddetti; nedeni Trendyol'un metniyle).
// - surum: bildirim yeniden istenince artar (fatura yeniden yazıldı); iş satırı yalnız okuduğu sürümdeyse bitirir.
// Aranan alan: durum (bekleyenler, kısmi indeks).
export const trendyolSiparisBildirimleri = pgTable(
  "trendyol_siparis_bildirimleri",
  {
    paket_kimligi: text().notNull(),
    tur: text().notNull(),
    durum: text().notNull().default("bekliyor"),
    hata: text(),
    istek_zamani: zaman().notNull().defaultNow(),
    surum: integer().notNull().default(1),
    gonderilme_zamani: zaman(),
  },
  (tablo) => [
    primaryKey({ columns: [tablo.paket_kimligi, tablo.tur] }),
    check(
      "trendyol_siparis_bildirimleri_tur",
      sql`${tablo.tur} in ('hazirla', 'fatura', 'faturalandi', 'tedarik-edilemedi')`,
    ),
    check(
      "trendyol_siparis_bildirimleri_durum",
      sql`${tablo.durum} in ('bekliyor', 'gonderiliyor', 'gonderildi', 'hata')`,
    ),
    index("trendyol_siparis_bildirimleri_bekleyen")
      .on(tablo.istek_zamani)
      .where(sql`${tablo.durum} = 'bekliyor'`),
  ],
);

// Faturanın Trendyol'a giden bağlantısı (kullanıcı kararı, karar 0235): tahmin edilemez belirteçli herkese açık adres,
// siparişin bugünkü faturasının dosyasını verir. Trendyol bağlantıyı 10 yıl açık ister; bağlantı gönderildikten sonra
// fatura değiştirilemez ve kaldırılamaz (fatura kancası reddeder), eklenti kapansa da bağlantı açık kalır. Kişisel veri
// temizliği faturanın dosyasını siparişten ayırınca bağlantı bulunamadı verir. Aranan alan: belirtec (birincil anahtar).
export const trendyolFaturaBaglantilari = pgTable("trendyol_fatura_baglantilari", {
  belirtec: text().primaryKey(),
  siparis_kimligi: uuid()
    .notNull()
    .unique()
    .references(() => siparisler.kimlik, { onDelete: "restrict" }),
  olusturma_zamani: zaman().notNull().defaultNow(),
});

// Trendyol'daki iadeler (kart 0390): iade satır kalemi başına bir satır (Trendyol'un kalemi bir adettir, varsayım,
// karar 0235). Panelde görünür; kalem kabul edilince (Accepted) çekirdekte siparişin iadesi bir kez yapılır (iade_zamani,
// aynı işlemde). Aranan alanlar: paket_kimligi (sipariş ayrıntısının kartı), iade_zamani boş ve kabul edilmiş kalemler
// (çekmede).
export const trendyolIadeleri = pgTable(
  "trendyol_iadeleri",
  {
    kalem_kimligi: text().primaryKey(),
    iade_kimligi: text().notNull(),
    paket_kimligi: text().notNull(),
    satir_kimligi: text().notNull(),
    durum: text().notNull(),
    iade_zamani: zaman(),
    ilk_gorulme_zamani: zaman().notNull().defaultNow(),
    guncellenme_zamani: zaman().notNull().defaultNow(),
  },
  (tablo) => [index("trendyol_iadeleri_paket").on(tablo.paket_kimligi)],
);
