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
import { magazaninAdi, siteninServisi } from "../magaza-ayarlari/servis.ts";
import type { AdresliKayit } from "./adres.ts";
import { aciklamaKalibiAnahtari, anaSayfaAramaMetni, kaydinAramaMetni } from "./arama-metni.ts";
import { sekmeBasligi } from "./sekme-basligi.ts";

// Mağaza adı istek başına bir kez okunur: çerçeve ve sayfa aynı adı kullanır.
const istekteMagazaAdi = cache(() => magazaninAdi());

export { aciklamaKisalt, aciklamaUzunlugu } from "./arama-metni.ts";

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
  const { baslik, aciklama } = anaSayfaAramaMetni(
    await istekteAnaSayfaAyari(),
    await istekteMagazaAdi(),
    metin("vitrin.sayfaBilgisi.aciklama.varsayilan"),
  );
  return { title: { absolute: baslik }, description: aciklama };
};

// Vitrin çerçevesinin (app/(vitrin)/layout.tsx) varsayılan başlığı ve açıklaması.
export const vitrinSayfaKalibi = async (): Promise<Metadata> => {
  const magaza = await istekteMagazaAdi();
  // Kanonik adresler mutlak yazılır (kart 0372, karar 0222): sayfa göreli adres verir, kök sitenin adresidir.
  const kok = siteAdresi(calisanSite().kimlik);
  return {
    ...(kok === undefined ? {} : { metadataBase: new URL(kok) }),
    title: magaza,
    description: doldur(metin("vitrin.sayfaBilgisi.aciklama.varsayilan"), { magaza }),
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

// Kategori, marka, etiket, ürün, blog yazısı ve sabit sayfanın başlığı ve açıklaması.
export const kayitSayfaBilgisi = async (
  tur: AdresliKayitTuru,
  kayit: Pick<AdresliKayit, "ad" | "aciklama" | "adresAdi" | "aramaBasligi" | "aramaAciklamasi">,
): Promise<Metadata> => {
  const { baslik, aciklama } = kaydinAramaMetni(
    kayit,
    await istekteMagazaAdi(),
    kayitKaliplari(tur),
  );
  return {
    // Kanonik adres kaydın bugünkü adresidir (kart 0372); listeli sayfa sayfa numarasını ekler.
    alternates: { canonical: kayitAdresleri[tur](kayit.adresAdi) },
    title: { absolute: baslik },
    description: aciklama,
  };
};
