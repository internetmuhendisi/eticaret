// Trendyol bağlantısının servisi (kart 0385, karar 0228): Trendyol'a istek gönderen işlerin servisi. Trendyol'un
// kendisi trendyol.ts'tedir, hazırlık ve durum okuması durum.ts'tedir. Bu dosyayı yalnız arka plan işleri kullanır:
// vitrin, panel ve uçlar durum.ts'i okur (testler/vitrin-trendyolu-beklemez.test.ts).
// - Bağlantı durumu her yoklamada ve işlerin sonucunda yazılır (durumuYaz).
import { and, eq, inArray, isNull, lt, notInArray, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { aramaAnahtari } from "../../metinler/arama-anahtari.ts";
import { kategoriYoluAyraci } from "../../moduller/kategori/yol.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import {
  type TrendyolHazirlik,
  trendyolBaglantiDurumunuOku,
  trendyolBilgileri,
  trendyolHazirligi,
} from "./durum.ts";
import { ozellikAlmayiIste } from "./ilanlar.ts";
import {
  trendyolBaglantiDurumu,
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkalari,
  trendyolOzellikDegerleri,
  trendyolOzellikleri,
  trendyolUrunKategorileri,
} from "./model.ts";
import {
  TrendyolHatasi,
  type TrendyolIstemcisi,
  type TrendyolKategorisi,
  trendyolIstemcisi,
  trendyolSinirlari,
} from "./trendyol.ts";

export type YoklamaSonucu = Exclude<TrendyolHazirlik, "hazir"> | "basarili" | TrendyolHatasi["tur"];

export const trendyolServisi = (site: Pick<Site, "ayarlar">) => {
  const hazirlik = (): TrendyolHazirlik => trendyolHazirligi(site);

  // Hazırsa istemci, değilse undefined: çağıran hiçbir istek göndermeden biter.
  const istemci = (): TrendyolIstemcisi | undefined => {
    if (hazirlik() !== "hazir") return undefined;
    const bilgiler = trendyolBilgileri();
    return bilgiler === undefined
      ? undefined
      : trendyolIstemcisi(site.ayarlar.trendyolOrtami, bilgiler);
  };

  // Bir isteğin sonucunu bağlantı durumuna yazar. Yalnız hata türü ve uç yazılır.
  const durumuYaz = async (
    vt: Veritabani | VeritabaniIslemi,
    sonuc: { basarili: true } | { hata: TrendyolHatasi },
    yoklama = false,
  ): Promise<void> => {
    const simdi = new Date();
    const alanlar =
      "basarili" in sonuc
        ? { son_basarili_zaman: simdi }
        : {
            son_basarisiz_zaman: simdi,
            son_hata_turu: sonuc.hata.tur,
            son_hata_ucu: sonuc.hata.uc,
          };
    const yazilacak = { ...alanlar, ...(yoklama ? { son_yoklama_zaman: simdi } : {}) };
    await vt
      .insert(trendyolBaglantiDurumu)
      .values({ tek: true, ...yazilacak })
      .onConflictDoUpdate({ target: trendyolBaglantiDurumu.tek, set: yazilacak });
  };

  // Hafif bir okuma isteğiyle bağlantıyı dener (marka listesinin ilk kaydı) ve durumu yazar. Kapalıyken ve bağlı
  // değilken istek göndermez, durumu değiştirmez.
  const yokla = async (vt: Veritabani): Promise<YoklamaSonucu> => {
    const durum = hazirlik();
    if (durum !== "hazir") return durum;
    const tr = istemci();
    if (tr === undefined) return "bagli-degil";
    try {
      await tr.markalar(0, 1);
    } catch (hata) {
      if (!(hata instanceof TrendyolHatasi)) throw hata;
      await durumuYaz(vt, { hata }, true);
      return hata.tur;
    }
    await durumuYaz(vt, { basarili: true }, true);
    return "basarili";
  };

  const baglantiDurumu = trendyolBaglantiDurumunuOku;

  return { hazirlik, istemci, durumuYaz, yokla, baglantiDurumu };
};

