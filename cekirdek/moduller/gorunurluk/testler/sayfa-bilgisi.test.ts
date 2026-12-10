// Vitrin sayfalarının başlığı ve açıklaması (kart 0135, karar 0103): kalıp mağaza adıyla, kaydın kendi
// açıklaması ya da türün kalıbı, uzun açıklamanın sözcük sonunda kesilmesi. Mağaza adı ayardan okunur; burada
// okuma işlevi taklit edilir, okumanın kendisi magaza-ayarlari testlerindedir.
import { resolve } from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { metinOkuyucu } from "../../../metinler/metin.ts";
import { kayitAdresleri } from "../../../vitrin/adresler.ts";
import { sorguMetni } from "../../../vitrin/kayit-sayfasi.tsx";
import {
  aciklamaKisalt,
  aciklamaUzunlugu,
  anaSayfaBilgisi,
  kayitSayfaBilgisi,
  sayfaBasligi,
  vitrinSayfaKalibi,
} from "../sayfa-bilgisi.ts";

const ayar = vi.hoisted(() => ({
  magazaAdi: "Deneme Dükkânı",
  // Ana sayfanın arama motoru ayarı (kart 0470): "hata" okunamayan ayarı taklit eder.
  anaSayfa: undefined as { aramaBasligi?: string; aramaAciklamasi?: string } | undefined | "hata",
}));
vi.mock("../../magaza-ayarlari/servis.ts", () => ({
  magazaninAdi: async () => ayar.magazaAdi,
  siteninServisi: () => ({
    tekOku: async () => {
      if (ayar.anaSayfa === "hata") throw new Error("ayar okunamadı");
      return ayar.anaSayfa;
    },
  }),
}));
// Paylaşım önizlemesi (kart 0471): kaydın görseli ve mağaza logosu taklit edilir; okumanın kendisi paylasim.test.ts'te.
const paylasim = vi.hoisted(() => ({
  gorsel: undefined as { adres: string; alt: string } | undefined | "hata",
  logo: undefined as { kaynak: "ilk"; icerik: Buffer; mime: string; etiket: string } | undefined,
}));
vi.mock("../paylasim-gorseli.ts", async (orijinal) => ({
  ...(await orijinal<typeof import("../paylasim-gorseli.ts")>()),
  kaydinPaylasimGorseli: async () => {
    if (paylasim.gorsel === "hata") throw new Error("görsel okunamadı");
    return paylasim.gorsel;
  },
}));
const hataKayitlari = vi.hoisted(() => [] as unknown[]);
vi.mock("../../../izleme/hata-katmani.ts", async (orijinal) => {
  const asil = await orijinal<typeof import("../../../izleme/hata-katmani.ts")>();
  return {
    ...asil,
    hatayiKaydet: (...argumanlar: Parameters<typeof asil.hatayiKaydet>) => {
      hataKayitlari.push(argumanlar[1]);
      return asil.hatayiKaydet(...argumanlar);
    },
  };
});
vi.mock("../../magaza-ayarlari/logo.ts", async (orijinal) => ({
  ...(await orijinal<typeof import("../../magaza-ayarlari/logo.ts")>()),
  magazaLogosu: async () => paylasim.logo,
}));
const logo = {
  kaynak: "ilk" as const,
  icerik: Buffer.from("x"),
  mime: "image/png",
  etiket: "b".repeat(64),
};
afterEach(() => {
  ayar.magazaAdi = "Deneme Dükkânı";
  ayar.anaSayfa = undefined;
  paylasim.gorsel = undefined;
  paylasim.logo = undefined;
});

const metin = metinOkuyucu("tr");

// Paylaşım alanları ayrı testte ölçülür; öteki alanlar tam karşılaştırılır.
const paylasimAlanlari = { openGraph: expect.any(Object), twitter: expect.any(Object) };

// Üretici metni çalışan sitenin dilinden okur.
beforeAll(() => {
  (globalThis as Record<symbol, unknown>)[Symbol.for("cekirdek.calisanSite")] = siteKlasorunuOku(
    resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
  );
});

