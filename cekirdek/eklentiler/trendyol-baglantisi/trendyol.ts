// Trendyol satıcı entegrasyonu (kart 0385, karar 0228, plan planlar/trendyol-baglantisi.md). Trendyol'a özgü her şey bu
// dosyadadır: adresler, kimlik doğrulama, User-Agent, istek sınırı, uçlar ve yanıtların biçimi. Eklentinin servisi ve
// işleri Trendyol'u yalnız buradan tanır.
//
// Kaynak: https://developers.trendyol.com (docs/2-authorization, docs/3-canlı-test-ortam-bilgileri, docs/1-servis-limitleri,
// reference/getcategorytree, getcategoryattributes, getbrands, createproducts, getbatchrequestresult,
// updatepriceandinventory, getshipmentpackages); okunma 2026-12-01.
//
// Kurallar:
// - Her istek disServiseIstek ile gider, zaman aşımı trendyolAyari.zamanAsimiMs. Ulaşılamayan, reddedilen ya da beklenen
//   biçimde olmayan yanıt TrendyolHatasi atar; çağıran işlemi yarım bırakmaz.
// - Kimlik HTTP Basic: belge hangi bilginin kullanıcı adı olduğunu yazmıyor; kullanıcı adı API anahtarı, şifre API gizli
//   anahtarı varsayılır (gerçek hesapla ölçülecek, karar kaydı). User-Agent "<Satıcı ID> - SelfIntegration".
// - Hata iletisi anahtar, satıcı numarası ve yanıt gövdesinin tamamını taşımaz: ucun adı, durum kodu ve Trendyol'un
//   400'deki hata iletileri yazılır.
// - İstek sınırı (belge: uç başına 10 saniyede 50): süreç içinde uç başına pencere tutulur, dolunca istek bekler.
// - Trendyol'a ulaşılamayınca (bağlantı ya da zaman aşımı) aynı adrese sonraki istekler kesintiBeklemeMs boyunca ağa
//   çıkmadan "ulasilamadi" alır: kuyruk işleri sırayla çalışır, her iş zaman aşımını beklemesin.
// - Deneme ortamında Trendyol'un adresi yerel bir sahte Trendyol'a çevrilebilir (TRENDYOL_DENEME_ADRESI, yalnız http ve
//   localhost ya da 127.0.0.1, yalnız deneme ortamında): testler gerçek Trendyol'a gitmez.
import { z } from "zod";
import { DisServisHatasi, type DisServisYaniti, disServiseIstek } from "../../dis-servis/istek.ts";
import {
  type TrendyolHataTuru,
  type TrendyolOrtami,
  trendyolAyari,
} from "../../kayitlar/eklentiler.ts";

export class TrendyolHatasi extends Error {
  readonly tur: TrendyolHataTuru;
  readonly uc: string;
  readonly durum: number | undefined;
  // İstek ağa hiç çıkmadı (az önce ulaşılamadı; kart 0388: gönderilmiş sayılmasın).
  readonly gonderilmedi: boolean;
  constructor(
    tur: TrendyolHataTuru,
    uc: string,
    mesaj: string,
    secenekler: { durum?: number; cause?: unknown; gonderilmedi?: boolean } = {},
  ) {
    super(`Trendyol ${uc}: ${mesaj}`, { cause: secenekler.cause });
    this.name = "TrendyolHatasi";
    this.tur = tur;
    this.uc = uc;
    this.durum = secenekler.durum;
    this.gonderilmedi = secenekler.gonderilmedi === true;
  }
}

// Satıcı bilgileri (dışarıdan gelen gizli bilgiler; servis.ts okur).
export type TrendyolBilgileri = { saticiNumarasi: string; anahtar: string; gizli: string };

const ortamAdresleri: Record<TrendyolOrtami, string> = {
  deneme: "https://stageapigw.trendyol.com/integration",
  canli: "https://apigw.trendyol.com/integration",
};