// --- Trendyol'un verisinin tazelenmesi (kart 0386, karar 0231) ---
// İstekler önce yapılır, yazım sonra kısa işlemlerle: Trendyol beklenirken veritabanı kilidi tutulmaz. Trendyol'da
// kalkan kayıt silinmez, kalkma_zamani alır (eşleştirmesi korunur, ekranda uyarı); geri gelirse işaret kalkar. Boş
// yanıt (ağaçta ya da marka listesinde hiç kayıt) "beklenmeyen yanıt" sayılır: Trendyol'un bir arızası bütün
// eşleştirmeleri kalkmış göstermesin. Aynı koruma: daha önce özelliği ya da değeri olan kategoride boş liste, sitedeki
// sayının yarısından az kategori ya da marka (sayfalama beklenenden kısa kesildi) beklenmeyen yanıttır (bağımsız
// kontrolün bulgusu, kart 0386).

const parcala = <T>(dizi: readonly T[], boyut: number): T[][] =>
  Array.from({ length: Math.ceil(dizi.length / boyut) }, (_, i) =>
    dizi.slice(i * boyut, (i + 1) * boyut),
  );

const yazimParcasi = 1000;

// Sitedeki kalkmamış kayıt sayısı (tazelemenin "beklenenden kısa" koruması).
const canliSayi = async (
  vt: Veritabani,
  tablo: typeof trendyolKategorileri | typeof trendyolMarkalari,
): Promise<number> =>
  (
    await vt
      .select({ sayi: sql<number>`count(*)::int` })
      .from(tablo)
      .where(isNull(tablo.kalkma_zamani))
  )[0]?.sayi ?? 0;

// Kategori ağacını tazeler; eşleştirilen (mağaza kategorisi ya da ürüne özel) kategorilerin özelliklerinin alınmasını
// kuyruğa koyar (günde bir kez, kategori başına). Yazılan kategori sayısını döner.
export const kategorileriTazele = async (
  vt: Veritabani,
  istemci: TrendyolIstemcisi,
): Promise<number> => {
  const agac = await istemci.kategoriAgaci();
  const duz: {
    kimlik: number;
    ad: string;
    ust_kimligi: number | null;
    yaprak: boolean;
    yol: string;
    arama_anahtari: string;
  }[] = [];
  const gez = (dugumler: readonly TrendyolKategorisi[], ust: number | null, yol: string[]) => {
    for (const d of dugumler) {
      const kendiYolu = [...yol, d.name];
      const yolYazisi = kendiYolu.join(kategoriYoluAyraci);
      duz.push({
        kimlik: d.id,
        ad: d.name,
        ust_kimligi: ust,
        yaprak: d.subCategories.length === 0,
        yol: yolYazisi,
        arama_anahtari: aramaAnahtari(yolYazisi),
      });
      gez(d.subCategories, d.id, kendiYolu);
    }
  };
  gez(agac, null, []);
  if (duz.length === 0) {
    throw new TrendyolHatasi("yanit", "kategori-agaci", "kategori ağacı boş");
  }
  const tekil = [...new Map(duz.map((k) => [k.kimlik, k])).values()];
  if (tekil.length < (await canliSayi(vt, trendyolKategorileri)) / 2) {
    throw new TrendyolHatasi("yanit", "kategori-agaci", "kategori ağacı beklenenden kısa");
  }
  await vt.transaction(async (islem) => {
    for (const parca of parcala(tekil, yazimParcasi)) {
      await islem
        .insert(trendyolKategorileri)
        .values(parca)
        .onConflictDoUpdate({
          target: trendyolKategorileri.kimlik,
          set: {
            ad: sql`excluded.ad`,
            ust_kimligi: sql`excluded.ust_kimligi`,
            yaprak: sql`excluded.yaprak`,
            yol: sql`excluded.yol`,
            arama_anahtari: sql`excluded.arama_anahtari`,
            kalkma_zamani: null,
            guncellenme_zamani: sql`now()`,
          },
        });
    }
    await islem
      .update(trendyolKategorileri)
      .set({ kalkma_zamani: sql`now()` })
      .where(
        and(
          isNull(trendyolKategorileri.kalkma_zamani),
          // İşlemin kendi anı: bu tazelemede yazılmayanlar.
          lt(trendyolKategorileri.guncellenme_zamani, sql`now()`),
        ),
      );
  });
  const eslesenler = await vt.execute<{ kimlik: number }>(sql`
    select distinct k.kimlik from ${trendyolKategorileri} k
    where k.kalkma_zamani is null and (
      exists (select 1 from ${trendyolKategoriEslesmeleri} e where e.trendyol_kategori = k.kimlik)
      or exists (select 1 from ${trendyolUrunKategorileri} u where u.trendyol_kategori = k.kimlik))`);
  for (const { kimlik } of eslesenler.rows) await ozellikAlmayiIste(vt, kimlik);
  return tekil.length;
};

