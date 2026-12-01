// Ürün kancaları (kart 0387, karar 0232): eklentilerin ürün değişikliğine bağlandığı tek nokta (kullanıcı onayı). Ürün
// servisi bir ürünü ekleyince, değiştirince, silince ve galerisini ya da seçeneklerini değiştirince, değişikliği yapan
// işlemin içinde buradaki kancaları çağırır. Kanca site bilgisi almaz ve uzun iş yapmaz: iz bırakıp işi kuyruğa koyar,
// eklentinin açık olup olmadığına iş çalışırken bakılır (eklentiAcikMi). Geri alınan işlem iz ve iş bırakmaz.
//
// Fiyat ve stok değişikliği bu kancaya girmez (stok-kancalari.ts, kart 0388). Yeni eklenti kancasını bu listeye
// ekler; ürün servisi değişmez.
import type { VeritabaniIslemi } from "../veritabani/baglanti.ts";
import { trendyolUrunDegisti } from "./trendyol-baglantisi/kanca.ts";

type UrunDegistiKancasi = (islem: VeritabaniIslemi, urunler: readonly string[]) => Promise<void>;

const urunDegistiKancalari: readonly UrunDegistiKancasi[] = [trendyolUrunDegisti];

export const urunDegisti = async (
  islem: VeritabaniIslemi,
  urunler: readonly string[],
): Promise<void> => {
  if (urunler.length === 0) return;
  for (const kanca of urunDegistiKancalari) await kanca(islem, urunler);
};
