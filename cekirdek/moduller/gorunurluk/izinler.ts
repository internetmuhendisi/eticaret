// Görünürlük modülünün izinleri (kart 0472, karar 0040 ve 0269). Kayıt: cekirdek/kayitlar/izinler.ts.
// Elle yönlendirmeleri görmek ve eklemek, değiştirmek, kaldırmak.
import type { IzinTanimi } from "../../kayitlar/izinler.ts";

export const yonlendirmeIzinleri = {
  "yonlendirme.gor": { giris: "yonetici", kapsam: "tumu" },
  "yonlendirme.degistir": { giris: "yonetici", kapsam: "tumu" },
} as const satisfies Record<string, IzinTanimi>;
