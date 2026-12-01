// Sahte Trendyol (kart 0385, karar 0228): Trendyol'un belgelenen uçlarını yerelde taklit eden HTTP sunucusu. Testler
// süreç içinde açar; gerçek Trendyol'a istek gitmez. Adresi /integration ile biter (gerçek adres gibi).
//
// Belgeden (developers.trendyol.com) taklit edilenler:
// - Kimlik: HTTP Basic (API anahtarı ve gizli anahtar) ve "<Satıcı ID> - <ad>" biçiminde User-Agent. User-Agent yoksa
//   403, Basic yanlışsa 401 ve ClientApiAuthenticationException. Yoldaki satıcı numarası hesabınki değilse de 401
//   (belgede yazılı değil, sahte Trendyol'un varsayımı).
// - İstek sınırı: uç başına 10 saniyede 50 istek, fazlası 429 ve "too.many.requests".
// - Kategori ağacı, kategori özellikleri, markalar: belgedeki örnek biçimlerle.
// - Ürün oluşturma: en çok 1000 kalem; toplu istek numarası verir. Sonucu ilk soruluşta IN_PROGRESS, sonra COMPLETED;
//   `reddedilecek` barkodlar FAILED ve nedeniyle.
// - Stok ve fiyat: en çok 1000 kalem, stok en çok 20.000; aynı gövde 15 dakika içinde ikinci kez 400 alır (belge
//   kuralı; 400'ün gövdesi sahte Trendyol'un varsayımı). Son değerler `stoklar`'da.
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
  };
  reddedilecek: Map<string, string>;
  stoklar: Map<string, { quantity?: number; salePrice?: number; listPrice?: number }>;
  paketler: SahtePaket[];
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

// Belgedeki örnek ağaç (getCategoryTree) ve birkaç alt kategori.
const kategoriAgaci = [
  {
    id: 1162,
    name: "Atkı & Bere & Eldiven",
    parentId: 368,
    subCategories: [{ id: 382, name: "Atkı", parentId: 1162, subCategories: [] }],
  },
  {
    id: 411,
    name: "Giyim",
    parentId: null,
    subCategories: [{ id: 600, name: "Tişört", parentId: 411, subCategories: [] }],
  },
];

const kategoriOzellikleri = (id: number) => ({
  id,
  name: id === 600 ? "Tişört" : "Kategori",
  displayName: id === 600 ? "Tişört" : "Kategori",
  categoryAttributes: [
    {
      allowCustom: false,
      attribute: { id: 47, name: "Renk" },
      categoryId: id,
      required: true,
      varianter: true,
      slicer: true,
      allowMultipleAttributeValues: false,
      attributeValues: [
        { id: 1001, name: "Siyah" },
        { id: 1002, name: "Lacivert" },
      ],
    },
    {
      allowCustom: true,
      attribute: { id: 14, name: "Materyal" },
      categoryId: id,
      required: true,
      varianter: false,
      slicer: false,
      allowMultipleAttributeValues: false,
      attributeValues: [],
    },
  ],
});

const markalar = [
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
  };
  const reddedilecek = new Map<string, string>();
  const stoklar = new Map<string, { quantity?: number; salePrice?: number; listPrice?: number }>();
  const paketler: SahtePaket[] = [];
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
    const saticiYolu = /^\/(?:product|inventory|order)\/sellers\/([^/]+)\//.exec(yol);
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

    if (istek.method === "GET" && yol === "/product/product-categories") {
      yaz(yanit, 200, kategoriAgaci);
      return;
    }
    const ozellik = /^\/product\/categories\/(\d+)\/attributes$/.exec(yol);
    if (istek.method === "GET" && ozellik !== null) {
      yaz(yanit, 200, kategoriOzellikleri(Number(ozellik[1])));
      return;
    }
    if (istek.method === "GET" && yol === "/product/brands") {
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Number(adres.searchParams.get("size") ?? 1000);
      yaz(yanit, 200, { brands: markalar.slice(sayfa * boyut, (sayfa + 1) * boyut) });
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
          const barkod = (kalem as { barcode?: string }).barcode ?? "";
          const neden = reddedilecek.get(barkod);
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
    const toplu = /^\/product\/sellers\/[^/]+\/products\/batch-requests\/([^/]+)$/.exec(yol);
    if (istek.method === "GET" && toplu !== null) {
      const kayit = topluIstekler.get(decodeURIComponent(toplu[1] as string));
      if (kayit === undefined) {
        yaz(yanit, 404, { message: "bulunamadı" });
        return;
      }
      kayit.soruldu += 1;
      const tamam = kayit.soruldu > 1;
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
        const { barcode, ...degerler } = k;
        stoklar.set(barcode, { ...stoklar.get(barcode), ...degerler });
      }
      const numara = `${randomUUID()}-${Date.now()}`;
      topluIstekler.set(numara, {
        soruldu: 0,
        items: kalemler.map((k) => ({ requestItem: k, status: "SUCCESS", failureReasons: [] })),
      });
      yaz(yanit, 200, { batchRequestId: numara });
      return;
    }
    if (istek.method === "GET" && /^\/order\/sellers\/[^/]+\/orders$/.test(yol)) {
      const bas = Number(adres.searchParams.get("startDate") ?? 0);
      const bit = Number(adres.searchParams.get("endDate") ?? Number.MAX_SAFE_INTEGER);
      const sayfa = Number(adres.searchParams.get("page") ?? 0);
      const boyut = Math.min(Number(adres.searchParams.get("size") ?? 200), 200);
      const uyan = paketler.filter((p) => p.orderDate >= bas && p.orderDate <= bit);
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
    stoklar,
    paketler,
    sifirla: () => {
      istekler.length = 0;
      Object.assign(ariza, {
        gecikmeMs: 0,
        ulasilamaz: false,
        sunucuHatasi: false,
        bozukJson: false,
        semaDisi: false,
      });
      reddedilecek.clear();
      stoklar.clear();
      paketler.length = 0;
      stokGovdeleri.clear();
      sinirPencereleri.clear();
    },
    kapat: () =>
      new Promise<void>((coz) => {
        sunucu.closeAllConnections();
        sunucu.close(() => coz());
      }),
  };
};
