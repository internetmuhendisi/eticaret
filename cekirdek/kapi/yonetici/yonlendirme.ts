// Elle yönlendirme uçları (kart 0472, karar 0269, uç belgesi: cekirdek/kapi/uclar.md). Uç yalnız yönlendirir: kurallar
// servistedir (cekirdek/moduller/gorunurluk/yonlendirme.ts).
import { z } from "zod";
import { yonlendirmeServisi } from "../../moduller/gorunurluk/yonlendirme.ts";
import { yonlendirmeGirdisi } from "../../moduller/gorunurluk/yonlendirme-semalari.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { ucTanimla } from "../uc.ts";

const yonetici = (hesapKimligi: string) => ({ tur: "yonetici" as const, kimlik: hesapKimligi });

export const yonlendirmeUclari = {
  // POST /kapi/yonetici/yonlendirme-ekle
  ekle: ucTanimla({
    giris: "yonetici",
    sema: z.object({ yonlendirme: yonlendirmeGirdisi }).strict(),
    izin: "yonlendirme.degistir",
    sinir: "genel",
    isle: async ({ yonlendirme }, _istek, _yanit, { hesapKimligi }) => {
      const sonuc = await yonlendirmeServisi.ekle(
        siteninVeritabani(),
        yonetici(hesapKimligi),
        yonlendirme,
      );
      return { kimlik: sonuc.kimlik };
    },
  }),
  // POST /kapi/yonetici/yonlendirme-degistir
  degistir: ucTanimla({
    giris: "yonetici",
    sema: z.object({ kimlik: kimlikSemasi, yonlendirme: yonlendirmeGirdisi }).strict(),
    izin: "yonlendirme.degistir",
    sinir: "genel",
    isle: async ({ kimlik, yonlendirme }, _istek, _yanit, { hesapKimligi }) => {
      await yonlendirmeServisi.degistir(
        siteninVeritabani(),
        yonetici(hesapKimligi),
        kimlik,
        yonlendirme,
      );
      return {};
    },
  }),
  // POST /kapi/yonetici/yonlendirme-sil
  sil: ucTanimla({
    giris: "yonetici",
    sema: z.object({ kimlik: kimlikSemasi }).strict(),
    izin: "yonlendirme.degistir",
    sinir: "genel",
    isle: async ({ kimlik }, _istek, _yanit, { hesapKimligi }) => {
      await yonlendirmeServisi.sil(siteninVeritabani(), yonetici(hesapKimligi), kimlik);
      return {};
    },
  }),
};
