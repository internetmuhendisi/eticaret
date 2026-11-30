// Gizli bilgilerin sunucuda saklanmasının kuralları (kart 0019, karar 0031). Her kuralın bozuk
// bir örneği yakaladığı gösterilir.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  denemeSiteNumarasi,
  disaridanKurmaAdimlari,
  gizliKlasor,
  ikinciDenemeSiteNumarasi,
  kayittaAramaKomutu,
  kutuDosyayiBagliyor,
  kutuGizliTanimi,
  kutuKullanicisi,
  sablonParcalari,
  silmeBetigi,
  siteNumaralariHatalari,
  siteNumaralariniOku,
  uretmeBetigi,
  yerlesimHatalari,
} from "../gizli-bilgi.mts";

describe("kutu kullanıcıları", () => {
  it("her site her ortamda ayrı numarayla çalışır", () => {
    const numaralar = [
      kutuKullanicisi("canli", 1),
      kutuKullanicisi("canli", 2),
      kutuKullanicisi("deneme", 1),
      kutuKullanicisi("deneme", 2),
    ];
    expect(new Set(numaralar).size).toBe(4);
    expect(numaralar.every((n) => n >= 20000)).toBe(true);
  });

  it.each([0, -1, 1.5, 10000])("geçersiz site numarasını reddeder: %s", (numara) => {
    expect(() => kutuKullanicisi("canli", numara)).toThrow();
  });
});

describe("üretme betiği", () => {
  const betik = uretmeBetigi("canli", "ornek-magaza", 1);

  it("sitenin klasörünü ve kullanıcısını kullanır", () => {
    expect(betik).toContain("/srv/altyapi/gizli/canli/ornek-magaza/veritabani_adresi");
    expect(betik).toContain("chown 20001:20001");
    expect(betik).toContain("chmod 0400");
  });

  it("değer taşımaz: değer sunucuda üretilir", () => {
    expect(betik).toContain("openssl rand -hex 32");
    expect(betik).not.toMatch(/[0-9a-f]{32}/);
  });

  it("var olanı yenilemez, yenile ile yeniler", () => {
    expect(betik).toContain("[ hayir = evet ]");
    expect(uretmeBetigi("canli", "ornek-magaza", 1, { yenile: true })).toContain("[ evet = evet ]");
    // İki aşamalı giriş anahtarı yenilenirse şifreli gizliler açılamaz: yenileme ona dokunmaz.
    const yenileme = uretmeBetigi("canli", "ornek-magaza", 1, { yenile: true });
    expect(yenileme).toContain("yenilendi   canli/ornek-magaza/veritabani_adresi");
    expect(yenileme).toContain("üretildi    canli/ornek-magaza/iki_asama_anahtari");
    expect(yenileme.match(/\[ evet = evet \]/g)).toHaveLength(1);
  });

  it("dosyanın durumu okunamazsa hiçbir şeye dokunmadan durur", () => {
    expect(betik).toContain('case "$durum" in var|yok) ;; *)');
    const durum = betik.indexOf("durum=$(");
    const yazma = betik.indexOf("openssl rand");
    expect(durum).toBeGreaterThan(-1);
    expect(durum).toBeLessThan(yazma);
  });

  it("önce bütün değerleri hazırlar, sonra hepsini yerine koyar", () => {
    const sonUretim = betik.lastIndexOf("openssl rand");
    const ilkYerineKoyma = betik.indexOf("sudo mv -f");
    expect(sonUretim).toBeGreaterThan(-1);
    expect(ilkYerineKoyma).toBeGreaterThan(sonUretim);
  });

  it.each(["../oteki", "a;rm", "A", "a b", "a/b", "$(id)"])(
    "kod adına kabuk ya da yol parçası sokulamaz: %s",
    (kodAdi) => {
      expect(() => uretmeBetigi("canli", kodAdi, 1)).toThrow("Geçersiz kod adı");
      expect(() => silmeBetigi("canli", kodAdi)).toThrow("Geçersiz kod adı");
      expect(() => gizliKlasor("canli", kodAdi)).toThrow("Geçersiz kod adı");
    },
  );

  it("şablonu sitenin adlarıyla doldurur, {rastgele}'yi ayırır", () => {
    expect(sablonParcalari("VERITABANI_ADRESI", "ornek-magaza")).toEqual([
      "postgres://site_ornek_magaza:",
      "@veritabani:5432/site_ornek_magaza",
    ]);
  });
});

