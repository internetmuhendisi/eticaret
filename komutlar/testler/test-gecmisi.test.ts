// Testlerin sonuç ve süre geçmişinin kuralları (kart 0421): çevirme, gizli değerin ayıklanması, günlükten okuma,
// sebepsiz düşen ve yavaşlayan testler, dokunma ve kart eşleşmesi. Örnekler elle kurulmuştur.
import { describe, expect, test } from "vitest";
import {
  adimDurumlari,
  gunluktenTestler,
  type HatGecmisi,
  kartlaEslestir,
  kartYazisi,
  kayitTesteDokunuyorMu,
  playwrightRaporunuCevir,
  sebepsizDusenler,
  type TestKaydi,
  taramaTestiMi,
  testDuzeltildiMi,
  vitestRaporunuCevir,
  yavaslayanlar,
} from "../test-gecmisi.mts";
import { adimDurumu, gecmisiKur, gizliDegerler, gizlileriAyikla } from "../test-gecmisi-yaz.mts";

const kok = "/depo";
const gizli = "Gz7pQ2xLm9RtVw4K";

const vitestHam = {
  testResults: [
    {
      name: "/depo/a/testler/x.test.ts",
      assertionResults: [
        { ancestorTitles: ["grup"], title: "geçer", status: "passed", duration: 12.4 },
        {
          ancestorTitles: [],
          title: "düşer",
          status: "failed",
          duration: 15_000,
          failureMessages: [`şifre ${gizli}`],
        },
        { ancestorTitles: [], title: "atlanır", status: "skipped", duration: null },
      ],
    },
  ],
};
const playwrightHam = {
  config: { rootDir: "/depo", projects: [{ name: "chromium", timeout: 60_000 }] },
  suites: [
    {
      title: "u/y.test.ts",
      file: "u/y.test.ts",
      specs: [
        {
          title: "bir düşer bir geçer",
          file: "u/y.test.ts",
          tests: [
            {
              timeout: 90_000,
              projectName: "chromium",
              results: [
                { status: "timedOut", duration: 60_000, retry: 0, error: { message: gizli } },
                { status: "passed", duration: 4_000, retry: 1 },
              ],
            },
          ],
        },
      ],
      suites: [
        {
          title: "grup",
          specs: [
            {
              title: "içteki",
              file: "u/y.test.ts",
              tests: [{ projectName: "chromium", results: [{ status: "passed", duration: 10 }] }],
            },
          ],
        },
      ],
    },
  ],
};

describe("çevirme", () => {
  test("Vitest: dosya depoya göreli, grup ve ad, sonuç, süre ve sınır", () => {
    expect(vitestRaporunuCevir(vitestHam, kok, 15_000)).toEqual([
      {
        adim: "birim",
        dosya: "a/testler/x.test.ts",
        ad: "grup > geçer",
        sonuc: "gecti",
        sure: 12,
        sinir: 15_000,
        deneme: 1,
      },
      {
        adim: "birim",
        dosya: "a/testler/x.test.ts",
        ad: "düşer",
        sonuc: "dustu",
        sure: 15_000,
        sinir: 15_000,
        deneme: 1,
      },
      {
        adim: "birim",
        dosya: "a/testler/x.test.ts",
        ad: "atlanır",
        sonuc: "atlandi",
        sinir: 15_000,
        deneme: 1,
      },
    ]);
  });
  test("Playwright: yeniden denemede geçen testin önceki düşüşü de kayda girer, testin kendi sınırı, yoksa projeninki ve grup", () => {
    expect(playwrightRaporunuCevir(playwrightHam, "tarayici", kok)).toEqual([
      {
        adim: "tarayici",
        dosya: "u/y.test.ts",
        ad: "[chromium] > bir düşer bir geçer",
        sonuc: "gecti",
        sure: 4_000,
        sinir: 90_000,
        deneme: 2,
      },
      {
        adim: "tarayici",
        dosya: "u/y.test.ts",
        ad: "[chromium] > bir düşer bir geçer",
        sonuc: "dustu",
        sure: 60_000,
        sinir: 90_000,
        deneme: 1,
      },
      {
        adim: "tarayici",
        dosya: "u/y.test.ts",
        ad: "[chromium] > grup > içteki",
        sonuc: "gecti",
        sure: 10,
        sinir: 60_000,
        deneme: 1,
      },
    ]);
  });
});

