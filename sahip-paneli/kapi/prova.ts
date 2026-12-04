// Prova sunucusunun sonuç ucu (kart 0411, karar 0248; uç belgesi sahip-paneli/kapi/uclar.md). Oturum yoktur: doğruluk
// prova anahtarından gelir (sahip-paneli/prova/sonuc.ts). İstek tarayıcıdan gelmez; sahte istek denetimi geçer.
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { sahipVeritabani } from "../oturum";
import { provaAnahtariDogruMu, provaSonucunuYaz, provaSonucuSemasi } from "../prova/sonuc";

// POST /kapi/herkese-acik/prova-sonucu
export const provaSonucuUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: provaSonucuSemasi,
  izin: herkeseAcik,
  sinir: "genel",
  isle: async (girdi, istek) => {
    if (!provaAnahtariDogruMu(istek)) throw new BilinenHata("oturum-yok");
    await provaSonucunuYaz(sahipVeritabani(), girdi);
    return {};
  },
});
