// Trendyol'un verisini tazeleyen işlerin ilanları (kart 0386): türü, girdisi ve deneme hakkı. Panel ve uçlar işi
// kuyruğa bunlarla koyar; Trendyol'a istek gönderen asıl tanım isler.ts'tedir (aynı tür, aynı şema, aynı deneme hakkı).
// Panel isler.ts'i içe aktaramaz: o zincir trendyol.ts'e varır (karar 0229, testler/vitrin-trendyolu-beklemez.test.ts).
// İlanın kendi çalıştırıcısı yoktur: kayıtlı işler listesinde asıl tanım durur (testler/eslestirme.test.ts denetler).
import { z } from "zod";
import { type IsTanimi, isEkle, isTanimla } from "../../arka-plan-isleri/kuyruk.ts";
import { trendyolAyari } from "../../kayitlar/eklentiler.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";

const ilan = <Sema extends z.ZodType>(tur: string, sema: Sema) => ({
  tur,
  sema,
  tanim: isTanimla({
    tur,
    sema,
    enCokDeneme: trendyolAyari.enCokDeneme,
    calistir: async () => {
      throw new Error("İlan çalıştırılmaz: işin asıl tanımı isler.ts'tedir.");
    },
  }) as IsTanimi<z.input<Sema>>,
});

export const kategoriTazelemeIlani = ilan("trendyol-kategori-tazeleme", z.strictObject({}));
export const markaTazelemeIlani = ilan("trendyol-marka-tazeleme", z.strictObject({}));
export const ozellikAlmaIlani = ilan(
  "trendyol-kategori-ozellikleri",
  z.strictObject({ kategori: z.int().positive() }),
);

// Ürünlerin eşitlenmesi (kart 0387): bekleyen gönderim ve kaldırmalar, değişen ürünler, toplu isteklerin sonucu, onay
// ve ret. Zamanlı taramayla da çalışır (isler.ts).
// tarama: zamanlı çalışma (kaçan değişiklikler ve kendiliğinden gönderilecek yeni ürünler de aranır).
export const urunEsitlemeIlani = ilan(
  "trendyol-urun-esitleme",
  z.strictObject({ tarama: z.boolean().optional() }),
);

// Panelin gönderimi hemen, ürün kancasının değişikliği kısa bir gecikmeyle (art arda kayıtlar tek istekte gider)
// kuyruğa girer. Aynı pencerede tek iş.
export const esitlemeyiIste = (
  vt: Veritabani | VeritabaniIslemi,
  neden: "panel" | "degisiklik",
): Promise<string | null> => {
  const pencere = neden === "panel" ? 10_000 : trendyolAyari.degisiklikGecikmeSaniye * 1000;
  return isEkle(
    vt,
    urunEsitlemeIlani.tanim,
    {},
    {
      tekillikAnahtari: `${urunEsitlemeIlani.tur}@${neden}@${Math.floor(Date.now() / pencere)}`,
      ...(neden === "panel" ? {} : { gecikmeSaniye: trendyolAyari.degisiklikGecikmeSaniye }),
    },
  );
};

// Eşleştirilen kategorinin özellikleri henüz alınmadıysa almayı kuyruğa koyar. Aynı kategori aynı dakikada bir kez.
export const ozellikAlmayiIste = (
  vt: Veritabani | VeritabaniIslemi,
  kategori: number,
): Promise<string | null> =>
  isEkle(
    vt,
    ozellikAlmaIlani.tanim,
    { kategori },
    {
      tekillikAnahtari: `${ozellikAlmaIlani.tur}:${kategori}@${Math.floor(Date.now() / 60_000)}`,
    },
  );

// Panelin "yenile" düğmesi: aynı dakikada bir kez.
export const tazelemeyiIste = (
  vt: Veritabani | VeritabaniIslemi,
  ne: "kategoriler" | "markalar",
): Promise<string | null> => {
  const secilen = ne === "kategoriler" ? kategoriTazelemeIlani : markaTazelemeIlani;
  return isEkle(
    vt,
    secilen.tanim,
    {},
    {
      tekillikAnahtari: `${secilen.tur}@elle@${Math.floor(Date.now() / 60_000)}`,
    },
  );
};
