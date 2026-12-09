// Marka ve etiket girdisinin ortak şemaları (kart 0078, karar 0064). Panelin ekranı ve uçlar aynı
// şemayı kullanır. Hata iletileri düz cümle değil koddur (grupHatalari); metni ekran çözer, her grup
// kendi metin anahtarlarını verir (marka/semalar.ts, etiket/semalar.ts).
import { z } from "zod";
import { adresAdiKalibi, adresAdiUzunlugu } from "../../metinler/adres-adi.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { kayitMetni } from "../degisiklik-kaydi/deger.ts";
import { aramaMotoruGirdisi } from "../gorunurluk/arama-alanlari.ts";

export const grupHatalari = [
  "kayda-uygun-degil",
  "adres-adi-bicimi",
  "adres-adi-tekrar",
  // Başka bir kaydın eski adresi: eski bağlantılar ona yönlenir (kart 0330, karar 0193).
  "adres-adi-eski",
  // Aynı adla iki grup (büyük küçük harf ayrımsız).
  "ad-tekrar",
  // Logo hazır bir görsel değil: dosya yok ya da silinmiş, kendisi bir boyut ya da boyutları eksik (kart 0111).
  "gorsel-gecersiz",
] as const;
export type GrupHatasi = (typeof grupHatalari)[number];

const hata = (kod: GrupHatasi) => kod;

const alanlar = {
  ad: kayitMetni(100),
  adresAdi: z.string().trim().max(adresAdiUzunlugu).regex(adresAdiKalibi, hata("adres-adi-bicimi")),
  aciklama: kayitMetni(10_000),
  // Dosya deposundaki görselin kimliği (kart 0111). Büyük harfle verilen kimlik küçük harfe çevrilir.
  logo: kimlikSemasi,
};

// Grubun girilen ek alanları: açıklama markada, logo markada (kart 0111) girilir, etikette ikisi de yoktur.
export type GrupAlanlari = { aciklama: boolean; logo: boolean };

// Açıklamasız ya da logosuz grup (etiket) o alanı kabul etmez.
export const grupGirdisi = ({ aciklama, logo }: GrupAlanlari) =>
  z.strictObject({
    ad: alanlar.ad,
    adresAdi: alanlar.adresAdi.optional(),
    ...(aciklama ? { aciklama: alanlar.aciklama.optional() } : {}),
    ...(logo ? { logo: alanlar.logo.optional() } : {}),
    // Arama motoru başlığı ve açıklaması (kart 0470): iki grupta da girilir.
    ...aramaMotoruGirdisi,
  });
export type GrupGirdisi = {
  ad: string;
  adresAdi?: string | undefined;
  aciklama?: string | undefined;
  logo?: string | undefined;
  aramaBasligi?: string | null | undefined;
  aramaAciklamasi?: string | null | undefined;
};

// Yalnız verilen alan değişir; açıklamayı ya da logoyu kaldırmak için null.
export const grupDegisikligi = ({ aciklama, logo }: GrupAlanlari) =>
  z.strictObject({
    ad: alanlar.ad.optional(),
    adresAdi: alanlar.adresAdi.optional(),
    ...(aciklama ? { aciklama: alanlar.aciklama.nullable().optional() } : {}),
    ...(logo ? { logo: alanlar.logo.nullable().optional() } : {}),
    ...aramaMotoruGirdisi,
  });
export type GrupDegisikligi = {
  ad?: string | undefined;
  adresAdi?: string | undefined;
  aciklama?: string | null | undefined;
  logo?: string | null | undefined;
  aramaBasligi?: string | null | undefined;
  aramaAciklamasi?: string | null | undefined;
};

// Marka ve etiket uçlarının girdileri (kart 0261). Grubun alanları servis şemasıyla doğrulanır (grupGirdisi,
// grupDegisikligi): hata alanın adıyla ve grubun koduyla döner, uç yalnız zarfı denetler.
const grupNesnesi = z.record(z.string(), z.unknown());
export const grupEklemeSemasi = z.strictObject({ grup: grupNesnesi });
export const grupDegisikligiSemasi = z.strictObject({ kimlik: kimlikSemasi, grup: grupNesnesi });
export const grupSilmeSemasi = z.strictObject({ kimlik: kimlikSemasi });