describe("kayıtta gizli bilgi yok", () => {
  test("hata iletisi kayda girmez: gizli değeri iletisinde taşıyan düşüş yazılır, değer yazılmaz", () => {
    const { gecmis } = gecmisiKur(
      { birim: vitestHam, tarayici: playwrightHam },
      { hat: 1, deneme: 1, kayit: "k", an: "2026-12-01T00:00:00Z" },
      [],
    );
    const metin = JSON.stringify(gecmis);
    expect(metin).not.toContain(gizli);
    expect(gecmis.testler.filter((t) => t.sonuc === "dustu")).toHaveLength(2);
    for (const t of gecmis.testler)
      expect(Object.keys(t).sort()).toEqual(
        Object.keys(t)
          .filter((a) => ["adim", "dosya", "ad", "sonuc", "sure", "sinir", "deneme"].includes(a))
          .sort(),
      );
  });
  test("adında .env'deki bir gizli değer geçen test yazılmaz, sayısı söylenir", () => {
    const ham = {
      testResults: [
        {
          name: "/depo/b.test.ts",
          assertionResults: [
            { title: `anahtar ${gizli} ile`, status: "passed" },
            { title: "temiz", status: "passed" },
          ],
        },
      ],
    };
    const { gecmis, ayiklanan } = gecmisiKur(
      { birim: ham },
      { hat: 1, deneme: 1, kayit: "k", an: "x" },
      gizliDegerler({ SIFRE: gizli, KISA: "evet" }),
    );
    expect(ayiklanan).toBe(1);
    expect(JSON.stringify(gecmis)).not.toContain(gizli);
    expect(gecmis.testler.map((t) => t.ad)).toEqual(["temiz"]);
  });
  test("kısa değer gizli sayılmaz, telefon gibi rakam değeri ayraçla da yakalanır", () => {
    expect(gizliDegerler({ A: "1234567", B: "12345678" })).toEqual(["12345678"]);
    const t: TestKaydi = {
      adim: "birim",
      dosya: "a.test.ts",
      ad: "telefon 1234-5678",
      sonuc: "gecti",
      deneme: 1,
    };
    expect(gizlileriAyikla([t], ["1234 5678"]).ayiklanan).toBe(1);
  });
  test("adımın durumu: son denemesi düşen test varsa düştü, yeniden denemede geçen düşürmez, ham yoksa çalışmadı", () => {
    const p = playwrightRaporunuCevir(playwrightHam, "tarayici", kok);
    expect(adimDurumu(p)).toBe("tamam");
    expect(adimDurumu(vitestRaporunuCevir(vitestHam, kok, 1))).toBe("dustu");
    expect(adimDurumu(undefined)).toBe("calismadi");
  });
});