describe("site numaraları", () => {
  it("kayıttaki dosya geçerli", () => {
    expect(() => siteNumaralariniOku()).not.toThrow();
    expect(Object.values(siteNumaralariniOku())).not.toContain(denemeSiteNumarasi);
  });

  it("geçerli numaralar geçer", () => {
    expect(siteNumaralariHatalari({ "ornek-magaza": 1, oteki: 2 })).toEqual([]);
  });

  it.each([
    ["aynı numara iki sitede", { a: 1, b: 1 }, "aynı numarayı"],
    ["deneme sitesine ayrılmış numara", { a: denemeSiteNumarasi }, "geçersiz numara"],
    ["ikinci deneme sitesine ayrılmış numara", { a: ikinciDenemeSiteNumarasi }, "geçersiz numara"],
    ["sıfır", { a: 0 }, "geçersiz numara"],
    ["kesirli", { a: 1.5 }, "geçersiz numara"],
    ["metin", { a: "1" }, "geçersiz numara"],
    ["geçersiz kod adı", { "Kotu Ad": 1 }, "geçersiz kod adı"],
    ["liste", [1, 2], "nesne olmalı"],
  ])("%s yakalanır", (_ad, numaralar, beklenen) => {
    expect(siteNumaralariHatalari(numaralar).join("\n")).toContain(beklenen);
  });
});

describe("kutunun gizli bilgi tanımı", () => {
  const tanim = kutuGizliTanimi("canli", "ornek-magaza", 1);

  it("yalnız kendi dosyasını, kendi kullanıcısıyla bağlar", () => {
    expect(tanim.servis.user).toBe("20001:20001");
    expect(Object.values(tanim.gizliler)).toEqual([
      { file: "/srv/altyapi/gizli/canli/ornek-magaza/veritabani_adresi" },
      { file: "/srv/altyapi/gizli/canli/ornek-magaza/iki_asama_anahtari" },
    ]);
    expect(tanim.servis.environment).toEqual({
      VERITABANI_ADRESI_DOSYASI: "/run/secrets/veritabani_adresi",
      IKI_ASAMA_ANAHTARI_DOSYASI: "/run/secrets/iki_asama_anahtari",
    });
  });

  it("değeri ortam değişkenine koymaz", () => {
    expect(Object.keys(tanim.servis.environment)).not.toContain("VERITABANI_ADRESI");
    expect(Object.keys(tanim.servis.environment)).not.toContain("IKI_ASAMA_ANAHTARI");
  });

  it("iki sitenin ve iki ortamın tanımı çakışmaz", () => {
    const adlar = [
      ...Object.keys(tanim.gizliler),
      ...Object.keys(kutuGizliTanimi("deneme", "ornek-magaza", 1).gizliler),
      ...Object.keys(kutuGizliTanimi("canli", "oteki", 2).gizliler),
    ];
    expect(new Set(adlar).size).toBe(adlar.length);
  });
});

