// Sahte Trendyol (kart 0385, karar 0228): Trendyol'un belgelenen uçlarını yerelde taklit eden HTTP sunucusu. Testler
// süreç içinde açar; gerçek Trendyol'a istek gitmez. Adresi /integration ile biter (gerçek adres gibi).
//
// Belgeden (developers.trendyol.com) taklit edilenler:
// - Kimlik: HTTP Basic (API anahtarı ve gizli anahtar) ve "<Satıcı ID> - <ad>" biçiminde User-Agent. User-Agent yoksa
//   403, Basic yanlışsa 401 ve ClientApiAuthenticationException. Yoldaki satıcı numarası hesabınki değilse de 401
//   (belgede yazılı değil, sahte Trendyol'un varsayımı).
// - İstek sınırı: uç başına 10 saniyede 50 istek, fazlası 429 ve "too.many.requests".
// - Kategori ağacı, kategori özellikleri, özellik değerleri (ayrı uç, sayfalı; kart 0386), markalar: belgedeki biçimlerle.
//   Veri testlerce değiştirilebilir (`veri`).
// - Ürün oluşturma: en çok 1000 kalem; toplu istek numarası verir. Sonucu ilk soruluşta IN_PROGRESS, sonra COMPLETED;
//   `reddedilecek` barkodlar FAILED ve nedeniyle.
// - Stok ve fiyat: en çok 1000 kalem, stok en çok 20.000; aynı gövde 15 dakika içinde ikinci kez 400 alır (belge
//   kuralı; 400'ün gövdesi sahte Trendyol'un varsayımı). Son değerler `stoklar`'da. `stokReddedilecek` barkodların
//   kalemi sonuçta FAILED ve nedeniyle döner, değeri yazılmaz (kart 0388).
// - Ürünler (kart 0387): oluşturulan ürün onay bekler; test `onayla` ya da `reddet` ile sonucu verir. Aynı barkod
//   ikinci kez oluşturulamaz (FAILED). Onaysız ürün güncellemesi, onaylı ürünün içeriği (contentId), arşiv durumu,
//   onaylı ürünler (içerik ve birimleri, sayfa 100) ve reddedilen ya da onay bekleyen onaysız ürünler (sayfa 1000,
//   startDate son değişikliğe göre). Ürünlerin son hâli `urunler`'de.
// - Sipariş paketleri: testlerin eklediği paketler, tarih aralığı (Unix milisaniye) ve sayfayla.
// - 400'ün gövdesi {"errors":[{"key","message","errorCode"}]} (belge).
// Arızalar: yavaş yanıt, bağlantıyı kesme (ulaşılamaz), 500, bozuk JSON, şemaya uymayan yanıt.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

export type SahteTrendyolIstegi = {
  yontem: string;
  yol: string;
  basliklar: Record<string, string | string[] | undefined>;
  govde: unknown;
};

export type SahtePaket = {
  id: number;
  orderNumber: string;
  status: string;
  orderDate: number;
  totalPrice: number;
  lines: { id: number; barcode: string; quantity: number; price: number }[];
  // Kart 0389: paketin son değişme anı (tarih aralığı buna göre süzülür, yoksa sipariş anına), teslimat adresi ve para
  // birimi.
  lastModifiedDate?: number;
  shipmentAddress?: Record<string, string>;
  currencyCode?: string;
  // Kart 0390: kargo bilgisi (Trendyol'un anlaşmalı kargosu).
  cargoProviderName?: string;
  cargoTrackingNumber?: number | string;
  cargoTrackingLink?: string;
};

// Kart 0390: Trendyol'daki iade (getClaims biçiminde); tarih aralığı claimDate'e göre süzülür.
export type SahteIade = {
  id: string;
  orderNumber: string;
  orderShipmentPackageId: number;
  claimDate: number;
  items: {
    orderLine: { id: number };
    claimItems: { id: string; claimItemStatus: { name: string } }[];
  }[];
};

export type SahteUrun = {
  barkod: string;
  anaKod: string;
  durum: "onay" | "onaylandi" | "reddedildi";
  nedenler: { rejectReason: string; rejectReasonDetail: string }[];
  icerik: number | null;
  arsivde: boolean;
  degisme: number;
  // Son oluşturma ya da güncellemenin kalemi.
  kalem: Record<string, unknown>;
};

