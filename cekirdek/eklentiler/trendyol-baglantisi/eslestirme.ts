// Trendyol eşleştirmesi (kart 0386, karar 0228, 0231): mağazanın kategorisi, özellikleri ve markası Trendyol'unkilerle
// eşleşir. Bu dosya Trendyol'a istek göndermez: Trendyol'un verisi sitede saklıdır (servis.ts arka planda tazeler).
// Panel ve uçlar bunu kullanır.
//
// - Kategori: mağaza kategorisi en alt Trendyol kategorisine bağlanır. Ürünün Trendyol kategorisi önce ürüne özel
//   seçimden, yoksa ürünün kategorilerinden (eşleşmesi yoksa en yakın üst kategorininkinden) gelir. Ürünün
//   kategorileri farklı Trendyol kategorilerine çıkıyorsa belirsizdir: ürüne özel seçim ister.
// - Özellik: Trendyol kategorisi başınadır. Karşılık ürünün seçeneği, mağazanın özelliği ya da sabit değerdir. Değer
//   adı Trendyol'un listesindekiyle aynıysa (büyük küçük harf ve noktalı noktasız i ayrımsız) kendiliğinden eşleşir;
//   değilse elle eşleştirilir ya da özel değere izin varsa kendi adıyla gider.
// - Marka: mağazanın markası Trendyol'un markasına; markasız ürün sitenin ayarındaki Trendyol markasıyla gider.
// - Eksik zorunlu eşleştirmeyle de kaydedilir (karar 0228); ürün "gönderilemez" olur, nedeni urunHazirligi'nda.
// - Her eşleştirme değişiklik kaydına girer. Eklenti kapalıyken servis bulunamadı verir, eşleştirmeler korunur.
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { type TrendyolOzellikKaynagi, trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { adAnahtariSql } from "../../metinler/ad-anahtari.ts";
import { aramaAnahtari } from "../../metinler/arama-anahtari.ts";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { degisikligiKaydet } from "../../moduller/degisiklik-kaydi/servis.ts";
import { kategoriler, urunKategorileri } from "../../moduller/kategori/model.ts";
import { kategoriYollari } from "../../moduller/kategori/yol.ts";
import { siteninMagazaAyarlari, siteninServisi } from "../../moduller/magaza-ayarlari/servis.ts";
import { markalar, urunMarkalari } from "../../moduller/marka/model.ts";
import {
  ozellikler,
  ozellikSecenekleri,
  urunOzellikDegerleri,
} from "../../moduller/ozellik/model.ts";
import {
  urunBirimiDegerleri,
  urunBirimleri,
  urunler,
  urunSecenekDegerleri,
  urunSecenekleri,
} from "../../moduller/urun/model.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { eklentiAcikMi } from "../acik.ts";
import {
  trendyolDegerEslesmeleri,
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkaEslesmeleri,
  trendyolMarkalari,
  trendyolOzellikDegerleri,
  trendyolOzellikEslesmeleri,
  trendyolOzellikleri,
  trendyolUrunKategorileri,
} from "./model.ts";

type Vt = Veritabani | VeritabaniIslemi;

// Ürünün gönderilememe nedenleri (kart 0387 de bunları gösterir). Metinleri yonetim.trendyol.eksik.<kod>.
export type TrendyolEksigi =
  | { kod: "kategori-yok" }
  | { kod: "kategori-belirsiz" }
  | { kod: "kategori-kalkti"; kategori: string }
  | { kod: "ozellikler-alinmadi" }
  | { kod: "ozellik-eslesmedi"; ozellik: string }
  | { kod: "ozellik-degeri-yok"; ozellik: string }
  | { kod: "deger-eslesmedi"; ozellik: string; deger: string }
  | { kod: "sabit-deger-kalkti"; ozellik: string }
  | { kod: "marka-eslesmedi"; marka: string }
  | { kod: "marka-yok" };

export type UrunHazirligi = { trendyolKategori: number | null; eksikler: TrendyolEksigi[] };

// Gönderilecek ürünün Trendyol özelliği (kart 0387): Trendyol'un değeri ya da (özel değere izin veren özellikte) kendi
// metni.
export type TrendyolOzellikDegeri = { ozellik: number } & ({ deger: number } | { metin: string });
// Eksiği olmayan ürünün Trendyol'a gidecek eşleştirmesi: kategori, marka, ürünün ortak özellikleri ve seçenekten
// gelen (birime göre değişen) özellikler.
export type UrunGonderimEslesmesi = {
  kategori: number;
  marka: number;
  ortak: TrendyolOzellikDegeri[];
  birimler: Map<string, TrendyolOzellikDegeri[]>;
};

// Metinlerin ad anahtarı veritabanında hesaplanır (ad-anahtari.ts: uygulama kendi küçültmesiyle karşılaştırmaz).
const adAnahtarlari = async (vt: Vt, metinler: readonly string[]): Promise<Map<string, string>> => {
  const tekil = [...new Set(metinler)];
  if (tekil.length === 0) return new Map();
  const sonuc = await vt.execute<{ metin: string; anahtar: string }>(
    sql`select m as metin, ${adAnahtariSql(sql`m`)} as anahtar from unnest(array[${sql.join(
      tekil.map((m) => sql`${m}`),
      sql`, `,
    )}]::text[]) as m`,
  );
  return new Map(sonuc.rows.map((satir) => [satir.metin, satir.anahtar]));
};

export const trendyolEslestirmeServisi = (site: Site) => {
  const metin = metinOkuyucu(site.ayarlar.dil);
  const evetHayir = {
    evet: metin("yonetim.trendyol.deger.evet"),
    hayir: metin("yonetim.trendyol.deger.hayir"),
  };
  const acikMi = () => eklentiAcikMi(site, "trendyol-baglantisi");
  const acikOlmali = () => {
    if (!acikMi()) throw new BilinenHata("bulunamadi");
  };

  // --- Kategoriler ---

  // Mağaza kategorileri (silinmemiş) ağaç sırasıyla: yol, eşleştiği Trendyol kategorisi, özelliklerin durumu, ürün
  // sayısı ve bunlardan ürüne özel Trendyol kategorisi olanlar.
  const kategoriListesi = async (vt: Veritabani) => {
    acikOlmali();
    const [agac, eslesmeler, sayilar] = await Promise.all([
      vt
        .select({ kimlik: kategoriler.kimlik, ad: kategoriler.ad, ust: kategoriler.ust_kimligi })
        .from(kategoriler)
        .where(isNull(kategoriler.silinme_zamani))
        .orderBy(asc(kategoriler.sira), asc(kategoriler.ad)),
      vt
        .select({
          kategori: trendyolKategoriEslesmeleri.kategori_kimligi,
          trendyol: trendyolKategorileri.kimlik,
          yol: trendyolKategorileri.yol,
          kalkti: sql<boolean>`${trendyolKategorileri.kalkma_zamani} is not null`,
          alindi: sql<boolean>`${trendyolKategorileri.ozellik_alinma_zamani} is not null`,
          eksik: sql<number>`(
            select count(*)::int from ${trendyolOzellikleri} o
            where o.kategori = ${trendyolKategorileri.kimlik} and o.zorunlu and o.kalkma_zamani is null
              and not exists (select 1 from ${trendyolOzellikEslesmeleri} e
                where e.kategori = o.kategori and e.ozellik = o.ozellik)
          )`,
        })
        .from(trendyolKategoriEslesmeleri)
        .innerJoin(
          trendyolKategorileri,
          eq(trendyolKategorileri.kimlik, trendyolKategoriEslesmeleri.trendyol_kategori),
        ),
      vt.execute<{ kategori: string; urun: number; ozel: number }>(sql`
        select uk.kategori_kimligi as kategori, count(*)::int as urun,
          count(tuk.urun_kimligi)::int as ozel
        from ${urunKategorileri} uk
        join ${urunler} u on u.kimlik = uk.urun_kimligi and u.silinme_zamani is null
        left join ${trendyolUrunKategorileri} tuk on tuk.urun_kimligi = uk.urun_kimligi
        group by uk.kategori_kimligi`),
    ]);
    const eslesme = new Map(eslesmeler.map((e) => [e.kategori, e]));
    const sayi = new Map(sayilar.rows.map((s) => [s.kategori, s]));
    return kategoriYollari(agac).map(({ kimlik, ad }) => {
      const e = eslesme.get(kimlik);
      return {
        kimlik,
        yol: ad,
        trendyol:
          e === undefined
            ? null
            : {
                kimlik: e.trendyol,
                yol: e.yol,
                kalkti: e.kalkti,
                ozellikDurumu: e.kalkti
                  ? ("kalkti" as const)
                  : !e.alindi
                    ? ("aliniyor" as const)
                    : e.eksik > 0
                      ? ("eksik" as const)
                      : ("tamam" as const),
                eksikOzellik: e.eksik,
              },
        urunSayisi: sayi.get(kimlik)?.urun ?? 0,
        ozelKategorili: sayi.get(kimlik)?.ozel ?? 0,
      };
    });
  };

  // En alt, Trendyol'da kalkmamış kategoriler; aranan yolun içinde geçer (Türkçe harfsiz, büyük harfle).
  const kategoriAra = async (vt: Veritabani, aranan: string) => {
    acikOlmali();
    const anahtar = aramaAnahtari(aranan);
    return vt
      .select({ kimlik: trendyolKategorileri.kimlik, yol: trendyolKategorileri.yol })
      .from(trendyolKategorileri)
      .where(
        and(
          eq(trendyolKategorileri.yaprak, true),
          isNull(trendyolKategorileri.kalkma_zamani),
          anahtar === ""
            ? undefined
            : sql`strpos(${trendyolKategorileri.arama_anahtari}, ${anahtar}) > 0`,
        ),
      )
      .orderBy(asc(trendyolKategorileri.yol))
      .limit(trendyolAyari.aramaSonucu);
  };

  // Seçilebilir Trendyol kategorisi: var, en alt, kalkmamış. Değilse alanın hatası.
  const secilebilirKategori = async (vt: Vt, kimlik: number) => {
    const [kategori] = await vt
      .select({
        kimlik: trendyolKategorileri.kimlik,
        yol: trendyolKategorileri.yol,
        alindi: sql<boolean>`${trendyolKategorileri.ozellik_alinma_zamani} is not null`,
      })
      .from(trendyolKategorileri)
      .where(
        and(
          eq(trendyolKategorileri.kimlik, kimlik),
          eq(trendyolKategorileri.yaprak, true),
          isNull(trendyolKategorileri.kalkma_zamani),
        ),
      );
    if (kategori === undefined) {
      throw new BilinenHata("dogrulama", [
        { alan: "trendyolKategori", kod: "trendyol-kategori-yok" },
      ]);
    }
    return kategori;
  };

  // Mağaza kategorisini bir Trendyol kategorisine bağlar ya da (null) bağı kaldırır. Değişince kayda girer. Dönen
  // `ozellikAlinacak`: kategorinin özellikleri henüz alınmadı, çağıran almayı kuyruğa koyar.
  const kategoriEslestir = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    girdi: { kategori: string; trendyolKategori: number | null },
  ): Promise<{ ozellikAlinacak: number | null }> => {
    acikOlmali();
    return vt.transaction(async (islem) => {
      const [kategori] = await islem
        .select({ kimlik: kategoriler.kimlik })
        .from(kategoriler)
        .where(and(eq(kategoriler.kimlik, girdi.kategori), isNull(kategoriler.silinme_zamani)))
        .for("share");
      if (kategori === undefined) throw new BilinenHata("bulunamadi");
      const [onceki] = await islem
        .select({
          trendyol: trendyolKategoriEslesmeleri.trendyol_kategori,
          yol: trendyolKategorileri.yol,
        })
        .from(trendyolKategoriEslesmeleri)
        .innerJoin(
          trendyolKategorileri,
          eq(trendyolKategorileri.kimlik, trendyolKategoriEslesmeleri.trendyol_kategori),
        )
        .where(eq(trendyolKategoriEslesmeleri.kategori_kimligi, girdi.kategori))
        .for("update");
      if ((onceki?.trendyol ?? null) === girdi.trendyolKategori) return { ozellikAlinacak: null };
      let yeni: { kimlik: number; yol: string; alindi: boolean } | null = null;
      if (girdi.trendyolKategori === null) {
        await islem
          .delete(trendyolKategoriEslesmeleri)
          .where(eq(trendyolKategoriEslesmeleri.kategori_kimligi, girdi.kategori));
      } else {
        yeni = await secilebilirKategori(islem, girdi.trendyolKategori);
        await islem
          .insert(trendyolKategoriEslesmeleri)
          .values({ kategori_kimligi: girdi.kategori, trendyol_kategori: yeni.kimlik })
          .onConflictDoUpdate({
            target: trendyolKategoriEslesmeleri.kategori_kimligi,
            set: { trendyol_kategori: yeni.kimlik, guncellenme_zamani: sql`now()` },
          });
      }
      await degisikligiKaydet(islem, {
        kim,
        islem: "trendyol.kategori-eslestirildi",
        kayit: { tur: "kategori", kimlik: girdi.kategori },
        eski: onceki === undefined ? null : { trendyolKategori: onceki.trendyol, yol: onceki.yol },
        yeni: yeni === null ? null : { trendyolKategori: yeni.kimlik, yol: yeni.yol },
      });
      return { ozellikAlinacak: yeni !== null && !yeni.alindi ? yeni.kimlik : null };
    });
  };

  // Ürüne özel Trendyol kategorisi (karar 0228); null kaldırır. Ekrandaki seçim kart 0387'nin Trendyol bölümüyle gelir.
  const urunKategorisiSec = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    girdi: { urun: string; trendyolKategori: number | null },
  ): Promise<{ ozellikAlinacak: number | null }> => {
    acikOlmali();
    return vt.transaction(async (islem) => {
      const [urun] = await islem
        .select({ kimlik: urunler.kimlik })
        .from(urunler)
        .where(and(eq(urunler.kimlik, girdi.urun), isNull(urunler.silinme_zamani)))
        .for("share");
      if (urun === undefined) throw new BilinenHata("bulunamadi");
      const [onceki] = await islem
        .select({ trendyol: trendyolUrunKategorileri.trendyol_kategori })
        .from(trendyolUrunKategorileri)
        .where(eq(trendyolUrunKategorileri.urun_kimligi, girdi.urun))
        .for("update");
      if ((onceki?.trendyol ?? null) === girdi.trendyolKategori) return { ozellikAlinacak: null };
      let yeni: { kimlik: number; yol: string; alindi: boolean } | null = null;
      if (girdi.trendyolKategori === null) {
        await islem
          .delete(trendyolUrunKategorileri)
          .where(eq(trendyolUrunKategorileri.urun_kimligi, girdi.urun));
      } else {
        yeni = await secilebilirKategori(islem, girdi.trendyolKategori);
        await islem
          .insert(trendyolUrunKategorileri)
          .values({ urun_kimligi: girdi.urun, trendyol_kategori: yeni.kimlik })
          .onConflictDoUpdate({
            target: trendyolUrunKategorileri.urun_kimligi,
            set: { trendyol_kategori: yeni.kimlik, guncellenme_zamani: sql`now()` },
          });
      }
      await degisikligiKaydet(islem, {
        kim,
        islem: "trendyol.kategori-eslestirildi",
        kayit: { tur: "urun", kimlik: girdi.urun },
        eski: onceki === undefined ? null : { trendyolKategori: onceki.trendyol },
        yeni: yeni === null ? null : { trendyolKategori: yeni.kimlik, yol: yeni.yol },
      });
      return { ozellikAlinacak: yeni !== null && !yeni.alindi ? yeni.kimlik : null };
    });
  };

  // --- Özellikler ---

  // Bir Trendyol kategorisinin özellik eşleştirmesinin verisi: Trendyol'un özellikleri (kalkmışlar yalnız
  // eşleştirmesi varsa), eşleştirmeler, mağazanın özellikleri, bu kategoriyle giden ürünlerin seçenek adları ve
  // Trendyol'un listesinde karşılığı bulunmayan mağaza değerleri. Özellikler henüz alınmadıysa `alindi: false`.
  const ozellikVerisi = async (vt: Veritabani, trendyolKategori: number) => {
    acikOlmali();
    const [kategori] = await vt
      .select({
        kimlik: trendyolKategorileri.kimlik,
        yol: trendyolKategorileri.yol,
        kalkti: sql<boolean>`${trendyolKategorileri.kalkma_zamani} is not null`,
        alindi: sql<boolean>`${trendyolKategorileri.ozellik_alinma_zamani} is not null`,
        kayit: trendyolKategorileri.kayit_kimligi,
      })
      .from(trendyolKategorileri)
      .where(eq(trendyolKategorileri.kimlik, trendyolKategori));
    if (kategori === undefined) throw new BilinenHata("bulunamadi");
    const [trOzellikler, eslesmeler, magazaOzellikleri] = await Promise.all([
      vt
        .select()
        .from(trendyolOzellikleri)
        .where(eq(trendyolOzellikleri.kategori, trendyolKategori))
        .orderBy(asc(trendyolOzellikleri.sira)),
      vt
        .select()
        .from(trendyolOzellikEslesmeleri)
        .where(eq(trendyolOzellikEslesmeleri.kategori, trendyolKategori)),
      vt
        .select({ kimlik: ozellikler.kimlik, ad: ozellikler.ad, tur: ozellikler.tur })
        .from(ozellikler)
        .where(isNull(ozellikler.silinme_zamani))
        .orderBy(asc(ozellikler.sira), asc(ozellikler.ad)),
    ]);
    const eslesme = new Map(eslesmeler.map((e) => [e.ozellik, e]));
    const urunKimlikleri = await kategoriyleGidenUrunler(vt, trendyolKategori);
    const secenekAdlari =
      urunKimlikleri.length === 0
        ? []
        : (
            await vt
              .selectDistinctOn([adAnahtariSql(urunSecenekleri.ad)], { ad: urunSecenekleri.ad })
              .from(urunSecenekleri)
              .where(
                and(
                  inArray(urunSecenekleri.urun_kimligi, urunKimlikleri),
                  isNull(urunSecenekleri.silinme_zamani),
                ),
              )
              .orderBy(adAnahtariSql(urunSecenekleri.ad), asc(urunSecenekleri.ad))
          ).map((s) => s.ad);
    // Sabit değerin ve elle eşleştirilen değerlerin adları.
    const degerKimlikleri = [
      ...eslesmeler.flatMap((e) => (e.sabit_deger === null ? [] : [e.sabit_deger])),
    ];
    const elleDegerler = await vt
      .select({
        ozellik: trendyolDegerEslesmeleri.ozellik,
        magazaDegeri: trendyolDegerEslesmeleri.magaza_degeri,
        deger: trendyolDegerEslesmeleri.trendyol_deger,
      })
      .from(trendyolDegerEslesmeleri)
      // Trendyol'da kalkan değere yapılmış elle eşleştirme görünmez: değer yeniden eşleşmeyenler arasına düşer.
      .innerJoin(
        trendyolOzellikDegerleri,
        and(
          eq(trendyolOzellikDegerleri.kategori, trendyolDegerEslesmeleri.kategori),
          eq(trendyolOzellikDegerleri.ozellik, trendyolDegerEslesmeleri.ozellik),
          eq(trendyolOzellikDegerleri.deger, trendyolDegerEslesmeleri.trendyol_deger),
          isNull(trendyolOzellikDegerleri.kalkma_zamani),
        ),
      )
      .where(eq(trendyolDegerEslesmeleri.kategori, trendyolKategori));
    const degerAdlari = await trendyolDegerAdlari(vt, trendyolKategori, [
      ...degerKimlikleri,
      ...elleDegerler.map((d) => d.deger),
    ]);
    const canliSabitler = new Set(
      [...(await trendyolCanliDegerleri(vt, [trendyolKategori]))].map((d) =>
        Number(d.split(":")[2]),
      ),
    );
    const eslesmeyenler = await eslesmeyenDegerler(vt, trendyolKategori, urunKimlikleri, evetHayir);
    return {
      kategori: { kimlik: kategori.kimlik, yol: kategori.yol, kalkti: kategori.kalkti },
      alindi: kategori.alindi,
      urunSayisi: urunKimlikleri.length,
      ozellikler: trOzellikler
        .filter((o) => o.kalkma_zamani === null || eslesme.has(o.ozellik))
        .map((o) => {
          const e = eslesme.get(o.ozellik);
          return {
            ozellik: o.ozellik,
            ad: o.ad,
            zorunlu: o.zorunlu,
            varyant: o.varyant,
            ozelDeger: o.ozel_deger,
            kalkti: o.kalkma_zamani !== null,
            eslesme:
              e === undefined
                ? null
                : {
                    kaynak: e.kaynak as TrendyolOzellikKaynagi,
                    secenekAdi: e.secenek_adi,
                    ozellikKimligi: e.ozellik_kimligi,
                    sabitDeger:
                      e.sabit_deger === null
                        ? null
                        : {
                            kimlik: e.sabit_deger,
                            ad: degerAdlari.get(e.sabit_deger) ?? "",
                            kalkti: !canliSabitler.has(e.sabit_deger),
                          },
                    sabitMetin: e.sabit_metin,
                  },
            elleDegerler: elleDegerler
              .filter((d) => d.ozellik === o.ozellik)
              .map((d) => ({
                magazaDegeri: d.magazaDegeri,
                deger: { kimlik: d.deger, ad: degerAdlari.get(d.deger) ?? "" },
              })),
            eslesmeyenler: eslesmeyenler.get(o.ozellik) ?? [],
          };
        }),
      magazaOzellikleri,
      secenekAdlari,
    };
  };

  // Trendyol özelliğinin değerleri arasında arama (sabit değer ve elle eşleştirme için).
  const degerAra = async (vt: Veritabani, kategori: number, ozellik: number, aranan: string) => {
    acikOlmali();
    const anahtar = aramaAnahtari(aranan);
    return vt
      .select({ kimlik: trendyolOzellikDegerleri.deger, ad: trendyolOzellikDegerleri.ad })
      .from(trendyolOzellikDegerleri)
      .where(
        and(
          eq(trendyolOzellikDegerleri.kategori, kategori),
          eq(trendyolOzellikDegerleri.ozellik, ozellik),
          isNull(trendyolOzellikDegerleri.kalkma_zamani),
          anahtar === ""
            ? undefined
            : sql`strpos(${trendyolOzellikDegerleri.arama_anahtari}, ${anahtar}) > 0`,
        ),
      )
      .orderBy(asc(trendyolOzellikDegerleri.ad))
      .limit(trendyolAyari.aramaSonucu);
  };

  // Bir Trendyol kategorisinin özellik eşleştirmesini baştan yazar (verilmeyen özelliğin eşleştirmesi kalkar).
  // Ekranın gördüğü özellikler gönderilir; kural hataları alanın yoluyla, birlikte döner, hiçbir şey yazılmaz.
  const ozellikleriEslestir = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    girdi: {
      kategori: number;
      ozellikler: {
        ozellik: number;
        kaynak: TrendyolOzellikKaynagi;
        secenekAdi?: string | undefined;
        ozellikKimligi?: string | undefined;
        sabitDeger?: number | undefined;
        sabitMetin?: string | undefined;
      }[];
      degerler: { ozellik: number; magazaDegeri: string; trendyolDeger: number }[];
    },
  ): Promise<void> => {
    acikOlmali();
    await vt.transaction(async (islem) => {
      const [kategori] = await islem
        .select({ kayit: trendyolKategorileri.kayit_kimligi })
        .from(trendyolKategorileri)
        .where(eq(trendyolKategorileri.kimlik, girdi.kategori))
        .for("update");
      if (kategori === undefined) throw new BilinenHata("bulunamadi");
      const trOzellikler = new Map(
        (
          await islem
            .select()
            .from(trendyolOzellikleri)
            .where(eq(trendyolOzellikleri.kategori, girdi.kategori))
        ).map((o) => [o.ozellik, o]),
      );
      const sorunlar: { alan: string; kod: string }[] = [];
      const ozellikKimlikleri = girdi.ozellikler.flatMap((o) =>
        o.kaynak === "ozellik" && o.ozellikKimligi !== undefined ? [o.ozellikKimligi] : [],
      );
      const varOlanOzellikler = new Set(
        ozellikKimlikleri.length === 0
          ? []
          : (
              await islem
                .select({ kimlik: ozellikler.kimlik })
                .from(ozellikler)
                .where(
                  and(
                    inArray(ozellikler.kimlik, ozellikKimlikleri),
                    isNull(ozellikler.silinme_zamani),
                  ),
                )
                .for("share")
            ).map((o) => o.kimlik),
      );
      const istenenDegerler = [
        ...girdi.ozellikler.flatMap((o) =>
          o.kaynak === "sabit" && o.sabitDeger !== undefined
            ? [{ ozellik: o.ozellik, deger: o.sabitDeger }]
            : [],
        ),
        ...girdi.degerler.map((d) => ({ ozellik: d.ozellik, deger: d.trendyolDeger })),
      ];
      const varOlanDegerler = new Set(
        istenenDegerler.length === 0
          ? []
          : (
              await islem
                .select({
                  ozellik: trendyolOzellikDegerleri.ozellik,
                  deger: trendyolOzellikDegerleri.deger,
                })
                .from(trendyolOzellikDegerleri)
                .where(
                  and(
                    eq(trendyolOzellikDegerleri.kategori, girdi.kategori),
                    isNull(trendyolOzellikDegerleri.kalkma_zamani),
                    inArray(
                      trendyolOzellikDegerleri.deger,
                      istenenDegerler.map((d) => d.deger),
                    ),
                  ),
                )
            ).map((d) => `${d.ozellik}:${d.deger}`),
      );
      const gorulen = new Set<number>();
      girdi.ozellikler.forEach((o, sira) => {
        const yol = `ozellikler.${sira}`;
        const tr = trOzellikler.get(o.ozellik);
        if (tr === undefined || gorulen.has(o.ozellik)) {
          sorunlar.push({ alan: yol, kod: "ozellik-yok" });
          return;
        }
        gorulen.add(o.ozellik);
        if (o.kaynak === "secenek" && (o.secenekAdi ?? "").trim() === "") {
          sorunlar.push({ alan: `${yol}.secenekAdi`, kod: "secenek-gerekli" });
        }
        if (o.kaynak === "ozellik" && !varOlanOzellikler.has(o.ozellikKimligi ?? "")) {
          sorunlar.push({ alan: `${yol}.ozellikKimligi`, kod: "magaza-ozelligi-yok" });
        }
        if (o.kaynak === "sabit") {
          if (o.sabitDeger === undefined && (o.sabitMetin ?? "").trim() === "") {
            sorunlar.push({ alan: `${yol}.sabitDeger`, kod: "sabit-gerekli" });
          } else if (
            o.sabitDeger !== undefined &&
            !varOlanDegerler.has(`${o.ozellik}:${o.sabitDeger}`)
          ) {
            sorunlar.push({ alan: `${yol}.sabitDeger`, kod: "trendyol-degeri-yok" });
          } else if (o.sabitDeger === undefined && !tr.ozel_deger) {
            sorunlar.push({ alan: `${yol}.sabitMetin`, kod: "ozel-deger-kapali" });
          }
        }
      });
      girdi.degerler.forEach((d, sira) => {
        if (!varOlanDegerler.has(`${d.ozellik}:${d.trendyolDeger}`)) {
          sorunlar.push({ alan: `degerler.${sira}`, kod: "trendyol-degeri-yok" });
        }
      });
      if (sorunlar.length > 0) throw new BilinenHata("dogrulama", sorunlar);

      const okuEslesme = async () => ({
        ozellikler: (
          await islem
            .select()
            .from(trendyolOzellikEslesmeleri)
            .where(eq(trendyolOzellikEslesmeleri.kategori, girdi.kategori))
            .orderBy(asc(trendyolOzellikEslesmeleri.ozellik))
        ).map((e) => ({
          ozellik: e.ozellik,
          kaynak: e.kaynak,
          secenekAdi: e.secenek_adi,
          ozellikKimligi: e.ozellik_kimligi,
          sabitDeger: e.sabit_deger,
          sabitMetin: e.sabit_metin,
        })),
        degerler: (
          await islem
            .select({
              ozellik: trendyolDegerEslesmeleri.ozellik,
              magazaDegeri: trendyolDegerEslesmeleri.magaza_degeri,
              trendyolDeger: trendyolDegerEslesmeleri.trendyol_deger,
            })
            .from(trendyolDegerEslesmeleri)
            .where(eq(trendyolDegerEslesmeleri.kategori, girdi.kategori))
            .orderBy(
              asc(trendyolDegerEslesmeleri.ozellik),
              asc(trendyolDegerEslesmeleri.magaza_degeri),
            )
        ).map((d) => ({ ...d })),
      });
      const eski = await okuEslesme();
      await islem
        .delete(trendyolOzellikEslesmeleri)
        .where(eq(trendyolOzellikEslesmeleri.kategori, girdi.kategori));
      await islem
        .delete(trendyolDegerEslesmeleri)
        .where(eq(trendyolDegerEslesmeleri.kategori, girdi.kategori));
      if (girdi.ozellikler.length > 0) {
        await islem.insert(trendyolOzellikEslesmeleri).values(
          girdi.ozellikler.map((o) => ({
            kategori: girdi.kategori,
            ozellik: o.ozellik,
            kaynak: o.kaynak,
            secenek_adi: o.kaynak === "secenek" ? (o.secenekAdi ?? "").trim() : null,
            ozellik_kimligi: o.kaynak === "ozellik" ? (o.ozellikKimligi ?? null) : null,
            sabit_deger: o.kaynak === "sabit" ? (o.sabitDeger ?? null) : null,
            sabit_metin:
              o.kaynak === "sabit" && o.sabitDeger === undefined
                ? (o.sabitMetin ?? "").trim()
                : null,
          })),
        );
      }
      // Aynı mağaza değeri (ad anahtarıyla) iki kez verilirse ilki kalır (tekil indeks).
      const degerler = [
        ...new Map(
          girdi.degerler.map((d) => [`${d.ozellik}:${d.magazaDegeri.trim()}`, d]),
        ).values(),
      ];
      if (degerler.length > 0) {
        await islem
          .insert(trendyolDegerEslesmeleri)
          .values(
            degerler.map((d) => ({
              kategori: girdi.kategori,
              ozellik: d.ozellik,
              magaza_degeri: d.magazaDegeri.trim(),
              trendyol_deger: d.trendyolDeger,
            })),
          )
          .onConflictDoNothing();
      }
      const yeni = await okuEslesme();
      if (JSON.stringify(eski) === JSON.stringify(yeni)) return;
      await degisikligiKaydet(islem, {
        kim,
        islem: "trendyol.ozellikler-eslestirildi",
        kayit: { tur: "trendyol-kategorisi", kimlik: kategori.kayit },
        eski: { kategori: girdi.kategori, ...eski },
        yeni: { kategori: girdi.kategori, ...yeni },
      });
    });
  };

  // --- Markalar ---

  // Mağazanın markaları (silinmemiş) ürün sayılarıyla ve eşleştikleri Trendyol markasıyla; markasız ürünlerin sayısı
  // ve sitenin varsayılan Trendyol markası.
  const markaListesi = async (vt: Veritabani) => {
    acikOlmali();
    const [satirlar, markasiz, ayarlar] = await Promise.all([
      vt
        .select({
          kimlik: markalar.kimlik,
          ad: markalar.ad,
          trendyol: trendyolMarkalari.kimlik,
          trendyolAd: trendyolMarkalari.ad,
          kalkti: sql<boolean>`${trendyolMarkalari.kalkma_zamani} is not null`,
          urunSayisi: sql<number>`(
            select count(*)::int from ${urunMarkalari} um
            join ${urunler} u on u.kimlik = um.urun_kimligi and u.silinme_zamani is null
            where um.grup_kimligi = ${markalar.kimlik})`,
        })
        .from(markalar)
        .leftJoin(
          trendyolMarkaEslesmeleri,
          eq(trendyolMarkaEslesmeleri.marka_kimligi, markalar.kimlik),
        )
        .leftJoin(
          trendyolMarkalari,
          eq(trendyolMarkalari.kimlik, trendyolMarkaEslesmeleri.trendyol_marka),
        )
        .where(isNull(markalar.silinme_zamani))
        .orderBy(asc(markalar.ad)),
      vt.execute<{ sayi: number }>(sql`
        select count(*)::int as sayi from ${urunler} u
        where u.silinme_zamani is null and not exists (
          select 1 from ${urunMarkalari} um join ${markalar} m on m.kimlik = um.grup_kimligi
          where um.urun_kimligi = u.kimlik and m.silinme_zamani is null)`),
      siteninMagazaAyarlari(vt, site),
    ]);
    const varsayilan = ayarlar.trendyolVarsayilanMarka;
    const [varsayilanMarka] =
      varsayilan === undefined
        ? []
        : await vt
            .select({
              kimlik: trendyolMarkalari.kimlik,
              ad: trendyolMarkalari.ad,
              kalkti: sql<boolean>`${trendyolMarkalari.kalkma_zamani} is not null`,
            })
            .from(trendyolMarkalari)
            .where(eq(trendyolMarkalari.kimlik, varsayilan));
    return {
      markalar: satirlar.map((s) => ({
        kimlik: s.kimlik,
        ad: s.ad,
        urunSayisi: s.urunSayisi,
        trendyol:
          s.trendyol === null
            ? null
            : { kimlik: s.trendyol, ad: s.trendyolAd ?? "", kalkti: s.kalkti },
      })),
      markasizUrun: markasiz.rows[0]?.sayi ?? 0,
      varsayilan:
        varsayilanMarka === undefined
          ? varsayilan === undefined
            ? null
            : { kimlik: varsayilan, ad: String(varsayilan), kalkti: true }
          : varsayilanMarka,
    };
  };

  const markaAra = async (vt: Veritabani, aranan: string) => {
    acikOlmali();
    const anahtar = aramaAnahtari(aranan);
    return vt
      .select({ kimlik: trendyolMarkalari.kimlik, ad: trendyolMarkalari.ad })
      .from(trendyolMarkalari)
      .where(
        and(
          isNull(trendyolMarkalari.kalkma_zamani),
          anahtar === ""
            ? undefined
            : sql`strpos(${trendyolMarkalari.arama_anahtari}, ${anahtar}) > 0`,
        ),
      )
      .orderBy(sql`${trendyolMarkalari.arama_anahtari} <> ${anahtar}`, asc(trendyolMarkalari.ad))
      .limit(trendyolAyari.aramaSonucu);
  };

  // Seçilebilir Trendyol markası: var, kalkmamış.
  const secilebilirMarka = async (vt: Vt, kimlik: number, alan = "trendyolMarka") => {
    const [marka] = await vt
      .select({ kimlik: trendyolMarkalari.kimlik, ad: trendyolMarkalari.ad })
      .from(trendyolMarkalari)
      .where(and(eq(trendyolMarkalari.kimlik, kimlik), isNull(trendyolMarkalari.kalkma_zamani)));
    if (marka === undefined) {
      throw new BilinenHata("dogrulama", [{ alan, kod: "trendyol-marka-yok" }]);
    }
    return marka;
  };

  const markaEslestir = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    girdi: { marka: string; trendyolMarka: number | null },
  ): Promise<void> => {
    acikOlmali();
    await vt.transaction(async (islem) => {
      const [marka] = await islem
        .select({ kimlik: markalar.kimlik })
        .from(markalar)
        .where(and(eq(markalar.kimlik, girdi.marka), isNull(markalar.silinme_zamani)))
        .for("share");
      if (marka === undefined) throw new BilinenHata("bulunamadi");
      const [onceki] = await islem
        .select({ trendyol: trendyolMarkaEslesmeleri.trendyol_marka, ad: trendyolMarkalari.ad })
        .from(trendyolMarkaEslesmeleri)
        .innerJoin(
          trendyolMarkalari,
          eq(trendyolMarkalari.kimlik, trendyolMarkaEslesmeleri.trendyol_marka),
        )
        .where(eq(trendyolMarkaEslesmeleri.marka_kimligi, girdi.marka))
        .for("update");
      if ((onceki?.trendyol ?? null) === girdi.trendyolMarka) return;
      let yeni: { kimlik: number; ad: string } | null = null;
      if (girdi.trendyolMarka === null) {
        await islem
          .delete(trendyolMarkaEslesmeleri)
          .where(eq(trendyolMarkaEslesmeleri.marka_kimligi, girdi.marka));
      } else {
        yeni = await secilebilirMarka(islem, girdi.trendyolMarka);
        await islem
          .insert(trendyolMarkaEslesmeleri)
          .values({ marka_kimligi: girdi.marka, trendyol_marka: yeni.kimlik })
          .onConflictDoUpdate({
            target: trendyolMarkaEslesmeleri.marka_kimligi,
            set: { trendyol_marka: yeni.kimlik, guncellenme_zamani: sql`now()` },
          });
      }
      await degisikligiKaydet(islem, {
        kim,
        islem: "trendyol.marka-eslestirildi",
        kayit: { tur: "marka", kimlik: girdi.marka },
        eski: onceki === undefined ? null : { trendyolMarka: onceki.trendyol, ad: onceki.ad },
        yeni: yeni === null ? null : { trendyolMarka: yeni.kimlik, ad: yeni.ad },
      });
    });
  };

  // Markası olmayan ürünlerin Trendyol markası (site ayarı); null boşaltır. Ayar servisi kayda yazar.
  const varsayilanMarkaKaydet = (
    vt: Veritabani,
    kim: DegisikligiYapan,
    trendyolMarka: number | null,
  ) => ayarlariKaydet(vt, kim, { varsayilanMarka: trendyolMarka });

  // Trendyol ayarları (kart 0386, 0387): tek değişiklikte. Sayılar yazı olarak gelir; okunamayan ya da sınır dışı
  // değer alanın koduyla reddedilir, hiçbir şey yazılmaz. Verilmeyen ayar değişmez.
  const ayarlariKaydet = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    girdi: {
      varsayilanMarka: number | null;
      gizliStok?: string | undefined;
      fiyatFarki?: string | undefined;
      yeniUrunler?: boolean | undefined;
    },
  ): Promise<void> => {
    acikOlmali();
    const tamSayi = (
      yazi: string | undefined,
      alan: string,
      kod: string,
      en: number,
      enCok: number,
    ) => {
      if (yazi === undefined) return { hata: undefined, deger: undefined };
      const temiz = yazi.trim().replace(/^%/, "").replace(/%$/, "").trim();
      const deger = /^[-+]?\d{1,4}$/.test(temiz) ? Number(temiz) : Number.NaN;
      return Number.isInteger(deger) && deger >= en && deger <= enCok
        ? { hata: undefined, deger }
        : { hata: { alan, kod }, deger: undefined };
    };
    const gizli = tamSayi(girdi.gizliStok, "gizliStok", "gizli-stok-gecersiz", 0, 1000);
    const fark = tamSayi(girdi.fiyatFarki, "fiyatFarki", "fiyat-farki-gecersiz", -50, 200);
    const hatalar = [gizli.hata, fark.hata].filter((h) => h !== undefined);
    if (hatalar.length > 0) throw new BilinenHata("dogrulama", hatalar);
    if (girdi.varsayilanMarka !== null) {
      await secilebilirMarka(vt, girdi.varsayilanMarka, "varsayilanMarka");
    }
    await siteninServisi(site).degistir(vt, kim, {
      trendyolVarsayilanMarka: girdi.varsayilanMarka ?? undefined,
      ...(gizli.deger === undefined ? {} : { trendyolGizliStok: gizli.deger }),
      ...(fark.deger === undefined ? {} : { trendyolFiyatFarki: fark.deger }),
      ...(girdi.yeniUrunler === undefined ? {} : { trendyolYeniUrunler: girdi.yeniUrunler }),
    });
  };

  // --- Ürünün hazırlığı ---

  // Ürünlerin Trendyol kategorisi ve gönderilememe nedenleri (barkod kart 0387'nin denetimidir). Silinmiş ürün yoktur.
  const urunHazirligi = async (
    vt: Veritabani,
    urunKimlikleri: readonly string[],
  ): Promise<Map<string, UrunHazirligi>> => {
    const sonuc = new Map<string, UrunHazirligi>();
    if (urunKimlikleri.length === 0) return sonuc;
    const kimlikler = [...new Set(urunKimlikleri)];
    const canli = (
      await vt
        .select({ kimlik: urunler.kimlik })
        .from(urunler)
        .where(and(inArray(urunler.kimlik, kimlikler), isNull(urunler.silinme_zamani)))
    ).map((u) => u.kimlik);
    if (canli.length === 0) return sonuc;
    const kategorileri = await urunlerinTrendyolKategorisi(vt, canli);
    const trKategoriler = [
      ...new Set([...kategorileri.values()].flatMap((k) => (typeof k === "number" ? [k] : []))),
    ];
    const [kategoriSatirlari, trOzellikleri, eslesmeler, elleDegerler, markaSatirlari, ayarlar] =
      await Promise.all([
        trKategoriler.length === 0
          ? []
          : vt
              .select({
                kimlik: trendyolKategorileri.kimlik,
                yol: trendyolKategorileri.yol,
                kalkti: sql<boolean>`${trendyolKategorileri.kalkma_zamani} is not null`,
                alindi: sql<boolean>`${trendyolKategorileri.ozellik_alinma_zamani} is not null`,
              })
              .from(trendyolKategorileri)
              .where(inArray(trendyolKategorileri.kimlik, trKategoriler)),
        trKategoriler.length === 0
          ? []
          : vt
              .select()
              .from(trendyolOzellikleri)
              .where(
                and(
                  inArray(trendyolOzellikleri.kategori, trKategoriler),
                  eq(trendyolOzellikleri.zorunlu, true),
                  isNull(trendyolOzellikleri.kalkma_zamani),
                ),
              )
              .orderBy(asc(trendyolOzellikleri.sira)),
        trKategoriler.length === 0
          ? []
          : vt
              .select()
              .from(trendyolOzellikEslesmeleri)
              .where(inArray(trendyolOzellikEslesmeleri.kategori, trKategoriler)),
        trKategoriler.length === 0
          ? []
          : vt
              .select({
                kategori: trendyolDegerEslesmeleri.kategori,
                ozellik: trendyolDegerEslesmeleri.ozellik,
                anahtar: adAnahtariSql(trendyolDegerEslesmeleri.magaza_degeri),
              })
              .from(trendyolDegerEslesmeleri)
              .innerJoin(
                trendyolOzellikDegerleri,
                and(
                  eq(trendyolOzellikDegerleri.kategori, trendyolDegerEslesmeleri.kategori),
                  eq(trendyolOzellikDegerleri.ozellik, trendyolDegerEslesmeleri.ozellik),
                  eq(trendyolOzellikDegerleri.deger, trendyolDegerEslesmeleri.trendyol_deger),
                  isNull(trendyolOzellikDegerleri.kalkma_zamani),
                ),
              )
              .where(inArray(trendyolDegerEslesmeleri.kategori, trKategoriler)),
        vt
          .select({
            urun: urunMarkalari.urun_kimligi,
            ad: markalar.ad,
            trendyol: trendyolMarkalari.kimlik,
            kalkti: sql<boolean>`${trendyolMarkalari.kalkma_zamani} is not null`,
          })
          .from(urunMarkalari)
          .innerJoin(
            markalar,
            and(eq(markalar.kimlik, urunMarkalari.grup_kimligi), isNull(markalar.silinme_zamani)),
          )
          .leftJoin(
            trendyolMarkaEslesmeleri,
            eq(trendyolMarkaEslesmeleri.marka_kimligi, markalar.kimlik),
          )
          .leftJoin(
            trendyolMarkalari,
            eq(trendyolMarkalari.kimlik, trendyolMarkaEslesmeleri.trendyol_marka),
          )
          .where(inArray(urunMarkalari.urun_kimligi, canli)),
        siteninMagazaAyarlari(vt, site),
      ]);
    const kategoriBilgisi = new Map(kategoriSatirlari.map((k) => [k.kimlik, k]));
    const eslesme = new Map(eslesmeler.map((e) => [`${e.kategori}:${e.ozellik}`, e]));
    const elle = new Set(elleDegerler.map((d) => `${d.kategori}:${d.ozellik}:${d.anahtar}`));
    const marka = new Map(markaSatirlari.map((m) => [m.urun, m]));
    const varsayilanMarka = ayarlar.trendyolVarsayilanMarka;
    const varsayilanKalkti =
      varsayilanMarka === undefined
        ? false
        : (
            await vt
              .select({ kimlik: trendyolMarkalari.kimlik })
              .from(trendyolMarkalari)
              .where(
                and(
                  eq(trendyolMarkalari.kimlik, varsayilanMarka),
                  isNull(trendyolMarkalari.kalkma_zamani),
                ),
              )
          ).length === 0;

    // Ürünlerin seçenek ve özellik değerleri, adlarıyla.
    const degerler = await urunlerinDegerleri(vt, canli, evetHayir);
    const trDegerAnahtarlari = await trendyolDegerAnahtarlari(vt, trKategoriler);
    const canliDegerler = await trendyolCanliDegerleri(vt, trKategoriler);
    // Ürünün değerleri ürüne göre gruplanır (büyük partide her özellikte bütün listeyi süzmemek için).
    const urununDegerleriHepsi = new Map<string, typeof degerler>();
    for (const d of degerler) {
      urununDegerleriHepsi.set(d.urun, [...(urununDegerleriHepsi.get(d.urun) ?? []), d]);
    }
    const anahtarlar = await adAnahtarlari(vt, [
      ...degerler.flatMap((d) => [d.ad, d.deger]),
      ...eslesmeler.flatMap((e) => (e.secenek_adi === null ? [] : [e.secenek_adi])),
    ]);
    const anahtari = (metni: string) => anahtarlar.get(metni) ?? metni;

    for (const urun of canli) {
      const eksikler: TrendyolEksigi[] = [];
      const k = kategorileri.get(urun);
      const trKategori = typeof k === "number" ? k : null;
      if (k === "belirsiz") eksikler.push({ kod: "kategori-belirsiz" });
      else if (k === undefined) eksikler.push({ kod: "kategori-yok" });
      else {
        const bilgi = kategoriBilgisi.get(k as number);
        if (bilgi === undefined || bilgi.kalkti) {
          eksikler.push({ kod: "kategori-kalkti", kategori: bilgi?.yol ?? String(k) });
        } else if (!bilgi.alindi) {
          eksikler.push({ kod: "ozellikler-alinmadi" });
        } else {
          for (const o of trOzellikleri.filter((x) => x.kategori === k)) {
            const e = eslesme.get(`${k}:${o.ozellik}`);
            if (e === undefined) {
              eksikler.push({ kod: "ozellik-eslesmedi", ozellik: o.ad });
              continue;
            }
            if (e.kaynak === "sabit") {
              // Sabit değer Trendyol'da kalktıysa gönderilemez; kendi metni (özel değer) her zaman geçer.
              if (
                e.sabit_deger !== null &&
                !canliDegerler.has(`${k}:${o.ozellik}:${e.sabit_deger}`)
              ) {
                eksikler.push({ kod: "sabit-deger-kalkti", ozellik: o.ad });
              }
              continue;
            }
            const urununDegerleri = (urununDegerleriHepsi.get(urun) ?? []).filter((d) =>
              e.kaynak === "secenek"
                ? d.tur === "secenek" && anahtari(d.ad) === anahtari(e.secenek_adi ?? "")
                : d.tur === "ozellik" && d.ozellik === e.ozellik_kimligi,
            );
            if (urununDegerleri.length === 0) {
              eksikler.push({ kod: "ozellik-degeri-yok", ozellik: o.ad });
              continue;
            }
            if (o.ozel_deger) continue;
            for (const d of urununDegerleri) {
              const anahtar = anahtari(d.deger);
              if (
                !trDegerAnahtarlari.has(`${k}:${o.ozellik}:${anahtar}`) &&
                !elle.has(`${k}:${o.ozellik}:${anahtar}`)
              ) {
                eksikler.push({ kod: "deger-eslesmedi", ozellik: o.ad, deger: d.deger });
              }
            }
          }
        }
      }
      const m = marka.get(urun);
      if (m === undefined) {
        if (varsayilanMarka === undefined || varsayilanKalkti) eksikler.push({ kod: "marka-yok" });
      } else if (m.trendyol === null || m.kalkti) {
        eksikler.push({ kod: "marka-eslesmedi", marka: m.ad });
      }
      sonuc.set(urun, { trendyolKategori: trKategori, eksikler });
    }
    return sonuc;
  };

  // Eksiği olmayan ürünlerin Trendyol'a gidecek eşleştirmesi (kart 0387). Hazırlık (urunHazirligi) önce bakılır:
  // eksiği olan ürün haritada yoktur. Zorunlu olmayan özellik eşleşmesi ya da değeri yoksa gönderilmez. Aynı
  // özelliğin birden çok değerinden ilki gider (Trendyol özelliğe bir değer alır; çok değerli özellik ölçülecek).
  const gonderimEslesmeleri = async (
    vt: Veritabani,
    urunKimlikleri: readonly string[],
    hesaplanmis?: Map<string, UrunHazirligi>,
  ): Promise<Map<string, UrunGonderimEslesmesi>> => {
    const sonuc = new Map<string, UrunGonderimEslesmesi>();
    const hazirlik = hesaplanmis ?? (await urunHazirligi(vt, urunKimlikleri));
    const hazir = [...hazirlik].filter(
      ([, h]) => h.eksikler.length === 0 && h.trendyolKategori !== null,
    );
    if (hazir.length === 0) return sonuc;
    const urunlerListesi = hazir.map(([urun]) => urun);
    const trKategoriler = [...new Set(hazir.map(([, h]) => h.trendyolKategori as number))];
    const [
      trOzellikleri,
      eslesmeler,
      trDegerleri,
      elleDegerler,
      markaSatirlari,
      ayarlar,
      birimSatirlari,
    ] = await Promise.all([
      vt
        .select()
        .from(trendyolOzellikleri)
        .where(
          and(
            inArray(trendyolOzellikleri.kategori, trKategoriler),
            isNull(trendyolOzellikleri.kalkma_zamani),
          ),
        )
        .orderBy(asc(trendyolOzellikleri.sira)),
      vt
        .select()
        .from(trendyolOzellikEslesmeleri)
        .where(inArray(trendyolOzellikEslesmeleri.kategori, trKategoriler)),
      vt
        .select({
          k: trendyolOzellikDegerleri.kategori,
          o: trendyolOzellikDegerleri.ozellik,
          d: trendyolOzellikDegerleri.deger,
          anahtar: adAnahtariSql(trendyolOzellikDegerleri.ad),
        })
        .from(trendyolOzellikDegerleri)
        .where(
          and(
            inArray(trendyolOzellikDegerleri.kategori, trKategoriler),
            isNull(trendyolOzellikDegerleri.kalkma_zamani),
          ),
        ),
      vt
        .select({
          k: trendyolDegerEslesmeleri.kategori,
          o: trendyolDegerEslesmeleri.ozellik,
          d: trendyolDegerEslesmeleri.trendyol_deger,
          anahtar: adAnahtariSql(trendyolDegerEslesmeleri.magaza_degeri),
        })
        .from(trendyolDegerEslesmeleri)
        .innerJoin(
          trendyolOzellikDegerleri,
          and(
            eq(trendyolOzellikDegerleri.kategori, trendyolDegerEslesmeleri.kategori),
            eq(trendyolOzellikDegerleri.ozellik, trendyolDegerEslesmeleri.ozellik),
            eq(trendyolOzellikDegerleri.deger, trendyolDegerEslesmeleri.trendyol_deger),
            isNull(trendyolOzellikDegerleri.kalkma_zamani),
          ),
        )
        .where(inArray(trendyolDegerEslesmeleri.kategori, trKategoriler)),
      vt
        .select({
          urun: urunMarkalari.urun_kimligi,
          trendyol: trendyolMarkaEslesmeleri.trendyol_marka,
        })
        .from(urunMarkalari)
        .innerJoin(
          markalar,
          and(eq(markalar.kimlik, urunMarkalari.grup_kimligi), isNull(markalar.silinme_zamani)),
        )
        .innerJoin(
          trendyolMarkaEslesmeleri,
          eq(trendyolMarkaEslesmeleri.marka_kimligi, markalar.kimlik),
        )
        .where(inArray(urunMarkalari.urun_kimligi, urunlerListesi)),
      siteninMagazaAyarlari(vt, site),
      // Birimlerin seçenek değerleri, seçeneğin adıyla.
      vt
        .select({
          urun: urunBirimleri.urun_kimligi,
          birim: urunBirimleri.kimlik,
          secenek: urunSecenekleri.ad,
          deger: urunSecenekDegerleri.ad,
        })
        .from(urunBirimleri)
        .leftJoin(urunBirimiDegerleri, eq(urunBirimiDegerleri.birim_kimligi, urunBirimleri.kimlik))
        .leftJoin(
          urunSecenekDegerleri,
          eq(urunSecenekDegerleri.kimlik, urunBirimiDegerleri.deger_kimligi),
        )
        .leftJoin(urunSecenekleri, eq(urunSecenekleri.kimlik, urunSecenekDegerleri.secenek_kimligi))
        .where(
          and(
            inArray(urunBirimleri.urun_kimligi, urunlerListesi),
            isNull(urunBirimleri.silinme_zamani),
          ),
        ),
    ]);
    const degerler = await urunlerinDegerleri(vt, urunlerListesi, evetHayir);
    const anahtarlar = await adAnahtarlari(vt, [
      ...degerler.flatMap((d) => [d.ad, d.deger]),
      ...birimSatirlari.flatMap((b) =>
        b.secenek === null || b.deger === null ? [] : [b.secenek, b.deger],
      ),
      ...eslesmeler.flatMap((e) => (e.secenek_adi === null ? [] : [e.secenek_adi])),
    ]);
    const anahtari = (metni: string) => anahtarlar.get(metni) ?? metni;
    const degerKimligi = new Map<string, number>();
    for (const d of trDegerleri) degerKimligi.set(`${d.k}:${d.o}:${d.anahtar}`, d.d);
    // Elle eşleştirme adı aynı olan Trendyol değerinden önce gelir: mağaza sahibinin seçimi.
    for (const d of elleDegerler) degerKimligi.set(`${d.k}:${d.o}:${d.anahtar}`, d.d);
    const marka = new Map(markaSatirlari.map((m) => [m.urun, m.trendyol]));
    const eslesme = new Map(eslesmeler.map((e) => [`${e.kategori}:${e.ozellik}`, e]));
    const birimlerinDegerleri = new Map<
      string,
      Map<string, { secenek: string; deger: string }[]>
    >();
    for (const b of birimSatirlari) {
      const urununki = birimlerinDegerleri.get(b.urun) ?? new Map();
      const liste = urununki.get(b.birim) ?? [];
      if (b.secenek !== null && b.deger !== null)
        liste.push({ secenek: b.secenek, deger: b.deger });
      urununki.set(b.birim, liste);
      birimlerinDegerleri.set(b.urun, urununki);
    }
    const coz = (k: number, o: { ozellik: number; ozel_deger: boolean }, metni: string) => {
      const kimlik = degerKimligi.get(`${k}:${o.ozellik}:${anahtari(metni)}`);
      if (kimlik !== undefined) return { ozellik: o.ozellik, deger: kimlik };
      return o.ozel_deger ? { ozellik: o.ozellik, metin: metni } : undefined;
    };
    for (const [urun, h] of hazir) {
      const k = h.trendyolKategori as number;
      const markaKimligi = marka.get(urun) ?? ayarlar.trendyolVarsayilanMarka;
      if (markaKimligi === undefined) continue;
      const ortak: TrendyolOzellikDegeri[] = [];
      const birimOzellikleri = new Map<string, TrendyolOzellikDegeri[]>();
      const birimler = birimlerinDegerleri.get(urun) ?? new Map();
      for (const b of birimler.keys()) birimOzellikleri.set(b, []);
      for (const o of trOzellikleri.filter((x) => x.kategori === k)) {
        const e = eslesme.get(`${k}:${o.ozellik}`);
        if (e === undefined) continue;
        if (e.kaynak === "sabit") {
          if (e.sabit_deger !== null) ortak.push({ ozellik: o.ozellik, deger: e.sabit_deger });
          else if (e.sabit_metin !== null) ortak.push({ ozellik: o.ozellik, metin: e.sabit_metin });
          continue;
        }
        if (e.kaynak === "ozellik") {
          const d = degerler.find(
            (x) => x.urun === urun && x.tur === "ozellik" && x.ozellik === e.ozellik_kimligi,
          );
          const cozulen = d === undefined ? undefined : coz(k, o, d.deger);
          if (cozulen !== undefined) ortak.push(cozulen);
          continue;
        }
        const secenekAnahtari = anahtari(e.secenek_adi ?? "");
        for (const [birim, liste] of birimler) {
          const d = (liste as { secenek: string; deger: string }[]).find(
            (x) => anahtari(x.secenek) === secenekAnahtari,
          );
          const cozulen = d === undefined ? undefined : coz(k, o, d.deger);
          if (cozulen !== undefined) birimOzellikleri.get(birim)?.push(cozulen);
        }
      }
      sonuc.set(urun, { kategori: k, marka: markaKimligi, ortak, birimler: birimOzellikleri });
    }
    return sonuc;
  };

  // Eksiğin ekrandaki yazısı.
  // Eksiğin ekrandaki yazısı; ürünün kendi eksikleri de (UrunEksigi, ceviri.ts).
  const eksikYazisi = <E extends { kod: string }>(eksik: E): string =>
    Object.entries(eksik)
      .filter(([alan]) => alan !== "kod")
      .reduce(
        (yazi, [alan, deger]) => yazi.replaceAll(`{${alan}}`, String(deger)),
        metin(`yonetim.trendyol.eksik.${eksik.kod}` as Parameters<typeof metin>[0]),
      );

  return {
    acikMi,
    kategoriListesi,
    kategoriAra,
    kategoriEslestir,
    urunKategorisiSec,
    ozellikVerisi,
    degerAra,
    ozellikleriEslestir,
    markaListesi,
    markaAra,
    markaEslestir,
    varsayilanMarkaKaydet,
    ayarlariKaydet,
    urunHazirligi,
    gonderimEslesmeleri,
    eksikYazisi,
  };
};

