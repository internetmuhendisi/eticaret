// Paylaşım önizlemesi (kart 0471, karar 0266).
// - Kural: kayıttaki boyutların en büyüğü seçilir (yeni boyut üretilmez), etiketler başlık, açıklama, adres, mağaza,
//   yerel kod ve görselle yazılır; görsel yoksa görsel etiketi ve büyük kart yoktur; blog yazısı "article".
// - Gerçek veritabanıyla: ürünün ana görseli ürün görseli ucundan, kategorinin görseli, markanın logosu ve blog
//   yazısının kapağı vitrin görseli ucundan; adres arama motorlarına açık uçlardandır ve uç o görseli verir. Görseli
//   olmayan kayıt, silinen ana görselde sonraki görsel, silinmiş kategori, etiket ve sabit sayfa.
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { gorselBoyutlari } from "../../../kayitlar/gorsel.ts";
import { baglantiyiKapat, type Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { gorselKaydet } from "../../dosya/servis.ts";
import { vitrinGorseliOku } from "../../duzen/gorsel.ts";
import { icerikServisi } from "../../icerik/servis.ts";
import { kategoriEkle, kategoriSil } from "../../kategori/servis.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { markaServisi } from "../../marka/servis.ts";
import { urunServisi } from "../../urun/servis.ts";
import { urunGorseli } from "../../urun/urun-gorseli.ts";
import { taranabilenKapiYollari } from "../arama-motoru.ts";
import { paylasimBoyutu, paylasimEtiketleri, paylasimYereli } from "../paylasim.ts";
import { kaydinPaylasimGorseli, logoPaylasimGorseli } from "../paylasim-gorseli.ts";

vi.setConfig({ testTimeout: 60_000 });

const boyut = (genislik: number, yukseklik: number) => ({
  kimlik: randomUUID(),
  genislik,
  yukseklik,
});

describe("kural", () => {
  it("kayıttaki boyutların en büyüğü seçilir; eksik boyutta bir küçüğü; boyut yoksa görsel yok", () => {
    expect(
      paylasimBoyutu({
        kucuk: boyut(160, 80),
        orta: boyut(480, 240),
        buyuk: boyut(960, 480),
        tam: boyut(1600, 800),
      }),
    ).toEqual({ boyut: "tam", genislik: 1600, yukseklik: 800 });
    expect(paylasimBoyutu({ kucuk: boyut(160, 80), buyuk: boyut(960, 480) })).toEqual({
      boyut: "buyuk",
      genislik: 960,
      yukseklik: 480,
    });
    expect(paylasimBoyutu({})).toBeUndefined();
    expect(paylasimBoyutu(undefined)).toBeUndefined();
    // Seçim kayıttaki genişliklerin sırasından gelir, adın sırasından değil.
    expect(Math.max(...Object.values(gorselBoyutlari))).toBe(gorselBoyutlari.tam);
  });

  it("yerel kod sitenin dili ve ilk satış ülkesidir", () => {
    expect(paylasimYereli("tr", "TR")).toBe("tr_TR");
    expect(paylasimYereli("tr", undefined)).toBe("tr");
  });

  it("etiketler görselle ve görselsiz; blog yazısı makaledir; değerler olduğu gibi verilir (kaçırma çizimde)", () => {
    const bilgi = {
      baslik: `Kupa "Mavi" <b>`,
      aciklama: "Seramik & el yapımı.",
      adres: "/urun/kupa",
      magaza: "Deneme Dükkânı",
      yerel: "tr_TR",
    };
    expect(
      paylasimEtiketleri({
        ...bilgi,
        gorsel: {
          adres: "/g.webp",
          alt: "Kupa",
          genislik: 1600,
          yukseklik: 800,
          tur: "image/webp",
        },
      }),
    ).toEqual({
      openGraph: {
        type: "website",
        url: "/urun/kupa",
        title: `Kupa "Mavi" <b>`,
        description: "Seramik & el yapımı.",
        siteName: "Deneme Dükkânı",
        locale: "tr_TR",
        images: [{ url: "/g.webp", alt: "Kupa", width: 1600, height: 800, type: "image/webp" }],
      },
      twitter: { card: "summary_large_image" },
    });
    const gorselsiz = paylasimEtiketleri({ ...bilgi, makale: true, gorsel: undefined });
    expect(gorselsiz.openGraph).not.toHaveProperty("images");
    expect(gorselsiz.openGraph).toMatchObject({ type: "article" });
    expect(gorselsiz.twitter).toEqual({ card: "summary" });
  });

  it("logo kendi türüyle, ölçüsüz ve küçük kartla; logo yoksa görsel yok", () => {
    const logo = {
      kaynak: "ilk" as const,
      icerik: Buffer.from("x"),
      mime: "image/png",
      etiket: "a".repeat(64),
    };
    const gorsel = logoPaylasimGorseli(logo, "Deneme Dükkânı");
    expect(gorsel).toMatchObject({ alt: "Deneme Dükkânı", tur: "image/png" });
    expect(gorsel?.adres.startsWith(taranabilenKapiYollari[2])).toBe(true);
    expect(gorsel).not.toHaveProperty("genislik");
    expect(
      paylasimEtiketleri({
        baslik: "B",
        aciklama: "A",
        adres: "/",
        magaza: "M",
        yerel: "tr_TR",
        gorsel,
      }).twitter,
    ).toEqual({ card: "summary" });
    expect(logoPaylasimGorseli(undefined, "Deneme Dükkânı")).toBeUndefined();
  });
});

const ornekSite = siteKlasorunuOku(
  join(import.meta.dirname, "..", "..", "..", "ayar-semasi", "testler", "ornek-siteler", "gecerli"),
);
const site: Site = ornekSite;
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
beforeAll(() => {
  ortak[siteAnahtari] = site;
});
afterAll(() => {
  delete ortak[siteAnahtari];
});

const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });
const urunler = urunServisi(() => site.ayarlar.saatDilimi);
const icerik = icerikServisi(() => site.ayarlar.saatDilimi);

