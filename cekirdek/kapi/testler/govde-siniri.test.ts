// Genel gövde sınırı (kart 0289, karar 0221): kapı JSON ve form gövdesini sınırla okur; sınır uçların izin verdiği en
// büyük gerçek gövdenin üstündedir.
import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { blogSinirlari } from "../../kayitlar/blog.ts";
import { galeriSinirlari } from "../../kayitlar/gorsel.ts";
import { herkeseAcik } from "../../kayitlar/izinler.ts";
import { govdeSinirlari, hataKodlari } from "../../kayitlar/kapi.ts";
import { ozellikSinirlari } from "../../kayitlar/ozellik.ts";
import { sabitSayfaSinirlari } from "../../kayitlar/sayfa.ts";
import { varyantSinirlari } from "../../kayitlar/urun.ts";
import { yasalMetinSiniri } from "../../kayitlar/yasal-metinler.ts";
import { kategoriSiralamaSemasi } from "../../moduller/kategori/semalar.ts";
import { panelFiyatStokSemasi } from "../../moduller/urun/panel-fiyat-stok.ts";
import { panelGaleriSemasi } from "../../moduller/urun/panel-galeri.ts";
import {
  stokKoduEnCok,
  urunDegisikligi,
  urunDegisikligiSemasi,
  varyantKaydi,
} from "../../moduller/urun/semalar.ts";
import { topluUygulamaSemasi } from "../../moduller/urun/toplu-duzenleme.ts";
import nextAyari from "../../uygulama/next.config.ts";
import { ucTanimla } from "../uc.ts";

const sinir = govdeSinirlari.enCokBayt;

const istek = (govde: BodyInit, basliklar: Record<string, string> = {}) =>
  new Request("http://yerel/kapi/herkese-acik/govde", {
    method: "POST",
    body: govde,
    headers: { "content-type": "application/json", ...basliklar },
    // Akışlı gövde için (Node'un Request'i ister).
    duplex: "half",
  } as RequestInit);

const ornekUc = (isle: (girdi: { ad: string }) => Promise<unknown>) =>
  ucTanimla({
    giris: "herkese-acik",
    temaDemosunda: "acik",
    sema: z.strictObject({ ad: z.string() }),
    izin: herkeseAcik,
    sinir: "genel",
    isle,
  });

// Okunan baytı sayan akış.
const sayanGovde = (parca: number, toplam: number) => {
  const okunan = { bayt: 0 };
  const akis = new ReadableStream<Uint8Array>({
    pull: (denetim) => {
      if (okunan.bayt >= toplam) {
        denetim.close();
        return;
      }
      okunan.bayt += parca;
      denetim.enqueue(new Uint8Array(parca).fill(0x20));
    },
  });
  return { akis, okunan };
};