// --- Yardımcılar ---

// Ürünlerin Trendyol kategorisi: ürüne özel seçim; yoksa kategorilerinin (eşleşmesi olmayan kategoride en yakın
// eşleşmiş üst kategorinin) eşleşmesi. Farklı Trendyol kategorilerine çıkan ürün "belirsiz"; hiçbiri yoksa yok.
export const urunlerinTrendyolKategorisi = async (
  vt: Vt,
  urunKimlikleri: readonly string[],
): Promise<Map<string, number | "belirsiz">> => {
  const sonuc = new Map<string, number | "belirsiz">();
  if (urunKimlikleri.length === 0) return sonuc;
  const [ozel, baglar, agac, eslesmeler] = await Promise.all([
    vt
      .select({
        urun: trendyolUrunKategorileri.urun_kimligi,
        k: trendyolUrunKategorileri.trendyol_kategori,
      })
      .from(trendyolUrunKategorileri)
      .where(inArray(trendyolUrunKategorileri.urun_kimligi, [...urunKimlikleri])),
    vt
      .select({ urun: urunKategorileri.urun_kimligi, kategori: urunKategorileri.kategori_kimligi })
      .from(urunKategorileri)
      .innerJoin(
        kategoriler,
        and(
          eq(kategoriler.kimlik, urunKategorileri.kategori_kimligi),
          isNull(kategoriler.silinme_zamani),
        ),
      )
      .where(inArray(urunKategorileri.urun_kimligi, [...urunKimlikleri])),
    vt
      .select({ kimlik: kategoriler.kimlik, ust: kategoriler.ust_kimligi })
      .from(kategoriler)
      .where(isNull(kategoriler.silinme_zamani)),
    vt
      .select({
        kategori: trendyolKategoriEslesmeleri.kategori_kimligi,
        k: trendyolKategoriEslesmeleri.trendyol_kategori,
      })
      .from(trendyolKategoriEslesmeleri),
  ]);
  const ust = new Map(agac.map((k) => [k.kimlik, k.ust]));
  const eslesme = new Map(eslesmeler.map((e) => [e.kategori, e.k]));
  const kategorininki = (kategori: string): number | undefined => {
    let simdiki: string | null | undefined = kategori;
    const gorulen = new Set<string>();
    while (simdiki !== null && simdiki !== undefined && !gorulen.has(simdiki)) {
      gorulen.add(simdiki);
      const bulunan = eslesme.get(simdiki);
      if (bulunan !== undefined) return bulunan;
      simdiki = ust.get(simdiki);
    }
    return undefined;
  };
  for (const o of ozel) sonuc.set(o.urun, o.k);
  const adaylar = new Map<string, Set<number>>();
  for (const b of baglar) {
    if (sonuc.has(b.urun)) continue;
    const k = kategorininki(b.kategori);
    if (k === undefined) continue;
    adaylar.set(b.urun, (adaylar.get(b.urun) ?? new Set()).add(k));
  }
  for (const [urun, kumesi] of adaylar) {
    sonuc.set(urun, kumesi.size === 1 ? ([...kumesi][0] as number) : "belirsiz");
  }
  return sonuc;
};

