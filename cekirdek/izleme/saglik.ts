// Sitenin sağlık durumu (kart 0013). Yayın komutu ve zamanlanmış kontroller siteyi bununla
// yoklar. Yalnız parçaların durumunu ve çekirdek sürümünü söyler, kişisel veri döndürmez.
import { desc, eq, isNull, sql } from "drizzle-orm";
import { BilinenHata } from "../kapi/zarf.ts";
import type { ParcaDurumu } from "../kayitlar/izleme.ts";
import { yoneticiIkiAsama, yoneticiler } from "../moduller/ekip/model.ts";
import { gizliyiCoz } from "../moduller/oturum/iki-asama.ts";
import { cekirdekSurumu } from "../surum.ts";
import { siteninVeritabani, type Veritabani } from "../veritabani/baglanti.ts";
import { hatayiKaydet } from "./hata-katmani.ts";

export type SaglikDurumu = {
  uygulama: ParcaDurumu;
  veritabani: ParcaDurumu;
  // İki aşamalı giriş anahtarı kurulu girişleri açıyor mu (kart 0054). Veritabanı kapalıyken bilinmez.
  ikiAsamaAnahtari?: ParcaDurumu;
  cekirdekSurumu: string;
};

// Anahtar kaybolup yeniden üretilince (ya da başka sitenin anahtarı bağlanınca) kurulu yöneticilerin gizlisi açılmaz,
// kod girişleri düşer; site yine ayakta görünürdü (kart 0054). En yeni kurulu girişlerden biri anahtarla açılıyorsa
// anahtar ayaktadır; kurulu giriş varken hiçbiri açılmıyorsa kapalıdır. Kurulu giriş yoksa ölçülecek bir şey yoktur.
// Sitenin tek anahtarı vardır: anahtar değişince hiçbir satır açılmaz. Sınır yalnız okunacak satırı sınırlar.
export const ikiAsamaOlcumSiniri = 50;

const ikiAsamaAnahtariDurumu = async (vt: Veritabani): Promise<ParcaDurumu> => {
  const satirlar = await vt
    .select({ kimlik: yoneticiIkiAsama.yonetici_kimligi, gizli: yoneticiIkiAsama.sifreli_gizli })
    .from(yoneticiIkiAsama)
    .innerJoin(yoneticiler, eq(yoneticiler.kimlik, yoneticiIkiAsama.yonetici_kimligi))
    .where(isNull(yoneticiler.silinme_zamani))
    .orderBy(desc(yoneticiIkiAsama.guncellenme_zamani))
    .limit(ikiAsamaOlcumSiniri);
  if (satirlar.length === 0) return "ayakta";
  const acilan = satirlar.some(({ kimlik, gizli }) => {
    try {
      gizliyiCoz(gizli, kimlik);
      return true;
    } catch {
      return false;
    }
  });
  if (!acilan) {
    // Değer ve hesap kayda girmez; aynı hata araca 10 dakikada bir gider (hata katmanı).
    hatayiKaydet(new Error("İki aşamalı giriş anahtarı kurulu girişleri açmıyor."), {
      kaynak: "saglik-iki-asama",
    });
  }
  return acilan ? "ayakta" : "kapali";
};

// Veritabanına ulaşılamazsa "hizmet-kullanilamiyor" hatası verir; ayrıntıda hangi parçanın
// kapalı olduğu yazar. Anahtar kurulu girişleri açmıyorsa cevap yine 200'dür: vitrin çalışır, ön kapı siteyi bakıma
// almasın; yayın ve denetim "kapali"yı okuyup durur (saglikHatasi).
// Sahip panelinin veritabanında yönetici tabloları yoktur: o, ikiAsama: false ile çağırır.
export const saglikDurumu = async (
  veritabani: () => Veritabani = siteninVeritabani,
  { ikiAsama = true }: { ikiAsama?: boolean } = {},
): Promise<SaglikDurumu> => {
  try {
    await veritabani().execute(sql`select 1`);
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "saglik" });
    throw new BilinenHata("hizmet-kullanilamiyor", {
      uygulama: "ayakta",
      veritabani: "kapali",
      cekirdekSurumu,
    } satisfies SaglikDurumu);
  }
  if (!ikiAsama) return { uygulama: "ayakta", veritabani: "ayakta", cekirdekSurumu };
  let ikiAsamaAnahtari: ParcaDurumu;
  try {
    ikiAsamaAnahtari = await ikiAsamaAnahtariDurumu(veritabani());
  } catch (hata) {
    // Tablo okunamıyor ya da anahtar hiç yok (gizliBilgi): kurulu girişler açılamaz.
    hatayiKaydet(hata, { kaynak: "saglik-iki-asama" });
    ikiAsamaAnahtari = "kapali";
  }
  return { uygulama: "ayakta", veritabani: "ayakta", ikiAsamaAnahtari, cekirdekSurumu };
};
