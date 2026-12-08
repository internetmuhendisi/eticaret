// Sitenin durum ucunun izni (kart 0399, karar 0012 ve 0239). Kayıt: cekirdek/kayitlar/izinler.ts.
// Sahip girişindedir: istek sahip panelinden gelir, kişi değil sahip panelinin bu siteye özel anahtarıdır. Hiçbir
// yönetici rolüne verilmez (izin kontrolü girişi ayrıca denetler).
import type { IzinTanimi } from "../../kayitlar/izinler.ts";

export const siteDurumuIzinleri = {
  "site-durumu.gor": { giris: "sahip", kapsam: "tumu" },
  // Kart 0442 (karar 0253, 0258): sahip paneli mağaza sahibine olay haberi yazar ve haberin alıcılarını okur.
  "site-durumu.olay-haberi": { giris: "sahip", kapsam: "tumu" },
  // Kart 0461 (karar 0261): sahip paneli destek girişi ister (tek kullanımlık giriş adresi).
  "site-durumu.destek-girisi": { giris: "sahip", kapsam: "tumu" },
} as const satisfies Record<string, IzinTanimi>;
