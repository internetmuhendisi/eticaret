// Yönlendirmeler listesinin tanımı (kart 0472, karar 0269). Sayfa ve liste ekranı buradan okur. Sunucuda ve tarayıcıda
// çalışır.
// - Sekme: nasıl oluştuğu (elle eklenen, ad değişince oluşan).
// - Arama: eski adres ve gittiği yer; adreste durur (kişisel bilgi değildir). Sıra en yeni önce. Toplu işlem yoktur.
import { yonlendirmeSinirlari } from "../../kayitlar/yonlendirme";
import { yonlendirmelerAdresi } from "../adresler";
import type { ListeTanimi } from "../liste/tanim";

export const yonlendirmeNasillari = ["elle", "ad-degisince"] as const;
export type YonlendirmeNasil = (typeof yonlendirmeNasillari)[number];

export const yonlendirmeListesiTanimi = {
  kod: "yonlendirmeler",
  adres: yonlendirmelerAdresi,
  suzgecler: [{ kod: "nasil", tur: "sekme", secenekler: yonlendirmeNasillari }],
  arama: { enCok: yonlendirmeSinirlari.aramaEnCok, adreste: true },
  siralamalar: ["yeni"],
  sayfali: true,
  siralanabilirSutunlar: {},
  topluIslemler: [],
} as const satisfies ListeTanimi;