describe("kapının gövde sınırı", () => {
  it("sınırı aşan uzunluk bildiren gövde okunmadan 413 ve govde-cok-buyuk alır, servis çağrılmaz", async () => {
    const isle = vi.fn(async () => ({}));
    const { akis, okunan } = sayanGovde(64 * 1024, sinir + 1);
    const yanit = await ornekUc(isle)(istek(akis, { "content-length": String(sinir + 1) }));
    expect(yanit.status).toBe(413);
    expect(hataKodlari["govde-cok-buyuk"]).toBe(413);
    expect(await yanit.json()).toEqual({ basarili: false, hata: { kod: "govde-cok-buyuk" } });
    // Request akışın başını önceden okuyabilir: en çok bir parça.
    expect(okunan.bayt).toBeLessThanOrEqual(64 * 1024);
    expect(isle).not.toHaveBeenCalled();
  });

  it("uzunluk bildirmeyen gövde sınırı aşınca okuma kesilir", async () => {
    const isle = vi.fn(async () => ({}));
    const parca = 256 * 1024;
    const { akis, okunan } = sayanGovde(parca, sinir * 4);
    const yanit = await ornekUc(isle)(istek(akis));
    expect(yanit.status).toBe(413);
    expect(okunan.bayt).toBeLessThanOrEqual(sinir + 2 * parca);
    expect(isle).not.toHaveBeenCalled();
  });

  it("sınıra eşit gövde okunur ve şemadan geçer; Türkçe harfler bölünmez", async () => {
    const kabuk = JSON.stringify({ ad: "" }).length;
    // "ş" iki bayttır; tek kalan bayt bir ASCII harfle dolar: gövde tam sınırda biter.
    const ad = "a".repeat((sinir - kabuk) % 2) + "ş".repeat(Math.floor((sinir - kabuk) / 2));
    const govde = JSON.stringify({ ad });
    expect(Buffer.byteLength(govde)).toBe(sinir);
    const yanit = await ornekUc(async (girdi) => girdi.ad.length)(istek(govde));
    expect(yanit.status).toBe(200);
    expect(await yanit.json()).toEqual({ basarili: true, veri: ad.length });
  });

  it("JSON'un kendi değeri sınır işaretiyle karışmaz", async () => {
    const yanit = await ornekUc(async () => ({}))(istek(JSON.stringify("cok-buyuk")));
    expect(yanit.status).toBe(400);
  });

  it("dış kuruluşun form gövdesi de aynı sınırla okunur", async () => {
    const uc = ucTanimla({
      giris: "herkese-acik",
      temaDemosunda: "acik",
      disKurulus: true,
      sema: z.strictObject({ token: z.string() }),
      izin: herkeseAcik,
      sinir: "bildirim",
      isle: async ({ token }) => token.length,
    });
    const form = (deger: string) =>
      new Request("http://yerel/kapi/herkese-acik/donus", {
        method: "POST",
        body: `token=${deger}`,
        headers: { "content-type": "application/x-www-form-urlencoded" },
      });
    expect((await uc(form("abc"))).status).toBe(200);
    expect((await uc(form("a".repeat(sinir)))).status).toBe(413);
  });

  it("metin gövdesi baytları değiştirilmeden verilir ve aynı sınırla okunur (kart 0430)", async () => {
    const isle = vi.fn(async ({ metin }: { metin: string }) => metin.length);
    const uc = ucTanimla({
      giris: "herkese-acik",
      temaDemosunda: "acik",
      disKurulus: true,
      govde: "metin",
      sema: z.strictObject({ metin: z.string() }),
      izin: herkeseAcik,
      sinir: "bildirim",
      isle,
    });
    // JSON.parse ve stringify boşluğu, anahtar sırasını ve kaçışı değiştirirdi: imza bu baytlarla kurulur.
    const ham = '{ "b":1,"a" : "\\u00e7ğ" }\n';
    expect((await uc(istek(ham))).status).toBe(200);
    expect(isle.mock.calls[0]?.[0]).toEqual({ metin: ham });
    expect((await uc(istek("x".repeat(sinir + 1)))).status).toBe(413);
  });
});

// En büyük gerçek gövde: uç şemalarının ve servislerin kabul ettiği en büyük değerlerle kurulur. Her harf JSON'da en
// çok yer tutan biçimde yazılır: denetim karakteri ("\u0001", 6 bayt) kayıt metninde serbesttir.
const harf = "\u0001";
const metin = (uzunluk: number) => harf.repeat(uzunluk);
const bayt = (deger: unknown) => Buffer.byteLength(JSON.stringify(deger));
const kimlik = () => randomUUID();

const enBuyukUrunGovdesi = () => {
  const urun = {
    ad: metin(200),
    kisaAciklama: metin(1000),
    uzunAciklama: metin(100_000),
    stokKodu: metin(stokKoduEnCok),
    kategoriler: Array.from({ length: 50 }, kimlik),
    etiketler: Array.from({ length: 50 }, kimlik),
    ilgiliUrunler: Array.from({ length: 20 }, kimlik),
    marka: kimlik(),
    vergiSinifi: kimlik(),
    ozellikler: Array.from({ length: ozellikSinirlari.ozellik }, () => ({
      ozellik: kimlik(),
      deger: metin(ozellikSinirlari.metin),
    })),
  };
  const degerSayisi = Math.floor(varyantSinirlari.birlesim ** (1 / varyantSinirlari.secenek));
  const varyant = {
    secenekler: Array.from({ length: varyantSinirlari.secenek }, () => ({
      kimlik: kimlik(),
      ad: metin(100),
      degerler: Array.from({ length: varyantSinirlari.deger }, () => ({
        kimlik: kimlik(),
        ad: metin(100),
      })),
    })),
    birlesimler: Array.from({ length: varyantSinirlari.birlesim }, (_, i) => ({
      degerler: [i % degerSayisi, Math.floor(i / degerSayisi) % degerSayisi, 0],
      stokKodu: metin(stokKoduEnCok),
      agirlikGram: 999_999,
      gorsel: kimlik(),
    })),
    gorulen: {
      secenekler: Array.from({ length: varyantSinirlari.secenek * 2 }, kimlik),
      degerler: Array.from(
        { length: varyantSinirlari.secenek * varyantSinirlari.deger * 2 },
        kimlik,
      ),
    },
  };
  const fiyatStok = {
    fiyatGirisi: "vergi-dahil",
    indirimBaslangici: "2026-11-30T10:00",
    indirimBitisi: "2026-12-30T10:00",
    sebep: "diger",
    not: metin(1000),
    birimler: Array.from({ length: varyantSinirlari.birlesim }, (_, i) => ({
      yer: `birlesimler.${i}`,
      birim: kimlik(),
      ortakZaman: true,
      birlesim: [1, 2, 3],
      satisFiyati: "9".repeat(40),
      indirimliFiyat: "9".repeat(40),
      stok: { gorulen: 1_000_000, yeni: "9".repeat(20) },
    })),
  };
  const galeri = {
    gorulen: Array.from({ length: galeriSinirlari.oge }, kimlik),
    ogeler: Array.from({ length: galeriSinirlari.oge }, () => ({
      kimlik: kimlik(),
      alternatifMetin: metin(galeriSinirlari.alternatifMetin),
    })),
  };
  return { urun, varyant, fiyatStok, galeri };
};

