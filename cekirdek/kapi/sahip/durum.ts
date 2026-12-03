// Sitenin durum ucu (kart 0399, karar 0012 ve 0239): sahip girişinin ilk ucu. Sahip panelinin yoklaması bu siteye özel
// anahtarla sorar; cevap yalnız sayı ve tutardır (cekirdek/moduller/site-durumu/sema.ts).
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { siteDurumu } from "../../moduller/site-durumu/servis.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";

export const durumUcu = ucTanimla({
  giris: "sahip",
  sema: z.strictObject({}),
  izin: "site-durumu.gor",
  sinir: "genel",
  isle: async () => siteDurumu(siteninVeritabani(), calisanSite()),
});
