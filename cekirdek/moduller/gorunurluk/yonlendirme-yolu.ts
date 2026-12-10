// Elle yönlendirmenin yol kuralları (kart 0472, karar 0269). Servis ve ara katman yolu yalnız bunlarla okur: kaynak
// panelde nasıl yazıldıysa ziyaretçinin adresi de aynı anahtara çevrilir.
//
// Eşleşme (kullanıcı kararı): yalnız yol; harf büyüklüğü ve sondaki "/" fark etmez, yüzde kodları çözülür, Unicode
// birleşik biçime (NFC) getirilir. Ziyaretçinin sorgusu yeni adrese taşınır.
//
// Bu dosya sunucu kodu almaz: ara katman ve tarayıcıdaki form da okur.

import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import {
  ayrilmisYolKokleri,
  hedefOlamayanKokler,
  kayitYolKokleri,
  type YonlendirmeHatasi,
  yonlendirmeSinirlari,
} from "../../kayitlar/yonlendirme.ts";

const denetimKarakteri = /\p{Cc}/u;
const bosluk = /\s/u;

// Yolun eşleşme anahtarı; çözülemeyen yüzde kodunda null.
export const yolAnahtari = (yol: string): string | null => {
  let cozulmus: string;
  try {
    cozulmus = decodeURIComponent(yol);
  } catch {
    return null;
  }
  const anahtar = cozulmus.normalize("NFC").toLowerCase().normalize("NFC").replace(/\/+$/u, "");
  return anahtar === "" ? "/" : anahtar;
};

const ilkAdim = (anahtar: string): string => anahtar.split("/")[1] ?? "";

// Tarayıcı ve URL ayrıştırıcısı "." ve ".." adımlarını (kodlanmışı da) yolu kısaltarak çözer: "/a/../yonetim" panelin
// adresidir. Böyle adım ve ters eğik çizgi kabul edilmez, kök denetimi çözülmüş yola bakar.
const yolBozukMu = (anahtar: string): boolean =>
  denetimKarakteri.test(anahtar) ||
  anahtar.includes("//") ||
  anahtar.includes("\\") ||
  anahtar.split("/").some((adim) => adim === "." || adim === "..");

// Anahtar bir kaydın sayfasının yoluysa (/urun/<ad> gibi, tek adım) türü ve adres adı.
export const kayitYolu = (
  anahtar: string,
): { tur: AdresliKayitTuru; adresAdi: string } | undefined => {
  const adimlar = anahtar.split("/");
  if (adimlar.length !== 3 || adimlar[2] === "") return undefined;
  for (const [tur, kok] of Object.entries(kayitYolKokleri)) {
    if (kok === adimlar[1]) return { tur: tur as AdresliKayitTuru, adresAdi: adimlar[2] as string };
  }
  return undefined;
};

export type KaynakSonucu =
  | { tamam: true; yol: string; anahtar: string }
  | { tamam: false; kod: YonlendirmeHatasi };

// Kaynak yolun biçimi: / ile başlar (// değil), sorgu ve parça yok, boşluk ve denetim karakteri yok (çözülmüş hâlde de),
// sitenin bugünkü sayfası değil. Kaydın adresi olup olmadığına servis bakar (veritabanı).
export const kaynakYolunuDenetle = (ham: string): KaynakSonucu => {
  const yol = ham.trim();
  if (yol.length > yonlendirmeSinirlari.yolEnCok) return { tamam: false, kod: "kaynak-uzun" };
  if (yol.includes("?") || yol.includes("#")) return { tamam: false, kod: "kaynak-sorgulu" };
  if (!yol.startsWith("/") || yol.startsWith("//") || bosluk.test(yol)) {
    return { tamam: false, kod: "kaynak-bicimi" };
  }
  const anahtar = yolAnahtari(yol);
  if (anahtar === null || yolBozukMu(anahtar)) {
    return { tamam: false, kod: "kaynak-bicimi" };
  }
  const kok = ilkAdim(anahtar);
  // Ana sayfa, ayrılmış kökler ve blogun listesi (/blog) sitenin kendi sayfalarıdır.
  if (
    anahtar === "/" ||
    (ayrilmisYolKokleri as readonly string[]).includes(kok) ||
    anahtar === `/${kayitYolKokleri["blog-yazisi"]}`
  ) {
    return { tamam: false, kod: "kaynak-ayrilmis" };
  }
  return { tamam: true, yol, anahtar };
};

export type HedefYolSonucu =
  | { tamam: true; yol: string; anahtar: string; sorgu: string }
  | { tamam: false; kod: YonlendirmeHatasi };

// Hedef yol: sitenin bir yolu, isteğe bağlı sorguyla; parça yok. Uygulamanın kendi adresleri olamaz.
export const hedefYolunuDenetle = (ham: string): HedefYolSonucu => {
  const yol = ham.trim();
  if (yol.length > yonlendirmeSinirlari.yolEnCok) return { tamam: false, kod: "hedef-uzun" };
  if (
    !yol.startsWith("/") ||
    yol.startsWith("//") ||
    yol.includes("#") ||
    bosluk.test(yol) ||
    yol.includes("\\")
  ) {
    return { tamam: false, kod: "hedef-bicimi" };
  }
  const soru = yol.indexOf("?");
  const yolKismi = soru === -1 ? yol : yol.slice(0, soru);
  const sorgu = soru === -1 ? "" : yol.slice(soru + 1);
  const anahtar = yolAnahtari(yolKismi);
  if (anahtar === null || yolBozukMu(anahtar)) {
    return { tamam: false, kod: "hedef-bicimi" };
  }
  if ((hedefOlamayanKokler as readonly string[]).includes(ilkAdim(anahtar))) {
    return { tamam: false, kod: "hedef-ayrilmis" };
  }
  return { tamam: true, yol, anahtar, sorgu };
};

// Ziyaretçinin sorgusunu hedefe ekler: hedefin kendi sorgusu önce kalır.
export const sorguyuTasi = (hedef: string, sorgu: string): string => {
  const ek = sorgu.startsWith("?") ? sorgu.slice(1) : sorgu;
  if (ek === "") return hedef;
  return hedef.includes("?") ? `${hedef}&${ek}` : `${hedef}?${ek}`;
};
