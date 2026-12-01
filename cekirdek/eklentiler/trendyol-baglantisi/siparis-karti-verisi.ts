// Sipariş ayrıntısının Trendyol kartının verisi (kart 0389, 0390; karar 0234, 0235; taslak "Ekran: Trendyol
// siparişinin ayrıntısı"): paketin Trendyol'daki sipariş ve paket numarası, son durumu, Trendyol'a giden bildirimler
// (hazırlama, fatura, tedarik edilemedi) ve iadeler; panelin yapabileceği işler. Trendyol'a istek göndermez.
import { and, asc, eq } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import {
  type TrendyolSiparisBildirimTuru,
  trendyolAyari,
  trendyolPaketDurumlari,
  type trendyolSiparisBildirimDurumlari,
} from "../../kayitlar/eklentiler.ts";
import { siteninBicimleyicisi } from "../../metinler/site-metni.ts";
import { siparisGecmisi, siparisler } from "../../moduller/siparis/model.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolIadeleri, trendyolSiparisBildirimleri, trendyolSiparisleri } from "./model.ts";

export type TrendyolPaketDurumu =
  | { bilinen: (typeof trendyolPaketDurumlari)[number] }
  | { yazi: string };
const durumu = (durum: string): TrendyolPaketDurumu => {
  const bilinen = trendyolPaketDurumlari.find((x) => x === durum);
  return bilinen === undefined ? { yazi: durum } : { bilinen };
};

export type TrendyolSiparisKartiVerisi = {
  numara: string;
  siparisNumarasi: string;
  paketNumarasi: string;
  durum: TrendyolPaketDurumu;
  guncellenme: string;
  // Trendyol'a giden bildirimler: tür, durum (bekliyor, gonderildi, hata), Trendyol'un ret metni ve gönderilme anı.
  bildirimler: {
    tur: TrendyolSiparisBildirimTuru;
    durum: (typeof trendyolSiparisBildirimDurumlari)[number];
    hata: string | null;
    zaman: string | null;
  }[];
  // Trendyol'daki iadeler: iade başına kalem sayısı, Trendyol'daki durumu ve sitede yapılıp yapılmadığı.
  iadeler: { kimlik: string; durum: string; adet: number; yapildi: boolean }[];
  // Panelin yapabileceği işler (izinle süzülmüş).
  hazirlanabilir: boolean;
  tedarikEdilemediBildirilebilir: boolean;
  stokTamamlanabilir: boolean;
  hazirlaniyor: boolean;
};

export const trendyolSiparisKartiVerisi = async (
  vt: Veritabani,
  site: Site,
  siparis: string,
  izinler: { yonet: boolean; iade: boolean },
): Promise<TrendyolSiparisKartiVerisi | undefined> => {
  const [satir] = await vt
    .select({
      paket: trendyolSiparisleri.paket_kimligi,
      trendyolNumarasi: trendyolSiparisleri.trendyol_numarasi,
      durum: trendyolSiparisleri.durum,
      guncellenme: trendyolSiparisleri.guncellenme_zamani,
      numara: siparisler.numara,
      siparisDurumu: siparisler.durum,
      stokYetmedi: siparisler.stok_yetmedi,
    })
    .from(trendyolSiparisleri)
    .innerJoin(siparisler, eq(siparisler.kimlik, trendyolSiparisleri.siparis_kimligi))
    .where(eq(trendyolSiparisleri.siparis_kimligi, siparis));
  if (satir === undefined) return undefined;
  const b = siteninBicimleyicisi(site.ayarlar);
  const [bildirimler, iadeKalemleri, gecmis] = await Promise.all([
    vt
      .select()
      .from(trendyolSiparisBildirimleri)
      .where(eq(trendyolSiparisBildirimleri.paket_kimligi, satir.paket))
      .orderBy(asc(trendyolSiparisBildirimleri.istek_zamani)),
    vt
      .select()
      .from(trendyolIadeleri)
      .where(eq(trendyolIadeleri.paket_kimligi, satir.paket))
      .orderBy(asc(trendyolIadeleri.ilk_gorulme_zamani), asc(trendyolIadeleri.kalem_kimligi)),
    // Hazırlamaya alındı mı (çekirdeğin geçmişi).
    vt
      .select({ kimlik: siparisGecmisi.kimlik })
      .from(siparisGecmisi)
      .where(
        and(
          eq(siparisGecmisi.siparis_kimligi, siparis),
          eq(siparisGecmisi.neden, "hazirlamaya-alindi"),
        ),
      )
      .limit(1),
  ]);
  const iadeler = new Map<
    string,
    { kimlik: string; durum: string; adet: number; yapildi: boolean }
  >();
  for (const k of iadeKalemleri) {
    const anahtar = `${k.iade_kimligi}:${k.durum}`;
    const onceki = iadeler.get(anahtar);
    iadeler.set(anahtar, {
      kimlik: k.iade_kimligi,
      durum: k.durum,
      adet: (onceki?.adet ?? 0) + 1,
      yapildi: (onceki?.yapildi ?? true) && k.iade_zamani !== null,
    });
  }
  // Faturası yazılmış pakette fatura Picking'i kendisi gönderir; Trendyol'da faturalanmış paket iptal edilmez.
  const fatura = bildirimler.find((x) => x.tur === "fatura");
  const faturalandi = fatura?.durum === "gonderiliyor" || fatura?.durum === "gonderildi";
  const hazirlanmaz =
    satir.siparisDurumu !== "hazirlaniyor" ||
    gecmis.length > 0 ||
    fatura !== undefined ||
    !["Created", "Awaiting"].includes(satir.durum);
  return {
    numara: satir.numara,
    siparisNumarasi: satir.trendyolNumarasi,
    paketNumarasi: satir.paket,
    durum: durumu(satir.durum),
    guncellenme: b.tarihSaat(satir.guncellenme),
    bildirimler: bildirimler.map((x) => ({
      tur: x.tur as TrendyolSiparisBildirimTuru,
      durum: x.durum as TrendyolSiparisKartiVerisi["bildirimler"][number]["durum"],
      hata: x.hata,
      zaman: x.gonderilme_zamani === null ? null : b.tarihSaat(x.gonderilme_zamani),
    })),
    iadeler: [...iadeler.values()].map((x) => ({
      ...x,
      yapildi: x.yapildi && x.durum === trendyolAyari.iadeKabulDurumu,
    })),
    hazirlanabilir: izinler.yonet && !hazirlanmaz && !satir.stokYetmedi,
    tedarikEdilemediBildirilebilir:
      izinler.iade && satir.siparisDurumu === "hazirlaniyor" && !faturalandi,
    // Kanalda kargoya verilmiş ya da teslim edilmiş siparişin stoğu da düşürülür (yalnız stok, hazırlama yok).
    stokTamamlanabilir:
      izinler.yonet &&
      satir.stokYetmedi &&
      ["hazirlaniyor", "kargoda", "teslim-edildi"].includes(satir.siparisDurumu),
    hazirlaniyor: satir.siparisDurumu === "hazirlaniyor",
  };
};
