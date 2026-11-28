// Demo içe aktarmanın izinleri (kart 0347, karar 0040, 0204). Kayıt: cekirdek/kayitlar/izinler.ts.
// İçe aktaran yalnız mağaza sahibidir (karar 0204): sınırlı rollerin hiçbirinde yoktur. Öteki rollerin Demolar
// ekranını görmesi (demo.gor) ekranla gelir (kart 0348).
import type { IzinTanimi } from "../../kayitlar/izinler.ts";

export const demoIzinleri = {
  "demo.gor": { giris: "yonetici", kapsam: "tumu" },
  "demo.ice-aktar": { giris: "yonetici", kapsam: "tumu" },
} as const satisfies Record<string, IzinTanimi>;
