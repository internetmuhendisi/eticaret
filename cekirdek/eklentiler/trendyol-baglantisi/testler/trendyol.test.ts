// Trendyol bağlantısı yerel sahte Trendyol ve gerçek veritabanıyla (kart 0385, karar 0228):
// - İstemci: her uç belgedeki yol, Basic ve User-Agent ile gider, yanıt şemayla okunur. Yanlış bilgi, sınır, zaman
//   aşımı, kapalı Trendyol, 500, bozuk ve şemaya uymayan yanıt tanınan hatadır; hata iletisi anahtar taşımaz.
// - Uç başına istek sınırı süreç içinde beklenir; Trendyol'a ulaşılamayınca sonraki istekler ağa çıkmadan hata alır.
// - Deneme adresi yalnız deneme ortamında ve yerel adreste kullanılır.
// - Servis: eklenti kapalıyken ve satıcı bilgisi yokken hiçbir istek gitmez; yoklama bağlantı durumunu yazar; iki site
//   ayrı.
// - İş: kapalıyken istek göndermeden biter; Trendyol'a ulaşılamazsa kuyrukta 9 denemeyle bekler. Trendyol yavaşken
//   kuyruğun öteki işleri her Trendyol işinin zaman aşımını beklemez. Anahtar günlüğe yazılmaz.
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { calistiriciKur } from "../../../arka-plan-isleri/calistirici.ts";
import { isEkle, isTanimla } from "../../../arka-plan-isleri/kuyruk.ts";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { calisanSite } from "../../../ayar-semasi/calisan-site.ts";
import type { Site } from "../../../ayar-semasi/site-klasoru.ts";
import { hataIzlemeAraciniBagla, type IzlenenHata } from "../../../izleme/hata-katmani.ts";
import { isDurumu } from "../../../kayitlar/arka-plan.ts";
import { trendyolAyari, trendyolHataTurleri } from "../../../kayitlar/eklentiler.ts";
import { gizliGeciyor } from "../../../testler/gizli-deger.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { trendyolIsiTanimla } from "../isler.ts";
import { trendyolBaglantiDurumu } from "../model.ts";
import { trendyolServisi } from "../servis.ts";
import {
  TrendyolHatasi,
  trendyolAdresi,
  trendyolIstemcisi,
  trendyolSureciniSifirla,
} from "../trendyol.ts";
import { type SahteTrendyol, sahteTrendyolAc } from "./sahte-trendyol.ts";

vi.setConfig({ testTimeout: 60_000 });

const hesap = {
  saticiNumarasi: "4821",
  anahtar: `anahtar-${randomBytes(6).toString("hex")}`,
  gizli: `gizli-${randomBytes(6).toString("hex")}`,
};
const bilgiler = hesap;

const asilAyar = { ...trendyolAyari };
const ayarla = (degerler: Partial<Record<keyof typeof trendyolAyari, number>>) =>
  Object.assign(trendyolAyari, degerler);

let sahte: SahteTrendyol;
let a: Awaited<ReturnType<typeof denemeSitesiAc>>;
let b: Awaited<ReturnType<typeof denemeSitesiAc>>;
const calisanAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as { [calisanAnahtari]?: Site };
let oncekiSite: Site | undefined;
let temelSite: Site;

const siteKur = (eklentiAcik: boolean): Site => ({
  ...temelSite,
  ayarlar: {
    ...temelSite.ayarlar,
    eklentiler: eklentiAcik ? ["trendyol-baglantisi"] : [],
    trendyolOrtami: "deneme",
  },
});
const siteyiCalistir = (site: Site) => {
  ortak[calisanAnahtari] = site;
};

const hatasi = async (is: Promise<unknown>): Promise<TrendyolHatasi> => {
  try {
    await is;
  } catch (hata) {
    if (hata instanceof TrendyolHatasi) return hata;
    throw hata;
  }
  throw new Error("hata beklenirken başarılı oldu");
};

beforeAll(async () => {
  [sahte, a, b] = await Promise.all([
    sahteTrendyolAc(hesap),
    denemeSitesiAc("trendyol"),
    denemeSitesiAc("trendyol-b"),
  ]);
  oncekiSite = ortak[calisanAnahtari];
  vi.stubEnv("SITE_KLASORU", "cekirdek/ayar-semasi/testler/ornek-siteler/gecerli");
  delete ortak[calisanAnahtari];
  temelSite = calisanSite();
});

