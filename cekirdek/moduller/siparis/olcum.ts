// Satın almanın ölçüm aracına bir kez gitmesi (kart 0474, karar 0272). Sipariş alındı sayfası, ziyaretçi ölçüme izin
// vermişken çizilirken işareti alır: işaret boşsa yazılır ve sayfa olayı çizer; doluysa (yenileme, geri tuşu, başka
// sekme, kartla ödemeden ikinci dönüş) olay çizilmez. Aynı anda iki istekte satırın kilidi birini bekletir, bekleyen
// dolu işareti görür. Kural sunucudaki siparişe bağlıdır, tarayıcının hafızasına değil.
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Veritabani } from "../../veritabani/baglanti";
import { siparisler } from "./model";

export const satinAlmaOlcumunuAl = async (vt: Veritabani, siparis: string): Promise<boolean> => {
  const yazilan = await vt
    .update(siparisler)
    .set({ olcum_bildirim_zamani: sql`now()` })
    .where(and(eq(siparisler.kimlik, siparis), isNull(siparisler.olcum_bildirim_zamani)))
    .returning({ kimlik: siparisler.kimlik });
  return yazilan.length === 1;
};
