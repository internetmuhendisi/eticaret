// Trendyol'a sipariş bildirimleri (kart 0390, karar 0235). Yalnız arka plan işi çağırır (isler.ts): Trendyol'a istek
// gönderir. Bekleyen satırlar sırayla gider; aynı anda tek iş (ayrı bağlantıdaki danışma kilidi, kart 0388'in kalıbı:
// Trendyol'u beklerken hiçbir satır kilitli kalmaz).
// - hazirla: paket durumu Picking.
// - fatura: önce paket Trendyol'da hâlâ yeniyse Picking, sonra faturanın bağlantısı (herkese açık, tahmin edilemez
//   belirteçli adres; 409 "zaten var" gönderilmiş sayılır), sonra Invoiced (fatura numarası belgedeki biçimdeyse
//   onunla). Bağlantı gidince satır gönderildi olur: fatura bundan sonra değiştirilemez (kanca). Invoiced'ın reddi
//   satırın hatasına yazılır, bağlantı gitmiş sayılır.
// - tedarik-edilemedi: paketin bütün satırları adetleriyle, neden kodu kayıttan.
// Trendyol isteği reddederse (400) satır "hata" olur, nedeni Trendyol'un metniyle; ulaşılamazsa iş hata verir, kuyruk
// yeniden dener, hakkı bitince hatalı işlere düşer. Satır gönderilirken değiştiyse (fatura yeniden yazıldı) bekler.
import { and, asc, eq, sql } from "drizzle-orm";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { siparisler } from "../../moduller/siparis/model.ts";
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

