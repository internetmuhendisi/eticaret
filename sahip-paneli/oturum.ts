// Sahip panelinin oturumu (kart 0398, karar 0237). Motor çekirdeğindir (cekirdek/moduller/oturum/); tablolar sahip
// panelinin kendi veritabanındadır, çerez adları ve süre sahipOturumu'ndadır. Sayfa çizerken anahtar değiştirilmez
// (karar 0039): sayfalar oturumunHesabi ile sorar, anahtarı yenileyen istektenOturumAl yalnız ara katmandadır.

import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { sahipOturumu } from "../cekirdek/kayitlar/oturum";
import { girisAdiminiOku } from "../cekirdek/moduller/oturum/iki-asamali-giris";
import { oturumunHesabi } from "../cekirdek/moduller/oturum/servis";
import { siteninVeritabani, type Veritabani } from "../cekirdek/veritabani/baglanti";
import { yoneticiler } from "./veritabani/tablolar";

// Bağlantı çekirdeğin havuzudur: sahip panelinin kutusunda adres gizli bilgisi sahip panelinin veritabanını gösterir.
export const sahipVeritabani = (): Veritabani => siteninVeritabani();

export const sayfadakiGirisAdimi = async () => {
  const anahtar = (await cookies()).get(sahipOturumu.girisAdimiCerezi)?.value;
  const adim = await girisAdiminiOku(sahipVeritabani(), anahtar);
  return adim === null || anahtar === undefined ? null : { ...adim, anahtar };
};

// Girişli sayfanın oturumu: açık değilse null.
export const sayfadakiOturum = async (): Promise<{ eposta: string } | null> => {
  const cerezler = await cookies();
  const kisaAnahtar = cerezler.get(sahipOturumu.cerezAdlari.kisa)?.value;
  const yenilemeAnahtari = cerezler.get(sahipOturumu.cerezAdlari.yenileme)?.value;
  const vt = sahipVeritabani();
  const kimlik = await oturumunHesabi(vt, "yonetici", {
    ...(kisaAnahtar === undefined ? {} : { kisaAnahtar }),
    ...(yenilemeAnahtari === undefined ? {} : { yenilemeAnahtari }),
  });
  if (kimlik === null) return null;
  const [hesap] = await vt
    .select({ eposta: yoneticiler.eposta })
    .from(yoneticiler)
    .where(eq(yoneticiler.kimlik, kimlik));
  return hesap ?? null;
};