export type SahteTrendyol = {
  adres: string;
  // Aldığı bütün istekler, sırasıyla (kimlik denetiminden önce).
  istekler: SahteTrendyolIstegi[];
  ariza: {
    gecikmeMs: number;
    ulasilamaz: boolean;
    sunucuHatasi: boolean;
    bozukJson: boolean;
    semaDisi: boolean;
    // Ürün yazan isteklere (POST, PUT) 400; toplu isteğin sonucu hiç tamamlanmasın (kart 0387).
    istekReddi: boolean;
    // Stok ve fiyat isteğine her zaman 400 (kalıcı ret, kart 0388).
    stokReddi: boolean;
    tamamlanmasin: boolean;
  };
  reddedilecek: Map<string, string>;
  stokReddedilecek: Map<string, string>;
  stoklar: Map<string, { quantity?: number; salePrice?: number; listPrice?: number }>;
  paketler: SahtePaket[];
  urunler: Map<string, SahteUrun>;
  // Kart 0390: iadeler, paketlere gelen bildirimler (durum, tedarik edilemedi), fatura bağlantıları (paket başına;
  // ikinci bağlantı 409) ve paket başına 400 ile reddedilecek bildirim türü.
  iadeler: SahteIade[];
  paketBildirimleri: { paket: string; tur: "durum" | "tedarik"; govde: unknown }[];
  faturaBaglantilari: Map<string, { invoiceLink: string; invoiceNumber?: string }>;
  bildirimReddi: Map<string, string>;
  // "<paket>:<durum>" (ya da "<paket>:tedarik"): o isteğin bağlantısı kesilir (Trendyol'a ulaşılamaz).
  kesilecek: Set<string>;
  // Onaylar: birimler aynı ana kodla aynı içeriği alır.
  onayla: (barkod: string) => void;
  reddet: (barkod: string, neden: string, ayrinti?: string) => void;
  // Trendyol'un verisi; testler değiştirebilir (sifirla başlangıca döndürür).
  veri: {
    kategoriAgaci: SahteKategori[];
    ozellikler: Map<number, SahteOzellik[]>;
    degerler: Map<string, { id: number; name: string }[]>;
    markalar: { id: number; name: string }[];
  };
  sifirla: () => void;
  kapat: () => Promise<void>;
};

const govdeOku = (istek: IncomingMessage): Promise<string> =>
  new Promise((coz, reddet) => {
    let govde = "";
    istek.setEncoding("utf8");
    istek.on("data", (parca: string) => {
      govde += parca;
    });
    istek.on("end", () => coz(govde));
    istek.on("error", reddet);
  });

const yaz = (yanit: ServerResponse, durum: number, govde: unknown): void => {
  yanit.writeHead(durum, { "Content-Type": "application/json" });
  yanit.end(typeof govde === "string" ? govde : JSON.stringify(govde));
};

const hata400 = (yanit: ServerResponse, mesaj: string) =>
  yaz(yanit, 400, { errors: [{ key: "sahte", message: mesaj, errorCode: "sahte" }] });

// Kategori ağacı, özellikler, değerler ve markalar testlerin değiştirebileceği veridir (Trendyol'da kalkan kategori, kart
// 0386). Başlangıç: belgedeki örnek ağaç (getCategoryTree) ve birkaç alt kategori.
export type SahteKategori = {
  id: number;
  name: string;
  parentId: number | null;
  subCategories: SahteKategori[];
};
export type SahteOzellik = {
  allowCustom: boolean;
  attribute: { id: number; name: string };
  required: boolean;
  varianter: boolean;
  slicer: boolean;
  allowMultipleAttributeValues: boolean;
};

const baslangicAgaci = (): SahteKategori[] => [
  {
    id: 1162,
    name: "Atkı & Bere & Eldiven",
    parentId: 368,
    subCategories: [
      { id: 382, name: "Atkı", parentId: 1162, subCategories: [] },
      { id: 384, name: "Bere", parentId: 1162, subCategories: [] },
    ],
  },
  {
    id: 411,
    name: "Giyim",
    parentId: null,
    subCategories: [
      {
        id: 412,
        name: "Üst Giyim",
        parentId: 411,
        subCategories: [
          { id: 600, name: "Tişört", parentId: 412, subCategories: [] },
          { id: 601, name: "Gömlek", parentId: 412, subCategories: [] },
        ],
      },
    ],
  },
];

