// Altyapı sahibinin hesabı (kart 0398, karar 0237). Sahip panelinde tek hesap vardır: kayıt ve şifremi unuttum yoktur,
// hesap yalnız komutla açılır (yerelde pnpm sahip-hesabi-ac, sunucuda sahip panelinin kutusunda). İkinci hesap
// açılmaz; iki çağrı aynı anda gelse de kilit sırayla geçirir. Şifreyi çağıran üretir.
// Kart 0408: şifre panelde değiştirilir (şu anki şifre ve telefondaki kodla) ya da sunucudaki komutla yenilenir.
import { and, eq, isNull, sql } from "drizzle-orm";
import { gunluk } from "../cekirdek/izleme/gunluk.ts";
import { BilinenHata } from "../cekirdek/kapi/zarf.ts";
import {
  yoneticiOturumlariniKapat,
  yoneticiSifreDegistir,
} from "../cekirdek/moduller/oturum/iki-asamali-giris.ts";
import { type Anahtarlar, hesapAc } from "../cekirdek/moduller/oturum/servis.ts";
import { sifreOzetle } from "../cekirdek/moduller/oturum/sifre.ts";
import type { Veritabani } from "../cekirdek/veritabani/baglanti.ts";
import { yoneticiIkiAsama, yoneticiler, yoneticiYedekKodlari } from "./veritabani/tablolar.ts";

export const sahipHesabiAc = (vt: Veritabani, girdi: { eposta: string; sifre: string }) =>
  vt.transaction(async (islem) => {
    await islem.execute(sql`select pg_advisory_xact_lock(hashtext('sahip-hesabi'))`);
    const acik = await islem
      .select({ kimlik: yoneticiler.kimlik })
      .from(yoneticiler)
      .where(isNull(yoneticiler.silinme_zamani))
      .limit(1);
    if (acik.length > 0) throw new BilinenHata("cakisma");
    return hesapAc(islem, "yonetici", girdi);
  });

// Panelde şifre değiştirme (kart 0408): kural çekirdeğin yönetici şifre değiştirmesidir (yoneticiSifreDegistir): şu anki
// şifre ve telefondaki kod deneme sınırlarıyla doğrulanır, bütün oturumlar kapanır, bu cihazın yeni oturumu döner.
// Sahip veritabanında şifre sıfırlama bağlantısı yoktur, ek temizlik gerekmez.
export const sahipSifreDegistir = async (
  vt: Veritabani,
  hesapKimligi: string,
  girdi: { mevcutSifre: string; yeniSifre: string; kod: string },
  baglanti: string,
  sureSaniye: number,
): Promise<Anahtarlar> => {
  const [hesap] = await vt
    .select({ kimlik: yoneticiler.kimlik, eposta: yoneticiler.eposta })
    .from(yoneticiler)
    .where(and(eq(yoneticiler.kimlik, hesapKimligi), isNull(yoneticiler.silinme_zamani)));
  if (hesap === undefined) throw new BilinenHata("oturum-yok");
  return yoneticiSifreDegistir(vt, hesap, girdi, baglanti, sureSaniye);
};

// Sunucudaki komutun yeniden şifresi (kart 0408): şifre unutulunca ya da bir yerde görününce. Yeni şifreyi çağıran
// üretir. Bütün oturumlar ve yarım girişler kapanır, eski şifre geçmez. ikiAsamaSifirla: telefon da kaybolduysa iki
// aşamalı giriş ve yedek kodlar silinir, ilk girişte yeniden kurulur. Hesap yoksa "bulunamadi".
export const sahipSifresiniYenile = async (
  vt: Veritabani,
  girdi: { sifre: string; ikiAsamaSifirla: boolean },
): Promise<{ eposta: string }> => {
  const yeniOzet = await sifreOzetle(girdi.sifre);
  const sonuc = await vt.transaction(async (islem) => {
    await islem.execute(sql`select pg_advisory_xact_lock(hashtext('sahip-hesabi'))`);
    // Hesap satırı kilitlenir: aynı anda süren panel değişikliği beklenir, sonra onun şifresinin üstüne yazılır.
    const [hesap] = await islem
      .select({ kimlik: yoneticiler.kimlik, eposta: yoneticiler.eposta })
      .from(yoneticiler)
      .where(isNull(yoneticiler.silinme_zamani))
      .for("no key update");
    if (hesap === undefined) throw new BilinenHata("bulunamadi");
    const simdi = new Date();
    await islem
      .update(yoneticiler)
      .set({ sifre_ozeti: yeniOzet, guncellenme_zamani: simdi })
      .where(eq(yoneticiler.kimlik, hesap.kimlik));
    await yoneticiOturumlariniKapat(islem, hesap.kimlik, simdi);
    if (girdi.ikiAsamaSifirla) {
      await islem
        .delete(yoneticiIkiAsama)
        .where(eq(yoneticiIkiAsama.yonetici_kimligi, hesap.kimlik));
      await islem
        .delete(yoneticiYedekKodlari)
        .where(eq(yoneticiYedekKodlari.yonetici_kimligi, hesap.kimlik));
    }
    return { eposta: hesap.eposta };
  });
  gunluk.uyari("Sahip paneli şifresi sunucudan yenilendi, oturumlar kapatıldı.", {
    hesapTuru: "yonetici",
    eposta: sonuc.eposta,
    ikiAsamaSifirlandi: girdi.ikiAsamaSifirla,
  });
  return sonuc;
};
