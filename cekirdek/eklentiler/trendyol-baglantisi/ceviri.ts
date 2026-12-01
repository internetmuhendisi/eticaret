// Ürünün Trendyol'un ürün biçimine çevrilmesi (kart 0387, karar 0232): tek yer. Gönderim işi, panelin önizlemesi ve
// ürün ekranı bunu kullanır; Trendyol'a istek göndermez (panel de çağırır). Her birim bir kalemdir: barkod, stok kodu,
// ürünün ana kodu (productMainId: ürünün kimliği, birleşimlerde ortak), ad, açıklama (temizlenmiş biçimli metin),
// görseller (birimin görseli önce, sonra galeri; sitenin adresiyle, en çok 8), Trendyol kategorisi, markası ve
// özellikleri (eşleştirme, eslestirme.ts), desi, vergi oranı, fiyat ve stok.
//
// - Fiyat: birimin geçerli fiyatı (gecerliFiyat) vergi dahil hâliyle, mağazanın vergi bölgesinin oranıyla (Trendyol
//   tüketici fiyatı ister). Satış fiyatı listPrice, ödenecek tutar (indirimdeyse indirimli) salePrice. Trendyol fiyat
//   farkı (trendyolFiyatFarki, yüzde) ikisine eklenir, kuruşa yuvarlanır.
// - Stok: satılabilir birimin stoğundan süresi dolmamış ayırmalar (sepette ödemede) ve son N ürün (trendyolGizliStok)
//   düşülür, en az 0, en çok 20.000; takibi kapalı birim 20.000; satılamayan birim 0 (stokDurumu: fiyatsız ve silinmiş
//   birim satılamaz). Stok ve fiyat yalnız stokVeFiyatlar'ın kuralıyla hesaplanır: ilk gönderim de stok ve fiyat
//   eşitlemesi de (kart 0388) onu kullanır.
// - Desi: ölçülerin hacmi (cm³) / 3000 ile ağırlığın kilogramından büyüğü, yukarı yuvarlanır, en az 1.
// - Vergi oranı: birimin vergi sınıfının mağaza bölgesindeki oranlarının toplamı, tam sayı yüzde (vergisiz ürün 0).
//
// Gönderilememe nedenleri (eşleştirmeninkilerin yanında): sayfası vitrinde açılmayan ürün (Trendyol görselleri
// sitenin adresinden alır), sitenin adresi yok, birimi yok, barkodsuz birim, barkod ya da ad uzun, görsel yok, fiyatsız
// birim, ölçü ve ağırlık yok, vergi oranı bulunamadı ya da tam sayı değil.
import { createHash } from "node:crypto";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { urunDurumVitrini } from "../../kayitlar/urun.ts";
import type { GecerliFiyat } from "../../moduller/fiyat/gecerli.ts";
import { siteninFiyatServisi } from "../../moduller/fiyat/servis.ts";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis.ts";
import { type StokDurumu, stokDurumlari } from "../../moduller/stok/durum.ts";
import { stokServisi } from "../../moduller/stok/servis.ts";
import { aciklamayiTemizle, bicimliMetninDuzYazisi } from "../../moduller/urun/aciklama.ts";
import { urunGalerileri } from "../../moduller/urun/galeri.ts";
import { urunBirimleri, urunler } from "../../moduller/urun/model.ts";
import { urunGorseliAdresi } from "../../moduller/urun/urun-gorseli.ts";
import { magazaninVergiBolgesi } from "../../moduller/vergi/bolge.ts";
import { hesapla } from "../../moduller/vergi/hesap.ts";
import { siteninVergiServisi } from "../../moduller/vergi/servis.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import {
  type TrendyolEksigi,
  type TrendyolOzellikDegeri,
  trendyolEslestirmeServisi,
} from "./eslestirme.ts";
import type { TrendyolUrunKalemi } from "./trendyol.ts";

// Trendyol'un sınırları (belge, trendyol.ts ile aynı): stok en çok 20.000.
const enCokStok = 20_000;

// Ürünün kendi eksikleri (eşleştirmeninkiler TrendyolEksigi'nde). Metinleri yonetim.trendyol.eksik.<kod>.
export type UrunEksigi =
  | TrendyolEksigi
  | { kod: "yayinda-degil" }
  | { kod: "site-adresi-yok" }
  | { kod: "birim-yok" }
  | { kod: "barkod-yok"; sayi: number }
  | { kod: "barkod-uzun"; barkod: string }
  | { kod: "barkod-tekrar"; barkod: string }
  | { kod: "ad-uzun"; enCok: number }
  | { kod: "gorsel-yok" }
  | { kod: "fiyat-yok"; sayi: number }
  | { kod: "olcu-yok"; sayi: number }
  | { kod: "vergi-orani" };