// Belge (getCategoryAttributes): özellik listesinde değer yoktur; değerler ayrı uçtandır.
const baslangicOzellikleri = (): Map<number, SahteOzellik[]> => {
  const giyim: SahteOzellik[] = [
    {
      allowCustom: false,
      attribute: { id: 47, name: "Renk" },
      required: true,
      varianter: true,
      slicer: true,
      allowMultipleAttributeValues: false,
    },
    {
      allowCustom: false,
      attribute: { id: 338, name: "Beden" },
      required: true,
      varianter: true,
      slicer: false,
      allowMultipleAttributeValues: false,
    },
    {
      allowCustom: true,
      attribute: { id: 14, name: "Materyal" },
      required: true,
      varianter: false,
      slicer: false,
      allowMultipleAttributeValues: false,
    },
    {
      allowCustom: false,
      attribute: { id: 22, name: "Kalıp" },
      required: true,
      varianter: false,
      slicer: false,
      allowMultipleAttributeValues: false,
    },
    {
      allowCustom: false,
      attribute: { id: 31, name: "Yaka Tipi" },
      required: false,
      varianter: false,
      slicer: false,
      allowMultipleAttributeValues: false,
    },
  ];
  return new Map([
    [600, giyim],
    [601, giyim],
    [
      382,
      [
        {
          allowCustom: false,
          attribute: { id: 47, name: "Renk" },
          required: false,
          varianter: true,
          slicer: true,
          allowMultipleAttributeValues: false,
        },
      ],
    ],
  ]);
};

const baslangicDegerleri = (): Map<string, { id: number; name: string }[]> => {
  const renkler = [
    { id: 1001, name: "Siyah" },
    { id: 1002, name: "Lacivert" },
    { id: 1003, name: "Gri" },
    { id: 1004, name: "Beyaz" },
  ];
  const bedenler = ["XS", "S", "M", "L", "XL"].map((name, sira) => ({ id: 2001 + sira, name }));
  const materyal = [
    { id: 3001, name: "%100 Pamuk" },
    { id: 3002, name: "Polyester" },
  ];
  const kalip = [
    { id: 4001, name: "Regular" },
    { id: 4002, name: "Oversize" },
  ];
  const yaka = [
    { id: 5001, name: "Bisiklet Yaka" },
    { id: 5002, name: "V Yaka" },
  ];
  const degerler = new Map<string, { id: number; name: string }[]>();
  for (const k of [600, 601]) {
    degerler.set(`${k}:47`, renkler);
    degerler.set(`${k}:338`, bedenler);
    degerler.set(`${k}:14`, materyal);
    degerler.set(`${k}:22`, kalip);
    degerler.set(`${k}:31`, yaka);
  }
  degerler.set("382:47", renkler);
  return degerler;
};

const baslangicMarkalari = () => [
  { id: 10, name: "Deneme Ses" },
  { id: 19, name: "Deneme Marka" },
  { id: 20, name: "Üçüncü Marka" },
];

