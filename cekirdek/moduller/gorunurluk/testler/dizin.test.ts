// Arama motorlarına kapalı site kapalı kalır (kart 0473, karar 0222): sayfa türlerinin dizin beklentisi, noindex ve
// robots.txt okuması, adresin açıklık kuralı; bozuk örnekleriyle. Kuralın gerçek uygulamada ölçümü
// cekirdek/testler/uctan-uca/arama-motoru-acikligi.test.ts (kapalı site) ve yerel ortam denemesindedir (açık site).
import { describe, expect, it } from "vitest";
import {
  adresAcikligiHatalari,
  aramaMotorunaAcikMi,
  dizinBeklentisi,
  dizineKapali,
  dizinHatalari,
  robotlaraKapali,
  sayfaDizineKapali,
} from "../dizin";

const kapaliTurler = Object.entries(dizinBeklentisi)
  .filter(([, b]) => b === "kapali")
  .map(([t]) => t);
const acikTurler = Object.entries(dizinBeklentisi)
  .filter(([, b]) => b === "ayara-bagli")
  .map(([t]) => t);
const olcum = (tur: string, noindex: boolean) => ({ tur, adres: `/${tur}`, noindex });

describe("sitenin ayarı", () => {
  it("yalnız ayar açık ve tema demosu değilken açık; yazılmamış ayar kapalı", () => {
    expect(
      aramaMotorunaAcikMi({ ayarlar: { aramaMotorlarinaAcik: true, temaDemosu: false } }),
    ).toBe(true);
    expect(aramaMotorunaAcikMi({ ayarlar: { aramaMotorlarinaAcik: true, temaDemosu: true } })).toBe(
      false,
    );
    expect(aramaMotorunaAcikMi({ ayarlar: { aramaMotorlarinaAcik: false } })).toBe(false);
    expect(aramaMotorunaAcikMi({ ayarlar: {} })).toBe(false);
  });
});

describe("noindex ve robots.txt okuması", () => {
  it("başlık: virgüllü ve birden çok değer, harf büyüklüğü", () => {
    expect(dizineKapali("noindex, nofollow")).toBe(true);
    expect(dizineKapali(["nofollow", "NoIndex"])).toBe(true);
    expect(dizineKapali("nofollow")).toBe(false);
    expect(dizineKapali(undefined)).toBe(false);
    expect(dizineKapali(null)).toBe(false);
  });

  it("sayfanın robots etiketi, öznitelik sırası fark etmez; başka etiket sayılmaz", () => {
    expect(
      sayfaDizineKapali(
        undefined,
        '<head><meta name="robots" content="noindex, nofollow"/></head>',
      ),
    ).toBe(true);
    expect(sayfaDizineKapali(undefined, "<meta content='noindex' name='robots'>")).toBe(true);
    expect(sayfaDizineKapali(undefined, '<meta name="robots" content="index, follow"/>')).toBe(
      false,
    );
    expect(sayfaDizineKapali(undefined, '<meta name="description" content="noindex"/>')).toBe(
      false,
    );
    expect(sayfaDizineKapali(undefined, "<p>noindex</p>")).toBe(false);
    expect(sayfaDizineKapali("noindex", "<p></p>")).toBe(true);
  });

  it("robots.txt yalnız herkese Disallow: / derse siteyi kapatır", () => {
    expect(robotlaraKapali("User-agent: *\nDisallow: /\n")).toBe(true);
    expect(robotlaraKapali("User-agent: *\nDisallow: /yonetim\n")).toBe(false);
    expect(robotlaraKapali("User-agent: *\nAllow: /\n")).toBe(false);
    expect(robotlaraKapali("")).toBe(false);
  });
});

describe("sayfa türlerinin beklentisi", () => {
  it("kapalı sitede her tür noindex taşımalı", () => {
    const hepsi = Object.keys(dizinBeklentisi).map((t) => olcum(t, true));
    expect(dizinHatalari(false, hepsi)).toEqual([]);
    // Bozuk örnek: bir ayara bağlı ve bir her zaman kapalı türde noindex yok.
    expect(
      dizinHatalari(false, [olcum("ana sayfa", false), olcum("sepet", false), olcum("urun", true)]),
    ).toEqual([
      "ana sayfa (/ana sayfa): noindex yok, site kapalı",
      "sepet (/sepet): noindex yok, site kapalı",
    ]);
  });

  it("açık sitede yalnız her zaman kapalı türler noindex taşır", () => {
    const olcumler = [
      ...acikTurler.map((t) => olcum(t, false)),
      ...kapaliTurler.map((t) => olcum(t, true)),
    ];
    expect(dizinHatalari(true, olcumler)).toEqual([]);
    // Bozuk örnekler: sepet sayfasının noindex'i kaldırılmış, ürün sayfası noindex diyor.
    expect(dizinHatalari(true, [olcum("sepet", false), olcum("urun", true)])).toEqual([
      "sepet (/sepet): noindex yok, bu sayfa her zaman kapalı",
      "urun (/urun): noindex var, site açık",
    ]);
  });

  it("filtreli liste, arama, hesap, sepet ve ödeme sayfaları her zaman kapalı", () => {
    for (const tur of [
      "filtreli liste",
      "arama",
      "giris",
      "kayit",
      "favoriler",
      "sepet",
      "odeme",
    ]) {
      expect(dizinBeklentisi[tur as keyof typeof dizinBeklentisi]).toBe("kapali");
    }
  });

  it("beklentisi yazılmamış tür hatadır", () => {
    expect(dizinHatalari(true, [olcum("yeni tur", false)])).toEqual([
      "yeni tur (/yeni tur): dizin beklentisi yazılmamış",
    ]);
  });
});

describe("adresin açıklığı (bekçi ve sunucu denetimi)", () => {
  const kapali = { noindex: true, robotsKapali: true };
  const acik = { noindex: false, robotsKapali: false };

  it("deneme adresi her zaman kapalı", () => {
    expect(adresAcikligiHatalari(true, { tur: "deneme", ...kapali })).toEqual([]);
    expect(adresAcikligiHatalari(false, { tur: "deneme", ...kapali })).toEqual([]);
    expect(adresAcikligiHatalari(true, { tur: "deneme", ...acik })).toEqual([
      "ana sayfa noindex demiyor (deneme adresi her zaman kapalı)",
      "robots.txt siteyi kapatmıyor (deneme adresi her zaman kapalı)",
    ]);
  });

  it("asıl adres ayarla aynı; kapalı site açık görünürse hata", () => {
    expect(adresAcikligiHatalari(false, { tur: "asil", ...kapali })).toEqual([]);
    expect(adresAcikligiHatalari(true, { tur: "asil", ...acik })).toEqual([]);
    expect(
      adresAcikligiHatalari(false, { tur: "asil", noindex: false, robotsKapali: true }),
    ).toEqual(["ana sayfa noindex demiyor (ayar kapalı)"]);
    expect(
      adresAcikligiHatalari(false, { tur: "asil", noindex: true, robotsKapali: false }),
    ).toEqual(["robots.txt siteyi kapatmıyor (ayar kapalı)"]);
    expect(adresAcikligiHatalari(true, { tur: "asil", ...kapali })).toEqual([
      "ana sayfa noindex diyor (ayar açık)",
      "robots.txt siteyi kapatıyor (ayar açık)",
    ]);
  });
});
