// Sürümlerin okunur bilgisi (kart 0402, karar 0243). Notun düz metni (`<sürüm>.md`) insan içindir; bir makinenin
// sorduğu dört bilgi her sürüm için `surumler.json`'da tek yerde durur:
//   - guvenlik: sürüm bir güvenlik açığı kapatıyor mu (iki düzey: güvenlik sürümü ya da olağan sürüm);
//   - magazaSahibineGorunur: mağaza sahibinin ya da müşterinin göreceği bir fark var mı;
//   - degisiklikler: sitelerin veritabanına getirdiği numaralı değişiklikler (geri dönüş notu değişikliğin
//     dosyasının ilk satırındadır, burada yazılmaz);
//   - istekler: güncellenen siteden istenenler (site klasöründe değişiklik, ayar, gizli bilgi);
//   - magazaSahibineNot: mağaza sahibinin göreceği yeniliğin sade dille bir iki cümlesi (kart 0403, karar 0246);
//     güncellemeden sonra panelde bildirim olarak görünür. Yalnız görünür sürümde yazılır; notZorunluSurum ve sonrasında
//     görünür sürümde zorunludur (testte).
// Notun Tarih ve Güvenlik bölümleriyle tutarlılığını `cekirdek/testler/surum-notlari.test.ts` denetler.
// Saf işlevlerdir, dosya okumaz: notların metni ve geri dönüş notları `notlar.ts`'ten gelir.
import { z } from "zod";
import surumlerVerisi from "./surumler.json" with { type: "json" };

// Mağaza sahibinin notu (kart 0403): madde başına harf ve sürüm başına madde sınırı. Bildirimde bütün aradaki
// sürümlerin maddeleri birlikte görünür.
export const magazaSahibineNotSiniri = { harf: 200, madde: 5 } as const;
// Bu sürümden önceki görünür sürümlerin notu yazılmadı (o sürümlerden geçecek site yok, karar 0246); bildirim onlar
// için genel cümleyi söyler.
export const notZorunluSurum = "0.86.0";

export const siteIstegiTurleri = ["site-klasoru", "ayar", "gizli-bilgi"] as const;
export type SiteIstegiTuru = (typeof siteIstegiTurleri)[number];

const surumBilgisiSemasi = z
  .object({
    guvenlik: z.boolean(),
    magazaSahibineGorunur: z.boolean(),
    degisiklikler: z.array(z.string().regex(/^\d{4}_[a-z0-9-]+$/)),
    istekler: z.array(
      z.object({ tur: z.enum(siteIstegiTurleri), aciklama: z.string().trim().min(1) }).strict(),
    ),
    magazaSahibineNot: z
      .array(z.string().trim().min(1).max(magazaSahibineNotSiniri.harf))
      .min(1)
      .max(magazaSahibineNotSiniri.madde)
      .optional(),
  })
  .strict()
  .refine((b) => b.magazaSahibineNot === undefined || b.magazaSahibineGorunur, {
    message: "Mağaza sahibinin notu yalnız görünür sürümde yazılır.",
    path: ["magazaSahibineNot"],
  });
export type SurumBilgisi = z.infer<typeof surumBilgisiSemasi>;

export const surumBicimi = /^\d+\.\d+\.\d+$/;
export const surumBilgileriSemasi = z.record(z.string().regex(surumBicimi), surumBilgisiSemasi);
export type SurumBilgileri = z.infer<typeof surumBilgileriSemasi>;

// Dosya yüklenirken okunur: bozuk dosyayla sahip paneli açılmaz, testi de kırmızıdır.
export const surumBilgileri: SurumBilgileri = surumBilgileriSemasi.parse(surumlerVerisi);

// büyük.orta.küçük karşılaştırması: a, b'den eskiyse eksi.
export const surumKarsilastir = (a: string, b: string): number => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < 3; i += 1) {
    const fark = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (fark !== 0) return fark;
  }
  return 0;
};

export type GeriDonus = "geri alınabilir" | "yedekten" | "notsuz";

export type AradakiSurumler = {
  // eski'den sonraki ve yeni'ye kadar (yeni dahil) sürümler, eskiden yeniye.
  surumler: string[];
  guvenlik: string[];
  magazaSahibineGorunur: string[];
  istekler: { surum: string; tur: SiteIstegiTuru; aciklama: string }[];
  degisiklikler: { surum: string; ad: string; geriDonus: GeriDonus }[];
  // Geçişten sonra eski sürüme `pnpm geri-don` ile dönülemez: aradaki bir değişiklik "yedekten" notludur.
  yedektenDonus: boolean;
  // Mağaza sahibinin notları, eskiden yeniye (karar 0246); notsuzGorunur: notu yazılmamış görünür sürüm var.
  magazaSahibineNotlari: string[];
  notsuzGorunur: boolean;
};

// İki sürüm arasındaki notların özeti (sahip panelinin ekranı ve güncelleme komutu). eski, yeni'den eski değilse boştur.
export const aradakiSurumler = (
  eski: string,
  yeni: string,
  g: { geriDonus: (ad: string) => GeriDonus; bilgiler?: SurumBilgileri },
): AradakiSurumler => {
  const bilgiler = g.bilgiler ?? surumBilgileri;
  const surumler = Object.keys(bilgiler)
    .filter((s) => surumKarsilastir(s, eski) > 0 && surumKarsilastir(s, yeni) <= 0)
    .sort(surumKarsilastir);
  const bilgisi = (s: string) => bilgiler[s] as SurumBilgisi;
  const degisiklikler = surumler.flatMap((surum) =>
    bilgisi(surum).degisiklikler.map((ad) => ({ surum, ad, geriDonus: g.geriDonus(ad) })),
  );
  return {
    surumler,
    guvenlik: surumler.filter((s) => bilgisi(s).guvenlik),
    magazaSahibineGorunur: surumler.filter((s) => bilgisi(s).magazaSahibineGorunur),
    istekler: surumler.flatMap((surum) => bilgisi(surum).istekler.map((i) => ({ surum, ...i }))),
    degisiklikler,
    yedektenDonus: degisiklikler.some((d) => d.geriDonus === "yedekten"),
    magazaSahibineNotlari: surumler.flatMap((s) => bilgisi(s).magazaSahibineNot ?? []),
    notsuzGorunur: surumler.some(
      (s) => bilgisi(s).magazaSahibineGorunur && bilgisi(s).magazaSahibineNot === undefined,
    ),
  };
};

// eski'den yeni'ye geçişte güvenlik açığı kapatan sürümler (Siteler ekranının işareti).
export const aradakiGuvenlikSurumleri = (
  eski: string,
  yeni: string,
  bilgiler: SurumBilgileri = surumBilgileri,
): string[] =>
  Object.keys(bilgiler)
    .filter(
      (s) =>
        bilgiler[s]?.guvenlik === true &&
        surumKarsilastir(s, eski) > 0 &&
        surumKarsilastir(s, yeni) <= 0,
    )
    .sort(surumKarsilastir);
