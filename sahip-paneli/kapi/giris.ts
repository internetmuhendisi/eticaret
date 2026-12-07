// Sahip panelinin giriş uçları (kart 0398, uç belgesi: sahip-paneli/kapi/uclar.md). Çekirdeğin yönetici giriş
// uçlarının aynısıdır; farkı veritabanı (sahip panelininki), çerez adları ve süredir (sahipOturumu). Giriş yapmamış
// kişi izin taşıyamaz, uçlar herkese açık giriştedir.
import { z } from "zod";
import { saglikDurumu } from "../../cekirdek/izleme/saglik";
import { istemciAdresi, sayacAdresi } from "../../cekirdek/kapi/istek-siniri";
import {
  cerezOku,
  girisAdimiCereziniSil,
  girisAdimiCereziYaz,
  istektekiAnahtarlar,
  oturumCerezleri,
  oturumCerezleriniSil,
} from "../../cekirdek/kapi/oturum-cerezi";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { sahipOturumu } from "../../cekirdek/kayitlar/oturum";
import { gunlukluCikis } from "../../cekirdek/moduller/oturum/giris";
import {
  girisAdiminiSil,
  kodlaGirisiBitir,
  kurulumuOnayla,
  yoneticiSifreAsamasi,
} from "../../cekirdek/moduller/oturum/iki-asamali-giris";
import { girisSemasi, kodSemasi } from "../../cekirdek/moduller/oturum/semalar";
import { sahipVeritabani } from "../oturum";

const { cerezAdlari, girisAdimiCerezi, sureSaniye } = sahipOturumu;
const adimSil = () => girisAdimiCereziniSil(girisAdimiCerezi);

export const girisUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: girisSemasi,
  izin: herkeseAcik,
  sinir: "siki",
  isle: async (girdi, istek, yanit) => {
    // Oturum açılmaz: yalnız ara adım. Oturum koddan ya da kurulumdan sonra başlar.
    const { anahtar, durum } = await yoneticiSifreAsamasi(
      sahipVeritabani(),
      girdi,
      sayacAdresi(istemciAdresi(istek)),
    );
    yanit.cerezYaz(girisAdimiCereziYaz(anahtar, girisAdimiCerezi));
    return { sonraki: durum };
  },
});

export const kodUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: kodSemasi,
  izin: herkeseAcik,
  sinir: "siki",
  isle: async ({ kod }, istek, yanit) => {
    const anahtarlar = await kodlaGirisiBitir(
      sahipVeritabani(),
      cerezOku(istek, girisAdimiCerezi),
      kod,
      sayacAdresi(istemciAdresi(istek)),
      sureSaniye,
    );
    yanit.cerezYaz(...oturumCerezleri("yonetici", anahtarlar, sureSaniye, cerezAdlari), adimSil());
    return {};
  },
});

export const kurulumOnayUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: kodSemasi,
  izin: herkeseAcik,
  sinir: "siki",
  isle: async ({ kod }, istek, yanit) => {
    const { anahtarlar, yedekKodlari } = await kurulumuOnayla(
      sahipVeritabani(),
      cerezOku(istek, girisAdimiCerezi),
      kod,
      sayacAdresi(istemciAdresi(istek)),
      sureSaniye,
    );
    yanit.cerezYaz(...oturumCerezleri("yonetici", anahtarlar, sureSaniye, cerezAdlari), adimSil());
    return { yedekKodlari };
  },
});

// Süresi dolmuş oturumun çerezleri de silinmeli: izin istemez.
export const cikisUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({}),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async (_girdi, istek, yanit) => {
    // Önce çerezler: veritabanı kapalıyken de oturum tarayıcıda kalmasın.
    yanit.cerezYaz(...oturumCerezleriniSil("yonetici", cerezAdlari), adimSil());
    await girisAdiminiSil(sahipVeritabani(), cerezOku(istek, girisAdimiCerezi));
    await gunlukluCikis(
      sahipVeritabani(),
      "yonetici",
      istektekiAnahtarlar(istek, "yonetici", cerezAdlari),
    );
    return {};
  },
});

// Yayın komutu ve sunucu denetimi paneli bununla yoklar: uygulama ve veritabanı ayakta mı, hangi sürüm.
export const saglikUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({}),
  izin: herkeseAcik,
  sinir: "genel",
  isle: () => saglikDurumu(sahipVeritabani, { ikiAsama: false }),
});
