// POST /kapi/herkese-acik/destek-girisi (uç belgesi: cekirdek/kapi/uclar.md; kart 0461, karar 0261). Destek girişi
// sayfası sahip panelinin verdiği tek kullanımlık anahtarı gönderir; geçerliyse destek oturumu açılır. Altyapı
// sahibinin kimliği ve iki aşamalı girişi sahip panelinde doğrulanmıştır. Anahtar 32 bayttır, sıkı sınırlıdır.
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { herkeseAcik } from "../../kayitlar/izinler.ts";
import { destekGirisiniKullan } from "../../moduller/ekip/destek.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { oturumCerezleri, oturumSuresiSaniye } from "../oturum-cerezi.ts";
import { ucTanimla } from "../uc.ts";

export const destekGirisiUcu = ucTanimla({
  giris: "herkese-acik",
  // Giriş e-posta doğurur (karar 0127).
  temaDemosunda: "kapali",
  sema: z.strictObject({ anahtar: z.string().min(1).max(128) }),
  izin: herkeseAcik,
  sinir: "siki",
  isle: async ({ anahtar }, _istek, yanit) => {
    const sure = oturumSuresiSaniye("yonetici", calisanSite().ayarlar);
    const { anahtarlar } = await destekGirisiniKullan(
      siteninVeritabani(),
      calisanSite(),
      { anahtar },
      sure,
    );
    yanit.cerezYaz(...oturumCerezleri("yonetici", anahtarlar, sure));
    return {};
  },
});
