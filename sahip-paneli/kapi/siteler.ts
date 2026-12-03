// Sitelerin verisi ve yoklama (kart 0399, uç belgesi: sahip-paneli/kapi/uclar.md). Uçlar oturumu kendisi sorar
// (oturum-denetimi.ts). Kurallar sahip-paneli/yoklama/'dadır.
import { z } from "zod";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { sahipVeritabani } from "../oturum";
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
