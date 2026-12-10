// Vitrin sayfalarının başlığı ve açıklaması (kart 0135, karar 0103). Tarayıcı sekmesindeki başlık ve arama
// motorlarının göreceği açıklama yalnız buradan üretilir (.claude/rules/vitrin.md).
//
// - Sayfanın sekme başlığı "<sayfa> | <mağaza adı>" kalıbındadır ve yalnız sayfaBasligi ile kurulur. Kalıp metin
//   dosyasındadır, mağaza adı mağaza sahibinin ayarıdır. Başlık tam olarak verilir (title.absolute): Next.js'in
//   kalıbı (%s) mağaza adındaki ya da kayıt adındaki işaretleri yorumlardı (bağımsız kontrol). Başlık vermeyen
//   sayfa (ana sayfa) vitrin çerçevesinin varsayılanını, mağaza adını alır.
// - Kaydın sayfası (kategori, marka, etiket, ürün, blog yazısı, sabit sayfa) başlığını ve açıklamasını yalnız
//   kayitSayfaBilgisi ile kurar (kart 0470, karar 0266). Başlık: kaydın arama motoru başlığı, yoksa adı; kalıp
//   aynıdır ("<başlık> | <mağaza>"). Açıklama: kaydın arama motoru açıklaması, yoksa kaydın açıklaması (kısaltılır),
//   yoksa türün kalıbı. Mağaza sahibinin yazdığı arama açıklaması kısaltılmaz: sınırı (320) zaten kayıttadır.
// - Ana sayfa mağaza sahibinin anaSayfaAramaMotoru ayarını okur: başlık boşsa mağaza adı, açıklama boşsa kalıp.
//   Ayar okunamazsa sayfa düşmez, hata kaydedilir ve kalıp kullanılır.
// - Paylaşım önizlemesi (Open Graph, kart 0471) aynı başlık ve açıklamayla buradan yazılır (paylasim.ts): kayıt
//   sayfası kaydın görseliyle, ana sayfa ve çerçevenin varsayılanı mağaza logosuyla. Görsel okunamazsa sayfa düşmez,
//   hata kaydedilir, görsel yerine logo yazılır.
import type { Metadata } from "next";
import { cache } from "react";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import { hatayiKaydet } from "../../izleme/hata-katmani.ts";
import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import { doldur } from "../../metinler/doldur.ts";
import { metin } from "../../metinler/site-metni.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { kayitAdresleri } from "../../vitrin/adresler.ts";
import { magazaLogosu } from "../magaza-ayarlari/logo.ts";
import { magazaninAdi, siteninServisi } from "../magaza-ayarlari/servis.ts";
import type { AdresliKayit } from "./adres.ts";
import { aciklamaKalibiAnahtari, anaSayfaAramaMetni, kaydinAramaMetni } from "./arama-metni.ts";
import { type PaylasimGorseli, paylasimEtiketleri, paylasimYereli } from "./paylasim.ts";
import { kaydinPaylasimGorseli, logoPaylasimGorseli } from "./paylasim-gorseli.ts";
import { sekmeBasligi } from "./sekme-basligi.ts";

// Mağaza adı istek başına bir kez okunur: çerçeve ve sayfa aynı adı kullanır (yapılandırılmış veri de, kart 0379).
export const istekteMagazaAdi = cache(() => magazaninAdi());

export { aciklamaKisalt, aciklamaUzunlugu } from "./arama-metni.ts";

// Mağaza logosu istek başına bir kez okunur. Okunamazsa logo yoktur, hata kaydedilir.
const istekteLogo = cache(async () => {
  try {
    return await magazaLogosu();
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "paylasim-logosu" });
    return undefined;
  }
});

const yerel = () => {
  const { ayarlar } = calisanSite();
  return paylasimYereli(ayarlar.dil, ayarlar.satisUlkeleri[0]);
};

// Kaydın paylaşım görseli; yoksa ya da okunamazsa mağaza logosu.
const kaydinGorseli = async (
  tur: AdresliKayitTuru,
  kayit: { kimlik: string; ad: string },
  magaza: string,
): Promise<PaylasimGorseli | undefined> => {
  try {
    const gorsel = await kaydinPaylasimGorseli(siteninVeritabani(), tur, kayit);
    if (gorsel !== undefined) return gorsel;
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "paylasim-gorseli" });
  }
  return logoPaylasimGorseli(await istekteLogo(), magaza);
};

const kayitKaliplari = (tur: AdresliKayitTuru) => ({
  sekme: metin("vitrin.sayfaBilgisi.kalip"),
  aciklama: metin(aciklamaKalibiAnahtari(tur)),
});

// Ana sayfanın ayarı istek başına bir kez okunur. Okunamazsa kalıp kullanılır, hata kaydedilir.
const istekteAnaSayfaAyari = cache(async () => {
  try {
    return await siteninServisi(calisanSite()).tekOku(siteninVeritabani(), "anaSayfaAramaMotoru");
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "ana-sayfa-arama-motoru" });
    return undefined;
  }
});