export const sahteTrendyolAc = async (hesap: {
  saticiNumarasi: string;
  anahtar: string;
  gizli: string;
}): Promise<SahteTrendyol> => {
  const istekler: SahteTrendyolIstegi[] = [];
  const ariza = {
    gecikmeMs: 0,
    ulasilamaz: false,
    sunucuHatasi: false,
    bozukJson: false,
    semaDisi: false,
    istekReddi: false,
    stokReddi: false,
    tamamlanmasin: false,
  };
  const reddedilecek = new Map<string, string>();
  const stokReddedilecek = new Map<string, string>();
  const stoklar = new Map<string, { quantity?: number; salePrice?: number; listPrice?: number }>();
  const paketler: SahtePaket[] = [];
  const urunler = new Map<string, SahteUrun>();
  const iadeler: SahteIade[] = [];
  const paketBildirimleri: SahteTrendyol["paketBildirimleri"] = [];
  const faturaBaglantilari: SahteTrendyol["faturaBaglantilari"] = new Map();
  const bildirimReddi = new Map<string, string>();
  const kesilecek = new Set<string>();
  let sonIcerik = 900_000;
  const icerikler = new Map<string, number>();
  const veri = {
    kategoriAgaci: baslangicAgaci(),
    ozellikler: baslangicOzellikleri(),
    degerler: baslangicDegerleri(),
    markalar: baslangicMarkalari(),
  };
  const topluIstekler = new Map<
    string,
    { soruldu: number; items: { requestItem: unknown; status: string; failureReasons: string[] }[] }
  >();
  const stokGovdeleri = new Map<string, number>();
  const sinirPencereleri = new Map<string, number[]>();
  const beklenenYetki = `Basic ${Buffer.from(`${hesap.anahtar}:${hesap.gizli}`).toString("base64")}`;

  const sunucu = createServer(async (istek, yanit) => {
    const adres = new URL(istek.url ?? "/", "http://sahte");
    const metin = await govdeOku(istek);
    let govde: unknown = null;
    try {
      govde = metin === "" ? null : JSON.parse(metin);
    } catch {
      govde = metin;
    }
    istekler.push({
      yontem: istek.method ?? "",
      yol: `${adres.pathname}${adres.search}`,
      basliklar: istek.headers,
      govde,
    });
    if (ariza.ulasilamaz) {
      istek.socket.destroy();
      return;
    }
    if (ariza.gecikmeMs > 0) await new Promise((coz) => setTimeout(coz, ariza.gecikmeMs));
    if (yanit.destroyed) return;

    const yol = adres.pathname.replace(/^\/integration/, "");
    const ajan = istek.headers["user-agent"];
    if (typeof ajan !== "string" || !ajan.startsWith(`${hesap.saticiNumarasi} - `)) {
      yaz(yanit, 403, { message: "User-Agent zorunlu" });
      return;
    }
    const saticiYolu = /^\/(?:(?:product|inventory|order)\/)?sellers\/([^/]+)\//.exec(yol);
    if (
      istek.headers.authorization !== beklenenYetki ||
      (saticiYolu !== null && decodeURIComponent(saticiYolu[1] as string) !== hesap.saticiNumarasi)
    ) {
      yaz(yanit, 401, { exception: "ClientApiAuthenticationException" });
      return;
    }
    // Uç başına sınır: yoldaki sayılar ve satıcı numarası tek uç sayılır.
    const uc = `${istek.method} ${yol.replace(/\/[0-9a-f-]{6,}|\/\d+/g, "/:")}`;
    const simdi = Date.now();
    const pencere = (sinirPencereleri.get(uc) ?? []).filter((z) => simdi - z < 10_000);
    pencere.push(simdi);
    sinirPencereleri.set(uc, pencere);
    if (pencere.length > 50) {
      yaz(yanit, 429, "too.many.requests");
      return;
    }
    if (ariza.sunucuHatasi) {
      yaz(yanit, 500, { message: "sahte sunucu hatası" });
      return;
    }
    if (ariza.bozukJson) {
      yaz(yanit, 200, "{bozuk");
      return;
    }
    if (ariza.semaDisi) {
      yaz(yanit, 200, { beklenmeyen: true });
      return;
    }
    if (ariza.stokReddi && yol.includes("/price-and-inventory")) {
      hata400(yanit, "Stok isteği geçersiz.");
      return;
    }
    if (
      ariza.istekReddi &&
      (istek.method === "POST" || istek.method === "PUT") &&
      yol.startsWith("/product/")
    ) {
      hata400(yanit, "Ürün bilgileri geçersiz.");
      return;
    }

    if (istek.method === "GET" && yol === "/product/product-categories") {
      yaz(yanit, 200, veri.kategoriAgaci);
      return;
    }
    const ozellik = /^\/product\/categories\/(\d+)\/attributes$/.exec(yol);
    if (istek.method === "GET" && ozellik !== null) {
      const kategori = Number(ozellik[1]);
      const ozellikler = veri.ozellikler.get(kategori);
      if (ozellikler === undefined) {
        hata400(yanit, "kategori bulunamadı");
        return;
      }
      yaz(yanit, 200, {
        id: kategori,
        name: String(kategori),
        displayName: String(kategori),
        categoryAttributes: ozellikler.map((o) => ({ ...o, categoryId: kategori })),
      });
      return;
    }
    const degerYolu = /^\/product\/categories\/(\d+)\/attributes\/(\d+)\/values$/.exec(yol);
    if (istek.method === "GET" && degerYolu !== null) {
      const degerler = veri.degerler.get(`${degerYolu[1]}:${degerYolu[2]}`) ?? [];
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Math.min(Number(adres.searchParams.get("size") ?? 1000), 1000);
      yaz(yanit, 200, {
        totalElements: degerler.length,
        totalPages: Math.ceil(degerler.length / boyut),
        page: sayfa,
        size: boyut,
        content: degerler
          .slice(sayfa * boyut, (sayfa + 1) * boyut)
          .map((d) => ({ attributeValueId: d.id, attributeValueName: d.name })),
      });
      return;
    }
    if (istek.method === "GET" && yol === "/product/brands") {
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Number(adres.searchParams.get("size") ?? 1000);
      yaz(yanit, 200, { brands: veri.markalar.slice(sayfa * boyut, (sayfa + 1) * boyut) });
      return;
    }
    if (istek.method === "POST" && /^\/product\/sellers\/[^/]+\/v2\/products$/.test(yol)) {
      const kalemler = (govde as { items?: unknown[] } | null)?.items;
      if (!Array.isArray(kalemler) || kalemler.length === 0 || kalemler.length > 1000) {
        hata400(yanit, "items 1 ile 1000 arasında olmalı");
        return;
      }
      const numara = `${randomUUID()}-${Date.now()}`;
      topluIstekler.set(numara, {
        soruldu: 0,
        items: kalemler.map((kalem) => {
          const k = kalem as Record<string, unknown>;
          const barkod = typeof k["barcode"] === "string" ? k["barcode"] : "";
          const neden =
            reddedilecek.get(barkod) ??
            (urunler.has(barkod) ? "Bu barkod ile kayıtlı ürün var." : undefined);
          if (neden === undefined) {
            urunler.set(barkod, {
              barkod,
              anaKod: String(k["productMainId"] ?? ""),
              durum: "onay",
              nedenler: [],
              icerik: null,
              arsivde: false,
              degisme: Date.now(),
              kalem: k,
            });
          }
          return {
            requestItem: kalem,
            status: neden === undefined ? "SUCCESS" : "FAILED",
            failureReasons: neden === undefined ? [] : [neden],
          };
        }),
      });
      yaz(yanit, 200, { batchRequestId: numara });
      return;
    }
    // Ürün güncellemeleri ve arşiv (kart 0387): kalem kalem sonuç; kalemin hatası FAILED ve nedeniyle.
    const urunIstegi = (
      kalemler: unknown,
      isle: (kalem: Record<string, unknown>) => string | undefined,
    ) => {
      if (!Array.isArray(kalemler) || kalemler.length === 0 || kalemler.length > 1000) {
        hata400(yanit, "items 1 ile 1000 arasında olmalı");
        return;
      }
      const numara = `${randomUUID()}-${Date.now()}`;
      topluIstekler.set(numara, {
        soruldu: 0,
        items: kalemler.map((kalem) => {
          const k = kalem as Record<string, unknown>;
          const neden =
            reddedilecek.get(typeof k["barcode"] === "string" ? k["barcode"] : "") ?? isle(k);
          return {
            requestItem: kalem,
            status: neden === undefined ? "SUCCESS" : "FAILED",
            failureReasons: neden === undefined ? [] : [neden],
          };
        }),
      });
      yaz(yanit, 200, { batchRequestId: numara });
    };
    if (
      istek.method === "POST" &&
      /^\/product\/sellers\/[^/]+\/products\/unapproved-bulk-update$/.test(yol)
    ) {
      urunIstegi((govde as { items?: unknown } | null)?.items, (k) => {
        const urun = urunler.get(String(k["barcode"] ?? ""));
        if (urun === undefined) return "Ürün bulunamadı.";
        if (urun.durum === "onaylandi") return "Onaylı ürün bu uçla güncellenemez.";
        Object.assign(urun, {
          durum: "onay",
          nedenler: [],
          degisme: Date.now(),
          kalem: { ...urun.kalem, ...k },
        });
        return undefined;
      });
      return;
    }
    if (
      istek.method === "POST" &&
      /^\/product\/sellers\/[^/]+\/products\/content-bulk-update$/.test(yol)
    ) {
      urunIstegi((govde as { items?: unknown } | null)?.items, (k) => {
        const birimler = [...urunler.values()].filter((u) => u.icerik === k["contentId"]);
        if (birimler.length === 0) return "İçerik bulunamadı.";
        for (const u of birimler)
          Object.assign(u, { degisme: Date.now(), kalem: { ...u.kalem, ...k } });
        return undefined;
      });
      return;
    }
    if (
      istek.method === "PUT" &&
      /^\/product\/sellers\/[^/]+\/products\/archive-state$/.test(yol)
    ) {
      urunIstegi((govde as { items?: unknown } | null)?.items, (k) => {
        const urun = urunler.get(String(k["barcode"] ?? ""));
        if (urun === undefined) return "Ürün bulunamadı.";
        Object.assign(urun, { arsivde: k["archived"] === true, degisme: Date.now() });
        return undefined;
      });
      return;
    }
    if (istek.method === "GET" && /^\/product\/sellers\/[^/]+\/products\/approved$/.test(yol)) {
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Math.min(Number(adres.searchParams.get("size") ?? 100), 100);
      const barkod = adres.searchParams.get("barcode");
      const bas = Number(adres.searchParams.get("startDate") ?? 0);
      const uyan = [...urunler.values()].filter(
        (u) =>
          u.durum === "onaylandi" && (barkod === null || u.barkod === barkod) && u.degisme >= bas,
      );
      const gruplar = new Map<number, SahteUrun[]>();
      for (const u of uyan) gruplar.set(u.icerik ?? 0, [...(gruplar.get(u.icerik ?? 0) ?? []), u]);
      const icerik = [...gruplar].map(([contentId, birimler]) => ({
        contentId,
        productMainId: birimler[0]?.anaKod,
        variants: birimler.map((u) => ({
          barcode: u.barkod,
          onSale: !u.arsivde,
          archived: u.arsivde,
          productUrl: `https://www.trendyol.com/sahte/p-${contentId}`,
        })),
      }));
      yaz(yanit, 200, {
        page: sayfa,
        size: boyut,
        totalPages: Math.ceil(icerik.length / boyut),
        totalElements: icerik.length,
        content: icerik.slice(sayfa * boyut, (sayfa + 1) * boyut),
      });
      return;
    }
    if (istek.method === "GET" && /^\/product\/sellers\/[^/]+\/products\/unapproved$/.test(yol)) {
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Math.min(Number(adres.searchParams.get("size") ?? 1000), 1000);
      const durum = adres.searchParams.get("status");
      const barkod = adres.searchParams.get("barcode");
      const bas = Number(adres.searchParams.get("startDate") ?? 0);
      const uyan = [...urunler.values()].filter(
        (u) =>
          u.durum !== "onaylandi" &&
          (barkod === null || u.barkod === barkod) &&
          (durum === null || (durum === "rejected") === (u.durum === "reddedildi")) &&
          u.degisme >= bas,
      );
      yaz(yanit, 200, {
        page: sayfa,
        size: boyut,
        totalPages: Math.ceil(uyan.length / boyut),
        totalElements: uyan.length,
        content: uyan.slice(sayfa * boyut, (sayfa + 1) * boyut).map((u) => ({
          barcode: u.barkod,
          productMainId: u.anaKod,
          rejectReasonDetails: u.nedenler,
        })),
      });
      return;
    }
    const toplu = /^\/product\/sellers\/[^/]+\/products\/batch-requests\/([^/]+)$/.exec(yol);
    if (istek.method === "GET" && toplu !== null) {
      const kayit = topluIstekler.get(decodeURIComponent(toplu[1] as string));
      if (kayit === undefined) {
        yaz(yanit, 404, { message: "bulunamadı" });
        return;
      }
      kayit.soruldu += 1;
      const tamam = kayit.soruldu > 1 && !ariza.tamamlanmasin;
      yaz(yanit, 200, {
        batchRequestId: toplu[1],
        status: tamam ? "COMPLETED" : "IN_PROGRESS",
        items: tamam ? kayit.items : [],
        itemCount: kayit.items.length,
        failedItemCount: kayit.items.filter((i) => i.status === "FAILED").length,
      });
      return;
    }
    if (
      istek.method === "POST" &&
      /^\/inventory\/sellers\/[^/]+\/products\/price-and-inventory$/.test(yol)
    ) {
      const kalemler = (
        govde as {
          items?: { barcode: string; quantity?: number; salePrice?: number; listPrice?: number }[];
        } | null
      )?.items;
      if (!Array.isArray(kalemler) || kalemler.length === 0 || kalemler.length > 1000) {
        hata400(yanit, "items 1 ile 1000 arasında olmalı");
        return;
      }
      if (kalemler.some((k) => (k.quantity ?? 0) > 20_000)) {
        hata400(yanit, "stok en çok 20000");
        return;
      }
      const onceki = stokGovdeleri.get(metin);
      if (onceki !== undefined && simdi - onceki < 15 * 60_000) {
        hata400(yanit, "Aynı isteği 15 dakika boyunca tekrarlı olarak atamazsınız");
        return;
      }
      stokGovdeleri.set(metin, simdi);
      for (const k of kalemler) {
        if (stokReddedilecek.has(k.barcode)) continue;
        const { barcode, ...degerler } = k;
        stoklar.set(barcode, { ...stoklar.get(barcode), ...degerler });
      }
      const numara = `${randomUUID()}-${Date.now()}`;
      topluIstekler.set(numara, {
        soruldu: 0,
        items: kalemler.map((k) => {
          const neden = stokReddedilecek.get(k.barcode);
          return neden === undefined
            ? { requestItem: k, status: "SUCCESS", failureReasons: [] }
            : { requestItem: k, status: "FAILED", failureReasons: [neden] };
        }),
      });
      yaz(yanit, 200, { batchRequestId: numara });
      return;
    }
    if (istek.method === "GET" && /^\/order\/sellers\/[^/]+\/orders$/.test(yol)) {
      const bas = Number(adres.searchParams.get("startDate") ?? 0);
      const bit = Number(adres.searchParams.get("endDate") ?? Number.MAX_SAFE_INTEGER);
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Math.min(Number(adres.searchParams.get("size") ?? 200), 200);
      const uyan = paketler
        .filter((p) => {
          const an = p.lastModifiedDate ?? p.orderDate;
          return an >= bas && an <= bit;
        })
        .sort((x, y) => (x.lastModifiedDate ?? x.orderDate) - (y.lastModifiedDate ?? y.orderDate));
      yaz(yanit, 200, {
        page: sayfa,
        size: boyut,
        totalPages: Math.ceil(uyan.length / boyut),
        totalElements: uyan.length,
        content: uyan.slice(sayfa * boyut, (sayfa + 1) * boyut),
      });
      return;
    }
    // Kart 0390: paket durumu ve tedarik edilemedi.
    const paketYolu =
      /^\/order\/sellers\/[^/]+\/shipment-packages\/([^/]+)(\/items\/unsupplied)?$/.exec(yol);
    if (istek.method === "PUT" && paketYolu !== null) {
      const paket = decodeURIComponent(paketYolu[1] as string);
      const tur = paketYolu[2] === undefined ? "durum" : "tedarik";
      const istenen =
        tur === "durum" ? String((govde as Record<string, unknown> | null)?.["status"]) : "tedarik";
      if (kesilecek.has(`${paket}:${istenen}`)) {
        istek.socket.destroy();
        return;
      }
      const red = bildirimReddi.get(`${paket}:${tur}`);
      if (red !== undefined) {
        hata400(yanit, red);
        return;
      }
      if (!paketler.some((p) => String(p.id) === paket)) {
        hata400(yanit, "paket bulunamadı");
        return;
      }
      const g = govde as Record<string, unknown> | null;
      if (tur === "durum" && !["Picking", "Invoiced"].includes(String(g?.["status"]))) {
        hata400(yanit, "status geçersiz");
        return;
      }
      if (tur === "tedarik" && !Array.isArray(g?.["lines"])) {
        hata400(yanit, "lines zorunlu");
        return;
      }
      paketBildirimleri.push({ paket, tur, govde });
      yanit.writeHead(200);
      yanit.end();
      return;
    }
    // Kart 0390: fatura bağlantısı; paketin ikinci bağlantısı 409.
    if (istek.method === "POST" && /^\/sellers\/[^/]+\/seller-invoice-links$/.test(yol)) {
      const g = govde as {
        invoiceLink?: unknown;
        shipmentPackageId?: unknown;
        invoiceNumber?: unknown;
      };
      const paket = String(g?.shipmentPackageId);
      const red = bildirimReddi.get(`${paket}:fatura`);
      if (red !== undefined) {
        hata400(yanit, red);
        return;
      }
      if (typeof g?.invoiceLink !== "string" || !g.invoiceLink.startsWith("http")) {
        hata400(yanit, "invoiceLink geçersiz");
        return;
      }
      if (faturaBaglantilari.has(paket)) {
        yaz(yanit, 409, { errors: [{ key: "invoice.link.exists", message: "zaten var" }] });
        return;
      }
      faturaBaglantilari.set(paket, {
        invoiceLink: g.invoiceLink,
        ...(typeof g.invoiceNumber === "string" ? { invoiceNumber: g.invoiceNumber } : {}),
      });
      yanit.writeHead(201);
      yanit.end();
      return;
    }
    // Kart 0390: iadeler (getClaims).
    if (istek.method === "GET" && /^\/order\/sellers\/[^/]+\/claims$/.test(yol)) {
      const bas = Number(adres.searchParams.get("startDate") ?? 0);
      const bit = Number(adres.searchParams.get("endDate") ?? Number.MAX_SAFE_INTEGER);
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Math.min(Number(adres.searchParams.get("size") ?? 200), 200);
      const uyan = iadeler.filter((i) => i.claimDate >= bas && i.claimDate <= bit);
      yaz(yanit, 200, {
        page: sayfa,
        size: boyut,
        totalPages: Math.ceil(uyan.length / boyut),
        totalElements: uyan.length,
        content: uyan.slice(sayfa * boyut, (sayfa + 1) * boyut),
      });
      return;
    }
    yaz(yanit, 404, { message: "sahte Trendyol bu ucu tanımıyor" });
  });
  await new Promise<void>((coz) => sunucu.listen(0, "127.0.0.1", coz));
  const { port } = sunucu.address() as AddressInfo;
  return {
    adres: `http://127.0.0.1:${port}/integration`,
    istekler,
    ariza,
    reddedilecek,
    stokReddedilecek,
    stoklar,
    paketler,
    urunler,
    iadeler,
    paketBildirimleri,
    faturaBaglantilari,
    bildirimReddi,
    kesilecek,
    onayla: (barkod) => {
      const urun = urunler.get(barkod);
      if (urun === undefined) throw new Error(`sahte Trendyol: ürün yok: ${barkod}`);
      let icerik = icerikler.get(urun.anaKod);
      if (icerik === undefined) {
        sonIcerik += 1;
        icerik = sonIcerik;
        icerikler.set(urun.anaKod, icerik);
      }
      Object.assign(urun, { durum: "onaylandi", nedenler: [], icerik, degisme: Date.now() });
    },
    reddet: (barkod, neden, ayrinti = "") => {
      const urun = urunler.get(barkod);
      if (urun === undefined) throw new Error(`sahte Trendyol: ürün yok: ${barkod}`);
      Object.assign(urun, {
        durum: "reddedildi",
        nedenler: [{ rejectReason: neden, rejectReasonDetail: ayrinti }],
        degisme: Date.now(),
      });
    },
    veri,
    sifirla: () => {
      istekler.length = 0;
      Object.assign(ariza, {
        gecikmeMs: 0,
        ulasilamaz: false,
        sunucuHatasi: false,
        bozukJson: false,
        semaDisi: false,
        istekReddi: false,
        stokReddi: false,
        tamamlanmasin: false,
      });
      reddedilecek.clear();
      stokReddedilecek.clear();
      stoklar.clear();
      paketler.length = 0;
      urunler.clear();
      iadeler.length = 0;
      paketBildirimleri.length = 0;
      faturaBaglantilari.clear();
      bildirimReddi.clear();
      kesilecek.clear();
      icerikler.clear();
      stokGovdeleri.clear();
      sinirPencereleri.clear();
      Object.assign(veri, {
        kategoriAgaci: baslangicAgaci(),
        ozellikler: baslangicOzellikleri(),
        degerler: baslangicDegerleri(),
        markalar: baslangicMarkalari(),
      });
    },
    kapat: () =>
      new Promise<void>((coz) => {
        sunucu.closeAllConnections();
        sunucu.close(() => coz());
      }),
  };
};
