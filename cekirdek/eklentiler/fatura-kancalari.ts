// Fatura kancaları (kart 0390, karar 0235): eklentilerin siparişin faturasına bağlandığı tek nokta (kullanıcı onayı).
// Sipariş servisi faturayı yazınca ya da kaldırınca (fatura.ts) değişikliği yapan işlemin içinde buradaki kancaları
// çağırır. Kanca site bilgisi almaz, uzun iş yapmaz: işaretini yazıp işi kuyruğa koyar, eklentinin açıklığına iş
// çalışırken bakılır. Geri alınan işlem iz ve iş bırakmaz.
//
// Kanca değişikliği reddedebilir (BilinenHata atar): dış satış kanalına gönderilmiş fatura bağlantısı geri alınamaz,
// o faturanın değişmesi ve kaldırılması reddedilir. Yeni eklenti kancasını bu listeye ekler; fatura servisi değişmez.
import type { VeritabaniIslemi } from "../veritabani/baglanti.ts";
import { trendyolFaturaDegisti } from "./trendyol-baglantisi/kanca.ts";

export type FaturaDegisikligi = {
  siparis: string;
  // Siparişin kaynağı ve kanaldaki numarası (kart 0389): kanca yalnız kendi kanalının siparişine bakar.
  kaynak: string;
  kanalNumarasi: string | null;
  // Yeni fatura; kaldırılınca null.
  fatura: { numara: string; tarih: string; dosya: string | null } | null;
};

type FaturaDegistiKancasi = (
  islem: VeritabaniIslemi,
  degisiklik: FaturaDegisikligi,
) => Promise<void>;

const faturaDegistiKancalari: readonly FaturaDegistiKancasi[] = [trendyolFaturaDegisti];

export const faturaDegisti = async (
  islem: VeritabaniIslemi,
  degisiklik: FaturaDegisikligi,
): Promise<void> => {
  for (const kanca of faturaDegistiKancalari) await kanca(islem, degisiklik);
};