// Kart 0060: dışarıdan gelen anahtar yalnız verilince bağlanır, dosya kutunun kullanıcısının gizli bilgi klasöründedir.
describe("dışarıdan gelen gizli bilgi", () => {
  it("verilmezse bağlanmaz, verilince kendi dosyası ve dosya değişkeniyle bağlanır", () => {
    expect(Object.keys(kutuGizliTanimi("deneme", "toprak-atolye", 3).gizliler)).toHaveLength(2);
    const tanim = kutuGizliTanimi("deneme", "toprak-atolye", 3, ["EPOSTA_ANAHTARI"]);
    expect(tanim.gizliler["deneme-toprak-atolye-eposta_anahtari"]).toEqual({
      file: "/srv/altyapi/gizli/deneme/toprak-atolye/eposta_anahtari",
    });
    expect(tanim.servis.secrets).toContainEqual({
      source: "deneme-toprak-atolye-eposta_anahtari",
      target: "eposta_anahtari",
    });
    expect(tanim.servis.environment).toMatchObject({
      EPOSTA_ANAHTARI_DOSYASI: "/run/secrets/eposta_anahtari",
    });
    expect(Object.keys(tanim.servis.environment)).not.toContain("EPOSTA_ANAHTARI");
  });

  it("kutunun dosyayı bağlayıp bağlamadığı ortam değişkenlerinden okunur", () => {
    const bagli = JSON.stringify(["A=1", "EPOSTA_ANAHTARI_DOSYASI=/run/secrets/eposta_anahtari"]);
    expect(kutuDosyayiBagliyor(bagli, "EPOSTA_ANAHTARI")).toBe(true);
    expect(kutuDosyayiBagliyor(JSON.stringify(["A=1"]), "EPOSTA_ANAHTARI")).toBe(false);
    expect(kutuDosyayiBagliyor("", "EPOSTA_ANAHTARI")).toBe(false);
    expect(kutuDosyayiBagliyor("null", "EPOSTA_ANAHTARI")).toBe(false);
  });

  it("silme betiği dışarıdan gelen anahtarı da siler", () => {
    expect(silmeBetigi("deneme", "toprak-atolye")).toContain(
      "rm -f /srv/altyapi/gizli/deneme/toprak-atolye/eposta_anahtari",
    );
  });

  it("yerleşim denetimi anahtar dosyasını kabul eder, sahibi yanlışsa yakalar", () => {
    const numaralar = { "toprak-atolye": 3 };
    const satir = (sahip: number) =>
      `f 400 ${sahip} /srv/altyapi/gizli/deneme/toprak-atolye/eposta_anahtari`;
    expect(yerlesimHatalari([satir(30003)], numaralar)).toEqual([]);
    expect(yerlesimHatalari([satir(30004)], numaralar).join()).toContain("beklenen 400 30003");
  });

  // Adımlar sudo'suz, geçici bir kökte ve kutu kullanıcısına sahiplik verilmeden çalıştırılır; değer yalnız yazma adımının
  // girdisidir.
  describe("kurulum adımları", () => {
    const kok = mkdtempSync(join(tmpdir(), "disaridan-"));
    afterAll(() => rmSync(kok, { recursive: true }));
    const yerel = (betik: string) =>
      betik
        .replaceAll("sudo ", "")
        .replaceAll("/srv/altyapi", kok)
        .replace(/-o root -g root /g, "")
        .replace(/chown \d+:\d+ /g, "true ");
    const adimlar = disaridanKurmaAdimlari("deneme", "toprak-atolye", 3, "EPOSTA_ANAHTARI");
    const calistir = (komut: string, girdi: string) =>
      spawnSync("bash", ["-c", yerel(komut)], { input: girdi, encoding: "utf8" });
    const dosya = join(kok, "gizli/deneme/toprak-atolye/eposta_anahtari");

    it("değer adımların hiçbirinde yazmaz", () => {
      for (const adim of Object.values(adimlar)) expect(adim).not.toContain("re_");
    });

    it("değeri 0400 dosyaya yazar, çıktıda değer yoktur, yenisi eskisinin yerine geçer", () => {
      for (const deger of ["re_birinci", "re_ikinci"]) {
        expect(calistir(adimlar.hazirla, "").status).toBe(0);
        expect(calistir(adimlar.yaz, deger).status).toBe(0);
        const bitis = calistir(adimlar.bitir, "");
        expect(bitis.status).toBe(0);
        expect(bitis.stdout).toBe("kuruldu     deneme/toprak-atolye/eposta_anahtari\n");
        expect(readFileSync(dosya, "utf8")).toBe(deger);
        expect((statSync(dosya).mode & 0o777).toString(8)).toBe("400");
      }
      expect(readdirSync(join(kok, "gizli/deneme/toprak-atolye"))).toEqual(["eposta_anahtari"]);
    });

    it("boş değer kurulmaz, var olan değer kalır", () => {
      expect(calistir(adimlar.hazirla, "").status).toBe(0);
      expect(calistir(adimlar.yaz, "").status).toBe(0);
      const bitis = calistir(adimlar.bitir, "");
      expect(bitis.status).not.toBe(0);
      expect(readFileSync(dosya, "utf8")).toBe("re_ikinci");
      expect(readdirSync(join(kok, "gizli/deneme/toprak-atolye"))).toEqual(["eposta_anahtari"]);
    });
  });
});

