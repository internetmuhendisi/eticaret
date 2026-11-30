// Yasal metinler modülünün izinleri (kart 0368, karar 0217). Kayıt: cekirdek/kayitlar/izinler.ts. Yalnız mağaza
// sahibinde (tam yetki) vardır: hukuki metin mağaza sahibinin sorumluluğundadır (kullanıcı kararı).
import type { IzinTanimi } from "../../kayitlar/izinler.ts";

export const yasalMetinIzinleri = {
  "yasal-metin.gor": { giris: "yonetici", kapsam: "tumu" },
  "yasal-metin.degistir": { giris: "yonetici", kapsam: "tumu" },
} as const satisfies Record<string, IzinTanimi>;
