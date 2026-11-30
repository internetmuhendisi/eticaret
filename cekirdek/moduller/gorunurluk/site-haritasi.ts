// Site haritası (kart 0372, karar 0222): arama motorunun dizine aldığı sayfalar, her biri asıl adresle ve son
// değişiklik anıyla. Dizin her türün parçalarını listeler; parça en çok siteHaritasiSinirlari.parcaEnCok adres taşır,
// büyük mağazada tür kendiliğinden bölünür. Her tür kendi vitrin koşulunu kullanır, koşul burada yeniden yazılmaz:
// ürün aramaMotoruUrunKosulu, blog yazısı blogYazisiVitrinde (blog açıkken), sabit sayfa sabitSayfaVitrinde.
// Kategori, marka ve etiketin sayfası silinmemişse açılır. Demodan aktarılmış örnek kayıt (karar 0204) hiçbir türde
// girmez: başka demoya geçilince kaldırılır, dizinde bulunamayan sayfa bırakmasın. Yasal metinler bilerek yoktur.
import { and, asc, count, isNull, type SQL, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import {
  type SiteHaritasiTuru,
  siteHaritasiParcaAdresi,
  siteHaritasiSinirlari,
  siteHaritasiTurleri,
} from "../../kayitlar/arama-motoru.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { blogListesiAdresi, kayitAdresleri, vitrinAdresleri } from "../../vitrin/adresler.ts";
import { etiketler } from "../etiket/model.ts";
import { birimFiyatlari } from "../fiyat/model.ts";
import { blogYazilari, sabitSayfalar } from "../icerik/model.ts";
import { sabitSayfaVitrinde } from "../icerik/sayfa.ts";
import { blogYazisiVitrinde } from "../icerik/vitrin.ts";
import { kategoriler } from "../kategori/model.ts";
import { siteninServisi } from "../magaza-ayarlari/servis.ts";
import { markalar } from "../marka/model.ts";
import { urunBirimleri, urunGalerisi, urunler } from "../urun/model.ts";
import { aramaMotoruUrunKosulu } from "../urun/vitrin.ts";

type Adres = { yol: string; degisme: Date | null };
type Baglam = { blogAcik: boolean; an?: Date | undefined };
type Kaynak = {
  say: (vt: Veritabani, baglam: Baglam) => Promise<number>;
  oku: (vt: Veritabani, baglam: Baglam, atla: number, al: number) => Promise<Adres[]>;
};

// Adres adı ve değişme anı olan tablonun kaynağı; kimlik sırasıyla sayfalanır (sıra sabittir).
// Örnek kayıtlar her zaman dışarıdadır; null koşul türün bu sitede olmadığını söyler (blog kapalı).
const tablodan = (
  tablo:
    | typeof kategoriler
    | typeof markalar
    | typeof etiketler
    | typeof urunler
    | typeof blogYazilari,
  yol: (adresAdi: string) => string,
  turKosulu: (baglam: Baglam) => SQL | null,
  // Sayfanın son değişiklik anı; verilmezse satırınki.
  degisme: SQL<Date> = sql<Date>`${tablo.guncellenme_zamani}`,
): Kaynak => {
  const kosul = (baglam: Baglam) => {
    const tur = turKosulu(baglam);
    return tur === null ? null : and(tur, isNull(tablo.ice_aktarma_kimligi));
  };
  return {
    say: async (vt, baglam) => {
      const k = kosul(baglam);
      if (k === null) return 0;
      const [satir] = await vt.select({ sayi: count() }).from(tablo).where(k);
      return satir?.sayi ?? 0;
    },
    oku: async (vt, baglam, atla, al) => {
      const k = kosul(baglam);
      if (k === null) return [];
      const satirlar = await vt
        .select({ adresAdi: tablo.adres_adi, degisme: degisme.mapWith((d) => new Date(d)) })
        .from(tablo)
        .where(k)
        .orderBy(asc(tablo.kimlik))
        .offset(atla)
        .limit(al);
      return satirlar.map((satir) => ({ yol: yol(satir.adresAdi), degisme: satir.degisme }));
    },
  };
};

// Ürün sayfasının son değişiklik anı: ürünün, birimlerinin, fiyatlarının ve galerisinin en yenisi. Fiyat ve galeri
// kendi satırlarına yazılır, ürünün satırına dokunmaz. Stok miktarı sayılmaz: her siparişte değişir. Dış ürünün
// kimliği tablo adıyla yazılır: Drizzle sütunu tablosuz yazar, alt sorguda alt sorgunun tablosuna bağlanırdı.
const urununDegismesi = sql<Date>`greatest(
  ${urunler.guncellenme_zamani},
  (select max(b.guncellenme_zamani) from ${urunBirimleri} b where b.urun_kimligi = urunler.kimlik),
  (select max(f.guncellenme_zamani) from ${birimFiyatlari} f
    join ${urunBirimleri} b on b.kimlik = f.birim_kimligi where b.urun_kimligi = urunler.kimlik),
  (select max(g.guncellenme_zamani) from ${urunGalerisi} g where g.urun_kimligi = urunler.kimlik)
)`;

// Sabit sayfalar sayıca sınırlıdır (sabitSayfaSinirlari.sayfaSayisi): ana sayfa ve blog listesiyle tek parçadır.
const sabitAdresler = async (vt: Veritabani, baglam: Baglam): Promise<Adres[]> => {
  const sayfalar = await vt
    .select({ adresAdi: sabitSayfalar.adres_adi, degisme: sabitSayfalar.guncellenme_zamani })
    .from(sabitSayfalar)
    .where(and(sabitSayfaVitrinde(), isNull(sabitSayfalar.ice_aktarma_kimligi)))
    .orderBy(asc(sabitSayfalar.kimlik));
  return [
    { yol: vitrinAdresleri.anasayfa, degisme: null },
    ...(baglam.blogAcik ? [{ yol: blogListesiAdresi({}), degisme: null }] : []),
    ...sayfalar.map((satir) => ({
      yol: kayitAdresleri.sayfa(satir.adresAdi),
      degisme: satir.degisme,
    })),
  ];
};

const kaynaklar: Record<SiteHaritasiTuru, Kaynak> = {
  sayfalar: {
    say: async (vt, baglam) => (await sabitAdresler(vt, baglam)).length,
    oku: async (vt, baglam, atla, al) => (await sabitAdresler(vt, baglam)).slice(atla, atla + al),
  },
  kategoriler: tablodan(kategoriler, kayitAdresleri.kategori, () =>
    isNull(kategoriler.silinme_zamani),
  ),
  markalar: tablodan(markalar, kayitAdresleri.marka, () => isNull(markalar.silinme_zamani)),
  etiketler: tablodan(etiketler, kayitAdresleri.etiket, () => isNull(etiketler.silinme_zamani)),
  urunler: tablodan(
    urunler,
    kayitAdresleri.urun,
    (baglam) => aramaMotoruUrunKosulu(baglam.an),
    urununDegismesi,
  ),
  blog: tablodan(blogYazilari, kayitAdresleri["blog-yazisi"], (baglam) =>
    baglam.blogAcik ? blogYazisiVitrinde(baglam.an) : null,
  ),
};

const xmlKacir = (metin: string): string =>
  metin.replace(/[&<>"']/g, (harf) => `&#${harf.charCodeAt(0)};`);

const ad = "http://www.sitemaps.org/schemas/sitemap/0.9";
const bas = '<?xml version="1.0" encoding="UTF-8"?>\n';

export type SiteHaritasiSecenekleri = {
  // Sitenin adresi (siteAdresi): adresler mutlak yazılır.
  kok: string;
  // Testte sabit an ve küçük parça.
  an?: Date;
  parcaEnCok?: number;
};

const baglamiOku = async (vt: Veritabani, site: Site, an: Date | undefined): Promise<Baglam> => ({
  blogAcik: await siteninServisi(site).tekOku(vt, "blogAcik"),
  an,
});

// Dizin: her türün parçaları sırasıyla; adresi olmayan tür yazılmaz (sayfalar her zaman vardır, ana sayfa).
export const siteHaritasiDizini = async (
  vt: Veritabani,
  site: Site,
  { kok, an, parcaEnCok = siteHaritasiSinirlari.parcaEnCok }: SiteHaritasiSecenekleri,
): Promise<string> => {
  const baglam = await baglamiOku(vt, site, an);
  const sayilar = await Promise.all(
    siteHaritasiTurleri.map((tur) => kaynaklar[tur].say(vt, baglam)),
  );
  const parcalar = siteHaritasiTurleri.flatMap((tur, i) =>
    Array.from({ length: Math.ceil((sayilar[i] ?? 0) / parcaEnCok) }, (_, sira) =>
      siteHaritasiParcaAdresi(tur, sira + 1),
    ),
  );
  return `${bas}<sitemapindex xmlns="${ad}">\n${parcalar
    .map((yol) => `<sitemap><loc>${xmlKacir(`${kok}${yol}`)}</loc></sitemap>\n`)
    .join("")}</sitemapindex>\n`;
};

// Parça: türün sıradaki adresleri; dizinde olmayan parça null (sayfa bulunamadı).
export const siteHaritasiParcasi = async (
  vt: Veritabani,
  site: Site,
  tur: SiteHaritasiTuru,
  sira: number,
  { kok, an, parcaEnCok = siteHaritasiSinirlari.parcaEnCok }: SiteHaritasiSecenekleri,
): Promise<string | null> => {
  const baglam = await baglamiOku(vt, site, an);
  const adresler = await kaynaklar[tur].oku(vt, baglam, (sira - 1) * parcaEnCok, parcaEnCok);
  if (adresler.length === 0) return null;
  return `${bas}<urlset xmlns="${ad}">\n${adresler
    .map(
      ({ yol, degisme }) =>
        `<url><loc>${xmlKacir(`${kok}${yol}`)}</loc>${
          degisme === null ? "" : `<lastmod>${degisme.toISOString()}</lastmod>`
        }</url>\n`,
    )
    .join("")}</urlset>\n`;
};
