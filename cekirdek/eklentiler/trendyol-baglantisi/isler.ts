// Trendyol bağlantısının arka plan işleri (kart 0385, karar 0228); kaydı arka-plan-isleri/isler.ts'tedir. İşlerin
// girdisinde kişisel veri ve satıcı bilgisi yoktur.
//
// - Trendyol'a giden her iş trendyolIsiTanimla ile tanımlanır: eklenti kapalıyken ya da bağlı değilken hiçbir istek
//   göndermeden biter (kuyrukta bekleyen işin kaybolan değişikliğini her işin zamanlı taraması bulur, eklenti kuralı);
//   Trendyol'a ulaşılamazsa hata verir, kuyruk artan aralıkla trendyolAyari.enCokDeneme kez dener (yaklaşık 3 saat),
//   hakkı biten iş hatalı işler listesine düşer (kart 0059). Trendyol isteği reddettiyse (istek) yeniden denenmez,
//   hemen düşer. Her denemenin sonucu bağlantı durumuna yazılır. Kapanışta süren istek beklenir (en çok zaman aşımı).
// - Bağlantı yoklaması zamanlıdır, yeniden denenmez: bir sonraki yoklama yeter.
import { z } from "zod";
import { type IsBaglami, isTanimla, KaliciIsHatasi } from "../../arka-plan-isleri/kuyruk.ts";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { trendyolEsitlemesi } from "./esitleme.ts";
import {
  kategoriTazelemeIlani,
  markaTazelemeIlani,
  ozellikAlmaIlani,
  siparisBildirimiIlani,
  siparisCekmeIlani,
  stokFiyatEsitlemeIlani,
  urunEsitlemeIlani,
} from "./ilanlar.ts";
import {
  kategorileriTazele,
  markalariTazele,
  ozellikleriTazele,
  trendyolServisi,
} from "./servis.ts";
import { trendyolSiparisBildirimGonderimi } from "./siparis-bildirimleri.ts";
import { trendyolSiparisCekmesi } from "./siparisler.ts";
import { trendyolStokFiyatEsitlemesi } from "./stok-fiyat.ts";
import { TrendyolHatasi, type TrendyolIstemcisi } from "./trendyol.ts";

export const trendyolIsiTanimla = <Sema extends z.ZodType>(tanim: {
  tur: string;
  sema: Sema;
  calistir: (girdi: z.output<Sema>, istemci: TrendyolIstemcisi, baglam: IsBaglami) => Promise<void>;
}) =>
  isTanimla({
    tur: tanim.tur,
    sema: tanim.sema,
    enCokDeneme: trendyolAyari.enCokDeneme,
    calistir: async (girdi, baglam) => {
      const servis = trendyolServisi(calisanSite());
      const istemci = servis.istemci();
      if (istemci === undefined) {
        gunluk.bilgi("trendyol işi çalışmadı", { tur: tanim.tur, durum: servis.hazirlik() });
        return;
      }
      try {
        await tanim.calistir(girdi, istemci, baglam);
      } catch (hata) {
        if (!(hata instanceof TrendyolHatasi)) throw hata;
        await servis.durumuYaz(baglam.vt, { hata });
        // Trendyol isteği reddetti (400, 404): aynı istek yine reddedilir, iş hemen hatalı işlere düşer.
        if (hata.tur === "istek") throw new KaliciIsHatasi(hata.message, { cause: hata });
        throw hata;
      }
      await servis.durumuYaz(baglam.vt, { basarili: true });
    },
  });

export const trendyolYoklamaIsi = isTanimla({
  tur: "trendyol-baglanti-yoklamasi",
  sema: z.strictObject({}),
  enCokDeneme: 1,
  calistir: async (_, { vt }) => {
    const sonuc = await trendyolServisi(calisanSite()).yokla(vt);
    if (sonuc !== "kapali") gunluk.bilgi("trendyol bağlantı yoklaması", { sonuc });
  },
});

// Trendyol'un verisinin tazelenmesi (kart 0386): kategori ağacı her gün (eşleştirilen kategorilerin özelliklerini de
// kuyruğa koyar), markalar her hafta; panel de isteyebilir (ilanlar.ts). Kategori eşleştirilince özellikleri alınır.
export const trendyolKategoriTazelemeIsi = trendyolIsiTanimla({
  tur: kategoriTazelemeIlani.tur,
  sema: kategoriTazelemeIlani.sema,
  calistir: async (_, istemci, { vt }) => {
    const sayi = await kategorileriTazele(vt, istemci);
    gunluk.bilgi("trendyol kategorileri tazelendi", { sayi });
  },
});

