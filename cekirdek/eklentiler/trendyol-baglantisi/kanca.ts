// Ürün kancasının Trendyol işi (kart 0387, karar 0232): değişen ürünün izini bırakır ve eşitleme işini kuyruğa koyar.
// Yalnız Trendyol'u kullanan sitede (en az bir kategori eşleştirmesi var: eşleşmesiz hiçbir ürün gönderilemez); öteki
// sitelerde tek sorgudur. Panel ve vitrin de bu dosyaya ulaşır (ürün servisi): trendyol.ts, servis.ts ve isler.ts'i
// içe aktarmaz (testler/vitrin-trendyolu-beklemez.test.ts).
import { sql } from "drizzle-orm";
import type { VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt } from "../../veritabani/kimlik.ts";
import { esitlemeyiIste } from "./ilanlar.ts";
import { trendyolKategoriEslesmeleri, trendyolUrunDegisiklikleri } from "./model.ts";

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
