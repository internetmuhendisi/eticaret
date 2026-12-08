// Sitelerin verisi ve yoklama (kart 0399, uç belgesi: sahip-paneli/kapi/uclar.md). Uçlar oturumu kendisi sorar
// (oturum-denetimi.ts). Kurallar sahip-paneli/yoklama/'dadır.
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { destekAyari } from "../../cekirdek/kayitlar/oturum";
import { duzMetinSemasi } from "../../cekirdek/metinler/duz-metin";
import { destekGirisiIste } from "../destek/giris";
import { haberBaglami } from "../olaylar/haber-baglami";
import { sahipVeritabani } from "../oturum";
import { yoneticiler } from "../veritabani/tablolar";
import { sitelerinVerisi } from "../yoklama/veri";
import { yoklamaYap } from "../yoklama/yoklama";
import { oturumuIste } from "./oturum-denetimi";

// GET /kapi/herkese-acik/site-listesi: yayındaki sitelerin verisi.
export const sitelerUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({}),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async (_girdi, istek) => {
    await oturumuIste(istek);
    return { siteler: await sitelerinVerisi(sahipVeritabani()) };
  },
});

// POST /kapi/herkese-acik/yoklama: siteleri hemen yeniden sorar, bitince özeti verir. Süren yoklama varsa çakışma.
export const yoklamaUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({}),
  izin: herkeseAcik,
  sinir: "siki",
  isle: async (_girdi, istek) => {
    await oturumuIste(istek);
    const ozet = await yoklamaYap(sahipVeritabani());
    if (ozet.durum === "suruyor") throw new BilinenHata("cakisma");
    return ozet;
  },
});

// POST /kapi/herkese-acik/destek-girisi (kart 0461, karar 0261): sitenin mağaza paneline destek girişi ister. Altyapı
// sahibinin oturumu (iki aşamalı girişten geçmiş) gerekir; neden mağaza sahibinin listesinde ve e-postasında görünür.
// Cevap tek kullanımlık giriş adresidir; panel onu saklamaz.
export const destekGirisiUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({
    yer: z.string().min(1).max(200),
    neden: duzMetinSemasi(destekAyari.nedenEnCok).refine((s) => s.trim() !== "", "neden-gerekli"),
  }),
  izin: herkeseAcik,
  sinir: "siki",
  isle: async (girdi, istek) => {
    const hesapKimligi = await oturumuIste(istek);
    const vt = sahipVeritabani();
    const [hesap] = await vt
      .select({ eposta: yoneticiler.eposta })
      .from(yoneticiler)
      .where(and(eq(yoneticiler.kimlik, hesapKimligi), isNull(yoneticiler.silinme_zamani)));
    if (hesap === undefined) throw new BilinenHata("oturum-yok");
    return destekGirisiIste(haberBaglami(), { ...girdi, eposta: hesap.eposta });
  },
});