describe("günlükten okuma", () => {
  const satir = (adim: string, metin: string) =>
    `Kontroller\t${adim}\t﻿2026-12-02T11:58:56.4458873Z ${metin}`;
  test("Vitest'in FAIL satırı renk kodlarıyla da okunur, aynı test bir kez", () => {
    const gunluk = [
      satir(
        "UNKNOWN STEP",
        "^[[41m^[[1m FAIL ^[[22m^[[49m cekirdek/a.test.ts^[[2m > ^[[22mgrup^[[2m > ^[[22mdüşer",
      ),
      satir("UNKNOWN STEP", "\u001b[41m FAIL \u001b[49m cekirdek/a.test.ts > grup > düşer"),
      satir("UNKNOWN STEP", " ✓ Lockfile passes supply-chain policies (492 entries in 2.3s)"),
    ].join("\n");
    expect(gunluktenTestler(gunluk)).toEqual([
      { adim: "birim", dosya: "cekirdek/a.test.ts", ad: "grup > düşer", sonuc: "dustu", deneme: 1 },
    ]); // İki yazılış ayrı ayrı da okunur.
    for (const tek of gunluk.split("\n").slice(0, 2)) {
      expect(gunluktenTestler(tek)).toEqual([
        {
          adim: "birim",
          dosya: "cekirdek/a.test.ts",
          ad: "grup > düşer",
          sonuc: "dustu",
          deneme: 1,
        },
      ]);
    }
  });
  test("Playwright satırı: süre, yeniden deneme, projesiz satır ve adım", () => {
    const gunluk = [
      satir(
        "Tarayıcı testleri",
        "  ✘  417 [demo-ice-aktarma] › u/d.test.ts:96:1 › Demolar › içe aktarma (59.6s)",
      ),
      satir(
        "UNKNOWN STEP",
        "  ✓  418 [demo-ice-aktarma] › u/d.test.ts:96:1 › Demolar › içe aktarma (retry #1) (12.1s)",
      ),
      satir("UNKNOWN STEP", "  ✓  2 [gelistirme] › u/e.test.ts:3:1 › tarama (1.1m)"),
      satir("UNKNOWN STEP", "  ✓  1 cekirdek/testler/hiz/h.test.ts:5:1 › ana sayfa (900ms)"),
      satir("UNKNOWN STEP", "  ✓  1 [sahip-tarayici] › s/g.test.ts:5:1 › giriş (2s)"),
    ].join("\n");
    expect(gunluktenTestler(gunluk)).toEqual([
      {
        adim: "tarayici",
        dosya: "u/d.test.ts",
        ad: "[demo-ice-aktarma] > Demolar > içe aktarma",
        sonuc: "dustu",
        sure: 59_600,
        deneme: 1,
      },
      {
        adim: "tarayici",
        dosya: "u/d.test.ts",
        ad: "[demo-ice-aktarma] > Demolar > içe aktarma",
        sonuc: "gecti",
        sure: 12_100,
        deneme: 2,
      },
      {
        adim: "tarayici-gelistirme",
        dosya: "u/e.test.ts",
        ad: "[gelistirme] > tarama",
        sonuc: "gecti",
        sure: 66_000,
        deneme: 1,
      },
      {
        adim: "hiz",
        dosya: "cekirdek/testler/hiz/h.test.ts",
        ad: "[] > ana sayfa",
        sonuc: "gecti",
        sure: 900,
        deneme: 1,
      },
      {
        adim: "sahip",
        dosya: "s/g.test.ts",
        ad: "[sahip-tarayici] > giriş",
        sonuc: "gecti",
        sure: 2_000,
        deneme: 1,
      },
    ]);
  });
  test("adımların sonucu adım adından", () => {
    expect(
      adimDurumlari([
        { name: "Birim ve entegrasyon testleri (veri ayrımı dahil)", conclusion: "failure" },
        { name: "Tarayıcı testleri", conclusion: "success" },
        { name: "Hız ölçümü", conclusion: "skipped" },
        { name: "Tür kontrolü", conclusion: "success" },
      ]),
    ).toEqual({ birim: "dustu", tarayici: "tamam", hiz: "calismadi" });
  });
});

const simdi = new Date("2026-12-04T00:00:00Z");
const gun = (n: number) => new Date(simdi.getTime() - n * 86_400_000).toISOString();
const hat = (
  no: number,
  an: string,
  kayit: string,
  testler: TestKaydi[],
  adimlar: HatGecmisi["adimlar"] = {},
): HatGecmisi => ({
  surum: 1,
  hat: no,
  deneme: 1,
  kayit,
  an,
  kaynak: "kayit",
  adimlar,
  testler,
});
const t = (sonuc: TestKaydi["sonuc"], ek: Partial<TestKaydi> = {}): TestKaydi => ({
  adim: "birim",
  dosya: "a.test.ts",
  ad: "x",
  sonuc,
  deneme: 1,
  ...ek,
});
const hicDokunmaz = () => false;
const hepDokunur = () => true;

