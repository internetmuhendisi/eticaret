// Demo içe aktarmanın arka plan işleri (kart 0347, karar 0208). Kayıt: cekirdek/arka-plan-isleri/isler.ts.
import { resolve } from "node:path";
import { z } from "zod";
import { isTanimla } from "../../arka-plan-isleri/kuyruk.ts";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { demoIceAktarmaAyari } from "../../kayitlar/demo.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { demoServisi } from "./servis.ts";

const siteKlasoru = () => resolve(process.env["SITE_KLASORU"] ?? ".");

export const calisanSiteninDemoServisi = () => demoServisi(calisanSite, siteKlasoru);

// Tek deneme: içe aktarma tek işlemdir, düşerse hiçbir şey kalmaz ve satır "basarisiz" olur. Kuyruğun iş süresi
// (kuyrukAyari.isSuresiSaniye) dolunca işlem kaydedilmez. Süreç iş sırasında ölürse kuyruk işi yeniden çalıştırmaz,
// son hata satırı "basarisiz" yazar: yeni istek beklemez.
export const demoIceAktarmaIsi = isTanimla({
  tur: "demo-ice-aktarma",
  sema: z.strictObject({ kimlik: kimlikSemasi }),
  enCokDeneme: 1,
  calistir: async ({ kimlik }, { vt, sinyal }) => {
    const sonuc = await calisanSiteninDemoServisi().calistir(vt, kimlik, sinyal);
    gunluk.bilgi("demo içe aktarma işi bitti", { kimlik, sonuc });
  },
  sonHata: async ({ kimlik }, vt) => {
    await calisanSiteninDemoServisi().isiBasarisizYaz(vt, kimlik, "beklenmeyen");
  },
});

// Yarıda kalan iş (kart 0347): son hatası da yazılamadan kuyrukta işi kalmayan "bekliyor" ya da "calisiyor" satır, süresi
// geçince "basarisiz" yazılır. Tek işlem olduğu için veritabanında yarım bir şey yoktur.
export const demoIceAktarmaTemizligiIsi = isTanimla({
  tur: "demo-ice-aktarma-temizligi",
  sema: z.strictObject({}),
  calistir: async (_, { vt }) => {
    const kapatilan = await calisanSiteninDemoServisi().yarimKalanlariKapat(
      vt,
      demoIceAktarmaAyari.yarimKalmaDakika,
    );
    if (kapatilan > 0) gunluk.uyari("yarıda kalan demo içe aktarma kapatıldı", { kapatilan });
  },
});
