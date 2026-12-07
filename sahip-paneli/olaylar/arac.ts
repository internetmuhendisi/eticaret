// Sunucu aracının olay işleri (kart 0443): açık olayların listesi ve kapanış. Araç (sahip-paneli/sunucuda.ts) notu
// standart girdiden JSON olarak alır; kabuktan geçmez. Kapanış panelin ekranının kullandığı servisle (olayiKapat) ve
// olayın o anki sürümüyle yapılır, kapatan "sunucu-araci" yazılır. Kurallar (beş alan, sınır, kişisel veri, kapanmış
// olay) servistedir; burada yeniden yazılmaz.
import { asc, isNull } from "drizzle-orm";
import { z } from "zod";
import { BilinenHata } from "../../cekirdek/kapi/zarf.ts";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { kimlikMi } from "../../cekirdek/veritabani/kimlik.ts";
import { olaylar } from "./model.ts";
import { type KapanisNotu, olayAyrintisi, olayiKapat } from "./servis.ts";

const notSemasi = z.strictObject({
  neOldu: z.string(),
  neden: z.string(),
  yapilanlar: z.string(),
  etkisi: z.string(),
  acilanKartlar: z.string(),
});

// Girdinin biçimi: beş alanlı JSON nesnesi. Bozuk JSON ve eksik ya da fazla alan doğrulama hatasıdır.
export const kapanisNotunuOku = (metin: string): KapanisNotu => {
  let ham: unknown;
  try {
    ham = JSON.parse(metin);
  } catch {
    throw new BilinenHata("dogrulama", [{ alan: "", kod: "json-degil" }]);
  }
  const okunan = notSemasi.safeParse(ham);
  if (!okunan.success) {
    throw new BilinenHata(
      "dogrulama",
      okunan.error.issues.map((s) => ({ alan: String(s.path[0] ?? ""), kod: s.code })),
    );
  }
  return okunan.data;
};

export const aractanOlayKapat = async (
  vt: Veritabani,
  kimlik: string,
  not: KapanisNotu,
  simdi: Date,
): Promise<void> => {
  if (!kimlikMi(kimlik)) throw new BilinenHata("bulunamadi");
  const ayrinti = await olayAyrintisi(vt, kimlik.toLowerCase());
  if (ayrinti === null) throw new BilinenHata("bulunamadi");
  await olayiKapat(vt, ayrinti.olay.kimlik, ayrinti.olay.surum, not, simdi, "sunucu-araci");
};

// Açık olaylar, en eski önce: kimlik, fark edildiği an ve başlık.
export const acikOlaylar = async (
  vt: Veritabani,
): Promise<{ kimlik: string; fark: Date; baslik: string }[]> =>
  vt
    .select({ kimlik: olaylar.kimlik, fark: olaylar.fark, baslik: olaylar.baslik })
    .from(olaylar)
    .where(isNull(olaylar.kapanma))
    .orderBy(asc(olaylar.fark));
