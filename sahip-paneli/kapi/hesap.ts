// Altyapı sahibinin kendi hesabı (kart 0408, uç belgesi: sahip-paneli/kapi/uclar.md). Sahip panelinin uçları çekirdeğin
// izin kaydını taşımaz (sahip veritabanında rol yoktur): uç herkese açık girişte tanımlanır, oturumu kendisi sorar.
// Oturumu açık olmayan istek "oturum-yok" alır, servis çağrılmaz. Kurallar sahip-paneli/hesap.ts'tedir.
import { z } from "zod";
import { istemciAdresi, sayacAdresi } from "../../cekirdek/kapi/istek-siniri";
import { istektekiAnahtarlar, oturumCerezleri } from "../../cekirdek/kapi/oturum-cerezi";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { sahipOturumu, sifreSiniri } from "../../cekirdek/kayitlar/oturum";
import { sifreSemasi } from "../../cekirdek/moduller/oturum/semalar";
import { oturumunHesabi } from "../../cekirdek/moduller/oturum/servis";
import { sahipSifreDegistir } from "../hesap";
import { sahipVeritabani } from "../oturum";

const { cerezAdlari, sureSaniye } = sahipOturumu;

// Şu anki şifrenin yalnız boş olmaması ve en uzun sınırı denetlenir (müşterinin şifre değiştirmesiyle aynı). Kod
// 6 haneli zamanlı koddur; biçimi servis denetler, yanlış biçim yanlış kod sayılır.
export const sahipSifreDegistirSemasi = z.strictObject({
  mevcutSifre: z.string().min(1).max(sifreSiniri.enUzun),
  yeniSifre: sifreSemasi,
  kod: z.string().trim().min(1).max(32),
});

// POST /kapi/herkese-acik/sifre-degistir: şifre değişir, bütün oturumlar kapanır, bu cihaz için yeni oturum yazılır.
export const sifreDegistirUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: sahipSifreDegistirSemasi,
  izin: herkeseAcik,
  sinir: "siki",
  isle: async (girdi, istek, yanit) => {
    const vt = sahipVeritabani();
    const hesapKimligi = await oturumunHesabi(
      vt,
      "yonetici",
      istektekiAnahtarlar(istek, "yonetici", cerezAdlari),
    );
    if (hesapKimligi === null) throw new BilinenHata("oturum-yok");
    const anahtarlar = await sahipSifreDegistir(
      vt,
      hesapKimligi,
      girdi,
      sayacAdresi(istemciAdresi(istek)),
      sureSaniye,
    );
    yanit.cerezYaz(...oturumCerezleri("yonetici", anahtarlar, sureSaniye, cerezAdlari));
    return {};
  },
});
