// Panelin karşılaması (kart 0459, karar 0261, 0262): hesap başına bir kez, ilk gösterildiğinde "görüldü" sayılır.
// Destek hesabı (karar 0261) karşılama görmez. İşaret yalnız bu dosyadan yazılır; ekran ilk çizildiğinde
// `karsilama-goruldu` ucuyla bildirir (sayfanın çiziminde yazılmaz: ön yükleme görmeden işaretlemesin).
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt } from "../../veritabani/kimlik.ts";
import { yoneticiler } from "./model.ts";
import { destekDegil } from "./servis.ts";

const kendiliginden = (kimlik: string) =>
  and(
    eq(yoneticiler.kimlik, kimligiDuzelt(kimlik)),
    isNull(yoneticiler.karsilama_goruldu),
    isNull(yoneticiler.silinme_zamani),
    destekDegil,
  );

// Karşılama bu hesaba kendiliğinden gösterilir mi: henüz görülmemiş, açık ve destek hesabı değil.
export const karsilamaGosterilsinMi = async (vt: Veritabani, kimlik: string): Promise<boolean> => {
  const satirlar = await vt
    .select({ kimlik: yoneticiler.kimlik })
    .from(yoneticiler)
    .where(kendiliginden(kimlik));
  return satirlar.length > 0;
};

// İlk gösterim: anı yazar, bir kez. Yazıldıysa true; daha önce görülmüşse ya da destek hesabıysa false.
export const karsilamaGoruldu = async (vt: Veritabani, kimlik: string): Promise<boolean> => {
  const yazilan = await vt
    .update(yoneticiler)
    .set({ karsilama_goruldu: sql`now()` })
    .where(kendiliginden(kimlik))
    .returning({ kimlik: yoneticiler.kimlik });
  return yazilan.length > 0;
};
