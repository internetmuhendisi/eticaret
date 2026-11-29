// "Yeni site kur" komutunun kuralları (kart 0350, karar 0212): cevapların denetimi, site klasörünün yazımı (gerçek
// site doğrulamasıyla), sorular, sıradaki adım, kapasite.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { siteKlasorunuDogrula } from "../../cekirdek/ayar-semasi/site-klasoru.ts";
import { eklentiKodlari } from "../../cekirdek/kayitlar/eklentiler.ts";
import { type Adim, kurulusAdimlari } from "../kurulus-tarifi.mts";
import { kok } from "../sunucu.mts";
import {
  adimiYapildiYaz,
  type Cevaplar,
  type CevapOrtami,
  cevapHatalari,
  cevapOzeti,
  cevapSemasi,
  kapasiteHatalari,
  kapasiteSinirlari,
  kapasiteyiCoz,
  kodAdiOnerisi,
  kurulusGirdisi,
  onayGerekir,
  siradakiAdim,
  siteKlasorunuYaz,
  sorular,
} from "../yeni-site.mts";

const geciciler: string[] = [];
afterAll(() => {
  for (const klasor of geciciler) rmSync(klasor, { recursive: true, force: true });
});

const vergi = {
  siniflar: [{ ad: "%20", kargo: true, oranlar: [{ ulke: "TR", oran: "20" }] }],
};

const cevap = (ek: Record<string, unknown> = {}): Cevaplar =>
  cevapSemasi.parse({
    gorunenAd: "Çini Atölyesi",
    tur: "gercek",
    kategoriler: [{ ad: "Kupa ve Fincan" }, { ad: "Tabak" }],
    vergi,
    ayarlar: { paraBirimi: "TRY" },
    yoneticiEpostasi: "altyapi@ornek.test",
    ...ek,
  });

const ortam = (ek: Partial<CevapOrtami> = {}): CevapOrtami => ({
  proje: { siteler: ["ornek-magaza"], numaralar: { "ornek-magaza": 1 } },
  demolar: ["demo1", "demo2"],
  eklentiKodlari,
  eklentiTarifleri: [...eklentiKodlari, "sepette-kalan-hatirlatma"],
  logoVar: () => true,
  ...ek,
});

// Deponun düzeninde geçici kök: <kök>/siteler/<kod> ve <kök>/cekirdek/demolar (projedeki paketlere bağlantı).
const yaz = (c: Cevaplar) => {
  const gecici = mkdtempSync(join(tmpdir(), "yeni-site-"));
  geciciler.push(gecici);
  mkdirSync(join(gecici, "cekirdek"), { recursive: true });
  symlinkSync(join(kok, "cekirdek", "demolar"), join(gecici, "cekirdek", "demolar"));
  const klasor = join(gecici, "siteler", kodAdiOnerisi(c));
  const numara = siteKlasorunuYaz(klasor, c, "1.0.0", { "ornek-magaza": 1 }, "2026-11-29");
  const oku = (yol: string) => JSON.parse(readFileSync(join(klasor, yol), "utf8"));
  return { klasor, numara, oku };
};