// Bir Trendyol kategorisiyle giden (silinmemiş) ürünler.
const kategoriyleGidenUrunler = async (vt: Vt, trendyolKategori: number): Promise<string[]> => {
  // Aday: ürüne özel seçimi bu kategori olanlar ve bu kategoriye (kendisi ya da üstü üzerinden) eşleşen mağaza
  // kategorilerindeki ürünler. Belirsizlik ortak kuralla elenir. Bütün ürünler okunmaz (büyük mağaza).
  const [agac, eslesmeler] = await Promise.all([
    vt
      .select({ kimlik: kategoriler.kimlik, ust: kategoriler.ust_kimligi })
      .from(kategoriler)
      .where(isNull(kategoriler.silinme_zamani)),
    vt
      .select({
        kategori: trendyolKategoriEslesmeleri.kategori_kimligi,
        k: trendyolKategoriEslesmeleri.trendyol_kategori,
      })
      .from(trendyolKategoriEslesmeleri),
  ]);
  const ust = new Map(agac.map((k) => [k.kimlik, k.ust]));
  const eslesme = new Map(eslesmeler.map((e) => [e.kategori, e.k]));
  const ilgili = agac
    .map((k) => k.kimlik)
    .filter((kimlik) => {
      let simdiki: string | null | undefined = kimlik;
      const gorulen = new Set<string>();
      while (simdiki !== null && simdiki !== undefined && !gorulen.has(simdiki)) {
        gorulen.add(simdiki);
        const bulunan = eslesme.get(simdiki);
        if (bulunan !== undefined) return bulunan === trendyolKategori;
        simdiki = ust.get(simdiki);
      }
      return false;
    });
  const adaylar = (
    await vt.execute<{ kimlik: string }>(sql`
      select u.kimlik from ${urunler} u where u.silinme_zamani is null and (
        exists (select 1 from ${trendyolUrunKategorileri} t
          where t.urun_kimligi = u.kimlik and t.trendyol_kategori = ${trendyolKategori})
        or ${
          ilgili.length === 0
            ? sql`false`
            : sql`exists (select 1 from ${urunKategorileri} uk
          where uk.urun_kimligi = u.kimlik and uk.kategori_kimligi in (${sql.join(
            ilgili.map((k) => sql`${k}`),
            sql`, `,
          )}))`
        })`)
  ).rows.map((r) => r.kimlik);
  const kategorileri = await urunlerinTrendyolKategorisi(vt, adaylar);
  return adaylar.filter((u) => kategorileri.get(u) === trendyolKategori);
};

