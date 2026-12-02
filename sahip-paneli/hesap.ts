// Altyapı sahibinin hesabı (kart 0398, karar 0237). Sahip panelinde tek hesap vardır: kayıt ve şifremi unuttum yoktur,
// hesap yalnız komutla açılır (yerelde pnpm sahip-hesabi-ac, sunucuda sahip panelinin kutusunda). İkinci hesap
// açılmaz; iki çağrı aynı anda gelse de kilit sırayla geçirir. Şifreyi çağıran üretir.
import { isNull, sql } from "drizzle-orm";
import { BilinenHata } from "../cekirdek/kapi/zarf.ts";
import { hesapAc } from "../cekirdek/moduller/oturum/servis.ts";
import type { Veritabani } from "../cekirdek/veritabani/baglanti.ts";
import { yoneticiler } from "./veritabani/tablolar.ts";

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
