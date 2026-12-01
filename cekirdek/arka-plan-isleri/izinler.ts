// Hatalı arka plan işlerinin izinleri (kart 0059, karar 0228, 0040). Kayıt: cekirdek/kayitlar/izinler.ts.
// Yalnız mağaza sahibinindir (karar 0228): sınırlı rollerin hiçbirinde yoktur, tam yetkili rol hepsini taşır.
import type { IzinTanimi } from "../kayitlar/izinler.ts";

export const hataliIsIzinleri = {
  "hatali-is.gor": { giris: "yonetici", kapsam: "tumu" },
  "hatali-is.yonet": { giris: "yonetici", kapsam: "tumu" },
} as const satisfies Record<string, IzinTanimi>;
