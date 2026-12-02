// Vitrinin tarayıcı koduna panelin kodu sızmaz (kart 0295, karar 0172). Derleyici (Turbopack) bir modülü,
// uygulamanın bütün tarayıcı dosyalarının o modülden kullandığı her şeyle birlikte paketler: panel ya da katalog bir
// ortak modülden bir şey kullanınca vitrin de onu indirir (ölçüldü: katalog örneğinin kullandığı hazır tema tabloları
// ve panele eklenen ikonlar vitrinin her sayfasına gidiyordu).
// - Panelin ikon sözlüğü (bilesenler/ikonlar/panel-sozlugu.ts) ayrı modüldür: panel ve katalog dışındaki hiçbir
//   çekirdek dosyasından (sunucu dosyaları da: vitrinin sunucu bileşeni kütüphanenin tarayıcı parçasını çizebilir)
//   ona içe aktarma zinciri varmaz. Yalnız panelde kullanılan kütüphane parçası (biçimli metin alanı, dosya yükleme)
//   panel sözlüğünü kullanabilir; vitrin o parçayı kullanırsa zincir onun üzerinden varır.
// - Hazır temaların değer tabloları (degerler.ts) yalnız sunucuda okunur: hiçbir tarayıcı dosyasından (panel ve katalog
//   dahil) varılan dosya onları içe aktarmaz.
// - Sepetin çok sayfaya giden dosyaları (çerçevedeki pencere, üst kısmın sayısı, ürün kartının ve ürün sayfasının sepet
//   düğmesi, sepet durumu ve deposu): bunlardan sepet sayfasının dosyasına (sepet-gorunumu.tsx: kupon alanı, adet seçici), özetine ve kampanya kaydının tamamına
//   zincir varmaz (kart 0329: kupon alanı her sayfaya gidince ürün ve havale bildirimi sayfası kod sınırını aştı).
// - Her vitrin sayfasının ağacındaki dosyalardan (panel ve geliştirme dışındaki düzen, şablon, yükleniyor, hata ve
//   bulunamadı dosyaları) yalnız ana sayfaya
//   konabilen bölüm türlerinin koduna, bütün görünüm kaydına ve şeride (embla) zincir varmaz; bulunamadı sayfası
//   yalnız çizdiği kategori kutularının ızgarasına varır (kart 0392: çerçeve ve bulunamadı sayfası bütün kaydı içe aktarınca kayan afişin
//   kaydırıcısı, fırsat sayacı ve sekmeler her vitrin sayfasına gidiyordu, havale bildirimi sayfası kod sınırına dayandı).
// Bozuk örnekler iki denetimin doğrudan, dolaylı, toplu (`* as`) ve sonradan (`import()`) içe aktarmayı ve yalnız panelde
// kullanılan parça üzerinden varmayı yakaladığını, yalnız türü alanı yakalamadığını gösterir.
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { bolumKutuphanesi } from "../vitrin/bolum-kutuphanesi/kutuphane.ts";
import {
  coz,
  diskten,
  iceAktarmalar,
  istemciDosyalari,
  kaynakDosyalari,
  kok,
  type Okuyucu,
  panelVeKatalogMu,
  yasakZincir,
  zinciriYaz,
  zincirler,
} from "./ice-aktarma-zinciri.ts";

const panelSozlugu = "bilesenler/ikonlar/panel-sozlugu.ts";
const degerlerDosyasi = "bilesenler/tasarim-degerleri/degerler.ts";
// Hazır temaların değer tabloları: tarayıcı kodunda içe aktarılmaz.
const temaTablolari = ["varsayilanTemaDegerleri", "yumusakMevsimDegerleri", "keskinCizgiDegerleri"];

