// Ürün, stok ve fiyat kancalarının Trendyol işi (kart 0387, 0388; karar 0232, 0233). Ürün kancası değişen ürünün izini
// bırakır ve eşitleme işini kuyruğa koyar: yalnız Trendyol'u kullanan sitede (en az bir kategori eşleştirmesi var:
// eşleşmesiz hiçbir ürün gönderilemez); öteki sitelerde tek sorgudur. Panel, vitrin ve stok servisi de bu dosyaya ulaşır:
// trendyol.ts, servis.ts ve isler.ts'i içe aktarmaz (testler/vitrin-trendyolu-beklemez.test.ts).
import { sql } from "drizzle-orm";
import type { TrendyolStokFiyatTuru } from "../../kayitlar/eklentiler.ts";
import { urunBirimleri } from "../../moduller/urun/model.ts";
import type { VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt } from "../../veritabani/kimlik.ts";
import { esitlemeyiIste, stokFiyatEsitlemesiniIste } from "./ilanlar.ts";
import {
  trendyolKategoriEslesmeleri,
  trendyolStokFiyatDegisiklikleri,
  trendyolUrunDegisiklikleri,
  trendyolUrunleri,
} from "./model.ts";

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