afterAll(async () => {
  if (oncekiSite === undefined) delete ortak[calisanAnahtari];
  else ortak[calisanAnahtari] = oncekiSite;
  vi.unstubAllEnvs();
  await Promise.all([sahte.kapat(), a.sil(), b.sil()]);
});

beforeEach(() => {
  sahte.sifirla();
  trendyolSureciniSifirla();
  vi.stubEnv("TRENDYOL_DENEME_ADRESI", sahte.adres);
  vi.stubEnv("TRENDYOL_SATICI_NUMARASI", hesap.saticiNumarasi);
  vi.stubEnv("TRENDYOL_API_ANAHTARI", hesap.anahtar);
  vi.stubEnv("TRENDYOL_API_GIZLI_ANAHTARI", hesap.gizli);
  siteyiCalistir(siteKur(true));
});

afterEach(() => {
  Object.assign(trendyolAyari, asilAyar);
});

const istemci = () => trendyolIstemcisi("deneme", bilgiler);

describe("istemci", () => {
  it("her uç belgedeki yol, Basic ve User-Agent ile gider, yanıt okunur", async () => {
    const tr = istemci();
    const agac = await tr.kategoriAgaci();
    expect(agac[0]?.subCategories[0]).toMatchObject({ id: 382, name: "Atkı" });
    const ozellikler = await tr.kategoriOzellikleri(600);
    expect(
      ozellikler.categoryAttributes.map((o) => [o.attribute.name, o.required, o.varianter]),
    ).toEqual([
      ["Renk", true, true],
      ["Beden", true, true],
      ["Materyal", true, false],
      ["Kalıp", true, false],
      ["Yaka Tipi", false, false],
    ]);
    // Değerler ayrı uçtan, sayfalı (kart 0386).
    const degerler = await tr.ozellikDegerleri(600, 47, 0);
    expect(degerler.content.map((d) => d.attributeValueName)).toEqual([
      "Siyah",
      "Lacivert",
      "Gri",
      "Beyaz",
    ]);
    expect(degerler.totalPages).toBe(1);
    expect((await tr.markalar(0, 2)).brands.map((m) => m.name)).toEqual([
      "Deneme Ses",
      "Deneme Marka",
    ]);
    const urunNumarasi = await tr.urunleriOlustur([
      {
        barcode: "8690000000017",
        title: "Deneme Mum",
        productMainId: "DNM-001",
        brandId: 10,
        categoryId: 600,
        quantity: 2,
        stockCode: "DNM-001",
        dimensionalWeight: 1,
        description: "Açıklama",
        listPrice: 249.9,
        salePrice: 249.9,
        vatRate: 20,
        images: [{ url: "https://magaza.ornek.test/gorsel.webp" }],
        attributes: [{ attributeId: 47, attributeValueId: 1001 }],
      },
    ]);
    expect(urunNumarasi).toMatch(/\S/);
    const stokNumarasi = await tr.stokVeFiyat([{ barcode: "8690000000017", quantity: 1 }]);
    expect(sahte.stoklar.get("8690000000017")).toEqual({ quantity: 1 });
    expect((await tr.topluIstekSonucu(stokNumarasi)).status).toBe("IN_PROGRESS");
    sahte.paketler.push({
      id: 3348120957,
      orderNumber: "10583274196",
      status: "Created",
      orderDate: Date.UTC(2026, 11, 1, 8),
      totalPrice: 274.89,
      lines: [{ id: 1, barcode: "8690000000017", quantity: 1, price: 274.89 }],
    });
    const paketler = await tr.siparisPaketleri({
      baslangic: new Date(Date.UTC(2026, 11, 1)),
      bitis: new Date(Date.UTC(2026, 11, 2)),
    });
    expect(paketler.content.map((p) => p.orderNumber)).toEqual(["10583274196"]);
    const bos = await tr.siparisPaketleri({
      baslangic: new Date(Date.UTC(2026, 10, 1)),
      bitis: new Date(Date.UTC(2026, 10, 2)),
    });
    expect(bos.totalElements).toBe(0);

    expect(sahte.istekler.map((i) => `${i.yontem} ${i.yol.split("?")[0]}`)).toEqual([
      "GET /integration/product/product-categories",
      "GET /integration/product/categories/600/attributes",
      "GET /integration/product/categories/600/attributes/47/values",
      "GET /integration/product/brands",
      "POST /integration/product/sellers/4821/v2/products",
      "POST /integration/inventory/sellers/4821/products/price-and-inventory",
      `GET /integration/product/sellers/4821/products/batch-requests/${stokNumarasi}`,
      "GET /integration/order/sellers/4821/orders",
      "GET /integration/order/sellers/4821/orders",
    ]);
    for (const istek of sahte.istekler) {
      expect(istek.basliklar["user-agent"]).toBe("4821 - SelfIntegration");
      expect(istek.basliklar["authorization"]).toBe(
        `Basic ${Buffer.from(`${hesap.anahtar}:${hesap.gizli}`).toString("base64")}`,
      );
    }
    expect(sahte.istekler[7]?.yol).toContain(`startDate=${Date.UTC(2026, 11, 1)}`);
  });

  it("toplu isteğin sonucu sonradan gelir, reddedilen kalem nedeniyle", async () => {
    sahte.reddedilecek.set("2", "Görsel arka planı beyaz değil");
    const kalem = (barcode: string) => ({
      barcode,
      title: "Ürün",
      productMainId: "M",
      brandId: 10,
      categoryId: 600,
      quantity: 1,
      stockCode: barcode,
      dimensionalWeight: 1,
      description: "",
      listPrice: 10,
      salePrice: 10,
      vatRate: 20,
      images: [],
      attributes: [],
    });
    const numara = await istemci().urunleriOlustur([kalem("1"), kalem("2")]);
    expect((await istemci().topluIstekSonucu(numara)).status).toBe("IN_PROGRESS");
    const sonuc = await istemci().topluIstekSonucu(numara);
    expect(sonuc.status).toBe("COMPLETED");
    expect(sonuc.items.map((i) => [i.status, i.failureReasons])).toEqual([
      ["SUCCESS", []],
      ["FAILED", ["Görsel arka planı beyaz değil"]],
    ]);
  });

  it("yanlış anahtar ve yanlış satıcı numarası yetki hatasıdır", async () => {
    const yanlis = await hatasi(
      trendyolIstemcisi("deneme", { ...bilgiler, gizli: "yanlis" }).markalar(0, 1),
    );
    expect([yanlis.tur, yanlis.durum, yanlis.uc]).toEqual(["yetki", 401, "markalar"]);
    // User-Agent'taki satıcı numarası hesabınki değil: sahte Trendyol User-Agent'ı reddeder (403).
    const ajan = await hatasi(
      trendyolIstemcisi("deneme", { ...bilgiler, saticiNumarasi: "9999" }).markalar(0, 1),
    );
    expect([ajan.tur, ajan.durum]).toEqual(["yetki", 403]);
  });

  it("uç başına sınır süreç içinde beklenir; Trendyol'un 429'u sinir hatasıdır", async () => {
    ayarla({ sinirPencereMs: 600, sinirIstek: 3 });
    const bas = Date.now();
    await Promise.all([0, 1, 2, 3].map(() => istemci().markalar(0, 1)));
    expect(Date.now() - bas).toBeGreaterThanOrEqual(550);
    expect(sahte.istekler).toHaveLength(4);
    // Başka uç kendi penceresindedir: beklemez.
    const ikinci = Date.now();
    await istemci().kategoriAgaci();
    expect(Date.now() - ikinci).toBeLessThan(500);

    trendyolSureciniSifirla();
    sahte.sifirla();
    ayarla({ sinirPencereMs: 10_000, sinirIstek: 100 });
    const sonuclar = await Promise.allSettled(
      Array.from({ length: 51 }, () => istemci().markalar(0, 1)),
    );
    const hatalar = sonuclar.flatMap((s) => (s.status === "rejected" ? [s.reason] : []));
    expect(hatalar).toHaveLength(1);
    expect((hatalar[0] as TrendyolHatasi).tur).toBe("sinir");
  });

  it("zaman aşımı ulaşılamadıdır; ardından istekler ağa çıkmadan hata alır, süre dolunca yeniden gider", async () => {
    ayarla({ zamanAsimiMs: 300, kesintiBeklemeMs: 800 });
    sahte.ariza.gecikmeMs = 1500;
    const ilk = await hatasi(istemci().markalar(0, 1));
    expect(ilk.tur).toBe("ulasilamadi");
    expect(sahte.istekler).toHaveLength(1);
    const ikinci = await hatasi(istemci().kategoriAgaci());
    expect(ikinci.tur).toBe("ulasilamadi");
    expect(sahte.istekler).toHaveLength(1);
    sahte.ariza.gecikmeMs = 0;
    await new Promise((coz) => setTimeout(coz, 900));
    await istemci().kategoriAgaci();
    expect(sahte.istekler).toHaveLength(2);
  });

  it("kapalı Trendyol, 500, bozuk ve şemaya uymayan yanıt tanınan hatadır", async () => {
    sahte.ariza.ulasilamaz = true;
    expect((await hatasi(istemci().markalar(0, 1))).tur).toBe("ulasilamadi");
    trendyolSureciniSifirla();
    sahte.ariza.ulasilamaz = false;
    sahte.ariza.sunucuHatasi = true;
    expect((await hatasi(istemci().markalar(0, 1))).tur).toBe("sunucu");
    sahte.ariza.sunucuHatasi = false;
    sahte.ariza.bozukJson = true;
    expect((await hatasi(istemci().markalar(0, 1))).tur).toBe("yanit");
    sahte.ariza.bozukJson = false;
    sahte.ariza.semaDisi = true;
    expect((await hatasi(istemci().kategoriOzellikleri(600))).tur).toBe("yanit");
  });

  it("400'ün iletisi yazılır; sınır dışı kalem istek göndermeden reddedilir", async () => {
    await istemci().stokVeFiyat([{ barcode: "1", quantity: 3 }]);
    const tekrar = await hatasi(istemci().stokVeFiyat([{ barcode: "1", quantity: 3 }]));
    expect(tekrar.tur).toBe("istek");
    expect(tekrar.message).toContain("15 dakika");
    const sayi = sahte.istekler.length;
    expect((await hatasi(istemci().stokVeFiyat([]))).tur).toBe("istek");
    expect((await hatasi(istemci().stokVeFiyat([{ barcode: "1", quantity: 20_001 }]))).tur).toBe(
      "istek",
    );
    expect(
      (
        await hatasi(
          istemci().stokVeFiyat(Array.from({ length: 1001 }, (_, i) => ({ barcode: String(i) }))),
        )
      ).tur,
    ).toBe("istek");
    expect(sahte.istekler).toHaveLength(sayi);
  });

  it("hata iletisi anahtar, gizli anahtar ve satıcı numarası taşımaz", async () => {
    sahte.ariza.sunucuHatasi = true;
    const hatalar = [await hatasi(istemci().markalar(0, 1))];
    sahte.ariza.sunucuHatasi = false;
    hatalar.push(
      await hatasi(trendyolIstemcisi("deneme", { ...bilgiler, gizli: "yanlis" }).markalar(0, 1)),
    );
    sahte.ariza.ulasilamaz = true;
    hatalar.push(await hatasi(istemci().urunleriOlustur([])));
    trendyolSureciniSifirla();
    hatalar.push(await hatasi(istemci().topluIstekSonucu("x")));
    for (const hata of hatalar) {
      const yazi = `${hata.message} ${String(hata.cause)} ${JSON.stringify(hata)}`;
      for (const gizli of [hesap.anahtar, hesap.gizli, "4821"]) expect(yazi).not.toContain(gizli);
    }
  });

  it("deneme adresi yalnız deneme ortamında ve yerel http adresinde kullanılır", () => {
    expect(trendyolAdresi("deneme")).toBe(sahte.adres);
    expect(trendyolAdresi("canli")).toBe("https://apigw.trendyol.com/integration");
    vi.stubEnv("TRENDYOL_DENEME_ADRESI", "https://baska.ornek.test/integration");
    expect(trendyolAdresi("deneme")).toBe("https://stageapigw.trendyol.com/integration");
    vi.stubEnv("TRENDYOL_DENEME_ADRESI", sahte.adres.replace("http:", "https:"));
    expect(trendyolAdresi("deneme")).toBe("https://stageapigw.trendyol.com/integration");
    vi.stubEnv("TRENDYOL_DENEME_ADRESI", "");
    expect(trendyolAdresi("deneme")).toBe("https://stageapigw.trendyol.com/integration");
  });
});