export const trendyolOzellikAlmaIsi = trendyolIsiTanimla({
  tur: ozellikAlmaIlani.tur,
  sema: ozellikAlmaIlani.sema,
  calistir: async ({ kategori }, istemci, { vt }) => {
    await ozellikleriTazele(vt, istemci, kategori);
  },
});

export const trendyolMarkaTazelemeIsi = trendyolIsiTanimla({
  tur: markaTazelemeIlani.tur,
  sema: markaTazelemeIlani.sema,
  calistir: async (_, istemci, { vt }) => {
    const sayi = await markalariTazele(vt, istemci);
    gunluk.bilgi("trendyol markaları tazelendi", { sayi });
  },
});

// Ürünlerin eşitlenmesi (kart 0387, karar 0232): panelin gönderimi ve ürün kancası kuyruğa koyar (ilanlar.ts), zamanlı
// tarama her 5 dakikada çalışır (toplu isteklerin sonucu, onay ve ret, kaçan değişiklikler). Trendyol'a ulaşılamazsa
// iş hata verir ve kuyruk yeniden dener; alınmış satırlar işin kimliğiyle yeniden gönderilir (esitleme.ts).
export const trendyolUrunEsitlemeIsi = trendyolIsiTanimla({
  tur: urunEsitlemeIlani.tur,
  sema: urunEsitlemeIlani.sema,
  calistir: async ({ tarama }, istemci, { vt, isKimligi }) => {
    await trendyolEsitlemesi(calisanSite()).esitle(vt, istemci, {
      isKimligi,
      tarama: tarama === true,
    });
  },
});

// Stok ve fiyat eşitlemesi (kart 0388, karar 0233): stok ve fiyat kancası kısa gecikmeyle kuyruğa koyar (ilanlar.ts),
// zamanlı tarama her stokTaramasiDakika'da çalışır (kaçan değişiklik, süresi dolan ayırma, zamanlı indirim, ayar
// değişikliği). Trendyol'a ulaşılamazsa iş hata verir ve kuyruk yeniden dener; hakkı biterse hatalı işlere düşer.
export const trendyolStokFiyatEsitlemeIsi = trendyolIsiTanimla({
  tur: stokFiyatEsitlemeIlani.tur,
  sema: stokFiyatEsitlemeIlani.sema,
  calistir: async ({ tarama }, istemci, { vt, isKimligi }) => {
    await trendyolStokFiyatEsitlemesi(calisanSite()).esitle(vt, istemci, {
      tarama: tarama === true,
      isKimligi,
    });
  },
});

// Siparişlerin çekilmesi (kart 0389, karar 0234): zamanlı iş her siparisCekmeDakika'da paketleri çeker, kurar ve iptal
// eder (siparisler.ts). Trendyol'a ulaşılamazsa iş hata verir, kuyruk yeniden dener; sitenin siparişi etkilenmez.
export const trendyolSiparisCekmeIsi = trendyolIsiTanimla({
  tur: siparisCekmeIlani.tur,
  sema: siparisCekmeIlani.sema,
  calistir: async ({ genis }, istemci, { vt }) => {
    const sonuc = await trendyolSiparisCekmesi(calisanSite()).cek(vt, istemci, {
      genis: genis === true,
    });
    if (sonuc.kurulan + sonuc.iptal + sonuc.hatali > 0)
      gunluk.bilgi("trendyol siparişleri çekildi", sonuc);
  },
});

// Siparişin Trendyol'a bildirimleri (kart 0390, karar 0235): panelin işi ve fatura kancası kuyruğa koyar, zamanlı
// tarama her siparisCekmeDakika'da bekleyenleri yeniden dener (kaçan iş). Trendyol'a ulaşılamazsa iş hata verir,
// kuyruk yeniden dener, hakkı bitince hatalı işlere düşer; bildirim satırı beklemeye devam eder.
export const trendyolSiparisBildirimiIsi = trendyolIsiTanimla({
  tur: siparisBildirimiIlani.tur,
  sema: siparisBildirimiIlani.sema,
  calistir: async (_, istemci, { vt }) => {
    const sayi = await trendyolSiparisBildirimGonderimi(calisanSite()).gonderBekleyenleri(
      vt,
      istemci,
    );
    if (sayi > 0) gunluk.bilgi("trendyol sipariş bildirimleri gönderildi", { sayi });
  },
});