// Deneme ortamında yerel sahte Trendyol'un adresi (testler). Gerçek ortamda ya da yerel olmayan adreste yok sayılır.
const denemeAdresi = (): string | undefined => {
  const adres = process.env["TRENDYOL_DENEME_ADRESI"];
  if (adres === undefined || adres === "" || !URL.canParse(adres)) return undefined;
  const { protocol, hostname } = new URL(adres);
  if (protocol !== "http:" || !["localhost", "127.0.0.1"].includes(hostname)) return undefined;
  return adres.replace(/\/+$/, "");
};

export const trendyolAdresi = (ortam: TrendyolOrtami): string =>
  (ortam === "deneme" ? denemeAdresi() : undefined) ?? ortamAdresleri[ortam];

export const yetkiBasligi = (bilgiler: TrendyolBilgileri): string =>
  `Basic ${Buffer.from(`${bilgiler.anahtar}:${bilgiler.gizli}`, "utf8").toString("base64")}`;

export const kullaniciAjani = (bilgiler: TrendyolBilgileri): string =>
  `${bilgiler.saticiNumarasi} - ${trendyolAyari.entegratorAdi}`;

// --- İstek sınırı ve kesinti (süreç içinde) ---

const istekZamanlari = new Map<string, number[]>();
const kesintiSonlari = new Map<string, number>();

const uyu = (ms: number) => new Promise<void>((coz) => setTimeout(coz, ms));

// Pencere doluysa en eski istek pencereden çıkana kadar bekler.
const siraBekle = async (anahtar: string): Promise<void> => {
  for (;;) {
    const simdi = Date.now();
    const pencere = (istekZamanlari.get(anahtar) ?? []).filter(
      (zaman) => simdi - zaman < trendyolAyari.sinirPencereMs,
    );
    if (pencere.length < trendyolAyari.sinirIstek) {
      pencere.push(simdi);
      istekZamanlari.set(anahtar, pencere);
      return;
    }
    istekZamanlari.set(anahtar, pencere);
    await uyu(trendyolAyari.sinirPencereMs - (simdi - (pencere[0] as number)) + 1);
  }
};

// Testler süreç içindeki pencereyi ve kesintiyi sıfırlar.
export const trendyolSureciniSifirla = (): void => {
  istekZamanlari.clear();
  kesintiSonlari.clear();
};

// Trendyol'un 400'deki hata gövdesi: {"errors":[{"key","message","errorCode"}]} (belge). İletiler yazılır, en çok üç.
const hataIletileri = (metin: string): string => {
  try {
    const sonuc = z
      .object({ errors: z.array(z.object({ message: z.string() }).loose()) })
      .loose()
      .safeParse(JSON.parse(metin));
    if (sonuc.success) {
      return sonuc.data.errors
        .slice(0, 3)
        .map((h) => h.message.slice(0, 200))
        .join("; ");
    }
  } catch {
    // Gövde JSON değil.
  }
  return "";
};

const durumunTuru = (durum: number): TrendyolHataTuru =>
  durum === 401 || durum === 403
    ? "yetki"
    : durum === 429
      ? "sinir"
      : durum >= 500
        ? "sunucu"
        : "istek";

type Istek = {
  // Hata iletisinde ve sınır penceresinde kullanılan ucun adı (satıcı numarası taşımaz).
  uc: string;
  yontem: "GET" | "POST" | "PUT" | "DELETE";
  yol: string;
  govde?: unknown;
  // Başarılı yanıtın gövdesi boş olabilir (paket durumu, tedarik edilemedi: belgede yanıt şeması yok, kart 0390).
  bosOlabilir?: boolean;
};