const durum = async (vt: Veritabani) =>
  (await vt.select().from(trendyolBaglantiDurumu).where(eq(trendyolBaglantiDurumu.tek, true)))[0];

describe("servis ve bağlantı durumu", () => {
  it("eklenti kapalıyken ve satıcı bilgisi yokken hiçbir istek gitmez, durum yazılmaz", async () => {
    await a.vt.delete(trendyolBaglantiDurumu);
    const kapali = trendyolServisi(siteKur(false));
    expect(kapali.hazirlik()).toBe("kapali");
    expect(kapali.istemci()).toBeUndefined();
    expect(await kapali.yokla(a.vt)).toBe("kapali");
    for (const ad of [
      "TRENDYOL_SATICI_NUMARASI",
      "TRENDYOL_API_ANAHTARI",
      "TRENDYOL_API_GIZLI_ANAHTARI",
    ]) {
      vi.stubEnv(ad, "");
      const servis = trendyolServisi(siteKur(true));
      expect(servis.hazirlik()).toBe("bagli-degil");
      expect(await servis.yokla(a.vt)).toBe("bagli-degil");
      vi.stubEnv(
        ad,
        ad === "TRENDYOL_SATICI_NUMARASI"
          ? hesap.saticiNumarasi
          : ad === "TRENDYOL_API_ANAHTARI"
            ? hesap.anahtar
            : hesap.gizli,
      );
    }
    expect(sahte.istekler).toHaveLength(0);
    expect(await durum(a.vt)).toBeUndefined();
  });

  it("yoklama başarıyı ve hatayı yazar; iki site ayrı", async () => {
    await a.vt.delete(trendyolBaglantiDurumu);
    const servis = trendyolServisi(siteKur(true));
    expect(await servis.yokla(a.vt)).toBe("basarili");
    const ilk = await durum(a.vt);
    expect(ilk?.son_basarili_zaman).toBeInstanceOf(Date);
    expect(ilk?.son_yoklama_zaman).toBeInstanceOf(Date);
    expect(ilk?.son_hata_turu).toBeNull();
    sahte.ariza.ulasilamaz = true;
    expect(await servis.yokla(a.vt)).toBe("ulasilamadi");
    const sonra = await durum(a.vt);
    expect(sonra).toMatchObject({ son_hata_turu: "ulasilamadi", son_hata_ucu: "markalar" });
    expect(sonra?.son_basarili_zaman).toEqual(ilk?.son_basarili_zaman);
    expect(await durum(b.vt)).toBeUndefined();
    expect(await servis.baglantiDurumu(a.vt)).toMatchObject({ son_hata_turu: "ulasilamadi" });
  });

  it("veritabanının hata türü denetimi kayıtla aynıdır, tek satırdır", async () => {
    for (const tur of trendyolHataTurleri) {
      await a.vt
        .insert(trendyolBaglantiDurumu)
        .values({ tek: true, son_hata_turu: tur })
        .onConflictDoUpdate({ target: trendyolBaglantiDurumu.tek, set: { son_hata_turu: tur } });
    }
    await expect(
      a.vt.execute(sql`update trendyol_baglanti_durumu set son_hata_turu = 'baska'`),
    ).rejects.toThrow();
    await expect(
      a.vt.execute(sql`insert into trendyol_baglanti_durumu (tek) values (false)`),
    ).rejects.toThrow();
  });
});