describe("sebepsiz düşen", () => {
  test("aynı kayıtta yeniden denemede geçen test sebepsizdir", () => {
    const s = sebepsizDusenler(
      [hat(1, gun(3), "k1", [t("dustu"), t("gecti", { deneme: 2 })])],
      hepDokunur,
      simdi,
    );
    expect(s).toHaveLength(1);
    expect(s[0]?.dususler).toEqual([
      {
        hat: 1,
        deneme: 1,
        kayit: "k1",
        an: gun(3),
        tur: "ayni-kod",
        gecen: { hat: 1, deneme: 1, kayit: "k1" },
      },
    ]);
  });
  test("aynı kaydın yeniden çalışmasında geçen test sebepsizdir, kod değişse bile (aynı kayıt)", () => {
    const s = sebepsizDusenler(
      [hat(1, gun(3), "k1", [t("dustu")]), hat(2, gun(2), "k1", [t("gecti")])],
      hepDokunur,
      simdi,
    );
    expect(s).toHaveLength(1);
  });
  test("teste dokunmayan sonraki kayıtta geçen test sebepsizdir", () => {
    expect(
      sebepsizDusenler(
        [hat(1, gun(3), "k1", [t("dustu")]), hat(2, gun(2), "k2", [t("gecti")])],
        hicDokunmaz,
        simdi,
      ),
    ).toHaveLength(1);
  });
  test("kod değiştiği için düşüp düzelen test sebepsiz değildir", () => {
    expect(
      sebepsizDusenler(
        [hat(1, gun(3), "k1", [t("dustu")]), hat(2, gun(2), "k2", [t("gecti")])],
        hepDokunur,
        simdi,
      ),
    ).toHaveLength(0);
  });
  test("sonraki hatta da düşen test o düşüş için sayılmaz; sonucu bilinmeyen hat atlanır", () => {
    const hatlar = [
      hat(1, gun(4), "k1", [t("dustu")]),
      hat(2, gun(3), "k2", [], { birim: "calismadi" }),
      hat(3, gun(2), "k3", [t("dustu")]),
      hat(4, gun(1), "k4", [t("gecti")]),
    ];
    const s = sebepsizDusenler(hatlar, hicDokunmaz, simdi);
    expect(s[0]?.dususler.map((d) => d.hat)).toEqual([3]);
  });
  test("günlükten okunan hatta düşen birim adımında yazılmayan test geçmiştir; adım tamam ise geçmiştir", () => {
    const gunluk = (
      no: number,
      an: string,
      kayit: string,
      testler: TestKaydi[],
      birim: "tamam" | "dustu",
    ) => ({
      ...hat(no, an, kayit, testler, { birim }),
      kaynak: "gunluk" as const,
    });
    const hatlar = [
      gunluk(1, gun(3), "k1", [t("dustu")], "dustu"),
      gunluk(2, gun(2), "k2", [t("dustu", { ad: "başka" })], "dustu"),
    ];
    expect(sebepsizDusenler(hatlar, hicDokunmaz, simdi).map((s) => s.ad)).toEqual(["x"]);
    expect(
      sebepsizDusenler(
        [gunluk(1, gun(3), "k1", [t("dustu")], "dustu"), gunluk(2, gun(2), "k2", [], "tamam")],
        hicDokunmaz,
        simdi,
      ),
    ).toHaveLength(1);
  });
  test("sonucu bilinmeyen hat (adım çalışmadı) atlanır, sonraki bilinen sonuca bakılır", () => {
    const hatlar = [
      hat(1, gun(4), "k1", [t("dustu")]),
      hat(2, gun(3), "k2", [], { birim: "calismadi" }),
      hat(3, gun(2), "k3", [t("gecti")]),
    ];
    expect(
      sebepsizDusenler(hatlar, hicDokunmaz, simdi)[0]?.dususler.map((d) => d.gecen.hat),
    ).toEqual([3]);
  });
  // Düzeltilmeden geçen (kart 0421): kod değişti ama düzeltme izi yok.
  const izYok = () => false;
  const izVar = () => true;
  test("kod değişse de düzeltilmeden sonraki hatta geçen test sebepsizdir, türü yazılır", () => {
    const hatlar = [
      hat(1, gun(4), "k0", [t("gecti")]),
      hat(2, gun(3), "k1", [t("dustu")]),
      hat(3, gun(2), "k2", [t("gecti")]),
    ];
    const s = sebepsizDusenler(hatlar, hepDokunur, simdi, izYok);
    expect(s[0]?.dususler.map((d) => [d.hat, d.tur, d.gecen.hat])).toEqual([
      [2, "duzeltilmeden", 3],
    ]);
    expect(sebepsizDusenler(hatlar, hepDokunur, simdi, izVar)).toHaveLength(0);
  });
  test("düzeltme izine önceki geçişin, düşüşün ve geçişin kaydı verilir", () => {
    const cagrilar: unknown[] = [];
    sebepsizDusenler(
      [
        hat(0, gun(6), "k-eski", [t("gecti")]),
        hat(1, gun(5), "k0", [t("gecti")]),
        hat(2, gun(4), "k9", [t("gecti", { ad: "başka" })], {}),
        hat(3, gun(3), "k1", [t("dustu")]),
        hat(4, gun(2), "k2", [t("gecti")]),
      ],
      hepDokunur,
      simdi,
      (...a) => {
        cagrilar.push(a);
        return false;
      },
    );
    expect(cagrilar).toEqual([["a.test.ts", 3, "k0", "k1", "k2"]]);
  });
  test("önceki geçişi bilinmeyen testte düzeltme izi undefined ile sorulur", () => {
    const cagrilar: unknown[] = [];
    sebepsizDusenler(
      [hat(1, gun(3), "k1", [t("dustu")]), hat(2, gun(2), "k2", [t("gecti")])],
      hepDokunur,
      simdi,
      (...a) => {
        cagrilar.push(a);
        return true;
      },
    );
    expect(cagrilar).toEqual([["a.test.ts", 1, undefined, "k1", "k2"]]);
  });
  test("düzeltme izi: test dosyası değişti, ileti hattı ya da dosyayı anıyor, önceki geçiş ya da git okunamadı", () => {
    const g = {
      dosya: "u/katalog.test.ts",
      tarama: false,
      hat: 44217077628,
      oncekiKayit: "k0",
      degisenler: ["cekirdek/x.ts", "u/baska.test.ts"],
      iletiler: ["Kart 0224: ara kayıt", "Kart 0300: menü"],
    };
    expect(testDuzeltildiMi(g)).toBe(false);
    expect(testDuzeltildiMi({ ...g, degisenler: [...g.degisenler, "u/katalog.test.ts"] })).toBe(
      true,
    );
    expect(
      testDuzeltildiMi({ ...g, iletiler: ["testin yorumu (hat 44217077628'de kırmızı)"] }),
    ).toBe(true);
    expect(testDuzeltildiMi({ ...g, iletiler: ["katalog.test.ts beklemesi"] })).toBe(true);
    expect(testDuzeltildiMi({ ...g, oncekiKayit: undefined })).toBe(true);
    expect(testDuzeltildiMi({ ...g, degisenler: undefined })).toBe(true);
    expect(testDuzeltildiMi({ ...g, iletiler: undefined })).toBe(true);
    expect(testDuzeltildiMi({ ...g, tarama: true })).toBe(true);
  });
  test("8 haftadan eski düşüş sayılmaz", () => {
    expect(
      sebepsizDusenler(
        [hat(1, gun(57), "k1", [t("dustu"), t("gecti", { deneme: 2 })])],
        hicDokunmaz,
        simdi,
      ),
    ).toHaveLength(0);
  });
});

