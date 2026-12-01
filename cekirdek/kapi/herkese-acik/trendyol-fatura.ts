// GET /kapi/herkese-acik/trendyol-fatura?b= (kart 0390, karar 0235; uç belgesi: cekirdek/kapi/uclar.md). Trendyol'a
// giden fatura bağlantısı: tahmin edilemez belirteçle siparişin faturasının PDF'i indirilir (kullanıcı kararı:
// herkese açık, 10 yıl). Eklenti kapalıyken de açıktır. Belirteç bulunmazsa bulunamadı. Arama motorlarına kapalı
// (indirme yanıtı, robots.txt kapı yolunu kapatır).
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { trendyolFaturaDosyasi } from "../../eklentiler/trendyol-baglantisi/fatura-baglantisi.ts";
import { herkeseAcik } from "../../kayitlar/izinler.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";
import { BilinenHata, DosyaYaniti } from "../zarf.ts";

export const trendyolFaturaUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "kapali",
  sema: z.strictObject({ b: z.string().min(1).max(100) }),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async ({ b }) => {
    const belge = await trendyolFaturaDosyasi(siteninVeritabani(), calisanSite(), b);
    if (belge === undefined) throw new BilinenHata("bulunamadi");
    return new DosyaYaniti(
      belge.icerik,
      belge.mime,
      belge.ozet,
      "ozel",
      `fatura-${belge.siparis}.pdf`,
    );
  },
});