// Ürünlerin seçenek değerleri (seçeneğin adıyla) ve özellik değerleri (metne çevrilmiş).
type EvetHayir = { evet: string; hayir: string };

const urunlerinDegerleri = async (
  vt: Vt,
  urunKimlikleri: readonly string[],
  evetHayir: EvetHayir,
): Promise<
  {
    urun: string;
    tur: "secenek" | "ozellik";
    ad: string;
    ozellik: string | null;
    deger: string;
  }[]
> => {
  if (urunKimlikleri.length === 0) return [];
  const [secenekler, ozellikDegerleri] = await Promise.all([
    vt
      .select({
        urun: urunSecenekleri.urun_kimligi,
        ad: urunSecenekleri.ad,
        deger: urunSecenekDegerleri.ad,
      })
      .from(urunSecenekleri)
      .innerJoin(
        urunSecenekDegerleri,
        and(
          eq(urunSecenekDegerleri.secenek_kimligi, urunSecenekleri.kimlik),
          isNull(urunSecenekDegerleri.silinme_zamani),
        ),
      )
      .where(
        and(
          inArray(urunSecenekleri.urun_kimligi, [...urunKimlikleri]),
          isNull(urunSecenekleri.silinme_zamani),
        ),
      ),
    vt
      .select({
        urun: urunOzellikDegerleri.urun_kimligi,
        ozellik: urunOzellikDegerleri.ozellik_kimligi,
        ad: ozellikler.ad,
        tur: urunOzellikDegerleri.tur,
        metin: urunOzellikDegerleri.metin_degeri,
        // Sondaki sıfırlar atılır ("6.0000" değil "6"): Trendyol'un değeriyle adı karşılaştırılır.
        sayi: sql<string | null>`trim_scale(${urunOzellikDegerleri.sayi_degeri})::text`,
        evetHayir: urunOzellikDegerleri.evet_hayir_degeri,
        secenek: ozellikSecenekleri.ad,
      })
      .from(urunOzellikDegerleri)
      .innerJoin(
        ozellikler,
        and(
          eq(ozellikler.kimlik, urunOzellikDegerleri.ozellik_kimligi),
          isNull(ozellikler.silinme_zamani),
        ),
      )
      .leftJoin(
        ozellikSecenekleri,
        and(
          eq(ozellikSecenekleri.kimlik, urunOzellikDegerleri.secenek_kimligi),
          isNull(ozellikSecenekleri.silinme_zamani),
        ),
      )
      .where(inArray(urunOzellikDegerleri.urun_kimligi, [...urunKimlikleri])),
  ]);
  return [
    ...secenekler.map((s) => ({
      urun: s.urun,
      tur: "secenek" as const,
      ad: s.ad,
      ozellik: null,
      deger: s.deger,
    })),
    ...ozellikDegerleri.flatMap((o) => {
      const deger =
        o.tur === "liste"
          ? o.secenek
          : o.tur === "metin"
            ? o.metin
            : o.tur === "sayi"
              ? o.sayi
              : o.evetHayir === null
                ? null
                : o.evetHayir
                  ? evetHayir.evet
                  : evetHayir.hayir;
      return deger === null
        ? []
        : [{ urun: o.urun, tur: "ozellik" as const, ad: o.ad, ozellik: o.ozellik, deger }];
    }),
  ];
};