describe("site klasörü", () => {
  it("demosuz gerçek mağaza: kategoriler ve vergi sitenin, kimlikte teslim bekliyor, doğrulamadan geçer", () => {
    const { klasor, numara, oku } = yaz(cevap());
    expect(numara).toBe(2);
    expect(oku("kimlik.json")).toMatchObject({
      kodAdi: "cini-atolyesi",
      gorunenAd: "Çini Atölyesi",
      tur: "gercek",
      adresler: { deneme: "https://cini-atolyesi.deneme.eticaretmagazasi.com" },
      teslimDurumu: { magazaSahibiHesabi: "bekliyor", yurtDisiAktarimBelgeleri: "bekliyor" },
    });
    expect(oku("ayarlar.json")).toEqual({ paraBirimi: "TRY" });
    expect(oku("baslangic/katalog.json").kategoriler).toEqual([
      { ad: "Kupa ve Fincan", adresAdi: "kupa-ve-fincan" },
      { ad: "Tabak", adresAdi: "tabak" },
    ]);
    expect(readFileSync(join(klasor, "KURALLAR.md"), "utf8")).toContain("Başlangıç demosu yoktur");
    const sonuc = siteKlasorunuDogrula(klasor);
    expect(sonuc.gecerli ? [] : sonuc.hatalar).toEqual([]);
  });

  it("demoyla kurulan demo site: içerik paketten, ayrı sorulan ayarlar ayarlarda, doğrulamadan geçer", () => {
    const c = cevap({
      gorunenAd: "Elektronik Deneme",
      tur: "demo",
      kategoriler: undefined,
      baslangicDemosu: "demo2",
      eklentiler: ["stoga-gelince-haber-ver"],
      temalar: ["keskin-cizgi", "canli-carsi"],
      baslangicTemasi: "keskin-cizgi",
      temaDegistirilebilir: false,
      magazaAyarlari: { havaleIptalSuresi: 2 },
    });
    const { klasor, oku } = yaz(c);
    expect(oku("kimlik.json").teslimDurumu).toEqual({
      magazaSahibiHesabi: "gerekmez",
      yurtDisiAktarimBelgeleri: "gerekmez",
    });
    expect(oku("ayarlar.json")).toEqual({
      paraBirimi: "TRY",
      baslangicDemosu: "demo2",
      eklentiler: ["stoga-gelince-haber-ver"],
      temalar: ["keskin-cizgi", "canli-carsi"],
      temaDegistirilebilir: false,
    });
    expect(oku("baslangic/tema.json")).toEqual({ tema: "keskin-cizgi" });
    expect(oku("baslangic/ayarlar.json")).toEqual({ havaleIptalSuresi: 2 });
    const sonuc = siteKlasorunuDogrula(klasor);
    expect(sonuc.gecerli ? [] : sonuc.hatalar).toEqual([]);
  });

  it("varsayılanıyla aynı ayrı ayar yazılmaz, logo marka klasörüne kopyalanır", () => {
    const logo = join(mkdtempSync(join(tmpdir(), "yeni-site-logo-")), "Logo.PNG");
    geciciler.push(join(logo, ".."));
    writeFileSync(logo, readFileSync(join(kok, "siteler", "ornek-magaza", "marka", "logo.png")));
    const { klasor, oku } = yaz(cevap({ temaDegistirilebilir: true, eklentiler: [], logo }));
    expect(oku("ayarlar.json")).toEqual({ paraBirimi: "TRY" });
    expect(readFileSync(join(klasor, "marka", "logo.png")).equals(readFileSync(logo))).toBe(true);
  });

  it("var olan klasöre yazmaz", () => {
    const { klasor } = yaz(cevap());
    expect(() => siteKlasorunuYaz(klasor, cevap(), "1.0.0", {}, "2026-11-29")).toThrow("zaten var");
  });
});

