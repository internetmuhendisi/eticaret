// Ürün, stok ve fiyat kancalarının Trendyol işi (kart 0387, 0388; karar 0232, 0233). Ürün kancası değişen ürünün izini
// bırakır ve eşitleme işini kuyruğa koyar: yalnız Trendyol'u kullanan sitede (en az bir kategori eşleştirmesi var:
// eşleşmesiz hiçbir ürün gönderilemez); öteki sitelerde tek sorgudur. Panel, vitrin ve stok servisi de bu dosyaya ulaşır:
// trendyol.ts, servis.ts ve isler.ts'i içe aktarmaz (testler/vitrin-trendyolu-beklemez.test.ts).
import { randomBytes } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { TrendyolStokFiyatTuru } from "../../kayitlar/eklentiler.ts";
import { urunBirimleri } from "../../moduller/urun/model.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt } from "../../veritabani/kimlik.ts";
import type { FaturaDegisikligi } from "../fatura-kancalari.ts";
import { esitlemeyiIste, siparisBildiriminiIste, stokFiyatEsitlemesiniIste } from "./ilanlar.ts";
import {
  trendyolFaturaBaglantilari,
  trendyolKategoriEslesmeleri,
  trendyolSiparisBildirimleri,
  trendyolStokFiyatDegisiklikleri,
  trendyolUrunDegisiklikleri,
  trendyolUrunleri,
} from "./model.ts";

// İş 30 saniyelik pencere anahtarıyla (tekil) değişikliği yapan işlemin içinde konur. Anahtar başka işlemi bekletmez,
// çünkü kanca yalnız ortak ürün kilidi (urun/kilit.ts) tutulurken çağrılır: aynı anahtarı koyan iki açık işlem olamaz
// (kart 0393, sırayı kuran testi testler/urunler.test.ts). Kancayı ürün kilidi olmadan çağıracak yol 0388'in yolunu
// (iz yalnız eklenir, iş tekil anahtarsız) almalıdır.
export const trendyolUrunDegisti = async (
  islem: VeritabaniIslemi,
  urunler: readonly string[],
): Promise<void> => {
  const [kullaniliyor] = await islem
    .select({ var: sql<number>`1` })
    .from(trendyolKategoriEslesmeleri)
    .limit(1);
  if (kullaniliyor === undefined) return;
  await islem
    .insert(trendyolUrunDegisiklikleri)
    .values([...new Set(urunler.map(kimligiDuzelt))].map((urun_kimligi) => ({ urun_kimligi })))
    .onConflictDoUpdate({
      target: trendyolUrunDegisiklikleri.urun_kimligi,
      set: { zaman: sql`now()` },
    });
  await esitlemeyiIste(islem, "degisiklik");
};

// Stok ve fiyat kancalarının Trendyol işi (kart 0388, karar 0233): yalnız Trendyol'un aldığı ürünün birimi iz bırakır
// (tek sorgu; Trendyol'u kullanmayan sitede satır dönmez), iz bırakan değişiklik eşitlemeyi kısa gecikmeyle kuyruğa koyar.
// Değer işte okunur: art arda gelen değişiklikler tek istekte gider, son değer kazanır. İz satırı yalnız eklenir ve iş
// tekil anahtarsız konur: kanca hiçbir satırda başka işlemi beklemez (ilanlar.ts).
const stokFiyatIziBirak = async (
  islem: VeritabaniIslemi,
  birimler: readonly string[],
  tur: TrendyolStokFiyatTuru,
): Promise<void> => {
  const liste = [...new Set(birimler.map(kimligiDuzelt))];
  const yazilan = await islem.execute(sql`
    insert into ${trendyolStokFiyatDegisiklikleri} (birim_kimligi, tur)
    select b.kimlik, ${tur} from ${urunBirimleri} b
    join ${trendyolUrunleri} t on t.urun_kimligi = b.urun_kimligi and t.olusturuldu
    where b.kimlik in (${sql.join(
      liste.map((b) => sql`${b}::uuid`),
      sql`, `,
    )})
    returning 1`);
  if (yazilan.rows.length === 0) return;
  await stokFiyatEsitlemesiniIste(islem);
};

export const trendyolStokDegisti = (
  islem: VeritabaniIslemi,
  birimler: readonly string[],
): Promise<void> => stokFiyatIziBirak(islem, birimler, "stok");