const cagir = async <Sema extends z.ZodType>(
  ortam: TrendyolOrtami,
  bilgiler: TrendyolBilgileri,
  istek: Istek,
  sema: Sema,
): Promise<z.output<Sema>> => {
  const adres = trendyolAdresi(ortam);
  if (Date.now() < (kesintiSonlari.get(adres) ?? 0)) {
    throw new TrendyolHatasi("ulasilamadi", istek.uc, "az önce ulaşılamadı, istek gönderilmedi", {
      gonderilmedi: true,
    });
  }
  await siraBekle(`${adres} ${istek.uc}`);
  // Sırada beklerken kesinti başlamış olabilir.
  if (Date.now() < (kesintiSonlari.get(adres) ?? 0)) {
    throw new TrendyolHatasi("ulasilamadi", istek.uc, "az önce ulaşılamadı, istek gönderilmedi", {
      gonderilmedi: true,
    });
  }
  const govde = istek.govde === undefined ? undefined : JSON.stringify(istek.govde);
  let yanit: DisServisYaniti;
  try {
    yanit = await disServiseIstek(
      `${adres}${istek.yol}`,
      {
        yontem: istek.yontem,
        basliklar: {
          Authorization: yetkiBasligi(bilgiler),
          "User-Agent": kullaniciAjani(bilgiler),
          Accept: "application/json",
          ...(govde === undefined ? {} : { "Content-Type": "application/json" }),
        },
        ...(govde === undefined ? {} : { govde }),
      },
      trendyolAyari.zamanAsimiMs,
    );
  } catch (hata) {
    if (hata instanceof DisServisHatasi) {
      kesintiSonlari.set(adres, Date.now() + trendyolAyari.kesintiBeklemeMs);
    }
    throw new TrendyolHatasi("ulasilamadi", istek.uc, "ulaşılamadı", { cause: hata });
  }
  kesintiSonlari.delete(adres);
  if (yanit.durum < 200 || yanit.durum >= 300) {
    const iletiler = yanit.durum === 400 ? hataIletileri(yanit.metin) : "";
    throw new TrendyolHatasi(
      durumunTuru(yanit.durum),
      istek.uc,
      `${yanit.durum}${iletiler ? ` (${iletiler})` : ""}`,
      { durum: yanit.durum },
    );
  }
  let veri: unknown;
  if (istek.bosOlabilir === true && yanit.metin.trim() === "") return sema.parse(null);
  try {
    veri = JSON.parse(yanit.metin);
  } catch {
    throw new TrendyolHatasi("yanit", istek.uc, `yanıt okunamadı (${yanit.durum})`, {
      durum: yanit.durum,
    });
  }
  const sonuc = sema.safeParse(veri);
  if (!sonuc.success) {
    throw new TrendyolHatasi("yanit", istek.uc, "yanıt beklenen biçimde değil", {
      durum: yanit.durum,
    });
  }
  return sonuc.data;
};

// --- Yanıt biçimleri (belgedeki alanlar; belgede olmayan alanlar yok sayılır) ---

type KategoriDugumu = {
  id: number;
  name: string;
  parentId?: number | null | undefined;
  subCategories: KategoriDugumu[];
};
const kategoriSemasi: z.ZodType<KategoriDugumu> = z.lazy(() =>
  z
    .object({
      id: z.int(),
      name: z.string(),
      parentId: z.int().nullish(),
      subCategories: z.array(kategoriSemasi).default([]),
    })
    .loose(),
);

const kategoriOzellikleriSemasi = z
  .object({
    id: z.int(),
    name: z.string(),
    categoryAttributes: z.array(
      z
        .object({
          attribute: z.object({ id: z.int(), name: z.string() }).loose(),
          required: z.boolean(),
          allowCustom: z.boolean(),
          varianter: z.boolean(),
          slicer: z.boolean().optional(),
          allowMultipleAttributeValues: z.boolean().optional(),
        })
        .loose(),
    ),
  })
  .loose();

// Özelliğin değerleri ayrı uçtan, sayfa sayfa gelir (reference/getcategoryattributevalues; kart 0386'da okundu: özellik
// listesinde değer yoktur). Sayfa numarasının sıfırdan mı başladığı belgede yazılı değil: sıfır varsayılır.
const ozellikDegerleriSemasi = z
  .object({
    totalPages: z.int().min(0),
    content: z.array(
      z.object({ attributeValueId: z.int(), attributeValueName: z.string() }).loose(),
    ),
  })
  .loose();

const markalarSemasi = z
  .object({ brands: z.array(z.object({ id: z.int(), name: z.string() }).loose()) })
  .loose();