describe("cevapların denetimi", () => {
  it("geçerli cevap", () => {
    expect(cevapHatalari(cevap(), ortam())).toEqual([]);
  });

  it("karar 0212: demoyla kategori, olmayan demo", () => {
    expect(cevapHatalari(cevap({ baslangicDemosu: "demo1" }), ortam())).toEqual([
      expect.stringContaining("kategoriler: demoyla kurulan sitede"),
    ]);
    expect(
      cevapHatalari(cevap({ kategoriler: undefined, baslangicDemosu: "demo9" }), ortam()),
    ).toEqual(['baslangicDemosu: "demo9" diye bir demo paketi yok.']);
  });

  it("eklentinin tarifi yoksa ya da çekirdekte kurulu değilse durur, aynı eklenti iki kez yazılmaz", () => {
    expect(cevapHatalari(cevap({ eklentiler: ["uydurma"] }), ortam())).toEqual([
      'eklentiler: "uydurma" eklentisinin tarifi yok (eklentiler/uydurma.md).',
    ]);
    expect(cevapHatalari(cevap({ eklentiler: ["sepette-kalan-hatirlatma"] }), ortam())).toEqual([
      'eklentiler: "sepette-kalan-hatirlatma" çekirdekte kurulu değil; önce /eklenti-ekle sepette-kalan-hatirlatma.',
    ]);
    expect(cevapHatalari(cevap({ eklentiler: ["kartla-odeme", "kartla-odeme"] }), ortam())).toEqual(
      ["eklentiler: aynı eklenti iki kez yazılmış."],
    );
  });

  it("ayrı sorulan ayar ayarlar içinde verilmez", () => {
    expect(
      cevapHatalari(cevap({ ayarlar: { paraBirimi: "TRY", temalar: ["canli-carsi"] } }), ortam()),
    ).toEqual(["ayarlar: temalar: kendi sorusuyla verilir, ayarlar içinde değil."]);
  });

  it("karar 0212: kişisel veri taşıyabilen mağaza bilgisi verilmez; bilinmeyen, ayrı sorulan, geçersiz ve varsayılan değer", () => {
    expect(
      cevapHatalari(
        cevap({
          magazaAyarlari: {
            saticiBilgileri: { ulke: "TR", isletmeTuru: "sahis", unvan: "X" },
            iletisimEpostasi: "a@ornek.test",
            uydurma: 1,
            logo: "x",
            havaleIptalSuresi: -1,
            vergiAcik: true,
          },
        }),
        ortam(),
      ),
    ).toEqual([
      expect.stringMatching(/^magazaAyarlari: saticiBilgileri: kişisel veri/),
      expect.stringMatching(/^magazaAyarlari: iletisimEpostasi: kişisel veri/),
      "magazaAyarlari: uydurma: mağaza sahibinin ayarı değil.",
      "magazaAyarlari: logo: kendi sorusuyla verilir, magazaAyarlari içinde değil.",
      expect.stringMatching(/^magazaAyarlari: havaleIptalSuresi: /),
      "magazaAyarlari: vergiAcik: varsayılanıyla aynı, yazılmaz.",
    ]);
  });

  it("logo, başlangıç teması ve kullanılmış kod adı", () => {
    expect(cevapHatalari(cevap({ logo: "/x/logo.gif" }), ortam())).toEqual([
      "logo: uzantısı .png, .jpg, .jpeg, .webp olmalı.",
    ]);
    expect(cevapHatalari(cevap({ logo: "/x/logo.png" }), ortam({ logoVar: () => false }))).toEqual([
      "logo: /x/logo.png bulunamadı.",
    ]);
    expect(
      cevapHatalari(cevap({ temalar: ["canli-carsi"], baslangicTemasi: "keskin-cizgi" }), ortam()),
    ).toEqual(["baslangicTemasi: temalar listesinde olmalı."]);
    expect(cevapHatalari(cevap({ kodAdi: "ornek-magaza" }), ortam())).toEqual([
      "kodAdi: siteler/ornek-magaza klasörü var",
      "kodAdi: ornek-magaza site numaraları dosyasında var (numara 1)",
    ]);
  });

  it("tarifin girdi denetimi: ayarlar içinde varsayılanıyla aynı değer", () => {
    const girdi = kurulusGirdisi(cevap({ ayarlar: { paraBirimi: "TRY", dil: "tr" } }), "1.0.0");
    expect(girdi.ayarlar).toEqual({ paraBirimi: "TRY", dil: "tr" });
    expect(() =>
      siteKlasorunuYaz(
        join(tmpdir(), "yok-0350"),
        cevap({ ayarlar: { paraBirimi: "TRY", dil: "tr" } }),
        "1.0.0",
        {},
        "x",
      ),
    ).toThrow("dil: varsayılanıyla aynı");
  });
});

describe("sorular", () => {
  const liste = sorular(["demo1", "demo2"], eklentiKodlari);
  const kodlar = liste.map((s) => s.kod);

  it("ürün soruları, şemanın ayarları açıklaması ve varsayılanıyla", () => {
    expect(kodlar).toEqual(
      expect.arrayContaining([
        "gorunenAd",
        "tur",
        "asilAdres",
        "baslangicDemosu",
        "kategoriler",
        "eklentiler",
        "temalar",
        "temaDegistirilebilir",
        "yoneticiEpostasi",
        "ayarlar.dil",
        "magazaAyarlari.havaleIptalSuresi",
      ]),
    );
    expect(liste.find((s) => s.kod === "ayarlar.paraBirimi")?.not).toBe("varsayılanı yok");
    expect(liste.find((s) => s.kod === "ayarlar.dil")?.varsayilan).toBe("tr");
    expect(liste.find((s) => s.kod === "ayarlar.dil")?.soru).not.toBe("dil");
  });

  it("karar 0212: kişisel veri taşıyabilen ve ayrı sorulan ayar listede yok; mağaza sahibinin bilgisi sorulmaz", () => {
    for (const kod of [
      "magazaAyarlari.saticiBilgileri",
      "magazaAyarlari.iletisimEpostasi",
      "magazaAyarlari.logo",
      "ayarlar.temalar",
      "ayarlar.baslangicDemosu",
    ]) {
      expect(kodlar).not.toContain(kod);
    }
    expect(kodlar.filter((k) => /sahib/i.test(k))).toEqual([]);
  });
});

