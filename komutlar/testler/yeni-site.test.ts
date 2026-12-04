// "Yeni site kur" komutunun kuralları (kart 0350, karar 0212): cevapların denetimi, site klasörünün yazımı (gerçek
// site doğrulamasıyla), sorular, sıradaki adım, kapasite.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { siteKlasorunuDogrula } from "../../cekirdek/ayar-semasi/site-klasoru.ts";
import { eklentiKodlari } from "../../cekirdek/kayitlar/eklentiler.ts";
import { type Adim, kurulusAdimlari } from "../kurulus-tarifi.mts";
import { kok } from "../sunucu.mts";
import {
  adimiYapildiYaz,
  adimPlani,
  type Cevaplar,
  type CevapOrtami,
  cevapHatalari,
  cevapOzeti,
  cevapSemasi,
  type KayitGozlemi,
  kapasiteHatalari,
  kapasiteSinirlari,
  kapasiteyiCoz,
  kayitIslemleri,
  kodAdiOnerisi,
  kurulusGirdisi,
  onayGerekir,
  onDogrulama,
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
    magazaAyarlari: { vergiAdi: "Deneme Vergisi" },
    yoneticiEpostasi: "altyapi@ornek.test",
    magazaSahibi: { ad: "Ayşe Yılmaz", eposta: "ayse@ornek.test" },
    ...ek,
  });

const ortam = (ek: Partial<CevapOrtami> = {}): CevapOrtami => ({
  proje: { siteler: ["ornek-magaza"], numaralar: { "ornek-magaza": 1 } },
  demolar: ["demo1", "demo2"],
  eklentiKodlari,
  eklentiTarifleri: [...eklentiKodlari, "sepette-kalan-hatirlatma"],
  logoVar: () => true,
  cekirdekSurumu: "1.0.0",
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
      teslimDurumu: {
        magazaSahibiHesabi: "bekliyor",
        yurtDisiAktarimBelgeleri: "bekliyor",
        hukukcuOnayi: "bekliyor",
      },
    });
    expect(oku("ayarlar.json")).toEqual(gercekAyarlari(oku("kimlik.json").kodAdi));
    expect(oku("baslangic/katalog.json").kategoriler).toEqual([
      { ad: "Kupa ve Fincan", adresAdi: "kupa-ve-fincan" },
      { ad: "Tabak", adresAdi: "tabak" },
    ]);
    expect(readFileSync(join(klasor, "KURALLAR.md"), "utf8")).toContain("Demo yoktur");
    const sonuc = siteKlasorunuDogrula(klasor);
    expect(sonuc.gecerli ? [] : sonuc.hatalar).toEqual([]);
  });

  it("karar 0212: demolu gerçek mağazada başlangıç demosu yazılmaz, kategoriler sitenin, KURALLAR.md içe aktarmayı söyler", () => {
    const { klasor, oku } = yaz(cevap({ demo: { kod: "demo2", ornekUrunler: true } }));
    expect(oku("ayarlar.json")).toEqual(gercekAyarlari(oku("kimlik.json").kodAdi));
    expect(oku("baslangic/katalog.json").kategoriler).toHaveLength(2);
    expect(readFileSync(join(klasor, "KURALLAR.md"), "utf8")).toContain(
      "`demo2` demosu Demolar ekranının içe aktarmasıyla örnek ürünleriyle",
    );
    // Mağaza sahibinin adı ve e-postası site klasörüne girmez.
    for (const dosya of ["kimlik.json", "ayarlar.json", "KURALLAR.md"]) {
      const icerik = readFileSync(join(klasor, dosya), "utf8");
      expect(icerik).not.toContain("ayse@ornek.test");
      expect(icerik).not.toContain("Ayşe");
    }
  });

  it("demoyla kurulan demo site: içerik paketten, ayrı sorulan ayarlar ayarlarda, doğrulamadan geçer", () => {
    const c = cevap({
      gorunenAd: "Elektronik Deneme",
      tur: "demo",
      kategoriler: undefined,
      magazaSahibi: undefined,
      demo: { kod: "demo2" },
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
      hukukcuOnayi: "gerekmez",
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
    expect(oku("ayarlar.json")).toEqual(gercekAyarlari(oku("kimlik.json").kodAdi));
    expect(readFileSync(join(klasor, "marka", "logo.png")).equals(readFileSync(logo))).toBe(true);
  });

  it("var olan klasöre yazmaz", () => {
    const { klasor } = yaz(cevap());
    expect(() => siteKlasorunuYaz(klasor, cevap(), "1.0.0", {}, "2026-11-29")).toThrow("zaten var");
  });
});

