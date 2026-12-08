// Destek girişi (kart 0461, karar 0261): sahip paneli bu siteye özel anahtarla destek girişi ister. Erişimin durumu
// durum ucunun cevabındadır (destek). Kurallar servistedir (cekirdek/moduller/ekip/destek.ts).
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { destekAyari } from "../../kayitlar/oturum.ts";
import { duzMetinSemasi } from "../../metinler/duz-metin.ts";
import { destekGirisiHazirla } from "../../moduller/ekip/destek.ts";
import { epostaSemasi } from "../../moduller/oturum/semalar.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";

export const destekGirisiIstegiUcu = ucTanimla({
  giris: "sahip",
  sema: z.strictObject({
    neden: duzMetinSemasi(destekAyari.nedenEnCok).refine((s) => s.trim() !== "", "neden-gerekli"),
    eposta: epostaSemasi,
  }),
  izin: "site-durumu.destek-girisi",
  sinir: "genel",
  isle: async (girdi) => {
    const { adres, bitis } = await destekGirisiHazirla(siteninVeritabani(), calisanSite(), girdi);
    return { adres, bitis: bitis.toISOString() };
  },
});