describe("yavaşlayan", () => {
  const sureli = (sure: number, ek: Partial<TestKaydi> = {}) => t("gecti", { sure, ...ek });
  const seri = (onceki: number, son: number, ek: Partial<TestKaydi> = {}) => [
    ...[50, 45, 40].map((g, i) => hat(i + 1, gun(g), `k${i}`, [sureli(onceki, ek)])),
    ...[20, 10, 2].map((g, i) => hat(i + 10, gun(g), `s${i}`, [sureli(son, ek)])),
  ];
  test("son 4 haftanın ortancası %50 ve 1 saniye artmışsa yavaşlamıştır", () => {
    expect(yavaslayanlar(seri(2_000, 3_000), simdi)).toEqual([
      {
        adim: "birim",
        dosya: "a.test.ts",
        ad: "x",
        sonOrtanca: 3_000,
        oncekiOrtanca: 2_000,
        neden: "artti",
        olcum: 3,
      },
    ]);
  });
  test("%50 artmış ama 1 saniyeden az ya da 1 saniye artmış ama %50'den az ise yavaşlamamıştır", () => {
    expect(yavaslayanlar(seri(1_000, 1_900), simdi)).toHaveLength(0);
    expect(yavaslayanlar(seri(4_000, 5_500), simdi)).toHaveLength(0);
  });
  test("ortancası sınırının %60'ını geçen test sınıra yakındır, önceki ölçüm olmasa da", () => {
    const hatlar = [20, 10, 2].map((g, i) =>
      hat(i, gun(g), `s${i}`, [sureli(9_100, { sinir: 15_000 })]),
    );
    expect(yavaslayanlar(hatlar, simdi)).toEqual([
      {
        adim: "birim",
        dosya: "a.test.ts",
        ad: "x",
        sonOrtanca: 9_100,
        sinir: 15_000,
        neden: "sinira-yakin",
        olcum: 3,
      },
    ]);
    expect(
      yavaslayanlar(
        [20, 10, 2].map((g, i) => hat(i, gun(g), `s${i}`, [sureli(8_900, { sinir: 15_000 })])),
        simdi,
      ),
    ).toHaveLength(0);
  });
  test("ortancası sınırı aşan test (kendi sınırını uzatmış) sınıra yakın sayılmaz", () => {
    const hatlar = [20, 10, 2].map((g, i) =>
      hat(i, gun(g), `s${i}`, [sureli(186_000, { adim: "tarayici" })]),
    );
    expect(yavaslayanlar(hatlar, simdi)).toHaveLength(0);
  });
  test("sınırı yazılı olmayan kayıt (günlükten) sınıra yakın sayılmaz", () => {
    const hatlar = [20, 10, 2].map((g, i) =>
      hat(i, gun(g), `s${i}`, [sureli(41_000, { adim: "tarayici" })]),
    );
    expect(yavaslayanlar(hatlar, simdi)).toHaveLength(0);
  });
  test("üçten az ölçüm ve düşen denemenin süresi sayılmaz", () => {
    expect(yavaslayanlar(seri(2_000, 3_000).slice(0, 5), simdi)).toHaveLength(0);
    const hatlar = [20, 10, 2].map((g, i) =>
      hat(i, gun(g), `s${i}`, [t("dustu", { sure: 15_000, sinir: 15_000 })]),
    );
    expect(yavaslayanlar(hatlar, simdi)).toHaveLength(0);
  });
});