// Sunucuda çalışan arama komutunun aynısı, sudo'suz ve geçici bir klasörde çalıştırılır.
// Değerler bu testte üretilen uydurma rastgele değerlerdir.
describe("kayıtta arama", () => {
  const kok = mkdtempSync(join(tmpdir(), "gizli-arama-"));
  const degerler = [randomBytes(32).toString("hex"), randomBytes(32).toString("hex")];
  degerler.forEach((deger, i) => {
    mkdirSync(join(kok, "canli", `site-${i}`), { recursive: true });
    writeFileSync(join(kok, "canli", `site-${i}`, "veritabani_adresi"), `on-${deger}-son`);
  });
  afterAll(() => rmSync(kok, { recursive: true }));
  const ara = (girdi: string) =>
    spawnSync("bash", ["-c", kayittaAramaKomutu(kok, "")], {
      input: girdi,
      encoding: "utf8",
    }).stdout.trim();
  const ilk = degerler[0] as string;

  it("değerleri ve parçaları sayar, değer taşımayan girdide eşleşme yok", () => {
    expect(ara("hicbir-sey")).toBe("deger=2 parca=98 eslesme=0");
  });

  it.each([
    ["değerin tamamı", ilk],
    ["büyük harfe çevrilmiş", ilk.toUpperCase()],
    ["sınıra oturmayan 26 haneli parça", ilk.slice(5, 31)],
    ["tam 16 haneli parça", ilk.slice(40, 56)],
    ["başka metnin içinde", `kayit: x${ilk.slice(10, 30)}y`],
  ])("%s yakalanır", (_ad, girdi) => {
    expect(ara(girdi)).toBe("deger=2 parca=98 eslesme=1");
  });

  it("16 haneden kısa parça yakalanmaz (bilinen sınır)", () => {
    expect(ara(ilk.slice(40, 55))).toBe("deger=2 parca=98 eslesme=0");
  });
});

