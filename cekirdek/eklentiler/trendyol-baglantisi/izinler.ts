// Trendyol bağlantısı eklentisinin izinleri (kart 0386, karar 0228). Kayıt: cekirdek/kayitlar/izinler.ts. Kullanıcı
// kararı: Trendyol sayfasını (durum, eşleştirme, ayarlar) yalnız mağaza sahibi görür ve değiştirir (tam yetkili rol).
import type { IzinTanimi } from "../../kayitlar/izinler.ts";

export const trendyolIzinleri = {
  "trendyol.gor": { giris: "yonetici", kapsam: "tumu" },
  "trendyol.eslestir": { giris: "yonetici", kapsam: "tumu" },
  // Kart 0387: ürünü Trendyol'a gönderir, ürüne özel Trendyol kategorisini seçer, Trendyol'da satıştan kaldırır.
  "trendyol.gonder": { giris: "yonetici", kapsam: "tumu" },
} as const satisfies Record<string, IzinTanimi>;