describe("sıradaki adım", () => {
  const c = cevap();
  const kodlar = (a: readonly Adim[]) => a.map((x) => x.kod);

  it("baştan başlar; onay isteyen adım onaysız çalışmaz, onayla çalışır", () => {
    expect(siradakiAdim(c, undefined, [])).toMatchObject({
      tur: "calistir",
      adim: { kod: "kod-adi" },
    });
    let durum = { ozet: cevapOzeti(c), yapilan: [] as string[] };
    for (const kod of ["kod-adi", "kapasite", "numara", "site-klasoru", "dogrulama"] as const) {
      durum = adimiYapildiYaz(durum, kod);
    }
    expect(siradakiAdim(c, durum, [])).toMatchObject({
      tur: "onay-gerekli",
      adim: { kod: "kayit-ve-hat" },
    });
    expect(siradakiAdim(c, durum, ["kayit-ve-hat"])).toMatchObject({
      tur: "calistir",
      adim: { kod: "kayit-ve-hat" },
    });
  });

  it("asıl adresi olmayan sitede alan adı adımı atlanır, olan sitede onay ister", () => {
    const yapilan = { ozet: cevapOzeti(c), yapilan: kodlar(kurulusAdimlari.slice(0, 6)) };
    expect(siradakiAdim(c, yapilan, [])).toMatchObject({ tur: "calistir", adim: { kod: "yayin" } });
    const asil = cevap({ asilAdres: "https://cini.eticaretmagazasi.com" });
    expect(
      siradakiAdim(asil, { ozet: cevapOzeti(asil), yapilan: yapilan.yapilan }, []),
    ).toMatchObject({ tur: "onay-gerekli", adim: { kod: "alan-adi" } });
  });

  it("hata izleme başka siteleri etkilediği için, yedek ve ana dal geri alınamadığı için onay ister", () => {
    const onaylilar = kurulusAdimlari.filter(onayGerekir).map((a) => a.kod);
    expect(onaylilar).toEqual(["kayit-ve-hat", "alan-adi", "yedek", "hata-izleme", "ana-dal"]);
    const once = kurulusAdimlari.slice(
      0,
      kurulusAdimlari.findIndex((a) => a.kod === "hata-izleme"),
    );
    expect(
      siradakiAdim(c, { ozet: cevapOzeti(c), yapilan: kodlar(once) }, ["yedek"]),
    ).toMatchObject({ tur: "onay-gerekli", adim: { kod: "hata-izleme" } });
  });

  it("cevaplar değişince durur, hepsi yapılınca biter, yapılan adım iki kez yazılmaz", () => {
    expect(
      siradakiAdim(cevap({ gorunenAd: "Başka" }), { ozet: cevapOzeti(c), yapilan: [] }, []),
    ).toEqual({
      tur: "ozet-tutmuyor",
    });
    const hepsi = { ozet: cevapOzeti(c), yapilan: kodlar(kurulusAdimlari) };
    expect(siradakiAdim(c, hepsi, [])).toEqual({ tur: "bitti" });
    expect(adimiYapildiYaz(hepsi, "yayin").yapilan).toEqual(hepsi.yapilan);
  });

  it("özet alanların sırasından bağımsız, değerden bağımlı", () => {
    const a = cevapSemasi.parse({ ...cevap(), ayarlar: { paraBirimi: "TRY", dil: "tr" } });
    const b = cevapSemasi.parse({ ...cevap(), ayarlar: { dil: "tr", paraBirimi: "TRY" } });
    expect(cevapOzeti(a)).toBe(cevapOzeti(b));
    expect(cevapOzeti(a)).not.toBe(cevapOzeti(cevap()));
  });
});

describe("kapasite", () => {
  const gb = 1024 ** 3;

  it("çıktı okunur, eksik çıktı ölçülemedi sayılır", () => {
    expect(kapasiteyiCoz("bellek=3221225472\ndisk=41\nbos=60000000000\n")).toEqual({
      bellekKullanilabilir: 3 * gb,
      diskYuzde: 41,
      diskBos: 60_000_000_000,
    });
    expect(kapasiteyiCoz("bellek=1\ndisk=2\n")).toBeUndefined();
    expect(kapasiteHatalari(undefined)).toEqual(["kapasite ölçülemedi"]);
  });

  it("yeterli bellek ve disk geçer; sınırın altı ve dolu disk durur", () => {
    const yeter = {
      bellekKullanilabilir: kapasiteSinirlari.bellek,
      diskYuzde: 79,
      diskBos: 5 * gb,
    };
    expect(kapasiteHatalari(yeter)).toEqual([]);
    expect(
      kapasiteHatalari({ ...yeter, bellekKullanilabilir: kapasiteSinirlari.bellek - 1 }),
    ).toEqual([expect.stringContaining("kullanılabilir bellek")]);
    expect(kapasiteHatalari({ ...yeter, diskYuzde: 80 })).toEqual([
      "disk %80 dolu, %80'in altında olmalı",
    ]);
    expect(kapasiteHatalari({ ...yeter, diskBos: 5 * gb - 1 })).toEqual([
      expect.stringContaining("diskte"),
    ]);
  });
});