describe("dokunma", () => {
  const zincir = new Set(["a.test.ts", "cekirdek/x.ts"]);
  test("yalnız belge değiştiyse dokunmaz", () => {
    expect(
      kayitTesteDokunuyorMu(
        "birim",
        "a.test.ts",
        ["isler/0001-x.md", "kararlar/0001.md", "README.md"],
        zincir,
      ),
    ).toBe(false);
  });
  test("birim testinde yalnız zincirdeki kod ve kod olmayan dosya dokunur", () => {
    expect(kayitTesteDokunuyorMu("birim", "a.test.ts", ["cekirdek/y.ts"], zincir)).toBe(false);
    expect(kayitTesteDokunuyorMu("birim", "a.test.ts", ["cekirdek/x.ts"], zincir)).toBe(true);
    expect(
      kayitTesteDokunuyorMu(
        "birim",
        "a.test.ts",
        ["cekirdek/veritabani/degisiklikler/0090.sql"],
        zincir,
      ),
    ).toBe(true);
    expect(kayitTesteDokunuyorMu("birim", "a.test.ts", ["vitest.config.ts"], zincir)).toBe(true);
  });
  test("tarayıcı testinde başka test dosyası dışındaki her değişiklik dokunur", () => {
    expect(kayitTesteDokunuyorMu("tarayici", "u/a.test.ts", ["u/b.test.ts"], new Set())).toBe(
      false,
    );
    expect(kayitTesteDokunuyorMu("tarayici", "u/a.test.ts", ["cekirdek/y.ts"], new Set())).toBe(
      true,
    );
    expect(kayitTesteDokunuyorMu("tarayici", "u/a.test.ts", ["u/a.test.ts"], new Set())).toBe(true);
  });
  test("depoyu tarayan birim testinde zincir sayılmaz: başka test dosyası ve zincir dışı kod dokunur", () => {
    expect(kayitTesteDokunuyorMu("birim", "a.test.ts", ["u/b.test.ts"], zincir, true)).toBe(true);
    expect(kayitTesteDokunuyorMu("birim", "a.test.ts", ["cekirdek/y.ts"], zincir, true)).toBe(true);
    expect(kayitTesteDokunuyorMu("birim", "a.test.ts", ["isler/0001-x.md"], zincir, true)).toBe(
      false,
    );
  });
  test("tarama testi kaynağından tanınır", () => {
    expect(taramaTestiMi('import { readdirSync } from "node:fs";')).toBe(true);
    expect(taramaTestiMi('git(["ls-files", "*.ts"])')).toBe(true);
    expect(taramaTestiMi('import { zincirler } from "./ice-aktarma-zinciri.ts";')).toBe(true);
    expect(taramaTestiMi('import { readFileSync } from "node:fs";')).toBe(false);
  });
});

