// Trendyol sayfasının sunucuda okunan verisi (kart 0386). Trendyol'a istek göndermez: bağlantı durumu ve Trendyol'un
// verisi sitede saklıdır (durum.ts, model.ts). Tarih ve sayı sitenin biçimiyle burada yazılır.
import { and, eq, gte, isNotNull, isNull, like, sql } from "drizzle-orm";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model";
import { calisanSite } from "../../../ayar-semasi/calisan-site";
import { isDurumu } from "../../../kayitlar/arka-plan";
import { gununBasi, takvimGunu } from "../../../metinler/bicimleyici";
import { bicim } from "../../../metinler/site-metni";
import { siparisler } from "../../../moduller/siparis/model";
import { siteninVeritabani, type Veritabani } from "../../../veritabani/baglanti";
import { trendyolBaglantiDurumunuOku, trendyolHazirligi } from "../durum";
import {
  trendyolKategorileri,
  trendyolMarkalari,
  trendyolSiparisleri,
  trendyolStokFiyatDegisiklikleri,
} from "../model";

export type TrendyolDurumVerisi = {
  hazirlik: "bagli-degil" | "hazir";
  baglanti: "bagli" | "ulasilamiyor" | "bilinmiyor";
  sonBasarili: string | null;
  kategoriler: { sayi: string; an: string } | null;
  markalar: { sayi: string; an: string } | null;
  // Stok ve fiyat eşitlemesi (kart 0388): son başarılı gönderim ve sırada bekleyen değişiklik sayısı; son taramanın
  // uyuşmazlığı (kancanın kaçırdığı fark); Trendyol işlerinin hatalı olanları.
  esitleme: {
    stok: { son: string | null; bekleyen: number; bekleyenYazi: string };
    fiyat: { son: string | null; bekleyen: number; bekleyenYazi: string };
    tarama: { an: string; uyusmazlik: string } | null;
    hataliIs: number;
    hataliIsYazi: string;
    bekleyenToplamYazi: string;
    // Siparişler (kart 0389): son başarılı çekme, bugün (sitenin saat diliminde) gelen Trendyol siparişi ve siparişe
    // çevrilemeyen paket sayısı (eşleşmeyen barkod, başka para birimi).
    siparisler: {
      son: string | null;
      bugunYazi: string;
      kurulamayan: number;
      kurulamayanYazi: string;
    };
  };
};

const ozet = async (
  vt: Veritabani,
  tablo: typeof trendyolKategorileri | typeof trendyolMarkalari,
) => {
  const [satir] = await vt
    .select({
      sayi: sql<number>`count(*) filter (where ${tablo.kalkma_zamani} is null)::int`,
      an: sql<Date | null>`max(${tablo.guncellenme_zamani})`,
    })
    .from(tablo);
  return satir === undefined || satir.an === null ? null : satir;
};

// Kapalı eklentide sayfa zaten açılmaz (sayfa ağacının eklenti alanı).
export const trendyolDurumVerisi = async (
  vt: Veritabani = siteninVeritabani(),
): Promise<TrendyolDurumVerisi> => {
  const site = calisanSite();
  const b = bicim();
  const bugununBasi = gununBasi(
    takvimGunu(new Date(), site.ayarlar.saatDilimi),
    site.ayarlar.saatDilimi,
  );
  const [durum, kategoriler, markalar, bekleyenler, hatalilar, bugunku, kurulamayanlar] =
    await Promise.all([
      trendyolBaglantiDurumunuOku(vt),
      ozet(vt, trendyolKategorileri),
      ozet(vt, trendyolMarkalari),
      vt
        .select({
          tur: trendyolStokFiyatDegisiklikleri.tur,
          sayi: sql<number>`count(distinct ${trendyolStokFiyatDegisiklikleri.birim_kimligi})::int`,
        })
        .from(trendyolStokFiyatDegisiklikleri)
        .groupBy(trendyolStokFiyatDegisiklikleri.tur),
      vt
        .select({ sayi: sql<number>`count(*)::int` })
        .from(arkaPlanIsleri)
        .where(
          and(eq(arkaPlanIsleri.durum, isDurumu.hata), like(arkaPlanIsleri.tur, "trendyol-%")),
        ),
      vt
        .select({ sayi: sql<number>`count(*)::int` })
        .from(siparisler)
        .where(
          and(eq(siparisler.kaynak, "trendyol"), gte(siparisler.olusturma_zamani, bugununBasi)),
        ),
      vt
        .select({ sayi: sql<number>`count(*)::int` })
        .from(trendyolSiparisleri)
        .where(
          and(isNull(trendyolSiparisleri.siparis_kimligi), isNotNull(trendyolSiparisleri.hata)),
        ),
    ]);
  const kurulamayan = kurulamayanlar[0]?.sayi ?? 0;
  const bekleyen = (tur: string) => bekleyenler.find((x) => x.tur === tur)?.sayi ?? 0;
  const hataliIs = hatalilar[0]?.sayi ?? 0;
  const basarili = durum?.son_basarili_zaman ?? null;
  const basarisiz = durum?.son_basarisiz_zaman ?? null;
  const baglanti =
    basarili === null && basarisiz === null
      ? "bilinmiyor"
      : basarisiz !== null && (basarili === null || basarisiz > basarili)
        ? "ulasilamiyor"
        : "bagli";
  const yaz = (o: { sayi: number; an: Date | string | null } | null) =>
    o === null || o.an === null ? null : { sayi: b.sayi(o.sayi), an: b.tarihSaat(new Date(o.an)) };
  return {
    hazirlik: trendyolHazirligi(site) === "hazir" ? "hazir" : "bagli-degil",
    baglanti,
    sonBasarili: basarili === null ? null : b.tarihSaat(basarili),
    kategoriler: yaz(kategoriler),
    markalar: yaz(markalar),
    esitleme: {
      stok: {
        son: durum?.son_stok_zamani == null ? null : b.tarihSaat(durum.son_stok_zamani),
        bekleyen: bekleyen("stok"),
        bekleyenYazi: b.sayi(bekleyen("stok")),
      },
      fiyat: {
        son: durum?.son_fiyat_zamani == null ? null : b.tarihSaat(durum.son_fiyat_zamani),
        bekleyen: bekleyen("fiyat"),
        bekleyenYazi: b.sayi(bekleyen("fiyat")),
      },
      tarama:
        durum?.son_stok_taramasi_zamani == null
          ? null
          : {
              an: b.tarihSaat(durum.son_stok_taramasi_zamani),
              uyusmazlik: b.sayi(durum.son_stok_taramasi_uyusmazlik ?? 0),
            },
      hataliIs,
      hataliIsYazi: b.sayi(hataliIs),
      bekleyenToplamYazi: b.sayi(bekleyen("stok") + bekleyen("fiyat")),
      siparisler: {
        son:
          durum?.son_siparis_cekme_zamani == null
            ? null
            : b.tarihSaat(durum.son_siparis_cekme_zamani),
        bugunYazi: b.sayi(bugunku[0]?.sayi ?? 0),
        kurulamayan,
        kurulamayanYazi: b.sayi(kurulamayan),
      },
    },
  };
};