describe("sunucudaki yerleşimin denetimi", () => {
  const numaralar = { "ornek-magaza": 1 };
  const dogru = [
    "d 700 0 /srv/altyapi/gizli",
    "d 700 0 /srv/altyapi/gizli/canli",
    "d 700 0 /srv/altyapi/gizli/canli/ornek-magaza",
    "f 400 20001 /srv/altyapi/gizli/canli/ornek-magaza/veritabani_adresi",
    "d 700 0 /srv/altyapi/gizli/deneme",
    "d 700 0 /srv/altyapi/gizli/deneme/ornek-magaza",
    "f 400 30001 /srv/altyapi/gizli/deneme/ornek-magaza/veritabani_adresi",
    "d 700 0 /srv/altyapi/gizli/deneme/altyapi--veritabani",
    "f 400 70 /srv/altyapi/gizli/deneme/altyapi--veritabani/yonetici_sifresi",
    "d 700 0 /srv/altyapi/gizli/deneme/altyapi--hata-izleme",
    "f 400 14237 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/gizli_anahtar",
    "f 400 14237 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/yonetici_sifresi",
    "f 400 0 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/yonetim_anahtari",
  ];

  it("doğru yerleşim geçer", () => {
    expect(yerlesimHatalari(dogru, numaralar)).toEqual([]);
  });

  it.each([
    ["herkese açık klasör", "d 755 0 /srv/altyapi/gizli/canli", "klasör 755 0"],
    ["başka kullanıcının klasörü", "d 700 1000 /srv/altyapi/gizli/canli", "klasör 700 1000"],
    [
      "okunabilir dosya",
      "f 444 20001 /srv/altyapi/gizli/canli/ornek-magaza/veritabani_adresi",
      "dosya 444",
    ],
    [
      "başka sitenin kullanıcısı",
      "f 400 20002 /srv/altyapi/gizli/canli/ornek-magaza/veritabani_adresi",
      "beklenen 400 20001",
    ],
    [
      "deneme kullanıcısı canlıda",
      "f 400 30001 /srv/altyapi/gizli/canli/ornek-magaza/veritabani_adresi",
      "beklenen 400 20001",
    ],
    ["numarası olmayan site", "d 700 0 /srv/altyapi/gizli/canli/yabanci", "numarası olmayan site"],
    ["bilinmeyen ortam", "d 700 0 /srv/altyapi/gizli/gelistirme", "bilinmeyen ortam"],
    [
      "kayıtta olmayan dosya",
      "f 400 20001 /srv/altyapi/gizli/canli/ornek-magaza/yedek",
      "kayıtta olmayan",
    ],
    [
      "yarım kalmış geçici dosya",
      "f 400 20001 /srv/altyapi/gizli/canli/ornek-magaza/.veritabani_adresi.yeni",
      "kayıtta olmayan",
    ],
    ["yanlış yerdeki dosya", "f 400 0 /srv/altyapi/gizli/canli/sifre", "beklenmeyen dosya"],
    [
      "geride kalmış deneme dosyası",
      "f 600 0 /srv/altyapi/gizli/.deneme.AbC123",
      "beklenmeyen dosya",
    ],
    [
      "adında boşluk olan dosya",
      "f 400 20001 /srv/altyapi/gizli/canli/ornek-magaza/veritabani adresi",
      "kayıtta olmayan",
    ],
    [
      "okunabilir yönetici şifresi",
      "f 444 70 /srv/altyapi/gizli/deneme/altyapi--veritabani/yonetici_sifresi",
      "beklenen 400 70",
    ],
    [
      "siteye ait yönetici şifresi",
      "f 400 30001 /srv/altyapi/gizli/deneme/altyapi--veritabani/yonetici_sifresi",
      "beklenen 400 70",
    ],
    [
      "yönetici klasöründe başka dosya",
      "f 400 70 /srv/altyapi/gizli/deneme/altyapi--veritabani/yedek",
      "beklenmeyen dosya",
    ],
    [
      "herkese açık yönetici klasörü",
      "d 755 0 /srv/altyapi/gizli/deneme/altyapi--veritabani",
      "klasör 755 0",
    ],
    [
      "siteye ait hata izleme anahtarı",
      "f 400 30001 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/gizli_anahtar",
      "beklenen 400 14237",
    ],
    [
      "kutuya ait yönetim anahtarı",
      "f 400 14237 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/yonetim_anahtari",
      "beklenen 400 0",
    ],
    [
      "okunabilir hata izleme şifresi",
      "f 440 14237 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/yonetici_sifresi",
      "dosya 440",
    ],
    [
      "hata izleme klasöründe başka dosya",
      "f 400 0 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/yedek",
      "beklenmeyen dosya",
    ],
    [
      "veritabanı şifresinin adı hata izleme klasöründe başka sahiple",
      "f 400 70 /srv/altyapi/gizli/deneme/altyapi--hata-izleme/yonetici_sifresi",
      "beklenen 400 14237",
    ],
  ])("%s yakalanır", (_ad, satir, beklenen) => {
    const hatalar = yerlesimHatalari([...dogru, satir], numaralar);
    expect(hatalar.join("\n")).toContain(beklenen);
  });
});