const topluIstekNumarasiSemasi = z.object({ batchRequestId: z.string().min(1) }).loose();

const topluIstekSonucuSemasi = z
  .object({
    batchRequestId: z.string(),
    status: z.enum(["COMPLETED", "IN_PROGRESS"]),
    items: z
      .array(
        z
          .object({
            requestItem: z.unknown(),
            status: z.enum(["SUCCESS", "FAILED"]),
            failureReasons: z.array(z.string()).default([]),
          })
          .loose(),
      )
      .default([]),
    itemCount: z.int().optional(),
    failedItemCount: z.int().optional(),
  })
  .loose();

const adresSemasi = z
  .object({
    firstName: z.string().nullish(),
    lastName: z.string().nullish(),
    city: z.string().nullish(),
    district: z.string().nullish(),
    address1: z.string().nullish(),
    fullAddress: z.string().nullish(),
    postalCode: z.string().nullish(),
    countryCode: z.string().nullish(),
  })
  .loose();

const siparisPaketleriSemasi = z
  .object({
    page: z.int(),
    size: z.int(),
    totalPages: z.int(),
    totalElements: z.int(),
    content: z.array(
      z
        .object({
          id: z.int(),
          orderNumber: z.string(),
          status: z.string(),
          totalPrice: z.number().optional(),
          orderDate: z.int().optional(),
          lastModifiedDate: z.int().optional(),
          cargoTrackingNumber: z.union([z.int(), z.string()]).nullish(),
          cargoProviderName: z.string().nullish(),
          cargoTrackingLink: z.string().nullish(),
          currencyCode: z.string().nullish(),
          shipmentAddress: adresSemasi.nullish(),
          lines: z.array(
            z
              .object({
                id: z.int(),
                barcode: z.string(),
                quantity: z.int(),
                price: z.number().optional(),
                amount: z.number().optional(),
                productName: z.string().optional(),
              })
              .loose(),
          ),
        })
        .loose(),
    ),
  })
  .loose();

// İadeler (getClaims, kart 0390): iade, satırları ve satır kalemlerinin durumu. Belgedeki alanlar; kalemin hangi
// sipariş satırına ait olduğu items[].orderLine.id'dir (belgede açık eşleme yok, karar 0235).
const iadelerSemasi = z
  .object({
    totalPages: z.int().min(0),
    content: z.array(
      z
        .object({
          id: z.union([z.string(), z.int()]).transform(String),
          orderNumber: z.string(),
          orderShipmentPackageId: z.union([z.string(), z.int()]).transform(String).nullish(),
          items: z.array(
            z
              .object({
                orderLine: z
                  .object({ id: z.union([z.string(), z.int()]).transform(String) })
                  .loose(),
                claimItems: z.array(
                  z
                    .object({
                      id: z.union([z.string(), z.int()]).transform(String),
                      claimItemStatus: z.object({ name: z.string() }).loose(),
                    })
                    .loose(),
                ),
              })
              .loose(),
          ),
        })
        .loose(),
    ),
  })
  .loose();

// Onaylı ürünler (filterApprovedProducts, kart 0387): içerik ve birimleri (variants). Belgede örnek yok, şemadaki
// alanlar; kullanılmayanlar okunmaz.
const onayliUrunlerSemasi = z
  .object({
    totalPages: z.int().min(0),
    content: z.array(
      z
        .object({
          contentId: z.int(),
          variants: z.array(
            z
              .object({
                barcode: z.string(),
                onSale: z.boolean().optional(),
                archived: z.boolean().optional(),
                productUrl: z.string().nullish(),
              })
              .loose(),
          ),
        })
        .loose(),
    ),
  })
  .loose();

// Onaysız ürünler (filterUnapprovedProducts): barkod kalemdedir; ret yalnız status=rejected sorgusuyla seçilir, nedeni
// rejectReasonDetails'tedir.
const onaysizUrunlerSemasi = z
  .object({
    totalPages: z.int().min(0),
    content: z.array(
      z
        .object({
          barcode: z.string(),
          rejectReasonDetails: z
            .array(
              z
                .object({
                  rejectReason: z.string().nullish(),
                  rejectReasonDetail: z.string().nullish(),
                })
                .loose(),
            )
            .nullish(),
        })
        .loose(),
    ),
  })
  .loose();