// Trendyol değerlerinin "kategori:özellik:ad anahtarı" kümesi (kalkmamış).
const trendyolDegerAnahtarlari = async (vt: Vt, kategoriler_: readonly number[]) =>
  new Set(
    kategoriler_.length === 0
      ? []
      : (
          await vt
            .select({
              k: trendyolOzellikDegerleri.kategori,
              o: trendyolOzellikDegerleri.ozellik,
              anahtar: adAnahtariSql(trendyolOzellikDegerleri.ad),
            })
            .from(trendyolOzellikDegerleri)
            .where(
              and(
                inArray(trendyolOzellikDegerleri.kategori, [...kategoriler_]),
                isNull(trendyolOzellikDegerleri.kalkma_zamani),
              ),
            )
        ).map((d) => `${d.k}:${d.o}:${d.anahtar}`),
  );

// Trendyol değerlerinin "kategori:özellik:değer kimliği" kümesi (kalkmamış).
const trendyolCanliDegerleri = async (vt: Vt, kategoriler_: readonly number[]) =>
  new Set(
    kategoriler_.length === 0
      ? []
      : (
          await vt
            .select({
              k: trendyolOzellikDegerleri.kategori,
              o: trendyolOzellikDegerleri.ozellik,
              d: trendyolOzellikDegerleri.deger,
            })
            .from(trendyolOzellikDegerleri)
            .where(
              and(
                inArray(trendyolOzellikDegerleri.kategori, [...kategoriler_]),
                isNull(trendyolOzellikDegerleri.kalkma_zamani),
              ),
            )
        ).map((d) => `${d.k}:${d.o}:${d.d}`),
  );

