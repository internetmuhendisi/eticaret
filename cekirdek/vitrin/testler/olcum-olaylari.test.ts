// @vitest-environment jsdom
// Satış ölçümü olayları (kart 0474, karar 0266, karar 0272):
// - Google Analytics'teki yazılış: e-ticaret adı, para birimi, tutarın sitenin ondalık sayısıyla çevrilmesi,
//   işlem kimliği, vergi ve kargo yalnız satın almada, birleşimin seçimi item_variant.
// - Sepetin olayı yalnız satılabilir, adı ve fiyatı olan satırları taşır; değer sepetin toplamıdır.
// - Sayfa yalnız kuyruğa yazar: araç yüklenmeden hiçbir şey gönderilmez; araç yüklenince kuyruktakiler ve sonra
//   gelenler gider; ölçüm dışı araç (Meta) yüklenince gitmez.
import { afterEach, describe, expect, it } from "vitest";
import { olcumKuyruguAdi } from "../../kayitlar/olcum-olaylari";
import { olcumAraciniYukle } from "../olcum-araclari";
import {
  olcumKuyrugunuBosalt,
  olcumOlayiBildir,
  olcumSecimi,
  sepeteEklemeOlayi,
  sepetOlayi,
} from "../olcum-olayi";
import { gaOlayi } from "../olcum-olayi-ga";

const para = { kod: "XTS", ondalikSayisi: 2 };
type Pencere = Window & { dataLayer?: IArguments[]; gtag?: unknown; fbq?: unknown };
const pencere = window as Pencere;

afterEach(() => {
  for (const betik of [...document.scripts]) betik.remove();
  delete pencere.dataLayer;
  delete pencere.gtag;
  delete pencere.fbq;
  (window as unknown as Record<string, unknown>)[olcumKuyruguAdi] = [];
});

const olaylar = () =>
  (pencere.dataLayer ?? []).filter((a) => a[0] === "event").map((a) => [a[1], a[2]]);

describe("Google Analytics'teki yazılış", () => {
  it("satın alma: işlem, vergi, kargo ve ürünler; tutarlar ondalık sayısıyla", () => {
    expect(
      gaOlayi(
        {
          ad: "purchase",
          deger: 1_234_567,
          islem: { numara: "ORN-1001", vergi: 20_576, kargo: 4_990 },
          urunler: [
            { kimlik: "b1", ad: "Kazak", secim: "Renk: Mavi", tutar: 33_333, adet: 3 },
            { kimlik: "b2", ad: "Atkı", tutar: 5, adet: 1 },
          ],
        },
        para,
      ),
    ).toEqual([
      "purchase",
      {
        currency: "XTS",
        value: 12_345.67,
        transaction_id: "ORN-1001",
        tax: 205.76,
        shipping: 49.9,
        items: [
          {
            item_id: "b1",
            item_name: "Kazak",
            item_variant: "Renk: Mavi",
            price: 333.33,
            quantity: 3,
          },
          { item_id: "b2", item_name: "Atkı", price: 0.05, quantity: 1 },
        ],
      },
    ]);
  });

  it("satın alma dışında işlem alanı yok; ondalıksız para birimi", () => {
    const [ad, parametreler] = gaOlayi(sepeteEklemeOlayi("b1", "Kazak", 1_005, 2), para);
    expect(ad).toBe("add_to_cart");
    expect(parametreler).toEqual({
      currency: "XTS",
      value: 20.1,
      items: [{ item_id: "b1", item_name: "Kazak", price: 10.05, quantity: 2 }],
    });
    expect(
      gaOlayi(sepeteEklemeOlayi("b", "X", 1_250, 1), { kod: "XTS", ondalikSayisi: 0 })[1],
    ).toMatchObject({ value: 1_250 });
  });

  it("sepet: yalnız satılabilir, adı ve fiyatı olan satırlar; değer sepetin toplamı; seçim yazısı", () => {
    const yaz = ({ secenek, deger }: { secenek: string; deger: string }) => `${secenek}: ${deger}`;
    const olay = sepetOlayi(
      "begin_checkout",
      {
        toplam: 25_000,
        satirlar: [
          {
            birim: "b1",
            adet: 2,
            satilabilir: true,
            urun: { ad: "Kazak" },
            secim: [
              { secenek: "Renk", deger: "Mavi" },
              { secenek: "Beden", deger: "M" },
            ],
            birimTutari: 10_000,
          },
          {
            birim: "b2",
            adet: 1,
            satilabilir: false,
            urun: { ad: "Tükenen" },
            secim: [],
            birimTutari: 1,
          },
          { birim: "b3", adet: 1, satilabilir: true, secim: [], birimTutari: 1 },
          { birim: "b4", adet: 1, satilabilir: true, urun: { ad: "Fiyatsız" }, secim: [] },
        ],
      },
      yaz,
    );
    expect(olay).toEqual({
      ad: "begin_checkout",
      deger: 25_000,
      urunler: [
        { kimlik: "b1", ad: "Kazak", secim: "Renk: Mavi · Beden: M", tutar: 10_000, adet: 2 },
      ],
    });
    expect(olcumSecimi([], yaz)).toBeUndefined();
  });
});

describe("kuyruk ve izin", () => {
  it("araç yüklenmeden olay pencerede kalır, hiçbir şey gönderilmez", () => {
    olcumOlayiBildir(sepeteEklemeOlayi("b1", "Kazak", 100, 1));
    expect(pencere.dataLayer).toBeUndefined();
    expect(document.scripts).toHaveLength(0);
    expect(olcumKuyrugunuBosalt()).toHaveLength(1);
  });

  // Google Analytics bağlandıktan sonra dinleyici sayfa boyunca kalır: Meta denemesi ondan önce.
  it("yalnız Meta yüklenince satış olayı gitmez, kuyrukta kalır", () => {
    olcumAraciniYukle("meta-piksel", "123456789012345", para);
    olcumOlayiBildir(sepeteEklemeOlayi("b1", "Kazak", 100, 1));
    expect(pencere.dataLayer).toBeUndefined();
    expect(olcumKuyrugunuBosalt()).toHaveLength(1);
  });
  it("Google Analytics yüklenince kuyruktakiler ve sonra gelenler bir kez gider", () => {
    olcumOlayiBildir(sepeteEklemeOlayi("b1", "Kazak", 100, 1));
    olcumAraciniYukle("google-analytics", "G-TEST0474AB", para);
    expect(olaylar().map(([ad]) => ad)).toEqual(["add_to_cart"]);
    olcumOlayiBildir(sepeteEklemeOlayi("b2", "Atkı", 200, 1));
    expect(olaylar().map(([ad]) => ad)).toEqual(["add_to_cart", "add_to_cart"]);
    expect(olcumKuyrugunuBosalt()).toEqual([]);
  });
});