const temizlenecekler: (() => Promise<void> | void)[] = [];
afterEach(async () => {
  await baglantiyiKapat();
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const hazirla = async () => {
  const deneme = await denemeSitesiAc("paylasim");
  const klasor = mkdtempSync(join(tmpdir(), "paylasim-"));
  temizlenecekler.push(deneme.sil, () => rmSync(klasor, { recursive: true, force: true }));
  const vt: Veritabani = deneme.vt;
  const gorsel = async (genislik = 2000, yukseklik = 1000) => {
    const icerikDosyasi = await sharp({
      create: {
        width: genislik,
        height: yukseklik,
        channels: 3,
        background: { r: 30, g: 90, b: 160 },
      },
    })
      .png()
      .toBuffer();
    const sonuc = await gorselKaydet(vt, icerikDosyasi, klasor);
    if (!sonuc.tamam) throw new Error(sonuc.hata);
    return sonuc;
  };
  return { vt, klasor, gorsel };
};

// Adresin sorgusundaki iki değer.
const sorgusu = (adres: string) => new URL(adres, "http://site").searchParams;

describe("kaydın görseli", () => {
  it("ürünün ana görseli ürün görseli ucundan, en büyük boyutla; uç onu verir; ana görsel silinince sonraki", async () => {
    const h = await hazirla();
    const urun = await urunler.urunEkle(h.vt, yonetici(), {
      ad: "Kupa",
      vergiSinifi: null,
      durum: "yayinda",
    });
    expect(await kaydinPaylasimGorseli(h.vt, "urun", { kimlik: urun, ad: "Kupa" })).toBeUndefined();
    const ilk = await urunler.galeriyeGorselEkle(h.vt, yonetici(), urun, {
      dosya: (await h.gorsel()).dosya.kimlik,
      alternatifMetin: "Önden",
    });
    await urunler.galeriyeGorselEkle(h.vt, yonetici(), urun, {
      dosya: (await h.gorsel(600, 600)).dosya.kimlik,
      alternatifMetin: "Yandan",
    });
    const gorsel = await kaydinPaylasimGorseli(h.vt, "urun", { kimlik: urun, ad: "Kupa" });
    expect(gorsel).toMatchObject({
      alt: "Önden",
      genislik: 1600,
      yukseklik: 800,
      tur: "image/webp",
    });
    expect(gorsel?.adres.startsWith(`${taranabilenKapiYollari[0]}?`)).toBe(true);
    const sorgu = sorgusu(gorsel?.adres ?? "");
    expect(sorgu.get("b")).toBe("tam");
    expect(
      await urunGorseli(h.vt, site, sorgu.get("o") ?? "", "tam", { klasor: h.klasor }),
    ).toMatchObject({ mime: "image/webp" });
    await urunler.galeriOgesiSil(h.vt, yonetici(), ilk);
    // Küçük görsel büyütülmez: ikinci görselin "tam" boyutu kendi ölçüsündedir.
    expect(await kaydinPaylasimGorseli(h.vt, "urun", { kimlik: urun, ad: "Kupa" })).toMatchObject({
      alt: "Yandan",
      genislik: 600,
      yukseklik: 600,
    });
  });

  it("kategorinin görseli, markanın logosu ve blog yazısının kapağı vitrin görseli ucundan; uç onu verir", async () => {
    const h = await hazirla();
    const kategoriGorseli = await h.gorsel();
    const kategori = await kategoriEkle(h.vt, yonetici(), {
      ad: "Kupalar",
      gorsel: kategoriGorseli.dosya.kimlik,
    });
    const logo = await h.gorsel(800, 400);
    const marka = await markaServisi.ekle(h.vt, yonetici(), {
      ad: "Çini",
      logo: logo.dosya.kimlik,
    });
    const kapak = await h.gorsel();
    const { kimlik: yazi } = await icerik.yaziEkle(h.vt, yonetici(), {
      baslik: "Kupa seçmek",
      durum: "yayinda",
      kapak: { dosya: kapak.dosya.kimlik, metin: "Masada kupalar" },
    });
    const kategorininki = await kaydinPaylasimGorseli(h.vt, "kategori", {
      kimlik: kategori,
      ad: "Kupalar",
    });
    expect(kategorininki).toMatchObject({ alt: "Kupalar", genislik: 1600, yukseklik: 800 });
    const markaninki = await kaydinPaylasimGorseli(h.vt, "marka", { kimlik: marka, ad: "Çini" });
    // 800 piksellik görselin en büyük boyutu kendi ölçüsündedir (büyütülmez).
    expect(markaninki).toMatchObject({ alt: "Çini", genislik: 800, yukseklik: 400 });
    expect(
      await kaydinPaylasimGorseli(h.vt, "blog-yazisi", { kimlik: yazi, ad: "Kupa seçmek" }),
    ).toMatchObject({ alt: "Masada kupalar" });
    // Blog açıkken kapağı vitrin görseli ucu verir (kayıt sayfası da yalnız blog açıkken vardır).
    await siteninServisi(site).degistir(
      h.vt,
      yonetici(),
      { blogAcik: true },
      { kendiIslevi: true },
    );
    const kapaginki = await kaydinPaylasimGorseli(h.vt, "blog-yazisi", {
      kimlik: yazi,
      ad: "Kupa seçmek",
    });
    for (const gorsel of [kategorininki, markaninki, kapaginki]) {
      expect(gorsel?.adres.startsWith(`${taranabilenKapiYollari[1]}?`)).toBe(true);
      const sorgu = sorgusu(gorsel?.adres ?? "");
      expect(
        await vitrinGorseliOku(h.vt, site, sorgu.get("d") ?? "", "tam", { klasor: h.klasor }),
      ).toMatchObject({ mime: "image/webp" });
    }
    // Silinen kategorinin görseli yoktur.
    await kategoriSil(h.vt, yonetici(), kategori);
    expect(
      await kaydinPaylasimGorseli(h.vt, "kategori", { kimlik: kategori, ad: "Kupalar" }),
    ).toBeUndefined();
  });

  it("görselsiz kategori, etiket ve sabit sayfanın kendi görseli yoktur", async () => {
    const h = await hazirla();
    const kategori = await kategoriEkle(h.vt, yonetici(), { ad: "Görselsiz" });
    for (const [tur, kimlik] of [
      ["kategori", kategori],
      ["etiket", randomUUID()],
      ["sayfa", randomUUID()],
    ] as const) {
      expect(await kaydinPaylasimGorseli(h.vt, tur, { kimlik, ad: "Ad" })).toBeUndefined();
    }
  });
});
