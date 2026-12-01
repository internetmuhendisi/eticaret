// Hatalı iş e-postası (kart 0059, karar 0230; kullanıcı kararı: saatte en çok bir e-posta). Kuyruk bir işi hatalı işlere
// düşürünce panel bildirimi hemen yazılır ve gönderim işi kuyruğa girer (hataliIsBildirimiYaz). İş e-postaya henüz
// girmemiş bütün hatalı işleri türlerine göre sayıp tek e-postada gönderir ve işler (bildirim_zamani). Son hatalı iş
// e-postasından (e-posta kaydı) bir saat geçmediyse kendini o ana erteler (aynı ana tek iş, stok uyarısıyla aynı kural). İşler sırayla çalışır
// (danışma kilidi): aynı hatalı iş iki e-postaya girmez. Bildirim kapalıysa bekleyenler işlenmiş sayılır. E-postada işin
// girdisi yoktur, yalnız türü ve sayısı.
import { randomUUID } from "node:crypto";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { isDurumu } from "../../kayitlar/arka-plan.ts";
import { yoneticiBildirimSinirlari } from "../../kayitlar/yonetici-bildirimi.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { epostaKayitlari } from "../eposta/model.ts";
import { siteninMagazaAyarlari } from "../magaza-ayarlari/servis.ts";
import { bildirimAcikMi, bildirimAlicilari, bildirimEpostalariniYaz } from "./gonderim.ts";
import type { YoneticiBildirimVerisi } from "./veri.ts";

type Ertele = (islem: VeritabaniIslemi, gecikmeSaniye: number, anahtar: string) => Promise<unknown>;

// E-postaya giren hatalı iş sayısını döner.
export const hataliIsleriGonder = async (
  vt: Veritabani,
  site: Site,
  ertele: Ertele,
): Promise<number> => {
  const ayarlar = await siteninMagazaAyarlari(vt, site);
  const acik = bildirimAcikMi(ayarlar, "hatali-is");
  const alicilar = acik ? await bildirimAlicilari(vt, ayarlar) : [];
  return vt.transaction(async (islem) => {
    await islem.execute(sql`select pg_advisory_xact_lock(hashtext('hatali_is_bildirimi'))`);
    const bekleyenler = await islem
      .select({ kimlik: arkaPlanIsleri.kimlik, tur: arkaPlanIsleri.tur })
      .from(arkaPlanIsleri)
      .where(and(eq(arkaPlanIsleri.durum, isDurumu.hata), isNull(arkaPlanIsleri.bildirim_zamani)));
    if (bekleyenler.length === 0) return 0;
    const isle = () =>
      islem
        .update(arkaPlanIsleri)
        .set({ bildirim_zamani: sql`now()` })
        // Okumayla güncelleme arasında yeniden kuyruğa alınan iş işaretlenmez (kart 0059 bağımsız kontrolü).
        .where(
          and(
            inArray(
              arkaPlanIsleri.kimlik,
              bekleyenler.map((satir) => satir.kimlik),
            ),
            eq(arkaPlanIsleri.durum, isDurumu.hata),
            isNull(arkaPlanIsleri.bildirim_zamani),
          ),
        );
    if (!acik) {
      await isle();
      return 0;
    }
    // Son gönderimden bu yana bir saat geçmediyse kalan süre kadar ertelenir; aynı ana tek iş (anahtar). Son gönderim
    // e-posta kaydından okunur: hatalı işi yeniden denemek ya da silmek aralığı sıfırlamaz.
    const [son] = await islem
      .select({
        an: sql<
          string | null
        >`to_char(max(${epostaKayitlari.olusturulma_zamani}) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US')`,
        kalan: sql<
          number | null
        >`ceil(extract(epoch from (max(${epostaKayitlari.olusturulma_zamani}) + make_interval(secs => ${yoneticiBildirimSinirlari.hataliIsAraligiSaniye})) - now()))::int`,
      })
      .from(epostaKayitlari)
      .where(eq(epostaKayitlari.sablon, "yonetici-hatali-is"));
    if (son?.kalan !== null && son?.kalan !== undefined && son.kalan > 0) {
      await ertele(
        islem,
        son.kalan + yoneticiBildirimSinirlari.stokErtelemePayiSaniye,
        `yonetici-hatali-is:${son.an}`,
      );
      return 0;
    }
    const sayilar = new Map<string, number>();
    for (const { tur } of bekleyenler) sayilar.set(tur, (sayilar.get(tur) ?? 0) + 1);
    const veri: YoneticiBildirimVerisi["hatali-is"] = {
      turler: [...sayilar].map(([tur, sayi]) => ({ tur, sayi })),
    };
    await bildirimEpostalariniYaz(islem, {
      bildirim: "hatali-is",
      // Aynı iş yeniden kuyruğa alınıp yine düşebilir: anahtar gönderim başına yenidir. Gönderim ve işaretleme aynı
      // işlemdedir, iş yeniden çalışsa da aynı hatalı işler ikinci e-postaya girmez.
      anahtar: `hatali-is:${randomUUID()}`,
      veri,
      alicilar,
    });
    await isle();
    return bekleyenler.length;
  });
};
