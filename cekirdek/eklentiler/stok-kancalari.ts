// Stok kancaları (kart 0144, 0388, karar 0117): eklentilerin stok değişikliğine bağlandığı tek nokta. Stok servisi
// stoğu değiştiren işlemin içinde buradaki kancaları çağırır. Kanca site bilgisi almaz ve uzun iş yapmaz: işi kuyruğa
// koyar, eklentinin açık olup olmadığına iş çalışırken bakılır (eklentiAcikMi). Geri alınan işlem iş bırakmaz.
//
// - stokGeldi: bir birimin stoğu sıfırdan (ya da altından) yukarı çıktı (stoğa gelince haber ver).
// - stokDegisti (kart 0388): birimin satılabilir stoğu değişmiş olabilir: düşürme (sipariş), artırma (iptal, iade),
//   elle ya da araçla düzeltme, ödemedeki ayırma ve ayırmanın bırakılması. Değeri kanca değil iş okur (son değer
//   kazanır). Süresi dolan ayırma hiçbir yazımla bildirilmez: onu eklentinin zamanlı taraması bulur.
//
// Yeni eklenti kancasını bu listelere ekler; stok servisi değişmez.
import type { VeritabaniIslemi } from "../veritabani/baglanti.ts";
import { stokGelinceIsKoy } from "./stoga-gelince-haber-ver/isler.ts";
import { trendyolStokDegisti } from "./trendyol-baglantisi/kanca.ts";

type StokKancasi = (islem: VeritabaniIslemi, birimler: readonly string[]) => Promise<void>;

const stokGeldiKancalari: readonly StokKancasi[] = [stokGelinceIsKoy];
const stokDegistiKancalari: readonly StokKancasi[] = [trendyolStokDegisti];

export const stokGeldi = async (
  islem: VeritabaniIslemi,
  birimler: readonly string[],
): Promise<void> => {
  if (birimler.length === 0) return;
  for (const kanca of stokGeldiKancalari) await kanca(islem, birimler);
};

export const stokDegisti = async (
  islem: VeritabaniIslemi,
  birimler: readonly string[],
): Promise<void> => {
  if (birimler.length === 0) return;
  for (const kanca of stokDegistiKancalari) await kanca(islem, birimler);
};