export type UrunCevirisi = {
  ad: string;
  trendyolKategori: number | null;
  eksikler: UrunEksigi[];
  // Eksiği yoksa birimlerin kalemleri; birimin kimliğiyle.
  kalemler: { birim: string; kalem: TrendyolUrunKalemi }[];
  // İçeriğin özeti (fiyat ve stok hariç): aynı içerik yeniden gönderilmez.
  icerikOzeti: string | null;
};

const tlye = (kurus: number): number => Math.round(kurus) / 100;

// Birimin Trendyol fiyatı (para biriminin ana birimiyle, vergi dahil, fiyat farkı eklenmiş) ve vergi oranı (yüzde).
export type TrendyolFiyati = { listPrice: number; salePrice: number; oran: number };
// Birimin Trendyol'a gidecek stoğu ve fiyatı. fiyat: undefined fiyatsız birim, null vergi oranı bulunamadı ya da tam
// sayı değil (fiyat gidemez).
export type TrendyolStokVeFiyati = {
  urun: string;
  miktar: number;
  fiyat: TrendyolFiyati | undefined | null;
};

export const trendyolCevirisi = (site: Site) => {
  const eslestirme = trendyolEslestirmeServisi(site);

  // Hesabın ortamı: mağaza ayarları, vergi tablosu ve mağazanın vergi bölgesi (bir kez okunur).
  const hesapOrtami = async (vt: Veritabani) => {
    const [ayarlar, tablo] = await Promise.all([
      siteninMagazaAyarlari(vt, site),
      siteninVergiServisi(site).tabloyuOku(vt, { silinmisSiniflar: true }),
    ]);
    return { ayarlar, tablo, magaza: magazaninVergiBolgesi(site, ayarlar.magazaAdresi) };
  };
  type HesapOrtami = Awaited<ReturnType<typeof hesapOrtami>>;

  // Vergi dahil tutar ve oran (yüzde); bölge bulunamazsa undefined.
  const vergili = (
    o: HesapOrtami,
    tutar: number,
    sinif: string | null,
  ): { tutar: number; oran: number } | undefined => {
    if (!o.ayarlar.vergiAcik || sinif === null) return { tutar, oran: 0 };
    try {
      const [kalem] = hesapla({
        ayarlar: { ...o.ayarlar, vergiAdresi: "magaza" },
        tablo: o.tablo,
        adresler: o.magaza === undefined ? {} : { magaza: o.magaza },
        satirlar: [{ birimFiyat: tutar, adet: 1, sinif }],
      }).satirlar;
      if (kalem === undefined) return undefined;
      const toplam = kalem.oranlar.reduce((t, x) => t + x.oran, 0);
      return { tutar: kalem.vergili, oran: toplam / 10_000 };
    } catch (hata) {
      if (hata instanceof BilinenHata && hata.kod === "is-kurali") return undefined;
      throw hata;
    }
  };

  // Birimin Trendyol fiyatı: satış fiyatı listPrice, ödenecek tutar salePrice; ikisi vergi dahil, fiyat farkıyla.
  const birimFiyati = (
    o: HesapOrtami,
    f: GecerliFiyat | undefined,
    sinif: string | null,
  ): TrendyolFiyati | undefined | null => {
    if (f === undefined) return undefined;
    const fark = (kurus: number) =>
      Math.round((kurus * (100 + o.ayarlar.trendyolFiyatFarki)) / 100);
    const liste = vergili(o, f.satisFiyati, sinif);
    const satis = vergili(o, f.tutar, sinif);
    if (liste === undefined || satis === undefined || !Number.isInteger(liste.oran)) return null;
    return {
      listPrice: tlye(fark(liste.tutar)),
      salePrice: tlye(fark(satis.tutar)),
      oran: liste.oran,
    };
  };

  // Birimin Trendyol'a gidecek stoğu: satılamayan 0, takipsiz 20.000, öteki stoktan ayrılan ve gizli stok düşülerek.
  const birimStogu = (o: HesapOrtami, stok: StokDurumu | undefined, ayrilan: number): number =>
    stok === undefined || !stok.satilabilir
      ? 0
      : !stok.takip
        ? enCokStok
        : Math.min(enCokStok, Math.max(0, stok.miktar - ayrilan - o.ayarlar.trendyolGizliStok));

  // Birimlerin değerleri (stok servisinin ayırmaları ve stok durumu, fiyat servisinin geçerli fiyatı). Olmayan birim
  // haritada yoktur; silinmiş birim ya da ürün satılamaz (stok 0).
  const birimDegerleri = async (
    vt: Veritabani,
    o: HesapOrtami,
    birimler: readonly { kimlik: string; sinif: string | null }[],
    an: Date,
  ): Promise<Map<string, Omit<TrendyolStokVeFiyati, "urun">>> => {
    const kimlikler = birimler.map((b) => b.kimlik);
    const sonuc = new Map<string, Omit<TrendyolStokVeFiyati, "urun">>();
    if (kimlikler.length === 0) return sonuc;
    const [fiyatlar, stoklar, ayrilanlar] = await Promise.all([
      siteninFiyatServisi(site).gecerliFiyatlar(vt, kimlikler, an),
      stokDurumlari(vt, kimlikler, { ...o.ayarlar, paraBirimi: site.ayarlar.paraBirimi }),
      stokServisi().ayrilanMiktarlar(vt, kimlikler),
    ]);
    for (const b of birimler) {
      sonuc.set(b.kimlik, {
        miktar: birimStogu(o, stoklar.get(b.kimlik), ayrilanlar.get(b.kimlik) ?? 0),
        fiyat: birimFiyati(o, fiyatlar.get(b.kimlik), b.sinif),
      });
    }
    return sonuc;
  };

  // Stok ve fiyat eşitlemesinin değerleri (kart 0388): verilen birimlerin bugünkü Trendyol stoğu ve fiyatı.
  const stokVeFiyatlar = async (
    vt: Veritabani,
    birimKimlikleri: readonly string[],
    { an = new Date() }: { an?: Date } = {},
  ): Promise<Map<string, TrendyolStokVeFiyati>> => {
    const kimlikler = [...new Set(birimKimlikleri)];
    if (kimlikler.length === 0) return new Map();
    const birimler = await vt
      .select({
        kimlik: urunBirimleri.kimlik,
        urun: urunBirimleri.urun_kimligi,
        sinif: urunler.vergi_sinifi_kimligi,
      })
      .from(urunBirimleri)
      .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
      .where(inArray(urunBirimleri.kimlik, kimlikler));
    const degerler = await birimDegerleri(vt, await hesapOrtami(vt), birimler, an);
    return new Map(
      birimler.map((b) => [
        b.kimlik,
        { urun: b.urun, ...(degerler.get(b.kimlik) as Omit<TrendyolStokVeFiyati, "urun">) },
      ]),
    );
  };

  const cevir = async (
    vt: Veritabani,
    urunKimlikleri: readonly string[],
    { an = new Date() }: { an?: Date } = {},
  ): Promise<Map<string, UrunCevirisi>> => {
    const sonuc = new Map<string, UrunCevirisi>();
    const kimlikler = [...new Set(urunKimlikleri)];
    if (kimlikler.length === 0) return sonuc;
    const urunSatirlari = await vt
      .select({
        kimlik: urunler.kimlik,
        ad: urunler.ad,
        aciklama: urunler.uzun_aciklama,
        durum: urunler.durum,
        yayinZamani: urunler.yayin_zamani,
        sinif: urunler.vergi_sinifi_kimligi,
      })
      .from(urunler)
      .where(and(inArray(urunler.kimlik, kimlikler), isNull(urunler.silinme_zamani)));
    if (urunSatirlari.length === 0) return sonuc;
    const canli = urunSatirlari.map((u) => u.kimlik);
    const birimSatirlari = await vt
      .select({
        kimlik: urunBirimleri.kimlik,
        urun: urunBirimleri.urun_kimligi,
        barkod: urunBirimleri.barkod,
        stokKodu: urunBirimleri.stok_kodu,
        agirlik: urunBirimleri.agirlik_gram,
        en: urunBirimleri.en_mm,
        boy: urunBirimleri.boy_mm,
        yukseklik: urunBirimleri.yukseklik_mm,
        gorsel: urunBirimleri.gorsel_kimligi,
      })
      .from(urunBirimleri)
      .where(and(inArray(urunBirimleri.urun_kimligi, canli), isNull(urunBirimleri.silinme_zamani)))
      .orderBy(
        asc(urunBirimleri.sira),
        asc(urunBirimleri.olusturma_zamani),
        asc(urunBirimleri.kimlik),
      );
    const [hazirlik, galeriler, ortam] = await Promise.all([
      eslestirme.urunHazirligi(vt, canli),
      urunGalerileri(vt, canli, { sadeceGorsel: true }),
      hesapOrtami(vt),
    ]);
    const sinifOf = new Map(urunSatirlari.map((u) => [u.kimlik, u.sinif]));
    const degerler = await birimDegerleri(
      vt,
      ortam,
      birimSatirlari.map((b) => ({ kimlik: b.kimlik, sinif: sinifOf.get(b.urun) ?? null })),
      an,
    );
    // Eşleştirme aynı hazırlıktan (ikinci kez hesaplanmaz; iki okuma birbirini tutar).
    const eslesmeler = await eslestirme.gonderimEslesmeleri(vt, canli, hazirlik);
    // Barkodu başka bir silinmemiş ürünün biriminde de olan birimler ("ürün:barkod").
    const barkodlar = [
      ...new Set(
        birimSatirlari.flatMap((b) => (b.barkod === null || b.barkod === "" ? [] : [b.barkod])),
      ),
    ];
    const baskaUrunBarkodlari = new Set(
      barkodlar.length === 0
        ? []
        : (
            await vt
              .select({ urun: urunBirimleri.urun_kimligi, barkod: urunBirimleri.barkod })
              .from(urunBirimleri)
              .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
              .where(
                and(
                  inArray(urunBirimleri.barkod, barkodlar),
                  isNull(urunBirimleri.silinme_zamani),
                  isNull(urunler.silinme_zamani),
                ),
              )
          ).flatMap((x) =>
            birimSatirlari
              .filter((b) => b.barkod === x.barkod && b.urun !== x.urun)
              .map((b) => `${b.urun}:${b.barkod}`),
          ),
    );
    const adres = siteAdresi(site.kimlik);
    const ozellikler = (liste: TrendyolOzellikDegeri[]) =>
      liste.map((o) =>
        "deger" in o
          ? { attributeId: o.ozellik, attributeValueId: o.deger }
          : { attributeId: o.ozellik, customAttributeValue: o.metin },
      );

    for (const u of urunSatirlari) {
      const h = hazirlik.get(u.kimlik);
      const eksikler: UrunEksigi[] = [...(h?.eksikler ?? [])];
      const { sayfa, zamanli } = urunDurumVitrini[u.durum as keyof typeof urunDurumVitrini];
      const sayfasiAcik =
        sayfa && (!zamanli || (u.yayinZamani !== null && u.yayinZamani.getTime() <= an.getTime()));
      if (!sayfasiAcik) eksikler.push({ kod: "yayinda-degil" });
      if (adres === undefined) eksikler.push({ kod: "site-adresi-yok" });
      if (u.ad.length > trendyolAyari.adEnCok) {
        eksikler.push({ kod: "ad-uzun", enCok: trendyolAyari.adEnCok });
      }
      const birimler = birimSatirlari.filter((b) => b.urun === u.kimlik);
      if (birimler.length === 0) eksikler.push({ kod: "birim-yok" });
      const barkodsuz = birimler.filter((b) => b.barkod === null || b.barkod === "").length;
      if (barkodsuz > 0) eksikler.push({ kod: "barkod-yok", sayi: barkodsuz });
      const uzunBarkod = birimler.find(
        (b) => b.barkod !== null && b.barkod.length > trendyolAyari.barkodEnCok,
      );
      if (uzunBarkod?.barkod) eksikler.push({ kod: "barkod-uzun", barkod: uzunBarkod.barkod });
      // Trendyol ürünü barkoduyla tanır: aynı barkod iki birimde (bu üründe ya da başka bir üründe) olamaz.
      const tekrar = birimler.find(
        (b) =>
          b.barkod !== null &&
          b.barkod !== "" &&
          (birimler.filter((x) => x.barkod === b.barkod).length > 1 ||
            baskaUrunBarkodlari.has(`${u.kimlik}:${b.barkod}`)),
      );
      if (tekrar?.barkod) eksikler.push({ kod: "barkod-tekrar", barkod: tekrar.barkod });
      const galeri = galeriler.get(u.kimlik) ?? [];
      if (galeri.length === 0) eksikler.push({ kod: "gorsel-yok" });
      const fiyatsiz = birimler.filter((b) => degerler.get(b.kimlik)?.fiyat === undefined).length;
      if (fiyatsiz > 0) eksikler.push({ kod: "fiyat-yok", sayi: fiyatsiz });
      const desiler = new Map<string, number>();
      for (const b of birimler) {
        const hacim =
          b.en !== null && b.boy !== null && b.yukseklik !== null
            ? (b.en * b.boy * b.yukseklik) / 1000 / trendyolAyari.desiBoleni
            : undefined;
        const kilo = b.agirlik === null ? undefined : b.agirlik / 1000;
        if (hacim === undefined && kilo === undefined) continue;
        desiler.set(b.kimlik, Math.max(1, Math.ceil(Math.max(hacim ?? 0, kilo ?? 0))));
      }
      const olcusuz = birimler.length - desiler.size;
      if (olcusuz > 0) eksikler.push({ kod: "olcu-yok", sayi: olcusuz });
      if (birimler.some((b) => degerler.get(b.kimlik)?.fiyat === null)) {
        eksikler.push({ kod: "vergi-orani" });
      }

      const eslesme = eslesmeler.get(u.kimlik);
      const ceviri: UrunCevirisi = {
        ad: u.ad,
        trendyolKategori: h?.trendyolKategori ?? null,
        eksikler,
        kalemler: [],
        icerikOzeti: null,
      };
      sonuc.set(u.kimlik, ceviri);
      if (eksikler.length > 0 || eslesme === undefined || adres === undefined) continue;

      const gorselAdresi = (oge: string) => `${adres}${urunGorseliAdresi(oge, "tam")}`;
      // Sınırı aşan biçimli açıklama etiketin ortasından kesilmesin diye düz yazıyla gider.
      const temiz = aciklamayiTemizle(u.aciklama ?? undefined) ?? u.ad;
      const aciklama =
        temiz.length <= trendyolAyari.aciklamaEnCok
          ? temiz
          : bicimliMetninDuzYazisi(temiz).slice(0, trendyolAyari.aciklamaEnCok);
      for (const b of birimler) {
        const deger = degerler.get(b.kimlik) as Omit<TrendyolStokVeFiyati, "urun">;
        const f = deger.fiyat as TrendyolFiyati;
        const miktar = deger.miktar;
        const secilen = galeri.find((oge) => oge.kimlik === b.gorsel);
        const gorseller = [
          ...(secilen === undefined ? [] : [secilen]),
          ...galeri.filter((oge) => oge !== secilen),
        ]
          .slice(0, trendyolAyari.gorselEnCok)
          .map((oge) => ({ url: gorselAdresi(oge.kimlik) }));
        ceviri.kalemler.push({
          birim: b.kimlik,
          kalem: {
            barcode: b.barkod as string,
            title: u.ad,
            productMainId: u.kimlik,
            brandId: eslesme.marka,
            categoryId: eslesme.kategori,
            quantity: miktar,
            stockCode: b.stokKodu || (b.barkod as string),
            dimensionalWeight: desiler.get(b.kimlik) as number,
            description: aciklama,
            listPrice: f.listPrice,
            salePrice: f.salePrice,
            vatRate: f.oran,
            images: gorseller,
            attributes: ozellikler([...eslesme.ortak, ...(eslesme.birimler.get(b.kimlik) ?? [])]),
          },
        });
      }
      // İçeriğin özeti: fiyat ve stok hariç (onlar kart 0388'in eşitlemesidir).
      ceviri.icerikOzeti = createHash("sha256")
        .update(
          JSON.stringify(
            ceviri.kalemler.map(({ kalem }) => {
              const { quantity: _m, listPrice: _l, salePrice: _s, ...icerik } = kalem;
              return icerik;
            }),
          ),
        )
        .digest("hex");
    }
    return sonuc;
  };

  return { cevir, stokVeFiyatlar };
};

// Eksiğin değişkenleri (ekrandaki yazı için): kod dışındaki alanlar.
export const eksikDegerleri = (eksik: UrunEksigi): Record<string, string> =>
  Object.fromEntries(
    Object.entries(eksik)
      .filter(([alan]) => alan !== "kod")
      .map(([alan, deger]) => [alan, String(deger)]),
  );
