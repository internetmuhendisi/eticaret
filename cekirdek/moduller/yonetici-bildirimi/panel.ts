// Panelin içindeki bildirimler (kart 0280, karar 0198). Yönetici bildirimi olayla aynı işlemde yazılırken
// (yoneticiBildirimiYaz) o olayın iznine sahip her silinmemiş yöneticiye bir satır yazılır. Panel bildirimi her zaman
// açıktır: e-postanın açık-kapalı ayarı ve alıcı adresleri onu etkilemez (karar 0185). Satır kişisel veri taşımaz:
// ilgili kaydın kimliği ve kişisel olmayan özet; metin okunurken kayıttan kurulur (sipariş kişisel bilgisi silinince
// adı da görünmez). Okurken ve okundu yaparken izin yeniden sorulur: izni sonradan alınan yönetici o bildirimleri
// görmez. Arka plan süreci de yükler (temizlik): içe aktarmalar uzantılıdır.

import { and, count, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import type { TrendyolSiparisBildirimTuru } from "../../kayitlar/eklentiler.ts";
import {
  type OlayHaberiTuru,
  type PanelBildirimTuru,
  panelBildirimIzni,
  panelBildirimSinirlari,
  panelBildirimTurleri,
  type StokUyarisiTuru,
} from "../../kayitlar/yonetici-bildirimi.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimlikMi } from "../../veritabani/kimlik.ts";
import { yoneticiler } from "../ekip/model.ts";
import { izniOlanYoneticiler, type YoneticiYetkileri } from "../ekip/servis.ts";
import { siparisler } from "../siparis/model.ts";
import { urunler } from "../urun/model.ts";
import { yorumlar } from "../yorum/model.ts";
import { panelBildirimleri } from "./model.ts";
import { birimBilgileri } from "./stok-uyarisi.ts";

// Satırın kişisel olmayan özeti: bildirimin türüne göre.
export type PanelBildirimOzeti = {
  // Kart 0389: dış satış kanalının siparişinde kanal ve stok yetmedi.
  "yeni-siparis": { kanal?: string; stokYetmedi?: boolean };
  "havale-bildirimi": { tutar: number };
  "iade-talebi": { adet: number };
  iptal: { neden: "havale-suresi-doldu" | "musteri-iptali" | "kanalda-iptal" };
  stok: { tur: StokUyarisiTuru; miktar: number };
  yorum: { puan: number };
  "kartla-odeme-uyusmazligi": { gun: string; sayi: number };
  "bekleyen-iade": { neden: "raporda-yok" | "kismi-red" };
  // Kart 0059: hatalı işin türü (girdisi yazılmaz).
  "hatali-is": { tur: string };
  // Demonun adı paketin tanımından (kişisel değil), sonuç içe aktarmanın satırından.
  demo: { ad: string; durum: "tamamlandi" | "basarisiz" };
  // Kart 0387: reddedilen ürünün adı (kişisel değil); nedeni ürünün Trendyol bölümündedir.
  "trendyol-ret": { urun: string };
  // Kart 0390: reddedilen bildirimin türü (hazırlama, fatura, faturalandı, tedarik edilemedi); kayıt siparişin kimliği.
  "trendyol-siparis-ret": { tur: TrendyolSiparisBildirimTuru };
  // Kart 0403: sitenin güncellendiği sürüm ve aradaki sürümlerin mağaza sahibi notları (boşsa genel cümle).
  surum: { surum: string; notlar: string[]; notsuz?: true };
  // Kart 0442: altyapı sahibinin onayladığı olay haberi; metin mağaza sahibine yazılmıştır, kişisel veri taşımaz.
  "olay-haberi": { tur: OlayHaberiTuru; konu: string; metin: string };
};

// İlgili kaydı sipariş olan bildirimler.
const siparisBildirimleri = new Set<PanelBildirimTuru>([
  "yeni-siparis",
  "havale-bildirimi",
  "iade-talebi",
  "iptal",
  "bekleyen-iade",
  "trendyol-siparis-ret",
]);

// Olayla aynı işlemde: iznine sahip her yöneticiye bir satır. Aynı olay bir yöneticiye ikinci kez yazılmaz.
export const panelBildirimiYaz = async <B extends PanelBildirimTuru>(
  islem: Veritabani | VeritabaniIslemi,
  g: { bildirim: B; anahtar: string; kayit: string | null; ozet: PanelBildirimOzeti[B] },
): Promise<void> => {
  const alicilar = await izniOlanYoneticiler(islem, panelBildirimIzni(g.bildirim));
  if (alicilar.length === 0) return;
  await islem
    .insert(panelBildirimleri)
    .values(
      alicilar.map((yonetici) => ({
        yonetici_kimligi: yonetici,
        bildirim: g.bildirim,
        anahtar: g.anahtar,
        kayit_kimligi: g.kayit,
        ozet: g.ozet,
      })),
    )
    .onConflictDoNothing({
      target: [panelBildirimleri.yonetici_kimligi, panelBildirimleri.anahtar],
    });
};

// Yöneticinin görebildiği bildirim türleri: iznine göre.
export const gorulebilenBildirimler = (yetkili: YoneticiYetkileri): PanelBildirimTuru[] =>
  panelBildirimTurleri.filter((b) => yetkili(panelBildirimIzni(b)));

const yoneticininBildirimleri = (yonetici: string, turler: PanelBildirimTuru[]) =>
  and(
    eq(panelBildirimleri.yonetici_kimligi, yonetici),
    inArray(panelBildirimleri.bildirim, turler),
  );

export const okunmamisSayisi = async (
  vt: Veritabani,
  yonetici: string,
  yetkili: YoneticiYetkileri,
): Promise<number> => {
  const turler = gorulebilenBildirimler(yetkili);
  if (turler.length === 0) return 0;
  const [satir] = await vt
    .select({ sayi: count() })
    .from(panelBildirimleri)
    .where(and(yoneticininBildirimleri(yonetici, turler), isNull(panelBildirimleri.okunma_zamani)));
  return satir?.sayi ?? 0;
};

// İlgili kaydın okunurken bulunan bilgisi. Kayıt bulunamazsa yoktur (satır yine görünür).
export type PanelBildirimKaydi =
  | {
      tur: "siparis";
      numara: string;
      ad: string;
      soyad: string;
      toplam: number;
      paraBirimi: string;
      odemeYontemi: string;
    }
  | { tur: "yorum"; urunAdi: string }
  | { tur: "birim"; urun: string; urunAdi: string; secim: string[] }
  // Demo içe aktarma (kart 0348): satırın kimliği; ekran sonucu bu kimlikle açar.
  | { tur: "demo"; kimlik: string }
  // Trendyol'un reddettiği ürün (kart 0387): ekran ürünün ekranına gider.
  | { tur: "urun"; kimlik: string };

export type PanelBildirimSatiri = {
  [B in PanelBildirimTuru]: {
    kimlik: string;
    bildirim: B;
    an: Date;
    okundu: boolean;
    ozet: PanelBildirimOzeti[B];
    kayit: PanelBildirimKaydi | null;
  };
}[PanelBildirimTuru];

// En yeni bildirimler (okunmuşlar da) ve okunmamış sayısı. İlgili kayıtlar türüne göre birer sorguyla gelir.
export const panelBildirimleriniOku = async (
  vt: Veritabani,
  yonetici: string,
  yetkili: YoneticiYetkileri,
): Promise<{ okunmamis: number; satirlar: PanelBildirimSatiri[] }> => {
  const turler = gorulebilenBildirimler(yetkili);
  if (turler.length === 0) return { okunmamis: 0, satirlar: [] };
  const [okunmamis, satirlar] = await Promise.all([
    okunmamisSayisi(vt, yonetici, yetkili),
    vt
      .select()
      .from(panelBildirimleri)
      .where(yoneticininBildirimleri(yonetici, turler))
      .orderBy(desc(panelBildirimleri.olusturma_zamani), desc(panelBildirimleri.kimlik))
      .limit(panelBildirimSinirlari.liste),
  ]);
  const kayitlari = (secici: (b: PanelBildirimTuru) => boolean) => [
    ...new Set(
      satirlar.flatMap((s) =>
        s.kayit_kimligi !== null && secici(s.bildirim as PanelBildirimTuru)
          ? [s.kayit_kimligi]
          : [],
      ),
    ),
  ];
  const siparisKimlikleri = kayitlari((b) => siparisBildirimleri.has(b));
  const yorumKimlikleri = kayitlari((b) => b === "yorum");
  const birimKimlikleri = kayitlari((b) => b === "stok");
  const [siparisSatirlari, yorumSatirlari, birimler] = await Promise.all([
    siparisKimlikleri.length === 0
      ? []
      : vt
          .select({
            kimlik: siparisler.kimlik,
            numara: siparisler.numara,
            teslimat: siparisler.teslimat,
            toplam: siparisler.toplam,
            paraBirimi: siparisler.para_birimi,
            odemeYontemi: siparisler.odeme_yontemi,
          })
          .from(siparisler)
          .where(inArray(siparisler.kimlik, siparisKimlikleri)),
    yorumKimlikleri.length === 0
      ? []
      : vt
          .select({ kimlik: yorumlar.kimlik, urunAdi: urunler.ad })
          .from(yorumlar)
          .innerJoin(urunler, eq(urunler.kimlik, yorumlar.urun_kimligi))
          .where(inArray(yorumlar.kimlik, yorumKimlikleri)),
    birimBilgileri(vt, birimKimlikleri),
  ]);
  const kaydi = (bildirim: PanelBildirimTuru, kimlik: string | null): PanelBildirimKaydi | null => {
    if (kimlik === null) return null;
    if (siparisBildirimleri.has(bildirim)) {
      const s = siparisSatirlari.find((satir) => satir.kimlik === kimlik);
      return s === undefined
        ? null
        : {
            tur: "siparis",
            numara: s.numara,
            ad: s.teslimat.ad,
            soyad: s.teslimat.soyad,
            toplam: s.toplam,
            paraBirimi: s.paraBirimi,
            odemeYontemi: s.odemeYontemi,
          };
    }
    if (bildirim === "demo") return { tur: "demo", kimlik };
    if (bildirim === "trendyol-ret") return { tur: "urun", kimlik };
    // Hatalı işin satırı kuyruktadır, silinmiş olabilir: ekran Hatalı işler listesine gider.
    if (bildirim === "hatali-is") return null;
    if (bildirim === "yorum") {
      const y = yorumSatirlari.find((satir) => satir.kimlik === kimlik);
      return y === undefined ? null : { tur: "yorum", urunAdi: y.urunAdi };
    }
    const b = birimler.get(kimlik);
    return b === undefined ? null : { tur: "birim", urun: b.urun, urunAdi: b.ad, secim: b.secim };
  };
  return {
    okunmamis,
    satirlar: satirlar.map(
      (s) =>
        ({
          kimlik: s.kimlik,
          bildirim: s.bildirim,
          an: s.olusturma_zamani,
          okundu: s.okunma_zamani !== null,
          ozet: s.ozet,
          kayit: kaydi(s.bildirim as PanelBildirimTuru, s.kayit_kimligi),
        }) as PanelBildirimSatiri,
    ),
  };
};

// Bir bildirimi ya da görebildiği bütün okunmamışları okundu yapar; okundu yapılan sayıyı döner. Yalnız yöneticinin
// kendi satırları değişir; okunmuş satırın okunma anı değişmez (saklama süresi ilk okunduğu andan sayılır).
export const okunduYap = async (
  vt: Veritabani,
  yonetici: string,
  yetkili: YoneticiYetkileri,
  hedef: { kimlik: string } | { hepsi: true },
): Promise<number> => {
  const turler = gorulebilenBildirimler(yetkili);
  if (turler.length === 0) return 0;
  if ("kimlik" in hedef && !kimlikMi(hedef.kimlik)) return 0;
  const satirlar = await vt
    .update(panelBildirimleri)
    .set({ okunma_zamani: sql`now()` })
    .where(
      and(
        yoneticininBildirimleri(yonetici, turler),
        isNull(panelBildirimleri.okunma_zamani),
        "kimlik" in hedef ? eq(panelBildirimleri.kimlik, hedef.kimlik) : undefined,
      ),
    )
    .returning({ kimlik: panelBildirimleri.kimlik });
  return satirlar.length;
};

// Okunduğu andan saklama süresi geçen bildirimleri ve kapatılmış hesapların bütün bildirimlerini siler; silinen
// sayıyı döner. Açık hesabın okunmamış bildirimi silinmez (izni alınmış olsa da: rolü geri verilince görünür).
export const okunanBildirimleriTemizle = async (vt: Veritabani, gun: number): Promise<number> => {
  const silinen = await vt
    .delete(panelBildirimleri)
    .where(
      or(
        and(
          isNotNull(panelBildirimleri.okunma_zamani),
          lt(panelBildirimleri.okunma_zamani, sql`now() - make_interval(days => ${gun})`),
        ),
        inArray(
          panelBildirimleri.yonetici_kimligi,
          vt
            .select({ kimlik: yoneticiler.kimlik })
            .from(yoneticiler)
            .where(isNotNull(yoneticiler.silinme_zamani)),
        ),
      ),
    )
    .returning({ kimlik: panelBildirimleri.kimlik });
  return silinen.length;
};