// Bir kategorinin özelliklerini ve her özelliğin değerlerini tazeler. Trendyol'da kalkmış ya da bilinmeyen kategori
// için istek göndermez. Yazılan özellik sayısını döner.
export const ozellikleriTazele = async (
  vt: Veritabani,
  istemci: TrendyolIstemcisi,
  kategori: number,
): Promise<number> => {
  const [kayit] = await vt
    .select({ kimlik: trendyolKategorileri.kimlik })
    .from(trendyolKategorileri)
    .where(
      and(eq(trendyolKategorileri.kimlik, kategori), isNull(trendyolKategorileri.kalkma_zamani)),
    );
  if (kayit === undefined) return 0;
  const yanit = await istemci.kategoriOzellikleri(kategori);
  const ozellikler = [
    ...new Map(yanit.categoryAttributes.map((o) => [o.attribute.id, o])).values(),
  ];
  const oncekiler = await vt
    .select({ ozellik: trendyolOzellikleri.ozellik })
    .from(trendyolOzellikleri)
    .where(
      and(eq(trendyolOzellikleri.kategori, kategori), isNull(trendyolOzellikleri.kalkma_zamani)),
    );
  if (ozellikler.length === 0 && oncekiler.length > 0) {
    throw new TrendyolHatasi("yanit", "kategori-ozellikleri", "özellik listesi boş");
  }
  const degerler = new Map<number, { id: number; ad: string }[]>();
  for (const o of ozellikler) {
    const hepsi: { id: number; ad: string }[] = [];
    for (let sayfa = 0; ; sayfa += 1) {
      const parca = await istemci.ozellikDegerleri(kategori, o.attribute.id, sayfa);
      hepsi.push(
        ...parca.content.map((d) => ({ id: d.attributeValueId, ad: d.attributeValueName })),
      );
      if (sayfa + 1 >= parca.totalPages || parca.content.length === 0) break;
    }
    degerler.set(o.attribute.id, [...new Map(hepsi.map((d) => [d.id, d])).values()]);
  }
  for (const [ozellik, liste] of degerler) {
    if (liste.length > 0) continue;
    const [onceki] = await vt
      .select({ deger: trendyolOzellikDegerleri.deger })
      .from(trendyolOzellikDegerleri)
      .where(
        and(
          eq(trendyolOzellikDegerleri.kategori, kategori),
          eq(trendyolOzellikDegerleri.ozellik, ozellik),
          isNull(trendyolOzellikDegerleri.kalkma_zamani),
        ),
      )
      .limit(1);
    if (onceki !== undefined) {
      throw new TrendyolHatasi("yanit", "ozellik-degerleri", "değer listesi boş");
    }
  }
  await vt.transaction(async (islem) => {
    await islem
      .update(trendyolOzellikleri)
      .set({ kalkma_zamani: sql`coalesce(${trendyolOzellikleri.kalkma_zamani}, now())` })
      .where(
        and(
          eq(trendyolOzellikleri.kategori, kategori),
          ozellikler.length === 0
            ? undefined
            : notInArray(
                trendyolOzellikleri.ozellik,
                ozellikler.map((o) => o.attribute.id),
              ),
        ),
      );
    if (ozellikler.length > 0) {
      await islem
        .insert(trendyolOzellikleri)
        .values(
          ozellikler.map((o, sira) => ({
            kategori,
            ozellik: o.attribute.id,
            ad: o.attribute.name,
            zorunlu: o.required,
            varyant: o.varianter,
            ozel_deger: o.allowCustom,
            coklu: o.allowMultipleAttributeValues ?? false,
            sira,
          })),
        )
        .onConflictDoUpdate({
          target: [trendyolOzellikleri.kategori, trendyolOzellikleri.ozellik],
          set: {
            ad: sql`excluded.ad`,
            zorunlu: sql`excluded.zorunlu`,
            varyant: sql`excluded.varyant`,
            ozel_deger: sql`excluded.ozel_deger`,
            coklu: sql`excluded.coklu`,
            sira: sql`excluded.sira`,
            kalkma_zamani: null,
          },
        });
    }
    for (const [ozellik, liste] of degerler) {
      await islem
        .update(trendyolOzellikDegerleri)
        .set({ kalkma_zamani: sql`coalesce(${trendyolOzellikDegerleri.kalkma_zamani}, now())` })
        .where(
          and(
            eq(trendyolOzellikDegerleri.kategori, kategori),
            eq(trendyolOzellikDegerleri.ozellik, ozellik),
            liste.length === 0
              ? undefined
              : notInArray(
                  trendyolOzellikDegerleri.deger,
                  liste.map((d) => d.id),
                ),
          ),
        );
      for (const parca of parcala(liste, yazimParcasi)) {
        await islem
          .insert(trendyolOzellikDegerleri)
          .values(
            parca.map((d) => ({
              kategori,
              ozellik,
              deger: d.id,
              ad: d.ad,
              arama_anahtari: aramaAnahtari(d.ad),
            })),
          )
          .onConflictDoUpdate({
            target: [
              trendyolOzellikDegerleri.kategori,
              trendyolOzellikDegerleri.ozellik,
              trendyolOzellikDegerleri.deger,
            ],
            set: {
              ad: sql`excluded.ad`,
              arama_anahtari: sql`excluded.arama_anahtari`,
              kalkma_zamani: null,
            },
          });
      }
    }
    // Kalkan özelliğin değerleri de kalkmış sayılır.
    await islem
      .update(trendyolOzellikDegerleri)
      .set({ kalkma_zamani: sql`coalesce(${trendyolOzellikDegerleri.kalkma_zamani}, now())` })
      .where(
        and(
          eq(trendyolOzellikDegerleri.kategori, kategori),
          inArray(
            trendyolOzellikDegerleri.ozellik,
            islem
              .select({ ozellik: trendyolOzellikleri.ozellik })
              .from(trendyolOzellikleri)
              .where(
                and(
                  eq(trendyolOzellikleri.kategori, kategori),
                  sql`${trendyolOzellikleri.kalkma_zamani} is not null`,
                ),
              ),
          ),
        ),
      );
    await islem
      .update(trendyolKategorileri)
      .set({ ozellik_alinma_zamani: sql`now()` })
      .where(eq(trendyolKategorileri.kimlik, kategori));
  });
  return ozellikler.length;
};

