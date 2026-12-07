// Mağaza sahibine olay haberi (kart 0442, karar 0253, 0258): sahip paneli bu siteye özel anahtarla haberi yazar ve
// haberin alıcılarını okur. Kurallar servistedir (cekirdek/moduller/yonetici-bildirimi/olay-haberi.ts).
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { olayHaberiSinirlari, olayHaberiTurleri } from "../../kayitlar/yonetici-bildirimi.ts";
import { duzMetinSemasi } from "../../metinler/duz-metin.ts";
import {
  olayHaberiAlicilari,
  olayHaberiYaz,
} from "../../moduller/yonetici-bildirimi/olay-haberi.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { ucTanimla } from "../uc.ts";

// Ortak düz metin kuralı (satır sonu ve sekme dışında denetim karakteri yok); konu tek satırdır.
const konuSemasi = duzMetinSemasi(olayHaberiSinirlari.konuEnCok).refine(
  (s) => !/[\n\r\t]/.test(s),
  "metin-gecersiz",
);

export const olayHaberiUcu = ucTanimla({
  giris: "sahip",
  sema: z.strictObject({
    kimlik: kimlikSemasi,
    tur: z.enum(olayHaberiTurleri),
    konu: konuSemasi,
    metin: duzMetinSemasi(olayHaberiSinirlari.metinEnCok),
    eposta: z.boolean(),
  }),
  izin: "site-durumu.olay-haberi",
  sinir: "genel",
  isle: async (girdi) => olayHaberiYaz(siteninVeritabani(), calisanSite(), girdi),
});

export const olayHaberiAlicilariUcu = ucTanimla({
  giris: "sahip",
  sema: z.strictObject({}),
  izin: "site-durumu.olay-haberi",
  sinir: "genel",
  isle: async () => ({ alicilar: await olayHaberiAlicilari(siteninVeritabani(), calisanSite()) }),
});
