// Prova sunucusunun sonucunu alan servis (kart 0411, karar 0248).
// - Doğruluk prova anahtarından gelir: `Authorization: Bearer <anahtar>`. Anahtar sahip panelinin ana anahtarından
//   türetilir (HMAC-SHA256(ana anahtar, "prova-sunucusu")); sahip panelinde ayrı bir gizli bilgi durmaz. Ana sunucu
//   prova sunucusuna bağlanmaz: anahtarı prova sunucusuna altyapı sahibinin bilgisayarı götürür.
// - Ana anahtar yoksa uç kapalıdır. Karşılaştırma sabit sürelidir (özetler karşılaştırılır).
// - Satır sonucun kendisidir; gizli değer ve kişisel veri taşımaz. Eski satırlar her yazımda silinir.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { lt } from "drizzle-orm";
import { z } from "zod";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import { anaAnahtar } from "../yoklama/yoklama";
import { provaSonuclari } from "./model";

export const provaAyari = {
  // Bekçinin okuduğu en eski prova 8 gündür (bekciAyari.provaEnEskiGun); geçmiş için 90 gün saklanır.
  saklamaGun: 90,
  // Farkların en çok bu kadar satırı saklanır (sitenin tablo adları; içerik değil).
  farkEnCok: 20,
} as const;

export const provaAnahtariEtiketi = "prova-sunucusu";

export const provaAnahtari = (ana: string): string =>
  createHmac("sha256", Buffer.from(ana, "hex")).update(provaAnahtariEtiketi).digest("hex");

const anahtarSiniri = 256;
const ozet = (deger: string) => createHash("sha256").update(deger).digest();

export const provaAnahtariDogruMu = (
  istek: Request,
  ana: string | null = anaAnahtar(),
): boolean => {
  const [tur, gelen, ...fazla] = (istek.headers.get("authorization") ?? "").split(" ");
  if (tur !== "Bearer" || gelen === undefined || fazla.length > 0) return false;
  if (gelen.length > anahtarSiniri || ana === null) return false;
  return timingSafeEqual(ozet(gelen), ozet(provaAnahtari(ana)));
};

const sayi = z.number().int().min(0).max(1_000_000_000);

// Prova sunucusunun gönderdiği sonuç. Site "<ortam>/<kod adı>"; sahip panelinin yedeği iki tireli addır.
export const provaSonucuSemasi = z.strictObject({
  site: z.string().regex(/^(deneme|canli)\/[a-z0-9]+(-{1,2}[a-z0-9]+)*$/),
  yedek: z.string().regex(/^\d{8}T\d{6}Z(-[a-z-]+)?\.dump\.age$/),
  sonuc: z.enum(["basarili", "basarisiz"]),
  sebep: z.enum(["", "acilamadi", "fark-var", "yedek-yok", "anahtar-yok", "depo-okunamadi"]),
  tablolar: sayi,
  satirlar: sayi,
  dosyalar: sayi,
  farklar: z.array(z.string().max(300)).max(provaAyari.farkEnCok),
  sureMs: sayi,
});
export type ProvaSonucu = z.infer<typeof provaSonucuSemasi>;

export const provaSonucunuYaz = async (
  vt: Veritabani,
  { site, yedek, sonuc, sebep, sureMs, ...ayrinti }: ProvaSonucu,
  simdi = new Date(),
): Promise<void> => {
  await vt.transaction(async (islem) => {
    await islem.insert(provaSonuclari).values({
      site,
      yedek,
      sonuc,
      sebep,
      ayrinti,
      sure_ms: sureMs,
      an: simdi,
    });
    await islem
      .delete(provaSonuclari)
      .where(lt(provaSonuclari.an, new Date(simdi.getTime() - provaAyari.saklamaGun * 86_400_000)));
  });
};
