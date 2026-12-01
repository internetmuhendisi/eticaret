// Trendyol'a giden fatura bağlantısının okunması (kart 0390, karar 0235): belirteçten siparişin bugünkü faturasının
// dosyası. Kapının herkese açık ucu çağırır; Trendyol'a istek göndermez. Eklenti kapalıyken de açıktır: Trendyol
// bağlantıyı 10 yıl açık ister (yasal zorunluluk). Belirteç yoksa, sipariş Trendyol'un değilse ya da faturanın dosyası
// yoksa (kişisel veri temizliği ayırdı) bulunamadı.
import { and, eq } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { siparisFaturaServisi } from "../../moduller/siparis/fatura.ts";
import { siparisler } from "../../moduller/siparis/model.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolFaturaBaglantilari } from "./model.ts";

// Belirtecin biçimi: 32 baytın base64url yazılışı (43 harf).
export const faturaBelirteciMi = (deger: string): boolean => /^[A-Za-z0-9_-]{43}$/.test(deger);

export const trendyolFaturaDosyasi = async (vt: Veritabani, site: Site, belirtec: string) => {
  if (!faturaBelirteciMi(belirtec)) return undefined;
  const [s] = await vt
    .select({ kimlik: siparisler.kimlik, numara: siparisler.numara })
    .from(trendyolFaturaBaglantilari)
    .innerJoin(siparisler, eq(siparisler.kimlik, trendyolFaturaBaglantilari.siparis_kimligi))
    .where(
      and(eq(trendyolFaturaBaglantilari.belirtec, belirtec), eq(siparisler.kaynak, "trendyol")),
    );
  if (s === undefined) return undefined;
  return siparisFaturaServisi(site).dosyaOku(vt, { numara: s.numara, kimlik: s.kimlik });
};
