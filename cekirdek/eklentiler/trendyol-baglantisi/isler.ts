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
import { trendyolServisi } from "./servis.ts";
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