describe("Next.js'in ara katmanı", () => {
  it("kapı dışındaki sayfalarda gövdeyi kapının sınırından fazla belleğe almaz (bağımsız kontrolün bulgusu)", () => {
    // Varsayılanı 10 MB'tır; aşan gövde kesilir. Kapı ara katmanın eşlemesinin dışındadır.
    expect(nextAyari.experimental?.proxyClientMaxBodySize).toBe(sinir);
  });
});

describe("sınırın ölçümü", () => {
  it("ürün ekranının en büyük gövdesi şemalardan geçer ve sınırın altındadır", () => {
    const { urun, varyant, fiyatStok, galeri } = enBuyukUrunGovdesi();
    expect(urunDegisikligi.safeParse(urun).success).toBe(true);
    expect(varyantKaydi.safeParse(varyant).success).toBe(true);
    expect(panelFiyatStokSemasi.safeParse(fiyatStok).success).toBe(true);
    expect(panelGaleriSemasi.safeParse(galeri).success).toBe(true);
    const govde = { kimlik: kimlik(), urun, varyant, fiyatStok, galeri };
    expect(urunDegisikligiSemasi.safeParse(govde).success).toBe(true);
    const boyut = bayt(govde);
    // Ölçülen boyut (karar 0221): yaklaşık 1,4 MB; Türkçe metinle (iki baytlık harf) yarısından az.
    expect(boyut).toBeGreaterThan(1_200_000);
    expect(boyut).toBeLessThan(sinir);
  });

  it("öteki büyük gövdeler (blog, sabit sayfa, yasal metin, kategori sıralaması) ürünün altındadır", () => {
    const urun = bayt(enBuyukUrunGovdesi());
    const govdeler = {
      blog: {
        kimlik: kimlik(),
        yazi: { icerik: metin(blogSinirlari.icerik), ozet: metin(blogSinirlari.ozet) },
      },
      sayfa: { kimlik: kimlik(), sayfa: { icerik: metin(sabitSayfaSinirlari.icerik) } },
      yasal: {
        kod: "mesafeli-satis",
        gorulen: kimlik(),
        sablon: metin(yasalMetinSiniri),
        not: metin(500),
      },
      kategori: { ust: null, kimlikler: Array.from({ length: 10_000 }, kimlik) },
    };
    expect(kategoriSiralamaSemasi.safeParse(govdeler.kategori).success).toBe(true);
    for (const [ad, govde] of Object.entries(govdeler)) {
      expect(bayt(govde), ad).toBeLessThan(urun);
    }
  });

  it("toplu düzenlemenin uygulaması (bir sayfa ürün, her birinde en çok birleşim) sınırın altındadır", () => {
    // Bağımsız kontrolün bulgusu: ekran görülen değerleri ürün ve birim kimliğiyle gönderir.
    const urunler = Array.from({ length: 100 }, kimlik);
    const govde = {
      urunler,
      duzenleme: {
        islem: "stok",
        yontem: "ekle",
        miktar: "9".repeat(20),
        sebep: "diger",
        not: metin(1000),
      },
      gorulen: Object.fromEntries(
        urunler.map((urun) => [
          urun,
          Object.fromEntries(
            Array.from({ length: varyantSinirlari.birlesim }, () => [
              kimlik(),
              { satis: Number.MAX_SAFE_INTEGER, indirimli: Number.MAX_SAFE_INTEGER },
            ]),
          ),
        ]),
      ),
    };
    expect(topluUygulamaSemasi.safeParse(govde).success).toBe(true);
    // Ölçülen boyut (karar 0221): yaklaşık 1,1 MB.
    expect(bayt(govde)).toBeLessThan(sinir);
  });
});