describe("kart eşleşmesi", () => {
  const kartlar = [
    {
      no: "0118",
      durum: "yapılacak",
      metin: "cekirdek/moduller/urun/testler/varyant.test.ts ara sıra düşer",
    },
    {
      no: "0332",
      durum: "yapılacak",
      metin: "yorumlar.test.ts ve yorum-onayi.test.ts: 'onaylananın görünmesi ve dahası' düşer",
    },
    { no: "0333", durum: "yapılacak", metin: "yorumlar.test.ts başka bir test" },
    { no: "0500", durum: "yapılacak", metin: "servis.test.ts düşüyor" },
    {
      no: "0192",
      durum: "yapılacak",
      metin: "u/katalog.test.ts içindeki 'kayan afiş: telefonda telefon görseli' bir kez düştü",
    },
    {
      no: "0203",
      durum: "bitti",
      metin: "u/katalog.test.ts 'yavaş işlemcide yan pencere sayfa hazır olunca açılır' süre aşımı",
    },
    { no: "0126", durum: "bitti", metin: "u/katalog.test.ts menü satırı odak" },
    {
      no: "0154",
      durum: "bitti",
      metin: "m/tema.test.ts 'tema değişikliği ile bölüm ekleme' süre aşımı",
    },
    { no: "0231", durum: "yapılacak", metin: "m/tema.test.ts yarış testinde açık işlem" },
  ];
  const nolar = (e: ReturnType<typeof kartlaEslestir>) => e.map((k) => [k.no, k.kesin]);
  test("tam yol geçen kart, ad geçmiyorsa olası", () => {
    expect(
      nolar(
        kartlaEslestir(
          { dosya: "cekirdek/moduller/urun/testler/varyant.test.ts", ad: "y" },
          kartlar,
          1,
        ),
      ),
    ).toEqual([["0118", false]]);
  });
  test("ortak dosya adı yanlış kartı göstermez", () => {
    expect(
      kartlaEslestir({ dosya: "cekirdek/moduller/x/testler/servis.test.ts", ad: "y" }, kartlar, 30),
    ).toEqual([]);
  });
  test("tek adlı dosyada birden çok kart varsa testin adının başı seçer, kesindir", () => {
    expect(
      nolar(
        kartlaEslestir(
          { dosya: "u/yorumlar.test.ts", ad: "[chromium] > onaylananın görünmesi ve dahası" },
          kartlar,
          1,
        ),
      ),
    ).toEqual([["0332", true]]);
    expect(nolar(kartlaEslestir({ dosya: "u/yorumlar.test.ts", ad: "kısa" }, kartlar, 1))).toEqual([
      ["0332", false],
      ["0333", false],
    ]);
  });
  test("tek aday kart da adla sınanır: ad yalnız bitmiş kartta geçiyorsa o kart bitmiş hâliyle döner", () => {
    const e = kartlaEslestir(
      {
        dosya: "u/katalog.test.ts",
        ad: "[chromium] > yavaş işlemcide yan pencere sayfa hazır olunca açılır, konsolda uyarı yok",
      },
      kartlar,
      1,
    );
    expect(nolar(e)).toEqual([
      ["0203", true],
      ["0192", false],
    ]);
    expect(kartYazisi(e)).toBe("0203 (bitti), 0192?");
  });
  test("ad yalnız bitmiş kartta geçiyorsa aynı dosyanın açık kartı da olası yazılır", () => {
    const e = kartlaEslestir(
      {
        dosya: "m/tema.test.ts",
        ad: "aynı anda > tema değişikliği ile bölüm ekleme birbirini ezmez",
      },
      kartlar,
      1,
    );
    expect(kartYazisi(e)).toBe("0154 (bitti), 0231?");
    // Ad açık kartta geçiyorsa olası eklenmez.
    expect(
      kartYazisi(
        kartlaEslestir(
          { dosya: "u/yorumlar.test.ts", ad: "[chromium] > onaylananın görünmesi ve dahası" },
          kartlar,
          1,
        ),
      ),
    ).toBe("0332");
  });
  test("ad hiçbir kartta geçmiyorsa bitmiş kart dönmez, açık kart olası yazılır", () => {
    const e = kartlaEslestir(
      { dosya: "u/katalog.test.ts", ad: "[chromium] > hiçbir kartta geçmeyen uzun bir ad" },
      kartlar,
      1,
    );
    expect(nolar(e)).toEqual([["0192", false]]);
    expect(kartYazisi(e)).toBe("0192?");
    expect(kartYazisi([])).toBe("yok");
  });
});
