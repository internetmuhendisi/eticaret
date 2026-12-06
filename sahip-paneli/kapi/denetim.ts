// Haftalık denetimin raporunun gelişi (kart 0425, karar 0249; uç belgesi sahip-paneli/kapi/uclar.md). Rapor GitHub'ın
// zamanlanmış işinden gelir (komutlar/denetim-raporu-gonder.mts): dış kuruluş ucudur, çerez okumaz, doğruluğu
// denetimin anahtarından (Authorization: Bearer) kurar. Anahtar sunucuda yoksa ya da tutmazsa "oturum-yok". Anahtar
// şemadan önce sorulur: anahtarsız istek doğrulama hatasından raporun yapısını öğrenemez (kapının kuralı, uc.ts).
// Rapor raporun şemasından geçer; aynı rapor ikinci kez yeni satır yazmaz. Sitelerin hiçbir verisine dokunmaz.
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { disaridanGizliBilgi } from "../../cekirdek/ayar-semasi/disaridan-gizli-bilgi";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata, DosyaYaniti } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { kimlikSemasi } from "../../cekirdek/veritabani/kimlik";
import { raporSemasi } from "../denetim/rapor-bicimi";
import { raporOzeti, raporuKaydet, raporuOku } from "../denetim/servis";
import { sahipVeritabani } from "../oturum";
import { oturumuIste } from "./oturum-denetimi";

const ozet = (deger: string) => createHash("sha256").update(deger).digest();

// İstekteki anahtar beklenenle aynı mı: özetleri sabit sürede karşılaştırılır (uzunluk sızmaz).
export const denetimAnahtariTutuyorMu = (
  baslik: string | null,
  beklenen: string | undefined,
): boolean => {
  if (beklenen === undefined || baslik === null) return false;
  const eslesme = /^Bearer (\S+)$/.exec(baslik);
  if (eslesme === null) return false;
  return timingSafeEqual(ozet(eslesme[1] as string), ozet(beklenen));
};

// POST /kapi/herkese-acik/denetim-raporu
export const denetimRaporuUcu = ucTanimla({
  giris: "herkese-acik",
  disKurulus: true,
  // Sahip paneli bir site değildir, tema demosu olamaz (öteki sahip uçları gibi).
  temaDemosunda: "acik",
  // Şema işin içinde, anahtardan sonra uygulanır.
  sema: z.unknown(),
  izin: herkeseAcik,
  sinir: "bildirim",
  isle: async (girdi, istek) => {
    if (
      !denetimAnahtariTutuyorMu(
        istek.headers.get("authorization"),
        disaridanGizliBilgi("DENETIM_RAPOR_ANAHTARI"),
      )
    )
      throw new BilinenHata("oturum-yok");
    const rapor = raporSemasi.safeParse(girdi);
    if (!rapor.success)
      throw new BilinenHata(
        "dogrulama",
        rapor.error.issues.map(({ path, code }) => ({
          alan: path.map(String).join("."),
          kod: code,
        })),
      );
    return raporuKaydet(sahipVeritabani(), rapor.data);
  },
});

// GET /kapi/herkese-acik/denetim-raporu-indir?kimlik=: raporun JSON'u, kartları dala yazan komut için
// (komutlar/denetim-dali.mts --rapor). Oturumlu; dosya indirilir, önbelleğe yazılmaz.
export const denetimRaporuIndirUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({ kimlik: kimlikSemasi }),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async ({ kimlik }, istek) => {
    await oturumuIste(istek);
    const kayit = await raporuOku(sahipVeritabani(), kimlik);
    if (kayit === null) throw new BilinenHata("bulunamadi");
    return new DosyaYaniti(
      new TextEncoder().encode(`${JSON.stringify(kayit.rapor, null, 2)}\n`),
      "application/json",
      raporOzeti(kayit.rapor),
      "ozel",
      `denetim-${kayit.rapor.hafta}.json`,
    );
  },
});