// Başlangıçtan varılan dosyalardan biri degerler.ts'ten bir tema tablosunu (ya da hepsini) içe aktarıyorsa zincir.
const temaTablosuZinciri = (baslangic: string, oku: Okuyucu = diskten): string[] => {
  const onceki = zincirler(baslangic, oku);
  for (const yol of onceki.keys()) {
    if (!/\.(ts|tsx)$/.test(yol)) continue;
    for (const { adres, adlar } of iceAktarmalar(oku(yol))) {
      const hedef = coz(yol, adres);
      if (hedef === undefined || relative(kok, hedef) !== degerlerDosyasi) continue;
      const alinan = adlar === "hepsi" ? ["*"] : adlar.filter((ad) => temaTablolari.includes(ad));
      if (alinan.length > 0)
        return [...zinciriYaz(onceki, yol), `${degerlerDosyasi} (${alinan.join(", ")})`];
    }
  }
  return [];
};

describe("vitrinin tarayıcı kodu", () => {
  const istemciler = istemciDosyalari();

  it("panel ve katalog dışındaki çekirdek dosyaları panelin ikon sözlüğüne varmaz", () => {
    const vitrin = kaynakDosyalari(join(kok, "cekirdek")).filter((yol) => {
      const goreli = relative(kok, yol);
      return (
        !panelVeKatalogMu(goreli) &&
        !goreli.startsWith("cekirdek/uygulama/app/yonetim/") &&
        !goreli.startsWith("cekirdek/uygulama/app/gelistirme/")
      );
    });
    expect(vitrin.length).toBeGreaterThan(300);
    const sorunlar = vitrin
      .map((yol) => yasakZincir(yol, [panelSozlugu]))
      .filter((zincir) => zincir.length > 0)
      .map((zincir) => zincir.join(" → "));
    expect(sorunlar).toEqual([]);
  });

  it("hiçbir tarayıcı dosyası (panel ve katalog dahil) hazır tema tablolarını içe aktarmaz", () => {
    expect(istemciler.some((yol) => panelVeKatalogMu(relative(kok, yol)))).toBe(true);
    const sorunlar = istemciler
      .map((yol) => temaTablosuZinciri(yol))
      .filter((zincir) => zincir.length > 0)
      .map((zincir) => zincir.join(" → "));
    expect(sorunlar).toEqual([]);
  });

  it("çok sayfaya giden sepet dosyaları sepet sayfasının koduna ve kampanya kaydına varmaz", () => {
    const sayfayaOzel = [
      "cekirdek/vitrin/sepet/sepet-gorunumu.tsx",
      "cekirdek/vitrin/sepet/sepet-ozeti.tsx",
      "cekirdek/kayitlar/kampanya.ts",
    ];
    // Sepet klasörünün sepet sayfasına (ve ödeme ile sipariş sayfalarının özetine) özel olmayan bütün dosyaları; yeni
    // dosya kendiliğinden başlangıç olur. veri.ts sunucuda çalışır (tarayıcı dosyaları ondan yalnız tür alır).
    const ozel = new Set([
      ...sayfayaOzel,
      "cekirdek/vitrin/sepet/sepet-sayfasi.tsx",
      "cekirdek/vitrin/sepet/veri.ts",
    ]);
    const baslangiclar = kaynakDosyalari(join(kok, "cekirdek/vitrin/sepet"))
      .map((yol) => relative(kok, yol))
      .filter((yol) => !yol.includes("/testler/") && !ozel.has(yol));
    expect(baslangiclar).toEqual(
      expect.arrayContaining([
        "cekirdek/vitrin/sepet/sepet-penceresi.tsx",
        "cekirdek/vitrin/sepet/sepete-ekle.tsx",
        "cekirdek/vitrin/sepet/sepet-sayisi.tsx",
        "cekirdek/vitrin/sepet/durum.ts",
      ]),
    );
    for (const baslangic of baslangiclar) {
      expect(yasakZincir(join(kok, baslangic), sayfayaOzel), baslangic).toEqual([]);
    }
  });

  it("her vitrin sayfasının ağacındaki dosyalar ana sayfa bölümlerinin koduna ve bütün görünüm kaydına varmaz", () => {
    const anaSayfaTurleri = Object.values(bolumKutuphanesi)
      .filter((tarif) =>
        tarif.duzenAlanlari.every((alan) => alan !== "ust-kisim" && alan !== "alt-kisim"),
      )
      .map((tarif) => tarif.tur);
    expect(anaSayfaTurleri).toEqual(expect.arrayContaining(["kayan-afis", "firsatlar"]));
    // Türün tarifi kütüphaneye (çerçeve onu okur) girer; öteki dosyaları girmez.
    const turunDosyalari = (tur: string) =>
      kaynakDosyalari(join(kok, "cekirdek/vitrin/bolumler", tur))
        .map((yol) => relative(kok, yol))
        .filter((yol) => !yol.endsWith("/tarif.ts") && !yol.includes("/testler/"));
    const yasak = (izinli: readonly string[] = []) => [
      "cekirdek/vitrin/bolum-kutuphanesi/gorunumler.tsx",
      "bilesenler/parcalar/serit.tsx",
      ...anaSayfaTurleri.flatMap(turunDosyalari).filter((yol) => !izinli.includes(yol)),
    ];
    expect(yasak()).toContain("cekirdek/vitrin/bolumler/kayan-afis/kaydirici.tsx");
    // Sayfaların ağacındaki her dosya (düzen, şablon, yükleniyor, hata, bulunamadı), panel ve geliştirme dışında; yeni
    // dosya kendiliğinden girer (bağımsız kontrolün bulgusu: ödeme düzeni elle yazılmış listede yoktu). Bulunamadı
    // sayfası altında kategori kutularının ızgarasını çizer (kart 0120); şeridi (embla) yoktur.
    const agacDosyalari = new Set([
      "layout.tsx",
      "template.tsx",
      "loading.tsx",
      "error.tsx",
      "global-error.tsx",
      "not-found.tsx",
    ]);
    const izinler: Record<string, readonly string[]> = {
      "cekirdek/uygulama/app/(vitrin)/not-found.tsx": [
        "cekirdek/vitrin/bolumler/kategori-kutulari/izgara.tsx",
      ],
    };
    const agac: [string, readonly string[]][] = kaynakDosyalari(join(kok, "cekirdek/uygulama/app"))
      .map((yol) => relative(kok, yol))
      .filter(
        (yol) =>
          agacDosyalari.has(yol.split("/").at(-1) ?? "") &&
          !yol.startsWith("cekirdek/uygulama/app/yonetim/") &&
          !yol.startsWith("cekirdek/uygulama/app/gelistirme/"),
      )
      .map((yol) => [yol, izinler[yol] ?? []]);
    expect(agac.map(([yol]) => yol)).toEqual(
      expect.arrayContaining([
        "cekirdek/uygulama/app/layout.tsx",
        "cekirdek/uygulama/app/(vitrin)/layout.tsx",
        "cekirdek/uygulama/app/(vitrin)/not-found.tsx",
        "cekirdek/uygulama/app/(odeme)/layout.tsx",
        ...Object.keys(izinler),
      ]),
    );
    for (const [dosya, izinli] of agac) {
      expect(yasakZincir(join(kok, dosya), yasak(izinli)), dosya).toEqual([]);
    }
  });

  it("bozuk örnekler: doğrudan, dolaylı, toplu ve sonradan içe aktarma yakalanır; yalnız tür alan yakalanmaz", () => {
    const sahte = (dosyalar: Record<string, string>) => (yol: string) =>
      dosyalar[relative(kok, yol)] ?? readFileSync(yol, "utf8");
    const bas = join(kok, "cekirdek/vitrin/ornek-istemci.tsx");
    const dosya = (icerik: string) =>
      sahte({ "cekirdek/vitrin/ornek-istemci.tsx": `"use client";\n${icerik}\n` });

    // Panel sözlüğü: doğrudan ve panelin ikonu üzerinden.
    expect(
      yasakZincir(
        bas,
        [panelSozlugu],
        dosya(`import { panelIkonlari } from "../../bilesenler/ikonlar/panel-sozlugu";`),
      ),
    ).toEqual(["cekirdek/vitrin/ornek-istemci.tsx", panelSozlugu]);
    expect(
      yasakZincir(
        bas,
        [panelSozlugu],
        dosya(`import { PanelIkon } from "../yonetim-paneli/panel-ikon";`),
      ),
    ).toEqual([
      "cekirdek/vitrin/ornek-istemci.tsx",
      "cekirdek/yonetim-paneli/panel-ikon.tsx",
      panelSozlugu,
    ]);
    expect(
      yasakZincir(
        bas,
        [panelSozlugu],
        dosya(`import type { PanelIkonAdi } from "../../bilesenler/ikonlar/panel-sozlugu";`),
      ),
    ).toEqual([]);

    // Sonradan yükleme ve yalnız panelde kullanılan kütüphane parçası üzerinden (bağımsız kontrolün bulgusu).
    expect(
      yasakZincir(
        bas,
        [panelSozlugu],
        dosya(`const yukle = () => import("../yonetim-paneli/panel-ikon");`),
      ).at(-1),
    ).toBe(panelSozlugu);
    expect(
      yasakZincir(
        bas,
        [panelSozlugu],
        dosya(`import { DosyaYukleme } from "../../bilesenler/parcalar/dosya-yukleme";`),
      ),
    ).toEqual([
      "cekirdek/vitrin/ornek-istemci.tsx",
      "bilesenler/parcalar/dosya-yukleme.tsx",
      panelSozlugu,
    ]);
    expect(
      temaTablosuZinciri(
        bas,
        dosya(`const d = await import("../../bilesenler/tasarim-degerleri/degerler");`),
      ).at(-1),
    ).toBe(`${degerlerDosyasi} (*)`);

    // Tema tabloları: doğrudan, takma adla, toplu ve dolaylı (temaların birleşimi tabloları içe aktarır).
    expect(
      temaTablosuZinciri(
        bas,
        dosya(
          `import { varsayilanTemaDegerleri } from "../../bilesenler/tasarim-degerleri/degerler";`,
        ),
      ),
    ).toEqual([
      "cekirdek/vitrin/ornek-istemci.tsx",
      `${degerlerDosyasi} (varsayilanTemaDegerleri)`,
    ]);
    expect(
      temaTablosuZinciri(
        bas,
        dosya(
          `import { sabitDegerler, keskinCizgiDegerleri as k } from "../../bilesenler/tasarim-degerleri/degerler";`,
        ),
      ).at(-1),
    ).toBe(`${degerlerDosyasi} (keskinCizgiDegerleri)`);
    expect(
      temaTablosuZinciri(
        bas,
        dosya(`import * as d from "../../bilesenler/tasarim-degerleri/degerler";`),
      ).at(-1),
    ).toBe(`${degerlerDosyasi} (*)`);
    const dolayli = temaTablosuZinciri(
      bas,
      dosya(`import { siteninTasarimCss } from "../temalar/birlesim";`),
    );
    expect(dolayli[0]).toBe("cekirdek/vitrin/ornek-istemci.tsx");
    expect(dolayli.at(-1)).toMatch(/^bilesenler\/tasarim-degerleri\/degerler\.ts \(/);
    // Vitrinin bugün kullandığı değerler ve yalnız tür alan içe aktarma sayılmaz.
    expect(
      temaTablosuZinciri(
        bas,
        dosya(`import { sabitDegerler } from "../../bilesenler/tasarim-degerleri/degerler";`),
      ),
    ).toEqual([]);
    expect(
      temaTablosuZinciri(
        bas,
        dosya(`import type { TemaDegerleri } from "../../bilesenler/tasarim-degerleri/degerler";`),
      ),
    ).toEqual([]);
  });
});
