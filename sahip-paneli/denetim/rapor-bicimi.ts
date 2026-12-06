// Haftalık denetimin raporunun biçimi (kart 0424, 0425; karar 0249): tek şema. Denetim (komutlar/haftalik-denetim.mts)
// raporu bununla yazar, sahip panelinin ucu, ekranı ve e-postası bununla okur, kartları dala yazan komut da. Raporda
// gizli bilgi, kişisel veri ve sitelerin verisi yoktur. Bu dosya yalnız zod'u içe aktarır: komutlar da okur.
import { z } from "zod";

export const onemler = ["kritik", "yuksek", "orta", "dusuk"] as const;
export type Onem = (typeof onemler)[number];
export const bakislar = ["bozma", "sebepsiz-dusen", "yavaslayan", "kural-uyumu"] as const;
export type Bakis = (typeof bakislar)[number];
// Denetimin parçaları; yarıda kalınca yapılmayanlar bu adlarla yazılır.
export const parcalar = ["belge-denetimi", "test-gecmisi", "bozma-orneklemesi", "okuma"] as const;
export type Parca = (typeof parcalar)[number];

// Güvenlik ve yetki bulgusu düzelene kadar yalnız panelde ve e-postada durur (karar 0249).
export const guvenlikAlanlari = ["yetki", "veri-ayrimi", "gizli-bilgi"] as const;

// Raporun haftası: ISO hafta, "2026-49" (denetim başlangıcından, ekran gelmeyen haftadan hesaplar).
export const isoHafta = (an: Date): string => {
  const g = new Date(Date.UTC(an.getUTCFullYear(), an.getUTCMonth(), an.getUTCDate()));
  const gun = g.getUTCDay() || 7;
  g.setUTCDate(g.getUTCDate() + 4 - gun);
  const yilBasi = Date.UTC(g.getUTCFullYear(), 0, 1);
  const no = Math.ceil(((g.getTime() - yilBasi) / 86_400_000 + 1) / 7);
  return `${g.getUTCFullYear()}-${String(no).padStart(2, "0")}`;
};

export const kisaMetin = z.string().min(1).max(500);
export const kartNo = z.string().regex(/^\d{4}$/);
export const bulguSemasi = z
  .object({
    // Haftadan haftaya aynı bulguyu tanıyan anahtar (bakış ve konu); süren ve düzelen bununla bulunur.
    anahtar: z.string().min(1).max(300),
    onem: z.enum(onemler),
    bakis: z.enum(bakislar),
    // Hangi parça buldu: süren ya da düzelen, yalnız o parça bu hafta çalıştıysa söylenir.
    parca: z.enum(parcalar),
    baslik: kisaMetin,
    kanit: z.array(kisaMetin).max(20),
    guvenlik: z.boolean(),
    okuyarakBulundu: z.boolean(),
    durum: z.enum(["yeni", "suren", "duzelen"]),
    // Var olan açık kart ya da denetimin açtığı yeni kart (metniyle). Düzelen bulgunun kartı olmayabilir.
    kart: z
      .discriminatedUnion("tur", [
        z.object({ tur: z.literal("var"), no: kartNo }).strict(),
        z
          .object({
            tur: z.literal("yeni"),
            no: kartNo,
            ad: z.string().min(1),
            metin: z.string().min(1).max(20_000),
          })
          .strict(),
      ])
      .optional(),
  })
  .strict();
export type RaporBulgusu = z.infer<typeof bulguSemasi>;

const sayi = z.number().int().min(0);
export const raporSemasi = z
  .object({
    surum: z.literal(1),
    hafta: z.string().regex(/^\d{4}-\d{2}$/),
    baslangic: z.iso.datetime(),
    bitis: z.iso.datetime(),
    kayit: z.string().regex(/^[0-9a-f]{40}$/),
    hat: z.object({ numara: sayi, deneme: sayi }).strict().optional(),
    sonuc: z.enum(["tamam", "yarida-kaldi", "calisamadi"]),
    yapilmayanlar: z.array(z.enum(parcalar)),
    // Denetimin kendi hatası: yalnız kısa neden, ayrıntı yok.
    calisamamaNedenleri: z.array(kisaMetin).max(20),
    // Günlük taraması ayrıntı bulduysa false (karar 0249): o çalışmanın günlüğü elle silinir.
    gunlukTemiz: z.boolean(),
    bulgular: z.array(bulguSemasi).max(500),
    // Bu haftanın bozmaları: gelecek haftanın örneği son denenme anını buradan okur (bozma örneklemesinin --onceki'si).
    bozmalar: z
      .array(
        z
          .object({
            kod: z.string().min(1).max(100),
            sonuc: z.enum(["kirmizi", "koruma-kayip", "kayit-bayat", "olculemedi", "yapilmadi"]),
            an: z.iso.datetime(),
          })
          .strict(),
      )
      .max(200),
    olcumler: z
      .object({
        bozma: z
          .object({
            toplam: sayi,
            kirmizi: sayi,
            kayip: sayi,
            bayat: sayi,
            olculemedi: sayi,
            yapilmadi: sayi,
          })
          .strict(),
        hat: z.object({ okunan: sayi, okunamayan: sayi }).strict(),
        mekanikDenetim: sayi,
        okunanKurallar: z.array(z.string().max(200)).max(10),
      })
      .strict(),
    maliyet: z
      .object({
        sureSn: sayi,
        denetciUsd: z.number().min(0).optional(),
        denetciSureSn: sayi.optional(),
      })
      .strict(),
  })
  .strict();
export type Rapor = z.infer<typeof raporSemasi>;

// Sahip panelinin raporu alan ucu (kart 0425). Gövde bu sınırı aşmaz.
export const raporUcu = "/kapi/herkese-acik/denetim-raporu";
export const raporGovdeSiniri = 2 * 1024 * 1024;
