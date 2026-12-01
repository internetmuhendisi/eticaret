// Trendyol'a sipariş bildirimleri (kart 0390, karar 0235). Yalnız arka plan işi çağırır (isler.ts): Trendyol'a istek
// gönderir. Bekleyen satırlar sırayla gider; aynı anda tek iş (ayrı bağlantıdaki danışma kilidi, kart 0388'in kalıbı:
// Trendyol'u beklerken hiçbir satır kilitli kalmaz).
// - hazirla: paket durumu Picking. Paketin fatura bildirimi varsa atlanır (fatura Picking'i kendisi gönderir; Invoiced'tan
//   sonra giden Picking reddedilirdi).
// - fatura: önce paket Trendyol'da hâlâ yeniyse Picking (reddi bağlantıyı durdurmaz, satırın notu olur), sonra faturanın
//   bağlantısı (herkese açık, tahmin edilemez belirteçli adres; 409 "zaten var" gönderilmiş sayılır). Bağlantı
//   gönderilirken satır "gonderiliyor"dur: fatura kancası faturanın değişmesini reddeder (bağlantı yoldayken fatura
//   kaldırılsa bağlantı 404 verirdi). Bağlantı gidince satır gönderildi olur ve "faturalandi" satırı yazılır.
// - faturalandi: paket Invoiced (fatura numarası belgedeki biçimdeyse onunla). Kendi satırıdır: ulaşılamazsa beklemede
//   kalır, yeniden denenir.
// - tedarik-edilemedi: paketin bütün satırları adetleriyle, neden kodu kayıttan.
// Trendyol isteği reddederse (400) satır "hata" olur, nedeni Trendyol'un metniyle; siparişleri görenlere panel bildirimi
// gider. Ulaşılamazsa iş hata verir, kuyruk yeniden dener, hakkı bitince hatalı işlere düşer; satır bekler. Satır
// gönderilirken yeniden istendiyse (sürümü arttı) bekler, sonraki iş gönderir.
import { and, asc, eq, sql } from "drizzle-orm";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { type TrendyolSiparisBildirimTuru, trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { siparisler } from "../../moduller/siparis/model.ts";
import { panelBildirimiYaz } from "../../moduller/yonetici-bildirimi/panel.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import {
  trendyolFaturaBaglantilari,
  trendyolSiparisBildirimleri,
  trendyolSiparisleri,
  trendyolSiparisSatirlari,
} from "./model.ts";
import { TrendyolHatasi, type TrendyolIstemcisi, trendyolFaturaNumarasiMi } from "./trendyol.ts";

const partiSiniri = 100;

// Faturanın herkese açık bağlantısı (kapının ucu: cekirdek/kapi/herkese-acik/trendyol-fatura.ts).
export const faturaBaglantisiYolu = (belirtec: string): string =>
  `/kapi/herkese-acik/trendyol-fatura?b=${encodeURIComponent(belirtec)}`;

// Aynı paketin işleri sırayla: hazırlama faturadan, fatura faturalandıdan, hepsi tedarik edilemediden önce.
const turSirasi: Record<TrendyolSiparisBildirimTuru, number> = {
  hazirla: 0,
  fatura: 1,
  faturalandi: 2,
  "tedarik-edilemedi": 3,
};

const reddiMi = (hata: unknown): hata is TrendyolHatasi =>
  hata instanceof TrendyolHatasi && hata.tur === "istek";