export type TrendyolKategorisi = KategoriDugumu;
export type TrendyolKategoriOzellikleri = z.output<typeof kategoriOzellikleriSemasi>;
export type TrendyolOzellikDegerleri = z.output<typeof ozellikDegerleriSemasi>;
export type TrendyolTopluIstekSonucu = z.output<typeof topluIstekSonucuSemasi>;
export type TrendyolSiparisPaketleri = z.output<typeof siparisPaketleriSemasi>;
export type TrendyolIadeleri = z.output<typeof iadelerSemasi>;
export type TrendyolOnayliUrunler = z.output<typeof onayliUrunlerSemasi>;
export type TrendyolOnaysizUrunler = z.output<typeof onaysizUrunlerSemasi>;

// Ürün oluşturmanın kalemi (createProducts v2). Özelliğin biçimi belgede çelişkili (şemada attributeValueIds, kılavuzda
// attributeValueId ve customAttributeValue): kılavuzdaki biçim kullanılır, gerçek hesapla ölçülecek (karar kaydı).
export type TrendyolUrunKalemi = {
  barcode: string;
  title: string;
  productMainId: string;
  brandId: number;
  categoryId: number;
  quantity: number;
  stockCode: string;
  dimensionalWeight: number;
  description: string;
  listPrice: number;
  salePrice: number;
  vatRate: number;
  images: { url: string }[];
  attributes: { attributeId: number; attributeValueId?: number; customAttributeValue?: string }[];
};

// Güncellemenin özelliği (updateUnapprovedProducts, updateContentBulk): şemadaki biçim (attributeValueIds,
// attributeValue). Oluşturmanınki kılavuzun biçimidir; ikisi gerçek hesapla ölçülecek (karar 0232).
export type TrendyolGuncellemeOzelligi = {
  attributeId: number;
  attributeValueIds?: number[];
  attributeValue?: string;
};
// Onaysız ürünün güncellemesi: barkod zorunlu; fiyat ve stok yok (belge).
export type TrendyolOnaysizKalemi = Omit<
  TrendyolUrunKalemi,
  "quantity" | "listPrice" | "salePrice" | "attributes"
> & { attributes: TrendyolGuncellemeOzelligi[] };
// Onaylı ürünün içeriği: contentId zorunlu; özellik değişince bütün özellikler gönderilir (belge).
export type TrendyolIcerikKalemi = {
  contentId: number;
  title: string;
  description: string;
  images: { url: string }[];
  attributes: TrendyolGuncellemeOzelligi[];
};

// Stok ve fiyat kalemi (updatePriceAndInventory): barkod zorunlu, öteki alanlar isteğe bağlı.
export type TrendyolStokFiyatKalemi = {
  barcode: string;
  quantity?: number;
  salePrice?: number;
  listPrice?: number;
};

export const trendyolSinirlari = {
  // Belge: ürün oluşturma, güncelleme ve stok-fiyat isteğinde en çok 1000 kalem; stok en çok 20.000.
  topluKalem: 1000,
  enCokStok: 20_000,
  // Belge: sipariş paketlerinde sayfa en çok 200.
  siparisSayfasi: 200,
  // Belge: iadelerde sayfa en çok 200 (kart 0390).
  iadeSayfasi: 200,
  // Belge: özellik değerlerinde sayfa en çok 1000 (kart 0386).
  degerSayfasi: 1000,
  // Belge: "bir sayfada minimum 1000 marka" (en çok değeri yazılı değil, gerçek hesapla ölçülecek); 1000 istenir.
  markaSayfasi: 1000,
  // Marka listesinin en çok sayfası (sayfa numarası yok sayılıp hep dolu sayfa dönerse döngü bitsin).
  markaEnCokSayfa: 2000,
  // Belge: onaylı ürünlerde sayfa en çok 100, onaysızlarda 1000; sayfa × boyut en çok 10.000.
  onayliSayfa: 100,
  onaysizSayfa: 1000,
} as const;

