// Ürün ekranının Trendyol bölümünün verisi (kart 0387, karar 0232; taslak "Ekran: ürün ekranının Trendyol bölümü"),
// sunucuda sitenin biçimiyle: görünen durum, Trendyol'un nedenleri, gönderilememe nedenleri, Trendyol kategorisi (ürüne
// özel mi, kategorisinden mi), barkodlar, Trendyol'a gidecek fiyat (fiyat farkı uygulanmış, vergi dahil) ve stok,
// son eşitleme ve Trendyol'daki adres. Trendyol'a istek göndermez.
import { eq } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { TrendyolUrunSuzgeci } from "../../kayitlar/eklentiler.ts";
import { metin, siteninBicimleyicisi } from "../../metinler/site-metni.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolEslestirmeServisi } from "./eslestirme.ts";
import { trendyolKategorileri, trendyolUrunKategorileri } from "./model.ts";
import { trendyolUrunServisi } from "./urunler.ts";

export type TrendyolUrunBolumuVerisi = {
  urun: string;
  durum: TrendyolUrunSuzgeci;
  // Trendyol'un ret ya da eşitleme hatası nedenleri, kendi metniyle.
  nedenler: string[];
  durumZamani: string | null;
  sonEsitleme: string | null;
  eksikler: string[];
  kategori: { kimlik: number; yol: string; ozel: boolean } | null;
  belirsiz: boolean;
  barkodlar: string[];
  fiyat: string | null;
  stok: string | null;
  adres: string | null;
  // Trendyol'un aldığı ürün: satıştan kaldırılabilir.
  olusturuldu: boolean;
  bekliyor: boolean;
};

export const trendyolUrunBolumuVerisi = async (
  vt: Veritabani,
  site: Site,
  urun: string,
): Promise<TrendyolUrunBolumuVerisi | undefined> => {
  const servis = trendyolUrunServisi(site);
  const b = siteninBicimleyicisi(site.ayarlar);
  const eksikYazisi = trendyolEslestirmeServisi(site).eksikYazisi;
  const [durumlar, ceviriler, [ozel]] = await Promise.all([
    servis.durumlar(vt, [urun]),
    servis.ceviri.cevir(vt, [urun]),
    vt
      .select({ k: trendyolUrunKategorileri.trendyol_kategori })
      .from(trendyolUrunKategorileri)
      .where(eq(trendyolUrunKategorileri.urun_kimligi, urun)),
  ]);
  const c = ceviriler.get(urun);
  if (c === undefined) return undefined;
  const d = durumlar.get(urun);
  const [kategori] =
    c.trendyolKategori === null
      ? []
      : await vt
          .select({ yol: trendyolKategorileri.yol })
          .from(trendyolKategorileri)
          .where(eq(trendyolKategorileri.kimlik, c.trendyolKategori));
  const fiyatlar = c.kalemler.map((k) => Math.round(k.kalem.salePrice * 100));
  const stoklar = c.kalemler.map((k) => k.kalem.quantity);
  const enDusuk = Math.min(...fiyatlar);
  const enYuksek = Math.max(...fiyatlar);
  return {
    urun,
    durum: d?.gorunen ?? (c.eksikler.length > 0 ? "gonderilemez" : "gonderilmedi"),
    nedenler: d?.nedenler ?? [],
    durumZamani: d === undefined ? null : b.tarihSaat(d.durumZamani),
    sonEsitleme: d?.sonEsitleme == null ? null : b.tarihSaat(d.sonEsitleme),
    eksikler: c.eksikler.map(eksikYazisi),
    kategori:
      kategori === undefined || c.trendyolKategori === null
        ? null
        : { kimlik: c.trendyolKategori, yol: kategori.yol, ozel: ozel !== undefined },
    belirsiz: c.eksikler.some((e) => e.kod === "kategori-belirsiz"),
    barkodlar: c.kalemler.map((k) => k.kalem.barcode),
    fiyat:
      fiyatlar.length === 0
        ? null
        : enDusuk === enYuksek
          ? b.para(enDusuk)
          : b.paraAraligi(enDusuk, enYuksek, metin("yonetim.trendyol.urunBolumu.aralikAyraci")),
    stok: stoklar.length === 0 ? null : b.sayi(stoklar.reduce((t, s) => t + s, 0)),
    adres: d?.adres ?? null,
    olusturuldu: d?.olusturuldu === true,
    bekliyor: d?.gorunen === "gonderiliyor",
  };
};
