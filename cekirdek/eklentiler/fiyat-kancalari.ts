// Fiyat kancaları (kart 0388, karar 0233): eklentilerin fiyat değişikliğine bağlandığı tek nokta (kullanıcı onayı).
// Fiyat servisi bir birimin fiyatını yazınca (panel, toplu düzenleme, Excel, fiyat girişinin çevrilmesi), değişikliği
// yapan işlemin içinde buradaki kancaları çağırır. Kanca site bilgisi almaz ve uzun iş yapmaz: iz bırakıp işi kuyruğa
// koyar, eklentinin açık olup olmadığına iş çalışırken bakılır (eklentiAcikMi). Geri alınan işlem iz ve iş bırakmaz.
//
// Zamanlı indirimin başlaması ve bitmesi hiçbir yazımla bildirilmez: onu eklentinin zamanlı taraması bulur. Yeni
// eklenti kancasını bu listeye ekler; fiyat servisi değişmez.
import type { VeritabaniIslemi } from "../veritabani/baglanti.ts";
import { trendyolFiyatDegisti } from "./trendyol-baglantisi/kanca.ts";

type FiyatDegistiKancasi = (islem: VeritabaniIslemi, birimler: readonly string[]) => Promise<void>;

const fiyatDegistiKancalari: readonly FiyatDegistiKancasi[] = [trendyolFiyatDegisti];

export const fiyatDegisti = async (
  islem: VeritabaniIslemi,
  birimler: readonly string[],
): Promise<void> => {
  if (birimler.length === 0) return;
  for (const kanca of fiyatDegistiKancalari) await kanca(islem, birimler);
};
