// Vitrinin sayfa türleri ve adresleri, bir sitenin klasöründen (kart 0146, 0473). Ekran ve hız ölçümü çalışan siteyle
// (vitrin-sayfalari.ts), arama motoru ölçümü çalışan siteyle ve yerel ortam denemesinin siteleriyle çağırır. Adresler
// sitenin başlangıç kataloğundan okunur (çekirdeğe site adı yazılmaz): ilk kategori, marka, etiket ve seçenekli ürün;
// arama o ürünün adının ilk sözcüğüyle yapılır. Bulunamadı sayfası 404 ile açılır. Türlerin adları dizin
// beklentisiyle (cekirdek/moduller/gorunurluk/dizin.ts) aynıdır. Bu dosya çalışan siteyi okumaz.
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { VitrinSayfaTuru } from "../../moduller/gorunurluk/dizin.ts";
import { kayitAdresleri, vitrinAdresleri, yasalAdresi } from "../../vitrin/adresler.ts";
import { listeParametreleri } from "../../vitrin/urun-listesi/adres.ts";

export type VitrinSayfasi = { adres: string; durum: number; menu?: false };

// eksikseAtla: sitenin kataloğunda olmayan kaydın sayfası listeye girmez (yerel ortam denemesinin boş deneme sitesi);
// verilmezse eksik kayıt hatadır (ekran ölçümü bir türü sessizce atlamaz).
export const vitrinSayfaAdresleri = (
  site: Pick<Site, "katalogBaslangici" | "baslangic" | "blogBaslangici" | "sayfaBaslangici">,
  { eksikseAtla = false }: { eksikseAtla?: boolean } = {},
): Partial<Record<VitrinSayfaTuru, VitrinSayfasi>> => {
  const katalog = site.katalogBaslangici;
  // Kart 0272: blog açık başlayan sitede blog listesi ve yayındaki ilk yazı ölçülür.
  const blogYazisi = site.baslangic.blogAcik
    ? site.blogBaslangici.yazilar.find((yazi) => yazi.durum === "yayinda")
    : undefined;
  // Kart 0273: sitenin başlangıç sayfalarından yayındaki ilki.
  const sabitSayfa = site.sayfaBaslangici.find((sayfa) => sayfa.durum === "yayinda");
  const yayindakiUrunler = katalog.urunler.filter((urun) => urun.durum === "yayinda");
  const urun = yayindakiUrunler.find((u) => (u.secenekler?.length ?? 0) > 0) ?? yayindakiUrunler[0];
  const ilk = <T>(liste: readonly T[] | undefined, ne: string): T | undefined => {
    const deger = liste?.[0];
    if (deger === undefined && !eksikseAtla)
      throw new Error(`Sitenin başlangıç kataloğunda ${ne} yok: ekran ölçümü yapılamaz.`);
    return deger;
  };
  const kayitli = (
    tur: VitrinSayfaTuru,
    deger: { adresAdi: string } | undefined,
    adres: (adresAdi: string) => string,
  ) => (deger === undefined ? {} : { [tur]: { adres: adres(deger.adresAdi), durum: 200 } });
  const kategori = ilk(katalog.kategoriler, "kategori");
  const ilkSozcuk = ilk(urun?.ad.split(" "), "yayında ürün");
  return {
    "ana sayfa": { adres: vitrinAdresleri.anasayfa, durum: 200 },
    ...kayitli("kategori", kategori, kayitAdresleri.kategori),
    ...kayitli("marka", ilk(katalog.markalar, "marka"), kayitAdresleri.marka),
    ...kayitli("etiket", ilk(katalog.etiketler, "etiket"), kayitAdresleri.etiket),
    ...(ilkSozcuk === undefined
      ? {}
      : {
          arama: {
            adres: `${vitrinAdresleri.arama}?ara=${encodeURIComponent(ilkSozcuk)}`,
            durum: 200,
          },
        }),
    ...kayitli("urun", ilk(urun ? [urun] : [], "yayında ürün"), kayitAdresleri.urun),
    favoriler: { adres: vitrinAdresleri.favoriler, durum: 200 },
    // Kart 0212: boş sepet (testin tarayıcısında sepet yoktur).
    sepet: { adres: vitrinAdresleri.sepet, durum: 200 },
    // Kart 0213: ödeme adımı, boş sepetle (boş hâl); dolu formun taraması ödeme testindedir.
    odeme: { adres: vitrinAdresleri.odeme, durum: 200, menu: false },
    // Kart 0214: havale bildirimi (boş form). Sipariş alındı sayfası erişim çereziyle açılır, burada ölçülmez; taraması
    // ödeme testindedir.
    "havale bildirimi": { adres: vitrinAdresleri.havaleBildirimi, durum: 200 },
    // Kart 0238: üye olmayanın sipariş takibi (boş form). Sonucu takip çereziyle açılır, taraması takip testindedir.
    "siparis takibi": { adres: vitrinAdresleri.siparisTakibi, durum: 200 },
    giris: { adres: vitrinAdresleri.giris, durum: 200 },
    kayit: { adres: vitrinAdresleri.kayit, durum: 200 },
    // Kart 0063: yasal metin sayfası; en uzun metin (mesafeli satış sözleşmesi, masaüstünde içindekilerle).
    "yasal metin": { adres: yasalAdresi("mesafeli-satis"), durum: 200 },
    bulunamadi: { adres: "/olcum-icin-olmayan-sayfa", durum: 404 },
    ...(blogYazisi === undefined
      ? {}
      : {
          blog: { adres: vitrinAdresleri.blog, durum: 200 },
          "blog yazisi": { adres: kayitAdresleri["blog-yazisi"](blogYazisi.adresAdi), durum: 200 },
        }),
    ...kayitli("sabit sayfa", sabitSayfa, kayitAdresleri.sayfa),
  };
};

// Arama motoru ölçümünün fazladan türü (kart 0473): süzgeçli kategori listesi her zaman kapalıdır. Ekran ve hız
// ölçümüne girmez (kategori sayfası orada ölçülür).
export const dizinSayfaAdresleri = (
  ...girdi: Parameters<typeof vitrinSayfaAdresleri>
): Partial<Record<VitrinSayfaTuru, VitrinSayfasi>> => {
  const sayfalar = vitrinSayfaAdresleri(...girdi);
  const kategori = sayfalar.kategori;
  const p = listeParametreleri;
  return {
    ...sayfalar,
    ...(kategori === undefined
      ? {}
      : { "filtreli liste": { adres: `${kategori.adres}?${p.stok}=${p.stokVar}`, durum: 200 } }),
  };
};
