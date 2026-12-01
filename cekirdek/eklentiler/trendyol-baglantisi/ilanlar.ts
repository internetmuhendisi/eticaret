// Trendyol'un verisini tazeleyen işlerin ilanları (kart 0386): türü, girdisi ve deneme hakkı. Panel ve uçlar işi
// kuyruğa bunlarla koyar; Trendyol'a istek gönderen asıl tanım isler.ts'tedir (aynı tür, aynı şema, aynı deneme hakkı).
// Panel isler.ts'i içe aktaramaz: o zincir trendyol.ts'e varır (karar 0229, testler/vitrin-trendyolu-beklemez.test.ts).
// İlanın kendi çalıştırıcısı yoktur: kayıtlı işler listesinde asıl tanım durur (testler/eslestirme.test.ts denetler).
import { sql } from "drizzle-orm";
import { z } from "zod";
import { type IsTanimi, isEkle, isTanimla } from "../../arka-plan-isleri/kuyruk.ts";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import { isDurumu } from "../../kayitlar/arka-plan.ts";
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

// Siparişlerin çekilmesi (kart 0389, karar 0234): zamanlı iş çalıştırır (isler.ts), 5 dakikada bir; günde bir kez
// geniş tarama (genis) bütün geri pencereyi okur.
export const siparisCekmeIlani = ilan(
  "trendyol-siparis-cekme",
  z.strictObject({ genis: z.boolean().optional() }),
);

// Siparişin Trendyol'a bildirimleri (kart 0390, karar 0235): hazırlamaya alma, fatura bağlantısı, tedarik
// edilemedi. Panelin işi ve fatura kancası bekleyen satırı yazıp işi hemen kuyruğa koyar; zamanlı tarama (tarama)
// bekleyenleri her siparisCekmeDakika'da yeniden dener. Aynı 10 saniyede tek iş.
export const siparisBildirimiIlani = ilan(
  "trendyol-siparis-bildirimi",
  z.strictObject({ tarama: z.boolean().optional() }),
);
// Tekillik anahtarı yoktur: anahtar bitmiş işi de sayar, bir iş bittikten sonra aynı pencerede yazılan bildirim
// taramayı beklerdi. Tekrarsızlık bildirim satırındadır; işler danışma kilidinde sırayla çalışır, bekleyen satır
// bulamayan iş bir şey göndermez.
export const siparisBildiriminiIste = (vt: Veritabani | VeritabaniIslemi): Promise<string | null> =>
  isEkle(vt, siparisBildirimiIlani.tanim, {});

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

// Stok ve fiyat eşitlemesi (kart 0388, karar 0233): stok ve fiyat kancası kısa gecikmeyle kuyruğa koyar (aynı
// pencerede tek iş), zamanlı tarama her stokTaramasiDakika'da çalışır. tarama: zamanlı çalışma (Trendyol'un aldığı
// birimlerin değeri son gönderilenle karşılaştırılır).
export const stokFiyatEsitlemeIlani = ilan(
  "trendyol-stok-fiyat-esitleme",
  z.strictObject({ tarama: z.boolean().optional() }),
);

// Kanca (sipariş ve panel işleminin içinde) tekil anahtar kullanmaz: iki işlem aynı anahtar için birbirini beklerdi
// (bağımsız kontrolün bulgusu, kilitlenme). Yakında başlayacak (2 saniyeden sonra, gecikme kadar içinde) bir eşitleme
// varsa yenisi konmaz, o iş bu izi de okur (15 dakika sonraya ertelenmiş iş sayılmaz); aynı anda konan iki iş zararsızdır (sırayla çalışır). İşin sonunda okunmamış iz
// kalırsa iş yenisini koyar (stok-fiyat.ts). kosulsuz: ertelenen işin 15 dakika sonraki çalışması.
export const stokFiyatEsitlemesiniIste = async (
  vt: Veritabani | VeritabaniIslemi,
  {
    gecikmeSaniye = trendyolAyari.stokGecikmeSaniye,
    kosulsuz = false,
  }: { gecikmeSaniye?: number; kosulsuz?: boolean } = {},
): Promise<void> => {
  const tanim = stokFiyatEsitlemeIlani.tanim;
  if (kosulsuz) {
    await isEkle(vt, tanim, {}, { gecikmeSaniye });
    return;
  }
  await vt.execute(sql`
    insert into ${arkaPlanIsleri} (tur, girdi, durum, en_cok_deneme, calisma_zamani)
    select ${tanim.tur}, ${JSON.stringify(tanim.girdiyiDogrula({}))}::jsonb, ${isDurumu.bekliyor},
      ${tanim.enCokDeneme}, now() + make_interval(secs => ${gecikmeSaniye})
    where not exists (
      select 1 from ${arkaPlanIsleri}
      where ${arkaPlanIsleri.tur} = ${tanim.tur} and ${arkaPlanIsleri.durum} = ${isDurumu.bekliyor}
        and ${arkaPlanIsleri.calisma_zamani} > now() + interval '2 seconds'
        and ${arkaPlanIsleri.calisma_zamani} <= now() + make_interval(secs => ${gecikmeSaniye + 2}))`);
};
