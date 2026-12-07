// Olay notlarının uçları (kart 0441, uç belgesi: sahip-paneli/kapi/uclar.md). Sahip panelinin öteki oturumlu uçları
// gibi herkese açık girişte tanımlıdır, oturumu kendisi sorar (oturumuIste); kurallar sahip-paneli/olaylar/servis.ts'tedir.
// Zamanlar ekranın tarih ve saat alanından sahip panelinin saat diliminde yerel zaman olarak gelir ("" boş demektir).
import { z } from "zod";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { olayHaberiSinirlari, olayHaberiTurleri } from "../../cekirdek/kayitlar/yonetici-bildirimi";
import { kisaTarihSaat, yerelZamandan } from "../../cekirdek/metinler/bicimleyici";
import { duzMetinSemasi } from "../../cekirdek/metinler/duz-metin";
import { kimlikSemasi } from "../../cekirdek/veritabani/kimlik";
import { sahipDili, sahipSaatDilimi } from "../metin";
import { haberAlicilariniOku, haberGonder } from "../olaylar/haber";
import { haberBaglami } from "../olaylar/haber-baglami";
import { olayAdimlari, olayAyari, olayOnemleri, olayTurleri } from "../olaylar/kayit";
import { olayAc, olayiDegistir, olayiKapat } from "../olaylar/servis";
import { sahipVeritabani } from "../oturum";
import { oturumuIste } from "./oturum-denetimi";

const notAlani = z.string().max(olayAyari.notAlaniEnUzun * 2);
const yerelZaman = z.string().max(20);
const sitelerSemasi = z.array(z.string().min(1).max(200)).max(olayAyari.siteEnCok);

// "" → null; biçim dışı ya da yaşanmayan saat alanın hatasıdır.
const zamaniOku = (alan: string, deger: string): Date | null => {
  if (deger === "") return null;
  const an = yerelZamandan(deger, sahipSaatDilimi);
  if (an === undefined) throw new BilinenHata("dogrulama", [{ alan, kod: "zaman-gecersiz" }]);
  return an;
};

export const olayAcSemasi = z.strictObject({
  baslik: z.string().max(olayAyari.basligiEnUzun * 2),
  tur: z.enum(olayTurleri),
  onem: z.enum(olayOnemleri),
  siteler: sitelerSemasi,
  baslangic: yerelZaman,
});

// POST /kapi/herkese-acik/olay-ac: elle olay açar.
export const olayAcUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: olayAcSemasi,
  izin: herkeseAcik,
  sinir: "genel",
  isle: async (girdi, istek) => {
    await oturumuIste(istek);
    const kimlik = await olayAc(
      sahipVeritabani(),
      { ...girdi, baslangic: zamaniOku("baslangic", girdi.baslangic) },
      new Date(),
    );
    return { kimlik };
  },
});

export const olayDegistirSemasi = z.strictObject({
  kimlik: kimlikSemasi,
  surum: z.number().int().positive(),
  onem: z.enum(olayOnemleri).optional(),
  siteler: sitelerSemasi.optional(),
  baslangic: yerelZaman.optional(),
  durma: yerelZaman.optional(),
  adim: z.strictObject({ kod: z.enum(olayAdimlari), isaretli: z.boolean() }).optional(),
});

// POST /kapi/herkese-acik/olay-degistir: önem, siteler, zamanlar ya da bir adımın işareti; veri yeni sürüm.
export const olayDegistirUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: olayDegistirSemasi,
  izin: herkeseAcik,
  sinir: "genel",
  isle: async ({ kimlik, surum, baslangic, durma, ...kalan }, istek) => {
    await oturumuIste(istek);
    const yeni = await olayiDegistir(
      sahipVeritabani(),
      kimlik,
      surum,
      {
        ...(kalan.onem === undefined ? {} : { onem: kalan.onem }),
        ...(kalan.siteler === undefined ? {} : { siteler: kalan.siteler }),
        ...(kalan.adim === undefined ? {} : { adim: kalan.adim }),
        ...(baslangic === undefined ? {} : { baslangic: zamaniOku("baslangic", baslangic) }),
        ...(durma === undefined ? {} : { durma: zamaniOku("durma", durma) }),
      },
      new Date(),
    );
    return { surum: yeni };
  },
});

export const olayKapatSemasi = z.strictObject({
  kimlik: kimlikSemasi,
  surum: z.number().int().positive(),
  neOldu: notAlani,
  neden: notAlani,
  yapilanlar: notAlani,
  etkisi: notAlani,
  acilanKartlar: notAlani,
});

// POST /kapi/herkese-acik/olay-kapat: kapanış notunu yazar ve olayı kapatır.
export const olayKapatUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: olayKapatSemasi,
  izin: herkeseAcik,
  sinir: "genel",
  isle: async ({ kimlik, surum, ...not }, istek) => {
    await oturumuIste(istek);
    await olayiKapat(sahipVeritabani(), kimlik, surum, not, new Date(), "panel");
    return {};
  },
});

// Mağaza sahibine olay haberi (kart 0442, karar 0253, 0258). Sınırlar sitenin ucuyla ortaktır.
const haberYazisi = (enCok: number) => duzMetinSemasi(enCok);

export const olayHaberiSemasi = z.strictObject({
  olay: kimlikSemasi,
  surum: z.number().int().positive(),
  yer: z.string().min(1).max(200),
  tur: z.enum(olayHaberiTurleri),
  konu: haberYazisi(olayHaberiSinirlari.konuEnCok).refine(
    (s) => !/[\n\r\t]/.test(s),
    "metin-gecersiz",
  ),
  metin: haberYazisi(olayHaberiSinirlari.metinEnCok),
});

// POST /kapi/herkese-acik/olay-haberi: onaylanan haberi gönderir ve olayın kaydına yazar.
export const olayHaberiUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: olayHaberiSemasi,
  izin: herkeseAcik,
  sinir: "genel",
  isle: async (girdi, istek) => {
    await oturumuIste(istek);
    return haberGonder(sahipVeritabani(), haberBaglami(), girdi, new Date());
  },
});

// POST /kapi/herkese-acik/olay-haberi-alicilari: pencerenin gösterdiği alıcı sayısı ve kaynağı.
export const olayHaberiAlicilariUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({ yer: z.string().min(1).max(200) }),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async (girdi, istek) => {
    await oturumuIste(istek);
    const durum = await haberAlicilariniOku(
      sahipVeritabani(),
      haberBaglami(),
      girdi.yer,
      new Date(),
    );
    // Ekran anı sahip panelinin saat diliminde yazılı alır.
    return {
      ...durum,
      an:
        durum.an === null
          ? null
          : kisaTarihSaat(durum.an, { dil: sahipDili, saatDilimi: sahipSaatDilimi }),
    };
  },
});