describe("sayfa bilgisi", () => {
  it("çerçevenin varsayılan başlığı mağaza adıdır; sayfanın başlığı kalıpla tam olarak kurulur", async () => {
    const bilgi = await vitrinSayfaKalibi();
    expect(bilgi.title).toBe("Deneme Dükkânı");
    expect(bilgi.description).toContain("Deneme Dükkânı");
    expect(await sayfaBasligi("Giriş yap")).toEqual({
      absolute: metin("vitrin.sayfaBilgisi.kalip")
        .replace("{baslik}", "Giriş yap")
        .replace("{magaza}", "Deneme Dükkânı"),
    });
  });

  it("mağaza ya da kayıt adındaki işaretler başlığı bozmaz", async () => {
    ayar.magazaAdi = "A%sB $& {baslik}";
    const { title } = await kayitSayfaBilgisi("urun", {
      ad: "Kazak $' %s",
      aciklama: null,
      adresAdi: "kazak",
      aramaBasligi: null,
      aramaAciklamasi: null,
    });
    expect(title).toEqual({
      absolute: metin("vitrin.sayfaBilgisi.kalip")
        .split("{baslik}")
        .join("Kazak $' %s")
        .split("{magaza}")
        .join("A%sB $& {baslik}"),
    });
    expect(JSON.stringify(title)).toContain("A%sB $& {baslik}");
  });

  it("kaydın açıklaması varsa o, yoksa ya da boşsa türün kalıbı kullanılır", async () => {
    expect(
      await kayitSayfaBilgisi("urun", {
        ad: "Kazak",
        aciklama: "  Yumuşak yün kazak.  ",
        adresAdi: "kazak",
        aramaBasligi: null,
        aramaAciklamasi: null,
      }),
    ).toEqual({
      ...paylasimAlanlari,
      // Kanonik adres kaydın bugünkü adresidir (kart 0372).
      alternates: { canonical: "/urun/kazak" },
      title: await sayfaBasligi("Kazak"),
      description: "Yumuşak yün kazak.",
    });
    for (const aciklama of [null, "", "   "]) {
      const bilgi = await kayitSayfaBilgisi("kategori", {
        ad: "Giyim",
        aciklama,
        adresAdi: "giyim",
        aramaBasligi: null,
        aramaAciklamasi: null,
      });
      expect(bilgi.title).toEqual(await sayfaBasligi("Giyim"));
      expect(bilgi.description).toBe(
        metin("vitrin.sayfaBilgisi.aciklama.kategori")
          .replace("{ad}", "Giyim")
          .replace("{magaza}", "Deneme Dükkânı"),
      );
    }
  });

  it("arama alanları doluyken onlar: başlık kalıba dökülür, açıklama kısaltılmaz (kart 0470)", async () => {
    const uzun = `${"Yün ".repeat(60)}kazak.`;
    const bilgi = await kayitSayfaBilgisi("urun", {
      ad: "Kazak",
      aciklama: "Kendi açıklaması.",
      adresAdi: "kazak",
      aramaBasligi: "Yün kazak, el örgüsü",
      aramaAciklamasi: uzun,
    });
    expect(bilgi.title).toEqual(await sayfaBasligi("Yün kazak, el örgüsü"));
    expect(bilgi.description).toBe(uzun);
  });

  it("ana sayfa: ayar yokken mağaza adı ve varsayılan kalıp; ayar varsa o, mağaza adı eklenmez; okunamazsa kalıp", async () => {
    const kalip = metin("vitrin.sayfaBilgisi.aciklama.varsayilan").replace(
      "{magaza}",
      "Deneme Dükkânı",
    );
    expect(await anaSayfaBilgisi()).toEqual({
      ...paylasimAlanlari,
      title: { absolute: "Deneme Dükkânı" },
      description: kalip,
    });
    ayar.anaSayfa = { aramaBasligi: "El örgüsü kazaklar", aramaAciklamasi: "Yün ve pamuk." };
    expect(await anaSayfaBilgisi()).toEqual({
      ...paylasimAlanlari,
      title: { absolute: "El örgüsü kazaklar" },
      description: "Yün ve pamuk.",
    });
    ayar.anaSayfa = { aramaAciklamasi: "Yalnız açıklama." };
    expect((await anaSayfaBilgisi()).title).toEqual({ absolute: "Deneme Dükkânı" });
    ayar.anaSayfa = "hata";
    expect(await anaSayfaBilgisi()).toEqual({
      ...paylasimAlanlari,
      title: { absolute: "Deneme Dükkânı" },
      description: kalip,
    });
  });

  it("paylaşım: kaydın başlığı ve açıklaması, kanonik adres, kaydın görseli; görsel yoksa ya da okunamazsa logo; ikisi de yoksa görselsiz", async () => {
    const kayit = {
      kimlik: "k1",
      ad: "Kupa",
      aciklama: null,
      adresAdi: "kupa",
      aramaBasligi: "Mavi kupa",
      aramaAciklamasi: "El yapımı seramik kupa.",
    };
    paylasim.gorsel = { adres: "/kapi/herkese-acik/urun-gorseli?o=x&b=tam", alt: "Önden" };
    paylasim.logo = logo;
    const bilgi = await kayitSayfaBilgisi("urun", kayit);
    expect(bilgi.openGraph).toEqual({
      type: "website",
      url: "/urun/kupa",
      title: "Mavi kupa",
      description: "El yapımı seramik kupa.",
      siteName: "Deneme Dükkânı",
      locale: "tr_TR",
      images: [{ url: "/kapi/herkese-acik/urun-gorseli?o=x&b=tam", alt: "Önden" }],
    });
    expect(bilgi.twitter).toEqual({ card: "summary_large_image" });
    // Kaydın görseli yok: logo.
    paylasim.gorsel = undefined;
    expect((await kayitSayfaBilgisi("etiket", kayit)).openGraph).toMatchObject({
      images: [{ alt: "Deneme Dükkânı", type: "image/png" }],
    });
    // Görsel okunamadı: sayfa düşmez, logo.
    paylasim.gorsel = "hata";
    hataKayitlari.length = 0;
    expect((await kayitSayfaBilgisi("kategori", kayit)).openGraph).toMatchObject({
      images: [{ alt: "Deneme Dükkânı" }],
    });
    expect(hataKayitlari).toContainEqual({ kaynak: "paylasim-gorseli" });
    // Logo da yok: görsel etiketi ve büyük kart yok.
    paylasim.gorsel = undefined;
    paylasim.logo = undefined;
    const gorselsiz = await kayitSayfaBilgisi("sayfa", kayit);
    expect(gorselsiz.openGraph).not.toHaveProperty("images");
    expect(gorselsiz.twitter).toEqual({ card: "summary" });
    // Blog yazısı makaledir.
    expect((await kayitSayfaBilgisi("blog-yazisi", kayit)).openGraph).toMatchObject({
      type: "article",
      url: "/blog/kupa",
    });
  });

  it("paylaşım: adreslerin kökü sitenin asıl adresidir, deneme adresi değil", async () => {
    const anahtar = Symbol.for("cekirdek.calisanSite");
    const ortak = globalThis as Record<symbol, unknown>;
    const onceki = ortak[anahtar] as ReturnType<typeof siteKlasorunuOku>;
    vi.stubEnv("SITE_ADRESI", "");
    ortak[anahtar] = {
      ...onceki,
      kimlik: {
        ...onceki.kimlik,
        adresler: { canli: "https://magaza.example", deneme: "https://deneme.example" },
      },
    };
    try {
      expect((await vitrinSayfaKalibi()).metadataBase?.toString()).toBe("https://magaza.example/");
    } finally {
      ortak[anahtar] = onceki;
      vi.unstubAllEnvs();
    }
  });

  it("paylaşım: ana sayfa ayarın başlığıyla ve logoyla; çerçevenin varsayılanı adres yazmaz", async () => {
    paylasim.logo = logo;
    ayar.anaSayfa = { aramaBasligi: "El örgüsü kazaklar" };
    expect((await anaSayfaBilgisi()).openGraph).toMatchObject({
      url: "/",
      title: "El örgüsü kazaklar",
      siteName: "Deneme Dükkânı",
      images: [{ alt: "Deneme Dükkânı" }],
    });
    const cerceve = await vitrinSayfaKalibi();
    expect(cerceve.openGraph).toMatchObject({ title: "Deneme Dükkânı", type: "website" });
    expect(cerceve.openGraph).not.toHaveProperty("url");
  });

  it("her türün kendi kalıbı vardır ve adla mağazayı içerir", async () => {
    for (const tur of ["kategori", "marka", "etiket", "urun"] as const) {
      const bilgi = await kayitSayfaBilgisi(tur, {
        ad: "Örnek Ad",
        aciklama: null,
        adresAdi: "ornek-ad",
        aramaBasligi: null,
        aramaAciklamasi: null,
      });
      expect(bilgi.alternates?.canonical).toBe(kayitAdresleri[tur]("ornek-ad"));
      expect(bilgi.description).toContain("Örnek Ad");
      expect(bilgi.description).toContain("Deneme Dükkânı");
      expect(bilgi.description).not.toMatch(/\{[a-z]+\}/i);
    }
  });

  it("uzun açıklama sözcük sonunda kesilir, boşluklar sadeleşir", () => {
    const uzun = `${"Pamuklu kumaşı nefes alır, ".repeat(10)}son.`;
    const kisa = aciklamaKisalt(uzun);
    expect(kisa.length).toBeLessThanOrEqual(aciklamaUzunlugu);
    expect(kisa.endsWith("…")).toBe(true);
    expect(uzun.replace(/\s+/g, " ").startsWith(kisa.slice(0, -1))).toBe(true);
    expect(kisa.slice(0, -1)).not.toMatch(/[\s,]$/);
    expect(aciklamaKisalt(" Kısa \n açıklama ")).toBe("Kısa açıklama");
    // İki birimlik harf (emoji) ortadan bölünmez, uzunluk harf sayısıdır.
    const emojili = aciklamaKisalt("😀".repeat(300));
    expect(Array.from(emojili)).toHaveLength(aciklamaUzunlugu);
    expect(emojili).toBe(`${"😀".repeat(aciklamaUzunlugu - 1)}…`);
    // Boşluksuz uzun metin de sınırı aşmaz.
    expect(aciklamaKisalt("a".repeat(300)).length).toBe(aciklamaUzunlugu);
  });
});

describe("yönlendirmenin sorgu kısmı", () => {
  it("sorgu kısmı aynen korunur, boşsa eklenmez", () => {
    expect(sorguMetni({})).toBe("");
    expect(sorguMetni({ sayfa: "2", beden: ["m", "l"], bos: undefined })).toBe(
      "?sayfa=2&beden=m&beden=l",
    );
    expect(sorguMetni({ ara: "çanta & kılıf" })).toBe("?ara=%C3%A7anta+%26+k%C4%B1l%C4%B1f");
  });
});