export const trendyolFiyatDegisti = (
  islem: VeritabaniIslemi,
  birimler: readonly string[],
): Promise<void> => stokFiyatIziBirak(islem, birimler, "fiyat");

const faturaKilitliDurumlar: readonly string[] = ["gonderiliyor", "gonderildi"];

// Siparişin faturası Trendyol'a gitti mi (ya da yolda mı): panel düzenleme düğmelerini göstermez (fatura bağlantı
// noktası, cekirdek/eklentiler/fatura-kancalari.ts).
export const trendyolFaturasiKilitli = async (
  vt: Veritabani | VeritabaniIslemi,
  siparis: { kaynak: string; kanalNumarasi: string | null },
): Promise<boolean> => {
  if (siparis.kaynak !== "trendyol" || siparis.kanalNumarasi === null) return false;
  const [satir] = await vt
    .select({ durum: trendyolSiparisBildirimleri.durum })
    .from(trendyolSiparisBildirimleri)
    .where(
      and(
        eq(trendyolSiparisBildirimleri.paket_kimligi, siparis.kanalNumarasi),
        eq(trendyolSiparisBildirimleri.tur, "fatura"),
        inArray(trendyolSiparisBildirimleri.durum, [...faturaKilitliDurumlar]),
      ),
    );
  return satir !== undefined;
};

// Fatura kancası (kart 0390, karar 0235): Trendyol siparişinin faturası (PDF'iyle) yazılınca bağlantısı ve "faturalandı"
// durumu Trendyol'a bildirilir; bildirim satırı ve iş faturayla aynı işlemde yazılır. Trendyol'a gönderilmiş bağlantı
// geri alınamaz (belgede silme ucu yok, bağlantı 10 yıl açık kalmalı): o siparişin faturasının değişmesi ve kaldırılması
// reddedilir. PDF'siz fatura ya da gönderilmeden kaldırılan fatura bekleyen bildirimi siler.
export const trendyolFaturaDegisti = async (
  islem: VeritabaniIslemi,
  degisiklik: FaturaDegisikligi,
): Promise<void> => {
  if (degisiklik.kaynak !== "trendyol" || degisiklik.kanalNumarasi === null) return;
  const paket = degisiklik.kanalNumarasi;
  const [bildirim] = await islem
    .select({ durum: trendyolSiparisBildirimleri.durum })
    .from(trendyolSiparisBildirimleri)
    .where(
      and(
        eq(trendyolSiparisBildirimleri.paket_kimligi, paket),
        eq(trendyolSiparisBildirimleri.tur, "fatura"),
      ),
    )
    .for("update");
  // Bağlantı yoldayken (iş satırı "gonderiliyor" yaptı) ya da gittikten sonra fatura değişmez.
  if (bildirim !== undefined && faturaKilitliDurumlar.includes(bildirim.durum)) {
    throw new BilinenHata("is-kurali", [{ alan: "fatura", kod: "fatura-kanala-gonderildi" }]);
  }
  if (degisiklik.fatura === null || degisiklik.fatura.dosya === null) {
    await islem
      .delete(trendyolSiparisBildirimleri)
      .where(
        and(
          eq(trendyolSiparisBildirimleri.paket_kimligi, paket),
          eq(trendyolSiparisBildirimleri.tur, "fatura"),
          eq(trendyolSiparisBildirimleri.durum, "bekliyor"),
        ),
      );
    return;
  }
  await islem
    .insert(trendyolFaturaBaglantilari)
    .values({
      belirtec: randomBytes(32).toString("base64url"),
      siparis_kimligi: degisiklik.siparis,
    })
    .onConflictDoNothing({ target: trendyolFaturaBaglantilari.siparis_kimligi });
  await islem
    .insert(trendyolSiparisBildirimleri)
    .values({ paket_kimligi: paket, tur: "fatura" })
    .onConflictDoUpdate({
      target: [trendyolSiparisBildirimleri.paket_kimligi, trendyolSiparisBildirimleri.tur],
      set: {
        durum: "bekliyor",
        hata: null,
        istek_zamani: sql`now()`,
        surum: sql`${trendyolSiparisBildirimleri.surum} + 1`,
      },
    });
  await siparisBildiriminiIste(islem);
};