// Marka listesini sayfa sayfa alır ve tazeler (son sayfa: istenenden az kayıt). Yazılan marka sayısını döner.
export const markalariTazele = async (
  vt: Veritabani,
  istemci: TrendyolIstemcisi,
): Promise<number> => {
  const hepsi = new Map<number, string>();
  for (let sayfa = 0; ; sayfa += 1) {
    if (sayfa >= trendyolSinirlari.markaEnCokSayfa) {
      throw new TrendyolHatasi("yanit", "markalar", "marka listesi bitmedi");
    }
    const { brands } = await istemci.markalar(sayfa, trendyolSinirlari.markaSayfasi);
    for (const m of brands) hepsi.set(m.id, m.name);
    if (brands.length < trendyolSinirlari.markaSayfasi) break;
  }
  if (hepsi.size === 0) throw new TrendyolHatasi("yanit", "markalar", "marka listesi boş");
  if (hepsi.size < (await canliSayi(vt, trendyolMarkalari)) / 2) {
    throw new TrendyolHatasi("yanit", "markalar", "marka listesi beklenenden kısa");
  }
  const [{ an } = { an: new Date() }] = (await vt.execute<{ an: Date }>(sql`select now() as an`))
    .rows;
  for (const parca of parcala([...hepsi], yazimParcasi)) {
    await vt
      .insert(trendyolMarkalari)
      .values(parca.map(([kimlik, ad]) => ({ kimlik, ad, arama_anahtari: aramaAnahtari(ad) })))
      .onConflictDoUpdate({
        target: trendyolMarkalari.kimlik,
        set: {
          ad: sql`excluded.ad`,
          arama_anahtari: sql`excluded.arama_anahtari`,
          kalkma_zamani: null,
          guncellenme_zamani: sql`now()`,
        },
      });
  }
  await vt
    .update(trendyolMarkalari)
    .set({ kalkma_zamani: sql`now()` })
    .where(
      and(
        isNull(trendyolMarkalari.kalkma_zamani),
        sql`${trendyolMarkalari.guncellenme_zamani} < ${an}::timestamptz`,
      ),
    );
  return hepsi.size;
};