export const trendyolSiparisBildirimGonderimi = (site: Site) => {
  type Satir = typeof trendyolSiparisBildirimleri.$inferSelect;

  const satiriBitir = async (
    vt: Veritabani,
    satir: Satir,
    alanlar: { durum: "gonderildi" | "hata"; hata?: string | null },
  ) => {
    await vt
      .update(trendyolSiparisBildirimleri)
      .set({
        durum: alanlar.durum,
        hata: alanlar.hata ?? null,
        ...(alanlar.durum === "gonderildi" ? { gonderilme_zamani: sql`now()` } : {}),
      })
      .where(
        and(
          eq(trendyolSiparisBildirimleri.paket_kimligi, satir.paket_kimligi),
          eq(trendyolSiparisBildirimleri.tur, satir.tur),
          eq(trendyolSiparisBildirimleri.durum, "bekliyor"),
          eq(trendyolSiparisBildirimleri.surum, satir.surum),
        ),
      );
  };

  // Trendyol'da paketin son görülen durumu (çekmenin yazdığı).
  const paketDurumu = async (vt: Veritabani, paket: string) =>
    (
      await vt
        .select({ durum: trendyolSiparisleri.durum })
        .from(trendyolSiparisleri)
        .where(eq(trendyolSiparisleri.paket_kimligi, paket))
    )[0]?.durum;

  const faturayiGonder = async (vt: Veritabani, istemci: TrendyolIstemcisi, satir: Satir) => {
    const [s] = await vt
      .select({
        kimlik: siparisler.kimlik,
        numara: siparisler.fatura_numarasi,
        tarih: siparisler.fatura_tarihi,
        dosya: siparisler.fatura_dosyasi,
        belirtec: trendyolFaturaBaglantilari.belirtec,
      })
      .from(siparisler)
      .leftJoin(
        trendyolFaturaBaglantilari,
        eq(trendyolFaturaBaglantilari.siparis_kimligi, siparisler.kimlik),
      )
      .where(
        and(eq(siparisler.kaynak, "trendyol"), eq(siparisler.kanal_numarasi, satir.paket_kimligi)),
      );
    // Fatura sonradan kaldırıldıysa ya da dosyası yoksa gidecek bir şey yok: kanca satırı zaten siler.
    if (s === undefined || s.dosya === null || s.belirtec === null || s.numara === null) {
      await vt
        .delete(trendyolSiparisBildirimleri)
        .where(
          and(
            eq(trendyolSiparisBildirimleri.paket_kimligi, satir.paket_kimligi),
            eq(trendyolSiparisBildirimleri.tur, "fatura"),
            eq(trendyolSiparisBildirimleri.durum, "bekliyor"),
          ),
        );
      return;
    }
    const adres = siteAdresi(site.kimlik);
    if (adres === undefined) throw new Error("Sitenin adresi yok: fatura bağlantısı kurulamaz.");
    // Hâlâ yeni paket önce hazırlanıyor olur; Trendyol bunu reddederse bağlantı yine gider (ret Invoiced'ınki gibi
    // satırın notudur).
    let not: string | null = null;
    if ((await paketDurumu(vt, satir.paket_kimligi)) === "Created") {
      try {
        await istemci.paketDurumu({ paket: satir.paket_kimligi, durum: "Picking" });
      } catch (hata) {
        if (!(hata instanceof TrendyolHatasi && hata.tur === "istek")) throw hata;
        not = hata.message;
      }
    }
    const faturaNumarasi = trendyolFaturaNumarasiMi(s.numara) ? s.numara : undefined;
    try {
      await istemci.faturaBaglantisi({
        paket: satir.paket_kimligi,
        baglanti: `${adres}${faturaBaglantisiYolu(s.belirtec)}`,
        ...(faturaNumarasi === undefined ? {} : { faturaNumarasi }),
      });
    } catch (hata) {
      // 409: paketin faturası zaten var (aynı bağlantı daha önce gitmiş olabilir: zaman aşımına uğramış istek).
      if (!(hata instanceof TrendyolHatasi && hata.durum === 409)) throw hata;
    }
    await satiriBitir(vt, satir, { durum: "gonderildi", hata: not });
    try {
      await istemci.paketDurumu({
        paket: satir.paket_kimligi,
        durum: "Invoiced",
        ...(faturaNumarasi === undefined ? {} : { faturaNumarasi }),
      });
    } catch (hata) {
      if (!(hata instanceof TrendyolHatasi && hata.tur === "istek")) throw hata;
      await vt
        .update(trendyolSiparisBildirimleri)
        .set({ hata: hata.message })
        .where(
          and(
            eq(trendyolSiparisBildirimleri.paket_kimligi, satir.paket_kimligi),
            eq(trendyolSiparisBildirimleri.tur, "fatura"),
          ),
        );
    }
  };

  const gonder = async (vt: Veritabani, istemci: TrendyolIstemcisi, satir: Satir) => {
    try {
      if (satir.tur === "hazirla") {
        await istemci.paketDurumu({ paket: satir.paket_kimligi, durum: "Picking" });
      } else if (satir.tur === "tedarik-edilemedi") {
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
      } else {
        await faturayiGonder(vt, istemci, satir);
        return;
      }
      await satiriBitir(vt, satir, { durum: "gonderildi" });
    } catch (hata) {
      // Trendyol isteği reddetti: aynı istek yine reddedilir, satır hatayla kalır (panelde görünür).
      if (hata instanceof TrendyolHatasi && hata.tur === "istek") {
        await satiriBitir(vt, satir, { durum: "hata", hata: hata.message });
        return;
      }
      throw hata;
    }
  };

  const isle = async (vt: Veritabani, istemci: TrendyolIstemcisi): Promise<number> => {
    const satirlar = await vt
      .select()
      .from(trendyolSiparisBildirimleri)
      .where(eq(trendyolSiparisBildirimleri.durum, "bekliyor"))
      .orderBy(asc(trendyolSiparisBildirimleri.istek_zamani), asc(trendyolSiparisBildirimleri.tur))
      .limit(partiSiniri);
    // Bir paketin işleri sırayla: hazırlama faturadan, ikisi tedarik edilemediden önce.
    const sira = { hazirla: 0, fatura: 1, "tedarik-edilemedi": 2 } as const;
    satirlar.sort(
      (a, b) =>
        a.paket_kimligi.localeCompare(b.paket_kimligi) ||
        sira[a.tur as keyof typeof sira] - sira[b.tur as keyof typeof sira],
    );
    for (const satir of satirlar) await gonder(vt, istemci, satir);
    return satirlar.length;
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