const enCok = (uc: string, kalemler: readonly unknown[]): void => {
  if (kalemler.length === 0 || kalemler.length > trendyolSinirlari.topluKalem) {
    throw new TrendyolHatasi(
      "istek",
      uc,
      `kalem sayısı 1 ile ${trendyolSinirlari.topluKalem} arasında olmalı`,
    );
  }
};

// --- Uçlar ---

export const trendyolIstemcisi = (ortam: TrendyolOrtami, bilgiler: TrendyolBilgileri) => {
  const satici = encodeURIComponent(bilgiler.saticiNumarasi);
  return {
    kategoriAgaci: () =>
      cagir(
        ortam,
        bilgiler,
        { uc: "kategori-agaci", yontem: "GET", yol: "/product/product-categories" },
        z.array(kategoriSemasi),
      ),
    kategoriOzellikleri: (kategori: number) =>
      cagir(
        ortam,
        bilgiler,
        {
          uc: "kategori-ozellikleri",
          yontem: "GET",
          yol: `/product/categories/${kategori}/attributes`,
        },
        kategoriOzellikleriSemasi,
      ),
    ozellikDegerleri: (kategori: number, ozellik: number, sayfa: number) =>
      cagir(
        ortam,
        bilgiler,
        {
          uc: "ozellik-degerleri",
          yontem: "GET",
          yol: `/product/categories/${kategori}/attributes/${ozellik}/values?page=${sayfa}&size=${trendyolSinirlari.degerSayfasi}`,
        },
        ozellikDegerleriSemasi,
      ),
    markalar: (sayfa: number, boyut: number) =>
      cagir(
        ortam,
        bilgiler,
        { uc: "markalar", yontem: "GET", yol: `/product/brands?page=${sayfa}&size=${boyut}` },
        markalarSemasi,
      ),
    urunleriOlustur: async (kalemler: readonly TrendyolUrunKalemi[]) => {
      enCok("urun-olusturma", kalemler);
      return (
        await cagir(
          ortam,
          bilgiler,
          {
            uc: "urun-olusturma",
            yontem: "POST",
            yol: `/product/sellers/${satici}/v2/products`,
            govde: { items: kalemler },
          },
          topluIstekNumarasiSemasi,
        )
      ).batchRequestId;
    },
    // Onaysız ürünün içeriği (kart 0387).
    onaysizGuncelle: async (kalemler: readonly TrendyolOnaysizKalemi[]) => {
      enCok("onaysiz-guncelleme", kalemler);
      return (
        await cagir(
          ortam,
          bilgiler,
          {
            uc: "onaysiz-guncelleme",
            yontem: "POST",
            yol: `/product/sellers/${satici}/products/unapproved-bulk-update`,
            govde: { items: kalemler },
          },
          topluIstekNumarasiSemasi,
        )
      ).batchRequestId;
    },
    // Onaylı ürünün içeriği (kart 0387).
    icerikGuncelle: async (kalemler: readonly TrendyolIcerikKalemi[]) => {
      enCok("icerik-guncelleme", kalemler);
      return (
        await cagir(
          ortam,
          bilgiler,
          {
            uc: "icerik-guncelleme",
            yontem: "POST",
            yol: `/product/sellers/${satici}/products/content-bulk-update`,
            govde: { items: kalemler },
          },
          topluIstekNumarasiSemasi,
        )
      ).batchRequestId;
    },
    // Satıştan kaldırma ve geri alma (arşiv durumu, kart 0387).
    arsivDurumu: async (kalemler: readonly { barcode: string; archived: boolean }[]) => {
      enCok("arsiv-durumu", kalemler);
      return (
        await cagir(
          ortam,
          bilgiler,
          {
            uc: "arsiv-durumu",
            yontem: "PUT",
            yol: `/product/sellers/${satici}/products/archive-state`,
            govde: { items: kalemler },
          },
          topluIstekNumarasiSemasi,
        )
      ).batchRequestId;
    },
    // Onaylı ürünler: barkoda göre ya da son değişikliği bir andan sonra olanlar, sayfa sayfa.
    onayliUrunler: (secenekler: { sayfa: number; barkod?: string; baslangic?: Date }) => {
      const sorgu = new URLSearchParams({
        page: String(secenekler.sayfa),
        size: String(trendyolSinirlari.onayliSayfa),
        ...(secenekler.barkod === undefined ? {} : { barcode: secenekler.barkod }),
        ...(secenekler.baslangic === undefined
          ? {}
          : {
              startDate: String(secenekler.baslangic.getTime()),
              dateQueryType: "VARIANT_MODIFIED_DATE",
            }),
      });
      return cagir(
        ortam,
        bilgiler,
        {
          uc: "onayli-urunler",
          yontem: "GET",
          yol: `/product/sellers/${satici}/products/approved?${sorgu}`,
        },
        onayliUrunlerSemasi,
      );
    },
    // Reddedilen (ya da onay bekleyen) onaysız ürünler, sayfa sayfa.
    onaysizUrunler: (secenekler: {
      sayfa: number;
      durum: "rejected" | "pendingApproval";
      barkod?: string;
      baslangic?: Date;
    }) => {
      const sorgu = new URLSearchParams({
        page: String(secenekler.sayfa),
        size: String(trendyolSinirlari.onaysizSayfa),
        status: secenekler.durum,
        ...(secenekler.barkod === undefined ? {} : { barcode: secenekler.barkod }),
        ...(secenekler.baslangic === undefined
          ? {}
          : {
              startDate: String(secenekler.baslangic.getTime()),
              dateQueryType: "LAST_MODIFIED_DATE",
            }),
      });
      return cagir(
        ortam,
        bilgiler,
        {
          uc: "onaysiz-urunler",
          yontem: "GET",
          yol: `/product/sellers/${satici}/products/unapproved?${sorgu}`,
        },
        onaysizUrunlerSemasi,
      );
    },
    topluIstekSonucu: (numara: string) =>
      cagir(
        ortam,
        bilgiler,
        {
          uc: "toplu-istek-sonucu",
          yontem: "GET",
          yol: `/product/sellers/${satici}/products/batch-requests/${encodeURIComponent(numara)}`,
        },
        topluIstekSonucuSemasi,
      ),
    stokVeFiyat: async (kalemler: readonly TrendyolStokFiyatKalemi[]) => {
      enCok("stok-fiyat", kalemler);
      if (
        kalemler.some((k) => k.quantity !== undefined && k.quantity > trendyolSinirlari.enCokStok)
      ) {
        throw new TrendyolHatasi(
          "istek",
          "stok-fiyat",
          `stok en çok ${trendyolSinirlari.enCokStok}`,
        );
      }
      return (
        await cagir(
          ortam,
          bilgiler,
          {
            uc: "stok-fiyat",
            yontem: "POST",
            yol: `/inventory/sellers/${satici}/products/price-and-inventory`,
            govde: { items: kalemler },
          },
          topluIstekNumarasiSemasi,
        )
      ).batchRequestId;
    },
    // Tarihler an olarak verilir, Trendyol'a Unix milisaniye gider (belge).
    siparisPaketleri: (secenekler: {
      baslangic: Date;
      bitis: Date;
      sayfa?: number;
      boyut?: number;
      durum?: string;
    }) => {
      const sorgu = new URLSearchParams({
        startDate: String(secenekler.baslangic.getTime()),
        endDate: String(secenekler.bitis.getTime()),
        page: String(secenekler.sayfa ?? 0),
        size: String(
          Math.min(
            secenekler.boyut ?? trendyolSinirlari.siparisSayfasi,
            trendyolSinirlari.siparisSayfasi,
          ),
        ),
        orderByField: "PackageLastModifiedDate",
        orderByDirection: "ASC",
        ...(secenekler.durum === undefined ? {} : { status: secenekler.durum }),
      });
      return cagir(
        ortam,
        bilgiler,
        { uc: "siparis-paketleri", yontem: "GET", yol: `/order/sellers/${satici}/orders?${sorgu}` },
        siparisPaketleriSemasi,
      );
    },
    // Paket durumu (updatePackageStatus, kart 0390): Picking ya da Invoiced; fatura numarası yalnız Invoiced'da
    // (belge). Yanıtın gövdesi yazılı değil.
    paketDurumu: async (girdi: {
      paket: string;
      durum: "Picking" | "Invoiced";
      faturaNumarasi?: string;
    }) => {
      await cagir(
        ortam,
        bilgiler,
        {
          uc: "paket-durumu",
          yontem: "PUT",
          yol: `/order/sellers/${satici}/shipment-packages/${encodeURIComponent(girdi.paket)}`,
          govde: {
            status: girdi.durum,
            ...(girdi.faturaNumarasi === undefined
              ? {}
              : { params: { invoiceNumber: girdi.faturaNumarasi } }),
          },
          bosOlabilir: true,
        },
        z.unknown(),
      );
    },
    // Tedarik edilemedi (cancelOrderPackageItem, kart 0390): satır ve adet, neden kodu (belgede yalnız sayılar).
    tedarikEdilemedi: async (girdi: {
      paket: string;
      satirlar: { lineId: number; quantity: number }[];
      neden: number;
    }) => {
      await cagir(
        ortam,
        bilgiler,
        {
          uc: "tedarik-edilemedi",
          yontem: "PUT",
          yol: `/order/sellers/${satici}/shipment-packages/${encodeURIComponent(girdi.paket)}/items/unsupplied`,
          govde: { lines: girdi.satirlar, reasonId: girdi.neden },
          bosOlabilir: true,
        },
        z.unknown(),
      );
    },
    // Fatura bağlantısı (sendInvoiceLink, kart 0390): bağlantı 10 yıl açık kalmalı; 409 paketin faturası zaten var
    // ya da bağlantı başka pakette (belge). Fatura numarası belgedeki biçimdeyse gider.
    faturaBaglantisi: async (girdi: {
      paket: string;
      baglanti: string;
      faturaNumarasi?: string;
      faturaAni?: Date;
    }) => {
      await cagir(
        ortam,
        bilgiler,
        {
          uc: "fatura-baglantisi",
          yontem: "POST",
          yol: `/sellers/${satici}/seller-invoice-links`,
          govde: {
            invoiceLink: girdi.baglanti,
            shipmentPackageId: Number(girdi.paket),
            ...(girdi.faturaNumarasi === undefined ? {} : { invoiceNumber: girdi.faturaNumarasi }),
            ...(girdi.faturaAni === undefined
              ? {}
              : { invoiceDateTime: girdi.faturaAni.getTime() }),
          },
          bosOlabilir: true,
        },
        z.unknown(),
      );
    },
    // İadeler (getClaims, kart 0390): tarih aralığı (Unix milisaniye; hangi ana göre süzdüğü yazılı değil), sayfa.
    iadeler: (secenekler: { baslangic: Date; bitis: Date; sayfa?: number }) => {
      const sorgu = new URLSearchParams({
        startDate: String(secenekler.baslangic.getTime()),
        endDate: String(secenekler.bitis.getTime()),
        page: String(secenekler.sayfa ?? 0),
        size: String(trendyolSinirlari.iadeSayfasi),
      });
      return cagir(
        ortam,
        bilgiler,
        { uc: "iadeler", yontem: "GET", yol: `/order/sellers/${satici}/claims?${sorgu}` },
        iadelerSemasi,
      );
    },
  };
};

// Trendyol'un fatura numarası biçimi (sendInvoiceLink, belge): 3 harf ya da rakam, 2020–2099 yılı, 9 rakam.
export const trendyolFaturaNumarasiMi = (numara: string): boolean =>
  /^[A-Za-z0-9]{3}(20[2-9][0-9])\d{9}$/.test(numara);
export type TrendyolIstemcisi = ReturnType<typeof trendyolIstemcisi>;
