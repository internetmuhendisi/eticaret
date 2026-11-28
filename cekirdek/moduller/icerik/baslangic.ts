// Sitenin başlangıç blogunu (baslangic/blog.json, kart 0272, karar 0176) bir kez yazar.
//
// - Ne zaman: arka plan süreci açılırken, düzenden sonra (arka-plan-isleri/baslangic.ts). Sitede hiç blog satırı (yazı
//   ya da kategori, silinmiş bile olsa) yoksa yazılır. Sonra dosya kullanılmaz: mağaza sahibinin sildiği yazı geri
//   gelmez.
// - Nasıl: kapak görselleri önce kaydedilir (dosya kaydı bir işlemin içinde yapılamaz), sonra kategoriler ve yazılar
//   servisle, tek işlemde; değişiklik kaydında yazan "baslangic-blog" adlı sistem işlemidir. İşlem içeriğin kilidini
//   alır: aynı anda açılan iki süreç blogu iki kez yazmaz. Yazılamazsa kaydedilen görseller silinmiş işaretlenir.
// - Yayındaki yazının ilk yayın anı dosyadaki yerel zamandır (sıra ve tarih ondan gelir).

import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { type DegisikligiYapan, sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import { magazaAdiniYerlestir } from "../../kayitlar/demo-paketi.ts";
import { yerelZamandan } from "../../metinler/bicimleyici.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { dosyaKlasoru } from "../dosya/servis.ts";
import { magazaninAdi } from "../magaza-ayarlari/servis.ts";
import { baslangicGorselleriyle } from "../urun/baslangic.ts";
import { type BlogBaslangici, blogGorselAdlari } from "./baslangic-semasi.ts";
import { blogKategorileri, blogYazilari } from "./model.ts";
import { icerikKilidiAl, icerikServisi } from "./servis.ts";

export const baslangicBlogYazari = sistemIslemi("baslangic-blog");

const kuruluMu = async (vt: Veritabani | VeritabaniIslemi) =>
  (await vt.select({ kimlik: blogKategorileri.kimlik }).from(blogKategorileri).limit(1)).length >
    0 || (await vt.select({ kimlik: blogYazilari.kimlik }).from(blogYazilari).limit(1)).length > 0;

// Blogun kategorilerini ve yazılarını çağıranın işleminde yazar; kilit ve "kurulu mu" sorusu çağıranındır. gorseller:
// kapakların dosya adından kaydedilen dosyanın kimliğine. ad: metinlerdeki yer tutucuya konacak mağaza adı (karar 0203).
// adresAdi: yazılan kaydın adres adı (demo içe aktarmada kullanılmışsa sayılı). Paketteki adres adından kimliğe döner.
export const blogYaz = async (
  islem: VeritabaniIslemi,
  blog: BlogBaslangici,
  saatDilimi: string,
  gorseller: ReadonlyMap<string, string>,
  kim: DegisikligiYapan,
  ad: string,
  adresAdi: (tur: "kategori" | "yazi", adresAdi: string) => Promise<string> = async (_t, a) => a,
  // Mağazada aynı adlı blog kategorisi (demo içe aktarma): yazılmaz, kimliği kullanılır. Anahtar paketteki adres adı.
  eslesenKategoriler: ReadonlyMap<string, string> = new Map(),
): Promise<{ kategori: Map<string, string>; yazi: Map<string, string> }> => {
  const servis = icerikServisi(() => saatDilimi);
  const yerlestir = (metin: string) => magazaAdiniYerlestir(metin, ad);
  const yerlestirHtml = (metin: string) => magazaAdiniYerlestir(metin, ad, { html: true });
  const kategoriler = new Map<string, string>();
  for (const kategori of blog.kategoriler) {
    const eslesen = eslesenKategoriler.get(kategori.adresAdi);
    if (eslesen !== undefined) {
      kategoriler.set(kategori.adresAdi, eslesen);
      continue;
    }
    const { kimlik } = await servis.kategoriEkle(islem, kim, {
      ...kategori,
      adresAdi: await adresAdi("kategori", kategori.adresAdi),
    });
    kategoriler.set(kategori.adresAdi, kimlik);
  }
  const yazilar = new Map<string, string>();
  for (const yazi of blog.yazilar) {
    const kapak =
      yazi.kapak === undefined
        ? undefined
        : { dosya: gorseller.get(yazi.kapak.gorsel), metin: yazi.kapak.metin };
    if (kapak !== undefined && kapak.dosya === undefined) {
      throw new Error(`Başlangıç blogunun görseli kaydedilmedi: ${yazi.kapak?.gorsel}.`);
    }
    const yayinAni =
      yazi.durum === "yayinda" && yazi.yayinZamani !== undefined
        ? yerelZamandan(yazi.yayinZamani, saatDilimi)
        : undefined;
    const { kimlik } = await servis.yaziEkle(
      islem,
      kim,
      {
        baslik: yerlestir(yazi.baslik),
        adresAdi: await adresAdi("yazi", yazi.adresAdi),
        ...(yazi.ozet === undefined ? {} : { ozet: yerlestir(yazi.ozet) }),
        icerik: yerlestirHtml(yazi.icerik),
        ...(kapak === undefined ? {} : { kapak }),
        ...(yazi.kategori === undefined ? {} : { kategori: kategoriler.get(yazi.kategori) }),
        ...(yazi.yazar === undefined ? {} : { yazar: yazi.yazar }),
        durum: yazi.durum,
        ...(yazi.durum === "zamanlanmis" && yazi.yayinZamani !== undefined
          ? { yayinZamani: yazi.yayinZamani }
          : {}),
      },
      yayinAni === undefined ? {} : { yayinAni },
    );
    yazilar.set(yazi.adresAdi, kimlik);
  }
  return { kategori: kategoriler, yazi: yazilar };
};

// Blog yazıldıysa true; dosya boşsa ya da blog kuruluysa false.
export const blogBaslangiciniKur = async (
  vt: Veritabani,
  site: Site,
  klasor: () => string = dosyaKlasoru,
): Promise<boolean> => {
  const blog = site.blogBaslangici;
  if (blog.kategoriler.length === 0 && blog.yazilar.length === 0) return false;
  // Kurulu blogda görseller boşuna kaydedilmesin. Kesin cevap işlemin içinde, kilitten sonradır.
  if (await kuruluMu(vt)) return false;
  // Demo paketinin metinlerindeki yer tutucuya mağazanın adı konur (karar 0203); ayar işlemden önce okunur.
  const ad = await magazaninAdi(vt, site);
  const yaz = (gorseller: ReadonlyMap<string, string>) =>
    vt.transaction(async (islem) => {
      await icerikKilidiAl(islem);
      if (await kuruluMu(islem)) return false;
      await blogYaz(islem, blog, site.ayarlar.saatDilimi, gorseller, baslangicBlogYazari, ad);
      return true;
    });
  const adlar = blogGorselAdlari(blog);
  if (adlar.size === 0) return yaz(new Map());
  return baslangicGorselleriyle(vt, site, adlar, klasor, yaz);
};
