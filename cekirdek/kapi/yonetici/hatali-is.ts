// Hatalı arka plan işlerinin panel uçları (kart 0059, karar 0228). Kurallar cekirdek/arka-plan-isleri/hatali-isler.ts'tedir.
import {
  hataliIsTopluIslem,
  hataliIsTopluIslemiSemasi,
} from "../../arka-plan-isleri/hatali-isler.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";

// POST /kapi/yonetici/hatali-isler-toplu: seçilen hatalı işleri yeniden kuyruğa alır ya da siler.
export const hataliIsTopluIslemUcu = ucTanimla({
  giris: "yonetici",
  sema: hataliIsTopluIslemiSemasi,
  izin: "hatali-is.yonet",
  sinir: "genel",
  isle: (girdi, _istek, _yanit, { hesapKimligi }) =>
    hataliIsTopluIslem(siteninVeritabani(), { tur: "yonetici", kimlik: hesapKimligi }, girdi),
});
