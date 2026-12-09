// Paylaşım önizlemesinin görseli (kart 0471): kaydın kendi görseli, yoksa mağaza logosu. Görsel yalnız arama
// motorlarına açık görsel uçlarından verilir (karar 0222, taranabilenKapiYollari): ürünün ana görseli ürün görseli
// ucundan, kategorinin görseli, markanın logosu ve blog yazısının kapağı vitrin görseli ucundan, mağaza logosu logo
// ucundan. Uçların kendi kuralı (vitrinde görünen kayıt) aynı kayıt sayfasının koşuludur. Boyut kayıttaki boyutların
// en büyüğüdür (paylasimBoyutu). Etiket ve sabit sayfanın kendi görseli yoktur.
import { and, eq, isNull } from "drizzle-orm";
import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { gorselBoyutlariniOku } from "../dosya/servis.ts";
import { vitrinGorseliAdresi } from "../duzen/gorsel.ts";
import { blogYazilari } from "../icerik/model.ts";
import { kategoriler } from "../kategori/model.ts";
import { type Logo, logonunYolu } from "../magaza-ayarlari/logo.ts";
import { markalar } from "../marka/model.ts";
import { anaGorseller } from "../urun/galeri.ts";
import { urunGorseliAdresi } from "../urun/urun-gorseli.ts";
import { type PaylasimGorseli, paylasimBoyutu } from "./paylasim.ts";

// Kayıttaki görselin dosyası ve metni: kategori ve markada metin kaydın adıdır.
const kayitDosyasi = async (
  vt: Veritabani,
  tur: AdresliKayitTuru,
  kayit: { kimlik: string; ad: string },
): Promise<{ dosya: string; alt: string } | undefined> => {
  if (tur === "kategori") {
    const [satir] = await vt
      .select({ dosya: kategoriler.gorsel_kimligi })
      .from(kategoriler)
      .where(and(eq(kategoriler.kimlik, kayit.kimlik), isNull(kategoriler.silinme_zamani)));
    return satir?.dosya == null ? undefined : { dosya: satir.dosya, alt: kayit.ad };
  }
  if (tur === "marka") {
    const [satir] = await vt
      .select({ dosya: markalar.logo_kimligi })
      .from(markalar)
      .where(and(eq(markalar.kimlik, kayit.kimlik), isNull(markalar.silinme_zamani)));
    return satir?.dosya == null ? undefined : { dosya: satir.dosya, alt: kayit.ad };
  }
  if (tur === "blog-yazisi") {
    const [satir] = await vt
      .select({ dosya: blogYazilari.kapak_kimligi, metin: blogYazilari.kapak_metni })
      .from(blogYazilari)
      .where(and(eq(blogYazilari.kimlik, kayit.kimlik), isNull(blogYazilari.silinme_zamani)));
    // Kapak metni kapakla zorunludur (servis ve veritabanı denetimi).
    return satir?.dosya == null ? undefined : { dosya: satir.dosya, alt: satir.metin ?? kayit.ad };
  }
  return undefined;
};

// Kaydın kendi görseli; yoksa undefined.
export const kaydinPaylasimGorseli = async (
  vt: Veritabani,
  tur: AdresliKayitTuru,
  kayit: { kimlik: string; ad: string },
): Promise<PaylasimGorseli | undefined> => {
  if (tur === "urun") {
    const ana = (await anaGorseller(vt, [kayit.kimlik])).get(kayit.kimlik);
    const boyut = paylasimBoyutu(ana?.boyutlar);
    if (ana === undefined || boyut === undefined) return undefined;
    return {
      adres: urunGorseliAdresi(ana.kimlik, boyut.boyut),
      alt: ana.alternatifMetin,
      genislik: boyut.genislik,
      yukseklik: boyut.yukseklik,
      tur: "image/webp",
    };
  }
  const kayitli = await kayitDosyasi(vt, tur, kayit);
  if (kayitli === undefined) return undefined;
  const boyut = paylasimBoyutu(
    (await gorselBoyutlariniOku(vt, [kayitli.dosya])).get(kayitli.dosya),
  );
  if (boyut === undefined) return undefined;
  return {
    adres: vitrinGorseliAdresi(kayitli.dosya, boyut.boyut),
    alt: kayitli.alt,
    genislik: boyut.genislik,
    yukseklik: boyut.yukseklik,
    tur: "image/webp",
  };
};

// Mağaza logosu paylaşım görseli olarak: logonun kendi türüyle, ölçüsüz (logo özgün dosyadır), küçük kartla.
export const logoPaylasimGorseli = (
  logo: Logo | undefined,
  magaza: string,
): PaylasimGorseli | undefined =>
  logo === undefined
    ? undefined
    : { adres: logonunYolu(logo), alt: magaza, tur: logo.mime, kucukKart: true };