const sira0060 = (adimlar: typeof kurulusAdimlari) => {
  const sira = adimlar.map((a) => a.kod);
  return sira.indexOf("eposta-anahtari") < sira.indexOf("yayin");
};

// Kart 0060, karar 0225: gerçek mağazanın ayarına e-posta hizmeti ve altyapının posta alan adındaki adres yazılır.
const gercekAyarlari = (kodAdi: string) => ({
  paraBirimi: "TRY",
  epostaHizmeti: "resend",
  epostaGonderenAdresi: `${kodAdi}@posta.eticaretmagazasi.com`,
});

describe("cevapların denetimi", () => {
  it("geçerli cevap", () => {
    expect(cevapHatalari(cevap(), ortam())).toEqual([]);
  });

  it("karar 0212: gerçek mağazada demo kategorilerle ve örnek ürün sorusuyla, demo sitede kategorisiz", () => {
    expect(cevapHatalari(cevap({ demo: { kod: "demo1", ornekUrunler: true } }), ortam())).toEqual(
      [],
    );
    expect(cevapHatalari(cevap({ demo: { kod: "demo1" } }), ortam())).toEqual([
      "demo.ornekUrunler: örnek ürünlerin gelip gelmeyeceği yazılmalı.",
    ]);
    expect(cevapHatalari(cevap({ demo: { kod: "demo9", ornekUrunler: false } }), ortam())).toEqual([
      'demo: "demo9" diye bir demo paketi yok.',
    ]);
    const demoSite = { tur: "demo", magazaSahibi: undefined };
    expect(cevapHatalari(cevap({ ...demoSite, demo: { kod: "demo1" } }), ortam())).toEqual([
      expect.stringContaining("kategoriler: demo sitede demonun kategorileri kalır"),
    ]);
    expect(
      cevapHatalari(
        cevap({ ...demoSite, kategoriler: undefined, demo: { kod: "demo1", ornekUrunler: true } }),
        ortam(),
      ),
    ).toEqual([expect.stringContaining("demo.ornekUrunler: demo sitede sorulmaz")]);
  });

  it("karar 0212: Demolar ekranı kapalı ya da listede olmayan demo içe aktarılmaz", () => {
    const demo = { kod: "demo1", ornekUrunler: true };
    expect(
      cevapHatalari(cevap({ demo, ayarlar: { paraBirimi: "TRY", demolarEkrani: false } }), ortam()),
    ).toContainEqual("demo: Demolar ekranı kapalı sitede demo içe aktarılamaz.");
    expect(
      cevapHatalari(
        cevap({ demo, ayarlar: { paraBirimi: "TRY", kullanilabilirDemolar: ["demo2"] } }),
        ortam(),
      ),
    ).toContainEqual('demo: "demo1" kullanilabilirDemolar listesinde olmalı.');
  });

  it("karar 0212: gerçek mağazada mağaza sahibi zorunlu, demo sitede yok, yönetici e-postasından farklı", () => {
    expect(cevapHatalari(cevap({ magazaSahibi: undefined }), ortam())).toEqual([
      expect.stringContaining("magazaSahibi: gerçek mağazada"),
    ]);
    expect(cevapHatalari(cevap({ tur: "demo", kategoriler: undefined }), ortam())).toEqual([
      "magazaSahibi: demo sitede mağaza sahibi yoktur.",
    ]);
    expect(
      cevapHatalari(cevap({ magazaSahibi: { ad: "Ayşe", eposta: "altyapi@ornek.test" } }), ortam()),
    ).toEqual([expect.stringContaining("magazaSahibi.eposta: altyapı sahibinin")]);
    // Ad yöneticinin adının kuralıyla: satır sonu taşımaz.
    expect(
      cevapSemasi.safeParse({ ...cevap(), magazaSahibi: { ad: "A\nB", eposta: "a@b.test" } })
        .success,
    ).toBe(false);
  });

  it("eklentinin tarifi yoksa ya da çekirdekte kurulu değilse durur, aynı eklenti iki kez yazılmaz", () => {
    // Şemanın kendi hatası da yanında gelir (tarifin girdi denetimi); komutun yol gösteren hatası aranır.
    expect(cevapHatalari(cevap({ eklentiler: ["uydurma"] }), ortam())).toContainEqual(
      'eklentiler: "uydurma" eklentisinin tarifi yok (eklentiler/uydurma.md).',
    );
    expect(
      cevapHatalari(cevap({ eklentiler: ["sepette-kalan-hatirlatma"] }), ortam()),
    ).toContainEqual(
      'eklentiler: "sepette-kalan-hatirlatma" çekirdekte kurulu değil; önce /eklenti-ekle sepette-kalan-hatirlatma.',
    );
    expect(
      cevapHatalari(cevap({ eklentiler: ["kartla-odeme", "kartla-odeme"] }), ortam()),
    ).toContainEqual("eklentiler: aynı eklenti iki kez yazılmış.");
    expect(cevapHatalari(cevap({ eklentiler: ["kartla-odeme"] }), ortam())).toEqual([]);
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
            bankaHesaplari: [],
            uydurma: 1,
            logo: "x",
            havaleIptalSuresi: -1,
            vergiAcik: true,
            vergiAdi: "Deneme Vergisi",
          },
        }),
        ortam(),
      ),
    ).toEqual([
      expect.stringMatching(/^magazaAyarlari: saticiBilgileri: kişisel veri/),
      expect.stringMatching(/^magazaAyarlari: iletisimEpostasi: kişisel veri/),
      expect.stringMatching(/^magazaAyarlari: bankaHesaplari: kişisel veri/),
      "magazaAyarlari: uydurma: mağaza sahibinin ayarı değil.",
      "magazaAyarlari: logo: kendi sorusuyla verilir, magazaAyarlari içinde değil.",
      expect.stringMatching(/^magazaAyarlari: havaleIptalSuresi: /),
      "magazaAyarlari: vergiAcik: varsayılanıyla aynı, yazılmaz.",
    ]);
  });

  it("vergi sınıfı verilince vergi adı zorunlu; vergisiz sitede istenmez (sunucu denemesinin bulgusu)", () => {
    expect(cevapHatalari(cevap({ magazaAyarlari: {} }), ortam())).toEqual([
      "magazaAyarlari.vergiAdi: vergi sınıfı verilince vergi adı da yazılmalı.",
    ]);
    expect(cevapHatalari(cevap({ vergi: undefined, magazaAyarlari: {} }), ortam())).toEqual([]);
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

  it("tarifin girdi denetimi baştan: asıl adres, ayar şeması ve varsayılan değer", () => {
    expect(
      cevapHatalari(cevap({ asilAdres: "http://cini.eticaretmagazasi.com" }), ortam()),
    ).toEqual([expect.stringMatching(/^asıl adres: /)]);
    expect(cevapHatalari(cevap({ ayarlar: { paraBirimi: "TRY", dil: 5 } }), ortam())).toEqual([
      expect.stringMatching(/^ayarlar: dil: /),
    ]);
    expect(cevapHatalari(cevap({ ayarlar: { paraBirimi: "TRY", dil: "tr" } }), ortam())).toEqual([
      "ayarlar: dil: varsayılanıyla aynı, yazılmaz",
    ]);
  });

  it("tarifin girdi denetimi: ayarlar içinde varsayılanıyla aynı değer", () => {
    const girdi = kurulusGirdisi(cevap({ ayarlar: { paraBirimi: "TRY", dil: "tr" } }), "1.0.0");
    expect(girdi.ayarlar).toEqual({ ...gercekAyarlari(girdi.kodAdi), dil: "tr" });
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
        "magazaSahibi",
        "demo",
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
    expect(liste.find((s) => s.kod === "ayarlar.bakimMetni")).toMatchObject({
      not: "varsayılan boş",
    });
    expect(liste.find((s) => s.kod === "ayarlar.bakimMetni")).not.toHaveProperty("varsayilan");
    expect(liste.find((s) => s.kod === "ayarlar.dil")?.soru).not.toBe("dil");
  });

  it("karar 0212: kişisel veri taşıyabilen ve ayrı sorulan ayar listede yok; mağaza sahibinin bilgisi kendi sorusuyla", () => {
    for (const kod of [
      "magazaAyarlari.saticiBilgileri",
      "magazaAyarlari.iletisimEpostasi",
      "magazaAyarlari.bankaHesaplari",
      "magazaAyarlari.logo",
      "ayarlar.temalar",
      "ayarlar.baslangicDemosu",
    ]) {
      expect(kodlar).not.toContain(kod);
    }
    // Mağaza sahibinin adı ve e-postası kendi sorusuyla (karar 0212), mağaza ayarları arasında değil.
    expect(kodlar.filter((k) => /sahib/i.test(k))).toEqual(["magazaSahibi"]);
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
    const yapilan = {
      ozet: cevapOzeti(c),
      yapilan: [...kodlar(kurulusAdimlari.slice(0, 6)), "eposta-anahtari" as const],
    };
    expect(siradakiAdim(c, yapilan, ["yayin"])).toMatchObject({
      tur: "calistir",
      adim: { kod: "yayin" },
    });
    const asil = cevap({ asilAdres: "https://cini.eticaretmagazasi.com" });
    expect(
      siradakiAdim(asil, { ozet: cevapOzeti(asil), yapilan: yapilan.yapilan }, []),
    ).toMatchObject({ tur: "onay-gerekli", adim: { kod: "alan-adi" } });
  });

  it("yayın ve hata izleme başka siteleri etkilediği için, gönderme, alan adı, yedek ve ana dal geri alınamadığı için onay ister", () => {
    const onaylilar = kurulusAdimlari.filter(onayGerekir).map((a) => a.kod);
    expect(onaylilar).toEqual([
      "kayit-ve-hat",
      "alan-adi",
      "yayin",
      "yedek",
      "hata-izleme",
      "ana-dal",
    ]);
    const once = kurulusAdimlari.slice(
      0,
      kurulusAdimlari.findIndex((a) => a.kod === "hata-izleme"),
    );
    expect(
      siradakiAdim(c, { ozet: cevapOzeti(c), yapilan: kodlar(once) }, ["yayin", "yedek"]),
    ).toMatchObject({ tur: "onay-gerekli", adim: { kod: "hata-izleme" } });
  });

  it("gönderilmiş kaydın hattını beklemek yeniden onay istemez", () => {
    const once = kodlar(
      kurulusAdimlari.slice(
        0,
        kurulusAdimlari.findIndex((a) => a.kod === "kayit-ve-hat"),
      ),
    );
    expect(siradakiAdim(c, { ozet: cevapOzeti(c), yapilan: once, kayit: "abc" }, [])).toMatchObject(
      {
        tur: "calistir",
        adim: { kod: "kayit-ve-hat" },
      },
    );
  });

  it("karar 0212: ilk yöneticiden sonra demo içe aktarma ve davet; demosuz mağazada ve demo sitede atlanır", () => {
    const once = kodlar(
      kurulusAdimlari.slice(0, kurulusAdimlari.findIndex((a) => a.kod === "ilk-yonetici") + 1),
    );
    const demolu = cevap({ demo: { kod: "demo2", ornekUrunler: false } });
    expect(
      siradakiAdim(demolu, { ozet: cevapOzeti(demolu), yapilan: once, kayit: "abc" }, []),
    ).toMatchObject({ tur: "calistir", adim: { kod: "demo-ice-aktarma" } });
    expect(siradakiAdim(c, { ozet: cevapOzeti(c), yapilan: once, kayit: "abc" }, [])).toMatchObject(
      { tur: "calistir", adim: { kod: "sahip-daveti" } },
    );
    const durum = (a: string) => (plan: ReturnType<typeof adimPlani>) =>
      plan.find((x) => x.kod === a);
    expect(durum("demo-ice-aktarma")(adimPlani(c))).toMatchObject({
      durum: "yok",
      neden: "demo seçilmedi",
    });
    expect(durum("sahip-daveti")(adimPlani(c))).toMatchObject({ durum: "yapilir" });
    const demoSite = cevap({
      tur: "demo",
      magazaSahibi: undefined,
      kategoriler: undefined,
      demo: { kod: "demo2" },
    });
    for (const kod of ["demo-ice-aktarma", "sahip-daveti", "eposta-anahtari"]) {
      expect(durum(kod)(adimPlani(demoSite))).toMatchObject({ durum: "yok", neden: "demo site" });
    }
    // Kart 0060: gerçek mağazada e-posta anahtarı yayından önce kurulur; demo sitenin ayarına hizmet yazılmaz.
    expect(durum("eposta-anahtari")(adimPlani(c))).toMatchObject({ durum: "yapilir" });
    expect(sira0060(kurulusAdimlari)).toBe(true);
    expect(kurulusGirdisi(demoSite, "1.0.0").ayarlar).not.toHaveProperty("epostaHizmeti");
    expect(kurulusGirdisi(demoSite, "1.0.0").ayarlar).not.toHaveProperty("epostaGonderenAdresi");
    // Yedek davetten sonra: ilk yedek demonun içeriğini de taşır.
    const sira = kodlar(kurulusAdimlari);
    expect(sira.indexOf("demo-ice-aktarma")).toBeLessThan(sira.indexOf("sahip-daveti"));
    expect(sira.indexOf("sahip-daveti")).toBeLessThan(sira.indexOf("yedek"));
  });

  it("ilk yayın başka siteleri etkilediği için onay ister", () => {
    const once = kodlar(
      kurulusAdimlari.slice(
        0,
        kurulusAdimlari.findIndex((a) => a.kod === "yayin"),
      ),
    );
    expect(siradakiAdim(c, { ozet: cevapOzeti(c), yapilan: once }, [])).toMatchObject({
      tur: "onay-gerekli",
      adim: { kod: "yayin" },
    });
  });

  it("cevaplar değişince durur, hepsi yapılınca biter, yapılan adım iki kez yazılmaz", () => {
    expect(
      siradakiAdim(cevap({ gorunenAd: "Başka" }), { ozet: cevapOzeti(c), yapilan: [] }, []),
    ).toEqual({ tur: "ozet-tutmuyor", gonderildi: false });
    expect(
      siradakiAdim(
        cevap({ gorunenAd: "Başka" }),
        { ozet: cevapOzeti(c), yapilan: [], kayit: "abc" },
        [],
      ),
    ).toEqual({ tur: "ozet-tutmuyor", gonderildi: true });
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

describe("ön doğrulama ve yarım yazım", () => {
  const demolarKlasoru = join(kok, "cekirdek", "demolar");

  it("geçerli cevap geçici klasörde doğrulanır, geçici klasör kalmaz", () => {
    expect(onDogrulama(cevap(), "1.0.0", { "ornek-magaza": 1 }, demolarKlasoru)).toEqual([]);
  });

  it("site doğrulamasının hatası numaradan ve çalışma kopyasından önce çıkar", () => {
    // Demonun vergi sınıfı sitede yok.
    const c = cevap({
      tur: "demo",
      magazaSahibi: undefined,
      kategoriler: undefined,
      demo: { kod: "demo2" },
      vergi: { siniflar: [{ ad: "%10", oranlar: [{ ulke: "TR", oran: "10" }] }] },
    });
    const hatalar = onDogrulama(c, "1.0.0", {}, demolarKlasoru);
    expect(hatalar.length).toBeGreaterThan(0);
    expect(hatalar.every((h) => h.includes("vergi"))).toBe(true);
  });

  it("karar 0212: gerçek mağazada içe aktarılacak demo da sitenin kurallarıyla okunur (vergi, tema)", () => {
    const demo = { kod: "demo2", ornekUrunler: true };
    expect(onDogrulama(cevap({ demo }), "1.0.0", {}, demolarKlasoru)).toEqual([]);
    const vergisiz = onDogrulama(
      cevap({ demo, vergi: { siniflar: [{ ad: "%10", oranlar: [{ ulke: "TR", oran: "10" }] }] } }),
      "1.0.0",
      {},
      demolarKlasoru,
    );
    expect(vergisiz.length).toBeGreaterThan(0);
    expect(vergisiz.every((h) => h.startsWith("demo: ") && h.includes("vergi"))).toBe(true);
    expect(
      onDogrulama(cevap({ demo, temaDegistirilebilir: false }), "1.0.0", {}, demolarKlasoru),
    ).toContainEqual(expect.stringContaining("demo: tema değiştirilemeyen sitede"));
    expect(
      onDogrulama(
        cevap({ demo, ayarlar: { paraBirimi: "TRY", kullanilabilirDemolar: ["demo1"] } }),
        "1.0.0",
        {},
        demolarKlasoru,
      ),
    ).toContainEqual('demo: "demo2" sitenin Demolar ekranında sunulmuyor.');
  });

  it("yazım yarıda kalırsa klasör oluşmaz", () => {
    const gecici = mkdtempSync(join(tmpdir(), "yeni-site-yarim-"));
    geciciler.push(gecici);
    const klasor = join(gecici, "siteler", "cini-atolyesi");
    expect(() =>
      siteKlasorunuYaz(klasor, cevap({ logo: join(gecici, "olmayan.png") }), "1.0.0", {}, "x"),
    ).toThrow();
    expect(existsSync(klasor)).toBe(false);
  });
});

describe("kayıt ve gönderme", () => {
  const temiz: KayitGozlemi = {
    anaDalAdi: "main",
    anaTemiz: true,
    kopyaVar: true,
    kopyadaDegisiklik: true,
    dalVar: true,
    anaDalDalinAtasi: true,
    anaDalDaliIceriyor: false,
    uzakAnaDaliIceriyor: false,
  };

  it("ilk çalışma: kaydet, ana dala al, gönder, kopyayı ve dalı kaldır", () => {
    expect(kayitIslemleri(temiz)).toEqual([
      "kaydet",
      "ana-dala-al",
      "gonder",
      "kopyayi-kaldir",
      "dali-sil",
    ]);
  });

  it("ilk çalışmada dalın kaydı yok (ucu ana dalınkiyle aynı): yine kaydedilir, ana dala alınır (sunucu denemesinin bulgusu)", () => {
    expect(kayitIslemleri({ ...temiz, anaDalDaliIceriyor: true })).toEqual([
      "kaydet",
      "ana-dala-al",
      "gonder",
      "kopyayi-kaldir",
      "dali-sil",
    ]);
    // Uzak ana dal da dalın ucunu içeriyor (yeni açılmış dal, ana dal gönderilmiş): kayıt yine gönderilir (kart
    // 0403'ün Örnek Mağaza güncellemesi: ana dala alındı, gönderilmedi; kart 0364'teki Toprak Atölye kaydı da).
    expect(
      kayitIslemleri({ ...temiz, anaDalDaliIceriyor: true, uzakAnaDaliIceriyor: true }),
    ).toEqual(["kaydet", "ana-dala-al", "gonder", "kopyayi-kaldir", "dali-sil"]);
    // Ana dal arada ilerlediyse kaydedilir ve yeniden temele alınır.
    expect(kayitIslemleri({ ...temiz, anaDalDaliIceriyor: true, anaDalDalinAtasi: false })).toEqual(
      ["kaydet", "yeniden-temele-al", "ana-dala-al", "gonder", "kopyayi-kaldir", "dali-sil"],
    );
  });

  it("yarıda kalan her noktadan kaldığı yerden sürer", () => {
    // Kaydedildi, ana dala alınmadı.
    expect(kayitIslemleri({ ...temiz, kopyadaDegisiklik: false })).toEqual([
      "ana-dala-al",
      "gonder",
      "kopyayi-kaldir",
      "dali-sil",
    ]);
    // Ana dal arada ilerledi: yeniden temele alınır.
    expect(kayitIslemleri({ ...temiz, kopyadaDegisiklik: false, anaDalDalinAtasi: false })).toEqual(
      ["yeniden-temele-al", "ana-dala-al", "gonder", "kopyayi-kaldir", "dali-sil"],
    );
    // Ana dala alındı, gönderilmedi.
    expect(
      kayitIslemleri({ ...temiz, kopyadaDegisiklik: false, anaDalDaliIceriyor: true }),
    ).toEqual(["gonder", "kopyayi-kaldir", "dali-sil"]);
    // Gönderildi, kopya kaldırılmadı.
    expect(
      kayitIslemleri({
        ...temiz,
        kopyadaDegisiklik: false,
        anaDalDaliIceriyor: true,
        uzakAnaDaliIceriyor: true,
      }),
    ).toEqual(["kopyayi-kaldir", "dali-sil"]);
    // Hepsi yapıldı.
    expect(
      kayitIslemleri({
        ...temiz,
        kopyaVar: false,
        kopyadaDegisiklik: false,
        dalVar: false,
        anaDalDaliIceriyor: true,
        uzakAnaDaliIceriyor: true,
      }),
    ).toEqual([]);
  });

  it("main dışında, kirli ana klasörde, dalı ya da kopyası kaybolmuş sitede durur", () => {
    expect(kayitIslemleri({ ...temiz, anaDalAdi: "0350" })).toEqual({
      hata: expect.stringContaining("main dalında değil"),
    });
    expect(kayitIslemleri({ ...temiz, anaTemiz: false })).toEqual({
      hata: expect.stringContaining("kaydedilmemiş"),
    });
    expect(kayitIslemleri({ ...temiz, dalVar: false })).toEqual({
      hata: expect.stringContaining("kaybolmuş"),
    });
    expect(kayitIslemleri({ ...temiz, kopyaVar: false })).toEqual({
      hata: expect.stringContaining("çalışma kopyası yok"),
    });
  });
});

describe("kuru çalıştırmanın adım planı", () => {
  it("asıl adressiz sitede alan adı yok, onay isteyenler nedeniyle, ötekiler yapılır", () => {
    const plan = adimPlani(cevap());
    expect(plan.find((a) => a.kod === "alan-adi")).toMatchObject({ durum: "yok" });
    expect(plan.filter((a) => a.durum === "onay").map((a) => a.kod)).toEqual([
      "kayit-ve-hat",
      "yayin",
      "yedek",
      "hata-izleme",
      "ana-dal",
    ]);
    expect(plan.find((a) => a.kod === "yayin")?.neden).toContain("veritabanı kutusu");
    expect(plan.find((a) => a.kod === "yedek")?.neden).toMatch(/^geri alınamaz: /);
    expect(plan.find((a) => a.kod === "kapasite")).toMatchObject({ durum: "yapilir" });
    expect(
      adimPlani(cevap({ asilAdres: "https://cini.eticaretmagazasi.com" })).find(
        (a) => a.kod === "alan-adi",
      ),
    ).toMatchObject({ durum: "onay" });
  });
});