describe("işler ve kuyruk", () => {
  const gonderilen: string[] = [];
  const denemeIsi = trendyolIsiTanimla({
    tur: `trendyol-deneme-${randomBytes(3).toString("hex")}`,
    sema: z.strictObject({ no: z.int() }),
    calistir: async ({ no }, tr) => {
      gonderilen.push(String(no));
      await tr.markalar(0, 1);
    },
  });
  const basitIs = isTanimla({
    tur: `trendyol-basit-${randomBytes(3).toString("hex")}`,
    sema: z.strictObject({}),
    calistir: async () => {
      gonderilen.push("basit");
    },
  });
  const satir = async (kimlik: string) =>
    (await a.vt.select().from(arkaPlanIsleri).where(eq(arkaPlanIsleri.kimlik, kimlik)))[0];

  beforeEach(async () => {
    gonderilen.length = 0;
    await a.vt.delete(arkaPlanIsleri);
  });

  it("eklenti kapalıyken iş istek göndermeden biter", async () => {
    siteyiCalistir(siteKur(false));
    const kimlik = (await isEkle(a.vt, denemeIsi, { no: 1 })) as string;
    expect(await calistiriciKur({ vt: a.vt, isler: [denemeIsi] }).birIsCalistir()).toBe(true);
    expect((await satir(kimlik))?.durum).toBe(isDurumu.bitti);
    expect(gonderilen).toEqual([]);
    expect(sahte.istekler).toHaveLength(0);
  });

  it("Trendyol'a ulaşılamazsa iş 9 denemeyle bekler, durum yazılır, anahtar günlüğe yazılmaz", async () => {
    await a.vt.delete(trendyolBaglantiDurumu);
    sahte.ariza.ulasilamaz = true;
    const yazilan: string[] = [];
    const cikti = vi.spyOn(process.stdout, "write").mockImplementation((s) => {
      yazilan.push(String(s));
      return true;
    });
    const hataCiktisi = vi.spyOn(process.stderr, "write").mockImplementation((s) => {
      yazilan.push(String(s));
      return true;
    });
    try {
      const kimlik = (await isEkle(a.vt, denemeIsi, { no: 2 })) as string;
      await calistiriciKur({ vt: a.vt, isler: [denemeIsi] }).birIsCalistir();
      const is = await satir(kimlik);
      expect(is).toMatchObject({ durum: isDurumu.bekliyor, deneme_sayisi: 1, en_cok_deneme: 9 });
      expect((is?.calisma_zamani.getTime() ?? 0) - Date.now()).toBeGreaterThan(50_000);
    } finally {
      cikti.mockRestore();
      hataCiktisi.mockRestore();
    }
    expect(await durum(a.vt)).toMatchObject({ son_hata_turu: "ulasilamadi" });
    const metin = yazilan.join("\n");
    expect(metin).toContain("ulaşılamadı");
    for (const gizli of [
      hesap.anahtar,
      hesap.gizli,
      Buffer.from(`${hesap.anahtar}:${hesap.gizli}`).toString("base64"),
    ]) {
      expect(metin).not.toContain(gizli);
    }
  });

  it("Trendyol isteği reddedince iş yeniden denenmez; hata izleme olayı ve günlük anahtar taşımaz", async () => {
    const reddedilen = trendyolIsiTanimla({
      tur: `trendyol-red-${randomBytes(3).toString("hex")}`,
      sema: z.strictObject({}),
      calistir: async (_, tr) => {
        await tr.stokVeFiyat([{ barcode: "1", quantity: 1 }]);
      },
    });
    // Aynı gövde 15 dakika içinde ikinci kez: sahte Trendyol 400 verir.
    await istemci().stokVeFiyat([{ barcode: "1", quantity: 1 }]);
    const izlenenler: IzlenenHata[] = [];
    hataIzlemeAraciniBagla((kayit) => izlenenler.push(kayit));
    const yazilan: string[] = [];
    const yakala = (s: unknown) => {
      yazilan.push(String(s));
      return true;
    };
    const cikti = vi.spyOn(process.stdout, "write").mockImplementation(yakala);
    const hataCiktisi = vi.spyOn(process.stderr, "write").mockImplementation(yakala);
    let kimlik: string;
    try {
      kimlik = (await isEkle(a.vt, reddedilen, {})) as string;
      await calistiriciKur({ vt: a.vt, isler: [reddedilen] }).birIsCalistir();
    } finally {
      cikti.mockRestore();
      hataCiktisi.mockRestore();
      hataIzlemeAraciniBagla(undefined);
    }
    expect(await satir(kimlik)).toMatchObject({ durum: isDurumu.hata, deneme_sayisi: 1 });
    expect(await durum(a.vt)).toMatchObject({ son_hata_turu: "istek", son_hata_ucu: "stok-fiyat" });
    expect(izlenenler).toHaveLength(1);
    const metin = `${JSON.stringify(izlenenler)}\n${yazilan.join("\n")}`;
    expect(metin).toContain("15 dakika");
    for (const gizli of [
      hesap.anahtar,
      hesap.gizli,
      Buffer.from(`${hesap.anahtar}:${hesap.gizli}`).toString("base64"),
    ]) {
      expect(gizliGeciyor(metin, gizli)).toBe(false);
    }
  });

  it("Trendyol yavaşken öteki işler her Trendyol işinin zaman aşımını beklemez", async () => {
    ayarla({ zamanAsimiMs: 1500, kesintiBeklemeMs: 60_000 });
    sahte.ariza.gecikmeMs = 5000;
    for (const no of [1, 2, 3, 4, 5]) await isEkle(a.vt, denemeIsi, { no });
    await isEkle(a.vt, basitIs, {});
    const calistirici = calistiriciKur({ vt: a.vt, isler: [denemeIsi, basitIs] });
    const bas = Date.now();
    const sus = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const sus2 = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    try {
      while (await calistirici.birIsCalistir()) {
        // Sıradaki iş.
      }
    } finally {
      sus.mockRestore();
      sus2.mockRestore();
    }
    // Yalnız ilk Trendyol isteği zaman aşımını bekledi; öteki dördü ağa çıkmadı.
    expect(Date.now() - bas).toBeLessThan(1500 * 2 + 1000);
    expect(gonderilen).toContain("basit");
    expect(sahte.istekler).toHaveLength(1);
  });
});