// Ana sayfanın başlığı ve açıklaması (app/(vitrin)/page.tsx). Başlık mağaza sahibinin yazdığı gibidir: mağaza adı
// eklenmez (ana sayfanın başlığı mağazanın kendisidir).
export const anaSayfaBilgisi = async (): Promise<Metadata> => {
  const magaza = await istekteMagazaAdi();
  const { baslik, aciklama } = anaSayfaAramaMetni(
    await istekteAnaSayfaAyari(),
    magaza,
    metin("vitrin.sayfaBilgisi.aciklama.varsayilan"),
  );
  return {
    title: { absolute: baslik },
    description: aciklama,
    ...paylasimEtiketleri({
      baslik,
      aciklama,
      adres: "/",
      magaza,
      yerel: yerel(),
      gorsel: logoPaylasimGorseli(await istekteLogo(), magaza),
    }),
  };
};

// Vitrin çerçevesinin (app/(vitrin)/layout.tsx) varsayılan başlığı ve açıklaması.
export const vitrinSayfaKalibi = async (): Promise<Metadata> => {
  const magaza = await istekteMagazaAdi();
  // Kanonik adresler mutlak yazılır (kart 0372, karar 0222): sayfa göreli adres verir, kök sitenin adresidir.
  const kok = siteAdresi(calisanSite().kimlik);
  const aciklama = doldur(metin("vitrin.sayfaBilgisi.aciklama.varsayilan"), { magaza });
  // Paylaşımın varsayılanı (kart 0471): kendi paylaşım bilgisi olmayan sayfa mağazanın adı, açıklaması ve logosuyla
  // paylaşılır; adres yazılmaz (sayfanın kendi adresidir).
  const { openGraph, twitter } = paylasimEtiketleri({
    baslik: magaza,
    aciklama,
    adres: "/",
    magaza,
    yerel: yerel(),
    gorsel: logoPaylasimGorseli(await istekteLogo(), magaza),
  });
  const { url: _adres, ...varsayilanPaylasim } = openGraph ?? {};
  return {
    ...(kok === undefined ? {} : { metadataBase: new URL(kok) }),
    title: magaza,
    description: aciklama,
    openGraph: varsayilanPaylasim,
    twitter,
    // Tema demosu arama motorlarına kapalıdır (kart 0116): sayfanın kendi değeri de kapalı yöndedir, açan sayfa yoktur.
    ...(calisanSite().ayarlar.temaDemosu ? { robots: { index: false, follow: false } } : {}),
  };
};

// Bir vitrin sayfasının sekme başlığı: "<sayfa> | <mağaza adı>".
export const sayfaBasligi = async (baslik: string): Promise<Metadata["title"]> => ({
  absolute: sekmeBasligi(metin("vitrin.sayfaBilgisi.kalip"), baslik, await istekteMagazaAdi()),
});

// "Bulunamadı" sayfasının sekme başlığı (kart 0120, karar 0104): olmayan adres ve olmayan kayıt. Ekran okuyucu sayfa
// geçişini sekme başlığıyla duyurur; mağaza adı kalsaydı ana sayfadan ayırt edilemezdi.
export const bulunamadiSayfaBilgisi = async (): Promise<Metadata> => ({
  title: await sayfaBasligi(metin("vitrin.bulunamadi.sekmeBasligi")),
});

// Kaydın arama sonucundaki açıklaması (kart 0379: yapılandırılmış verinin açıklaması da budur).
export const kayitAramaAciklamasi = async (
  tur: AdresliKayitTuru,
  kayit: Pick<AdresliKayit, "ad" | "aciklama" | "aramaBasligi" | "aramaAciklamasi">,
): Promise<string> =>
  kaydinAramaMetni(kayit, await istekteMagazaAdi(), kayitKaliplari(tur)).aciklama;

// Kategori, marka, etiket, ürün, blog yazısı ve sabit sayfanın başlığı ve açıklaması.
export const kayitSayfaBilgisi = async (
  tur: AdresliKayitTuru,
  kayit: Pick<
    AdresliKayit,
    "kimlik" | "ad" | "aciklama" | "adresAdi" | "aramaBasligi" | "aramaAciklamasi"
  >,
): Promise<Metadata> => {
  const magaza = await istekteMagazaAdi();
  const { sayfaBasligi, baslik, aciklama } = kaydinAramaMetni(kayit, magaza, kayitKaliplari(tur));
  // Kanonik adres kaydın bugünkü adresidir (kart 0372); listeli sayfa sayfa numarasını ekler.
  const adres = kayitAdresleri[tur](kayit.adresAdi);
  return {
    alternates: { canonical: adres },
    title: { absolute: baslik },
    description: aciklama,
    ...paylasimEtiketleri({
      baslik: sayfaBasligi,
      aciklama,
      adres,
      magaza,
      yerel: yerel(),
      makale: tur === "blog-yazisi",
      gorsel: await kaydinGorseli(tur, kayit, magaza),
    }),
  };
};
