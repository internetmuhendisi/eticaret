// Destek erişimi uçları (kart 0461, karar 0261; uç belgesi: cekirdek/kapi/uclar.md). Kurallar
// cekirdek/moduller/ekip/destek.ts'tedir.
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import {
  destekDurumu,
  destekErisiminiDegistir,
  destekGirisListesi,
} from "../../moduller/ekip/destek.ts";
import {
  destekErisimiDurumuSemasi,
  destekErisimiSemasi,
} from "../../moduller/ekip/destek-semalari.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";

const satirlar = async () =>
  (await destekGirisListesi(siteninVeritabani())).map((s) => ({
    ...s,
    giris: s.giris.toISOString(),
    bitis: s.bitis.toISOString(),
  }));

// GET /kapi/yonetici/destek-erisimi: erişimin durumu ve destek girişleri.
export const destekErisimiDurumuUcu = ucTanimla({
  giris: "yonetici",
  sema: destekErisimiDurumuSemasi,
  izin: "ekip.gor",
  sinir: "genel",
  isle: async () => ({
    ...(await destekDurumu(siteninVeritabani(), calisanSite())),
    girisler: await satirlar(),
  }),
});

// POST /kapi/yonetici/destek-erisimi: erişimi açar ya da kapatır; kapatınca açık destek oturumu kapanır.
export const destekErisimiUcu = ucTanimla({
  giris: "yonetici",
  sema: destekErisimiSemasi,
  izin: "ekip.destek-erisimi",
  sinir: "genel",
  isle: async (girdi, _istek, _yanit, { hesapKimligi }) => ({
    ...(await destekErisiminiDegistir(siteninVeritabani(), calisanSite(), girdi, {
      tur: "yonetici",
      kimlik: hesapKimligi,
    })),
    girisler: await satirlar(),
  }),
});