export const trendyolSiparisBildirimGonderimi = (site: Site) => {
  type Satir = typeof trendyolSiparisBildirimleri.$inferSelect;

  const satirKosulu = (satir: Satir) =>
    and(
      eq(trendyolSiparisBildirimleri.paket_kimligi, satir.paket_kimligi),
      eq(trendyolSiparisBildirimleri.tur, satir.tur),
      eq(trendyolSiparisBildirimleri.surum, satir.surum),
    );

  // Satırı bitirir; yalnız okunan sürümdeyse (arada yeniden istenen satır beklemede kalır).
  const satiriBitir = async (
    vt: Veritabani,
    satir: Satir,
    alanlar: { durum: "gonderildi" | "hata"; hata?: string | null },
  ): Promise<boolean> => {
    const bitti = await vt
      .update(trendyolSiparisBildirimleri)
      .set({
        durum: alanlar.durum,
        hata: alanlar.hata ?? null,
        ...(alanlar.durum === "gonderildi" ? { gonderilme_zamani: sql`now()` } : {}),
      })
      .where(satirKosulu(satir))
      .returning({ tur: trendyolSiparisBildirimleri.tur });
    return bitti.length > 0;
  };

  // Trendyol'un reddi: satır hata olur ve siparişi görenlere panel bildirimi gider (aynı ret bir kez).
  const reddiYaz = async (vt: Veritabani, satir: Satir, hata: TrendyolHatasi) => {
    await vt.transaction(async (islem) => {
      const bitti = await islem
        .update(trendyolSiparisBildirimleri)
        .set({ durum: "hata", hata: hata.message })
        .where(satirKosulu(satir))
        .returning({ tur: trendyolSiparisBildirimleri.tur });
      if (bitti.length === 0) return;
      const [s] = await islem
        .select({ kimlik: siparisler.kimlik })
        .from(siparisler)
        .where(
          and(
            eq(siparisler.kaynak, "trendyol"),
            eq(siparisler.kanal_numarasi, satir.paket_kimligi),
          ),
        );
      await panelBildirimiYaz(islem, {
        bildirim: "trendyol-siparis-ret",
        anahtar: `trendyol-siparis-ret:${satir.paket_kimligi}:${satir.tur}:${satir.surum}`,
        kayit: s?.kimlik ?? null,
        ozet: { tur: satir.tur as TrendyolSiparisBildirimTuru },
      });
    });
  };

  // Trendyol'da paketin son görülen durumu (çekmenin yazdığı).
  const paketDurumu = async (vt: Veritabani, paket: string) =>
    (
      await vt
        .select({ durum: trendyolSiparisleri.durum })
        .from(trendyolSiparisleri)
        .where(eq(trendyolSiparisleri.paket_kimligi, paket))
    )[0]?.durum;

  const paketinFaturasi = async (vt: Veritabani, paket: string) =>
    (
      await vt
        .select({
          numara: siparisler.fatura_numarasi,
          dosya: siparisler.fatura_dosyasi,
          belirtec: trendyolFaturaBaglantilari.belirtec,
        })
        .from(siparisler)
        .leftJoin(
          trendyolFaturaBaglantilari,
          eq(trendyolFaturaBaglantilari.siparis_kimligi, siparisler.kimlik),
        )
        .where(and(eq(siparisler.kaynak, "trendyol"), eq(siparisler.kanal_numarasi, paket)))
    )[0];

  const faturayiGonder = async (vt: Veritabani, istemci: TrendyolIstemcisi, satir: Satir) => {
    // Satırı tutar: bundan sonra fatura değişmez (kanca "gonderiliyor"u da reddeder). Arada yeniden istenen ya da
    // kaldırılan satır tutulamaz, atlanır.
    const tutulan = await vt
      .update(trendyolSiparisBildirimleri)
      .set({ durum: "gonderiliyor" })
      .where(and(satirKosulu(satir), eq(trendyolSiparisBildirimleri.durum, "bekliyor")))
      .returning({ tur: trendyolSiparisBildirimleri.tur });
    if (tutulan.length === 0) return;
    const birak = () =>
      vt
        .update(trendyolSiparisBildirimleri)
        .set({ durum: "bekliyor" })
        .where(and(satirKosulu(satir), eq(trendyolSiparisBildirimleri.durum, "gonderiliyor")));
    try {
      const f = await paketinFaturasi(vt, satir.paket_kimligi);
      // Tutulmuş satırın faturası değişemez; dosyasız ya da kaldırılmış fatura buraya gelmez (kanca satırı siler).
      if (f === undefined || f.dosya === null || f.belirtec === null || f.numara === null) {
        await vt.delete(trendyolSiparisBildirimleri).where(satirKosulu(satir));
        return;
      }
      const adres = siteAdresi(site.kimlik);
      if (adres === undefined) throw new Error("Sitenin adresi yok: fatura bağlantısı kurulamaz.");
      let not: string | null = null;
      if ((await paketDurumu(vt, satir.paket_kimligi)) === "Created") {
        try {
          await istemci.paketDurumu({ paket: satir.paket_kimligi, durum: "Picking" });
        } catch (hata) {
          if (!reddiMi(hata)) throw hata;
          not = hata.message;
        }
      }
      const faturaNumarasi = trendyolFaturaNumarasiMi(f.numara) ? f.numara : undefined;
      try {
        await istemci.faturaBaglantisi({
          paket: satir.paket_kimligi,
          baglanti: `${adres}${faturaBaglantisiYolu(f.belirtec)}`,
          ...(faturaNumarasi === undefined ? {} : { faturaNumarasi }),
        });
      } catch (hata) {
        // 409: paketin faturası zaten var (aynı bağlantı daha önce gitmiş olabilir: zaman aşımına uğramış istek).
        if (!(hata instanceof TrendyolHatasi && hata.durum === 409)) throw hata;
      }
      await vt.transaction(async (islem) => {
        await islem
          .update(trendyolSiparisBildirimleri)
          .set({ durum: "gonderildi", hata: not, gonderilme_zamani: sql`now()` })
          .where(satirKosulu(satir));
        await islem
          .insert(trendyolSiparisBildirimleri)
          .values({ paket_kimligi: satir.paket_kimligi, tur: "faturalandi" })
          .onConflictDoNothing();
      });
    } catch (hata) {
      // Ret (400) satırı hata yapar (fatura yeniden yazılınca yeniden denenir); öteki hatada satır beklemeye döner.
      if (reddiMi(hata)) {
        await reddiYaz(vt, satir, hata);
        return;
      }
      await birak();
      throw hata;
    }
  };

  const gonder = async (vt: Veritabani, istemci: TrendyolIstemcisi, satir: Satir) => {
    if (satir.tur === "fatura") {
      await faturayiGonder(vt, istemci, satir);
      return;
    }
    try {
      if (satir.tur === "hazirla") {
        const [fatura] = await vt
          .select({ tur: trendyolSiparisBildirimleri.tur })
          .from(trendyolSiparisBildirimleri)
          .where(
            and(
              eq(trendyolSiparisBildirimleri.paket_kimligi, satir.paket_kimligi),
              eq(trendyolSiparisBildirimleri.tur, "fatura"),
            ),
          );
        if (fatura === undefined) {
          await istemci.paketDurumu({ paket: satir.paket_kimligi, durum: "Picking" });
        }
      } else if (satir.tur === "faturalandi") {
        const f = await paketinFaturasi(vt, satir.paket_kimligi);
        const faturaNumarasi =
          f?.numara !== null && f?.numara !== undefined && trendyolFaturaNumarasiMi(f.numara)
            ? f.numara
            : undefined;
        await istemci.paketDurumu({
          paket: satir.paket_kimligi,
          durum: "Invoiced",
          ...(faturaNumarasi === undefined ? {} : { faturaNumarasi }),
        });
      } else {
        const satirlar = await vt
          .select({
            lineId: trendyolSiparisSatirlari.satir_kimligi,
            quantity: trendyolSiparisSatirlari.adet,
          })
          .from(trendyolSiparisSatirlari)
          .where(eq(trendyolSiparisSatirlari.paket_kimligi, satir.paket_kimligi));
        await istemci.tedarikEdilemedi({
          paket: satir.paket_kimligi,
          satirlar: satirlar.map((x) => ({ lineId: Number(x.lineId), quantity: x.quantity })),
          neden: trendyolAyari.tedarikEdilemediNedeni,
        });
      }
      await satiriBitir(vt, satir, { durum: "gonderildi" });
    } catch (hata) {
      // Trendyol isteği reddetti: aynı istek yine reddedilir, satır hatayla kalır (panelde ve bildirimde görünür).
      if (reddiMi(hata)) {
        await reddiYaz(vt, satir, hata);
        return;
      }
      throw hata;
    }
  };

  const isle = async (vt: Veritabani, istemci: TrendyolIstemcisi): Promise<number> => {
    // Kilit alındıysa başka iş çalışmıyor: "gonderiliyor"da kalan satır yarıda kalmış işindir (süreç öldü), beklemeye
    // döner. Bağlantı gitmişse yeniden gönderim 409 alır, gönderilmiş sayılır.
    await vt
      .update(trendyolSiparisBildirimleri)
      .set({ durum: "bekliyor" })
      .where(eq(trendyolSiparisBildirimleri.durum, "gonderiliyor"));
    let sayi = 0;
    // Bağlantıdan sonra yazılan "faturalandi" aynı işte gider: bekleyen kalmayana kadar (en çok iki tur).
    for (let tur = 0; tur < 2; tur += 1) {
      const satirlar = await vt
        .select()
        .from(trendyolSiparisBildirimleri)
        .where(eq(trendyolSiparisBildirimleri.durum, "bekliyor"))
        .orderBy(asc(trendyolSiparisBildirimleri.istek_zamani))
        .limit(partiSiniri);
      if (satirlar.length === 0) break;
      satirlar.sort(
        (a, b) =>
          a.paket_kimligi.localeCompare(b.paket_kimligi) ||
          turSirasi[a.tur as TrendyolSiparisBildirimTuru] -
            turSirasi[b.tur as TrendyolSiparisBildirimTuru],
      );
      for (const satir of satirlar) await gonder(vt, istemci, satir);
      sayi += satirlar.length;
    }
    return sayi;
  };

  const gonderBekleyenleri = (vt: Veritabani, istemci: TrendyolIstemcisi): Promise<number> =>
    vt.transaction(async (kilit) => {
      await kilit.execute(
        sql`select pg_advisory_xact_lock(hashtext('trendyol_siparis_bildirimi'))`,
      );
      return isle(vt, istemci);
    });

  return { gonderBekleyenleri };
};