const trendyolDegerAdlari = async (vt: Vt, kategori: number, degerler: readonly number[]) =>
  new Map(
    degerler.length === 0
      ? []
      : (
          await vt
            .select({ kimlik: trendyolOzellikDegerleri.deger, ad: trendyolOzellikDegerleri.ad })
            .from(trendyolOzellikDegerleri)
            .where(
              and(
                eq(trendyolOzellikDegerleri.kategori, kategori),
                inArray(trendyolOzellikDegerleri.deger, [...degerler]),
              ),
            )
        ).map((d) => [d.kimlik, d.ad]),
  );

// Özellik başına, bu kategoriyle giden ürünlerin Trendyol'un listesinde karşılığı olmayan ve elle eşleştirilmemiş
// değerleri (eşleştirmenin kaynağına göre). Özel değere izin veren özellikte de listelenir: elle eşleştirilebilir.
const eslesmeyenDegerler = async (
  vt: Vt,
  kategori: number,
  urunKimlikleri: readonly string[],
  evetHayir: EvetHayir,
): Promise<Map<number, string[]>> => {
  const sonuc = new Map<number, string[]>();
  if (urunKimlikleri.length === 0) return sonuc;
  const [eslesmeler, degerler, trAnahtarlar, elleler] = await Promise.all([
    vt
      .select()
      .from(trendyolOzellikEslesmeleri)
      .where(eq(trendyolOzellikEslesmeleri.kategori, kategori)),
    urunlerinDegerleri(vt, urunKimlikleri, evetHayir),
    trendyolDegerAnahtarlari(vt, [kategori]),
    // Elle eşleştirme yalnız Trendyol'da kalkmamış değerle sayılır (hazırlıkla aynı kural).
    vt
      .select({
        ozellik: trendyolDegerEslesmeleri.ozellik,
        anahtar: adAnahtariSql(trendyolDegerEslesmeleri.magaza_degeri),
      })
      .from(trendyolDegerEslesmeleri)
      .innerJoin(
        trendyolOzellikDegerleri,
        and(
          eq(trendyolOzellikDegerleri.kategori, trendyolDegerEslesmeleri.kategori),
          eq(trendyolOzellikDegerleri.ozellik, trendyolDegerEslesmeleri.ozellik),
          eq(trendyolOzellikDegerleri.deger, trendyolDegerEslesmeleri.trendyol_deger),
          isNull(trendyolOzellikDegerleri.kalkma_zamani),
        ),
      )
      .where(eq(trendyolDegerEslesmeleri.kategori, kategori)),
  ]);
  const elle = new Set(elleler.map((e) => `${e.ozellik}:${e.anahtar}`));
  const anahtarlar = await adAnahtarlari(vt, [
    ...degerler.flatMap((d) => [d.ad, d.deger]),
    ...eslesmeler.flatMap((e) => (e.secenek_adi === null ? [] : [e.secenek_adi])),
  ]);
  const anahtari = (m: string) => anahtarlar.get(m) ?? m;
  for (const e of eslesmeler) {
    if (e.kaynak === "sabit") continue;
    const ilgili = degerler.filter((d) =>
      e.kaynak === "secenek"
        ? d.tur === "secenek" && anahtari(d.ad) === anahtari(e.secenek_adi ?? "")
        : d.tur === "ozellik" && d.ozellik === e.ozellik_kimligi,
    );
    const gorulen = new Map<string, string>();
    for (const d of ilgili) {
      const anahtar = anahtari(d.deger);
      if (
        trAnahtarlar.has(`${kategori}:${e.ozellik}:${anahtar}`) ||
        elle.has(`${e.ozellik}:${anahtar}`)
      ) {
        continue;
      }
      if (!gorulen.has(anahtar)) gorulen.set(anahtar, d.deger);
    }
    if (gorulen.size > 0) {
      sonuc.set(e.ozellik, [...gorulen.values()].sort());
    }
  }
  return sonuc;
};
