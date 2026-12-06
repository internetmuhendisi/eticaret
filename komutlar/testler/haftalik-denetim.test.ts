// Haftalık denetim (kart 0424): iş akışının sınırları, günlük taraması, raporun biçimi, geçen hafta, gönderim ve dal.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, test } from "vitest";
import { daliYaz, dalPlani, notEkle, notSatiri } from "../denetim-dali.mts";
import { isAkisiHatalari } from "../denetim-is-akisi.mts";
import {
  belgeBulgulari,
  bozmaBulgulari,
  bulgulariBirlestir,
  calisanParcalar,
  gecmisBulgulari,
  kartDosyaAdi,
  kesinAcikKartlar,
  korumaSiralari,
  nedenKodlari,
  nedenSatiri,
  okumaBulgulari,
  okumaCevabiSemasi,
  ozetSatiri,
  type Rapor,
  raporSemasi,
} from "../denetim-raporu.mts";
import { raporuGonder } from "../denetim-raporu-gonder.mts";
import { bulguParcalari, gunluguTara, temizMi } from "../gunluk-taramasi.mts";
import {
  cevaptanJson,
  cocukOrtami,
  denetciCiktisi,
  denetciKomutu,
  denetciOrtami,
  ilkTestGecmisiSuresi,
  okunacakKural,
  okunamayanCikti,
  parcaSuresi,
  raporSonucu,
  testGecmisiSuresi,
  yolKaliplari,
} from "../haftalik-denetim.mts";
import type { Koruma } from "../korumalar.mts";

const kok = join(import.meta.dirname, "..", "..");
// İş akışındaki GitHub ifadesi ("${{ … }}"), şablon yazısı sanılmasın diye parçalarından.
const ifade = (ic: string) => `$${"{{"} ${ic} }}`;
const isAkisi = readFileSync(join(kok, ".github", "workflows", "haftalik-denetim.yml"), "utf8");

describe("iş akışının sınırları", () => {
  test("gerçek iş akışı sınırların içinde", () => {
    expect(isAkisiHatalari(isAkisi)).toEqual([]);
  });
  const boz = (eski: string, yeni: string) => {
    expect(isAkisi).toContain(eski);
    return isAkisiHatalari(isAkisi.replace(eski, yeni));
  };
  test("gönderimle ya da değişiklik önerisiyle tetiklenme", () => {
    expect(boz("  workflow_dispatch:\n", "  workflow_dispatch:\n  push:\n")).toContain(
      "izinsiz tetik: push",
    );
    expect(
      boz("  workflow_dispatch:\n", "  workflow_dispatch:\n  pull_request_target:\n"),
    ).toContain("izinsiz tetik: pull_request_target");
  });
  test("yazma yetkisi, başka yetki, işte ayrı yetki", () => {
    expect(boz("  contents: read", "  contents: write")).toContain(
      "yazma yetkisi: contents: write",
    );
    expect(boz("  actions: read", "  actions: read\n  id-token: read")).toContain(
      "izinsiz yetki: id-token",
    );
    expect(
      boz(
        "    runs-on: ubuntu-24.04",
        "    runs-on: ubuntu-24.04\n    permissions:\n      contents: write",
      ),
    ).toContain("işte ayrı yetki");
  });
  test("başka gizli bilgi, bütün gizliler, gizlinin başka adımda ya da iş düzeyinde olması", () => {
    expect(
      boz(
        `      GH_TOKEN: ${ifade("github.token")}`,
        `      GH_TOKEN: ${ifade("secrets.YEDEK_ANAHTARI")}`,
      ),
    ).toContain("izinsiz gizli bilgi: YEDEK_ANAHTARI");
    expect(
      boz(`      GH_TOKEN: ${ifade("github.token")}`, `      HEPSI: ${ifade("toJSON(secrets)")}`),
    ).toContain("gizli bilgilerin hepsine erişim");
    expect(
      boz(
        "        run: node komutlar/gunluk-taramasi.mts",
        `        env:\n          A: ${ifade("secrets.ANTHROPIC_API_KEY")}\n        run: node komutlar/gunluk-taramasi.mts`,
      ),
    ).toContain("ANTHROPIC_API_KEY başka adımda: - name: Günlük taraması");
    expect(
      boz(
        '  DISABLE_TELEMETRY: "1"',
        `  DISABLE_TELEMETRY: "1"\n  R: ${ifade("secrets.DENETIM_RAPOR_ANAHTARI")}`,
      ),
    ).toContain("DENETIM_RAPOR_ANAHTARI bir adımın dışında");
  });
  test("dosya yükleme, depoya yazma, başka işi tetikleme, ana dal dışı, kimlik saklayan checkout", () => {
    expect(
      boz(
        "      - name: Günlük taraması",
        "      - uses: actions/upload-artifact@v7\n      - name: Günlük taraması",
      ),
    ).toContain("dosya yükleme");
    expect(
      boz(
        "node komutlar/gunluk-taramasi.mts",
        "node komutlar/gunluk-taramasi.mts && gh workflow run kontrol-hatti.yml",
      ),
    ).toContain("depoya yazma ya da tetikleme");
    expect(boz("    if: github.ref == 'refs/heads/main'\n", "")).toContain(
      "iş yalnız ana dalda çalışmalı",
    );
    expect(boz("          persist-credentials: false\n", "")).toContain(
      "checkout kimliği saklıyor",
    );
  });
  test("önbellek yalnız testlerin geçmişi için, sabit sürümün iki parçasıyla ve tek yolla (karar 0251)", () => {
    const geri = "uses: actions/cache/restore@55cc8345863c7cc4c66a329aec7e433d2d1c52a9";
    const sakla = "uses: actions/cache/save@55cc8345863c7cc4c66a329aec7e433d2d1c52a9";
    const yol = "path: sunucu/olusan/test-gecmisi/onbellek\n          key: test-gecmisi-${";
    // İki adım da gerçek iş akışında var.
    expect(isAkisi).toContain(geri);
    expect(isAkisi).toContain(sakla);
    expect(boz(geri, "uses: actions/cache@v4")).toContain(
      "izinsiz önbellek: - name: Testlerin geçmişinin önbelleğini al",
    );
    expect(boz(sakla, "uses: actions/cache/save@v6")).toContain(
      "izinsiz önbellek: - name: Testlerin geçmişinin önbelleğini sakla",
    );
    // Başka yol: denetimin raporu ya da bütün olusan klasörü.
    expect(
      isAkisiHatalari(isAkisi.replace(yol, yol.replace("test-gecmisi/onbellek", "denetim"))),
    ).toEqual(["izinsiz önbellek: - name: Testlerin geçmişinin önbelleğini al"]);
    expect(
      isAkisiHatalari(
        isAkisi.replace(
          yol,
          yol.replace(
            "path: sunucu/olusan/test-gecmisi/onbellek",
            "path: |\n            sunucu/olusan/test-gecmisi/onbellek\n            sunucu/olusan/denetim",
          ),
        ),
      ),
    ).toContain("izinsiz önbellek: - name: Testlerin geçmişinin önbelleğini al");
    // Yolu yazılmamış önbellek adımı.
    expect(
      isAkisiHatalari(
        isAkisi.replace(yol, yol.replace("path: sunucu/olusan/test-gecmisi/onbellek\n", "")),
      ),
    ).toEqual(["izinsiz önbellek: - name: Testlerin geçmişinin önbelleğini al"]);
    // Önbellekle gelen istisna dosya yüklemeyi açmaz.
    expect(boz(geri, "uses: actions/upload-artifact@v7")).toContain("dosya yükleme");
  });
});

// ——— Örnek veriler ———
const koruma = (kod: string, alan: Koruma["alan"]): Koruma => ({
  kod,
  kart: "0001",
  alan,
  kural: `${kod} kuralı`,
  dosya: `cekirdek/${kod}.ts`,
  bul: "a",
  yerine: "b",
  test: { dosya: `cekirdek/testler/${kod}.test.ts` },
  agirlik: "hafif",
});
const korumalar = [
  koruma("yetki-uc-izni", "yetki"),
  koruma("menu-sirasi", "oteki"),
  koruma("stok-kilidi", "stok"),
];
const bozmaRaporu = (
  sonuclar: Record<string, "kirmizi" | "koruma-kayip" | "kayit-bayat" | "olculemedi">,
) => ({
  surum: 1 as const,
  hafta: "2026-49",
  baslangic: "2026-12-06T00:00:00.000Z",
  bitis: "2026-12-06T00:30:00.000Z",
  kayitHatalari: [],
  bozmalar: Object.entries(sonuclar).map(([kod, sonuc]) => ({
    kod,
    kritik: false,
    sonuc,
    an: "2026-12-06T00:10:00.000Z",
  })),
});
const simdi = new Date("2026-12-06T01:00:00.000Z");
const raporKur = (bulgular: Rapor["bulgular"], ek: Partial<Rapor> = {}): Rapor =>
  raporSemasi.parse({
    surum: 1,
    hafta: "2026-49",
    baslangic: "2026-12-06T00:00:00.000Z",
    bitis: "2026-12-06T01:00:00.000Z",
    kayit: "a".repeat(40),
    sonuc: "tamam",
    yapilmayanlar: [],
    calisamamaNedenleri: [],
    gunlukTemiz: true,
    bulgular,
    bozmalar: [],
    olcumler: {
      bozma: { toplam: 0, kirmizi: 0, kayip: 0, bayat: 0, olculemedi: 0, yapilmadi: 0 },
      hat: { okunan: 0, okunamayan: 0 },
      mekanikDenetim: 0,
      okunanKurallar: [],
    },
    maliyet: { sureSn: 3600 },
    ...ek,
  });
const hepsi = calisanParcalar([]);

describe("bulguların önemi", () => {
  test("kritik alanın koruma kaybı kritik, ötekininki yüksek, bayat kayıt orta; kırmızı ve ölçülemedi bulgu değil", () => {
    const b = bozmaBulgulari(
      bozmaRaporu({
        "yetki-uc-izni": "koruma-kayip",
        "menu-sirasi": "koruma-kayip",
        "stok-kilidi": "kayit-bayat",
      }),
      korumalar,
    );
    expect(b.map((x) => [x.anahtar, x.onem, x.guvenlik])).toEqual([
      ["bozma:yetki-uc-izni", "kritik", true],
      ["bozma:menu-sirasi", "yuksek", false],
      ["bozma:stok-kilidi", "orta", false],
    ]);
    expect(
      bozmaBulgulari(
        bozmaRaporu({ "yetki-uc-izni": "kirmizi", "menu-sirasi": "olculemedi" }),
        korumalar,
      ),
    ).toEqual([]);
  });
  test("son 4 haftada iki kez düşen test yüksek, bir kez düşen orta; sınırına yaklaşan orta, yalnız artan düşük", () => {
    const dusus = (an: string) => ({
      hat: 1,
      deneme: 1,
      kayit: "b".repeat(40),
      an,
      tur: "ayni-kod" as const,
      gecen: { hat: 2, deneme: 1, kayit: "c".repeat(40) },
    });
    const b = gecmisBulgulari(
      {
        sebepsizDusenler: [
          {
            adim: "birim",
            dosya: "a/x.test.ts",
            ad: "iki",
            dususler: [dusus("2026-12-01T00:00:00Z"), dusus("2026-11-20T00:00:00Z")],
            kartlar: [],
          },
          {
            adim: "birim",
            dosya: "a/y.test.ts",
            ad: "eski",
            dususler: [dusus("2026-12-01T00:00:00Z"), dusus("2026-10-20T00:00:00Z")],
            kartlar: [],
          },
        ],
        yavaslayanlar: [
          {
            adim: "tarayici",
            dosya: "u/z.test.ts",
            ad: "s",
            sonOrtanca: 40_000,
            sinir: 60_000,
            neden: "sinira-yakin",
            olcum: 5,
            kartlar: [],
          },
          {
            adim: "birim",
            dosya: "a/w.test.ts",
            ad: "a",
            sonOrtanca: 3000,
            oncekiOrtanca: 1000,
            neden: "artti",
            olcum: 5,
            kartlar: [],
          },
        ],
      },
      simdi,
    );
    expect(b.map((x) => x.onem)).toEqual(["yuksek", "orta", "orta", "dusuk"]);
  });
  test("bulgu yalnız kesin eşleşen açık karta bağlanır; olası ve bitmiş kart yeni kartın taslağına yazılır", () => {
    const [b] = gecmisBulgulari(
      {
        sebepsizDusenler: [
          {
            adim: "tarayici",
            dosya: "u/katalog.test.ts",
            ad: "yan pencere",
            dususler: [
              {
                hat: 7,
                deneme: 1,
                kayit: "b".repeat(40),
                an: "2026-12-01T00:00:00Z",
                tur: "duzeltilmeden",
                gecen: { hat: 8, deneme: 1, kayit: "c".repeat(40) },
              },
            ],
            kartlar: [
              { no: "0203", durum: "bitti", kesin: true },
              { no: "0192", durum: "yapılacak", kesin: false },
            ],
          },
        ],
        yavaslayanlar: [],
      },
      simdi,
    );
    expect(b?.kartlar).toEqual([]);
    expect(b?.kartTaslagi.amac).toContain("0192 ile aynı olabilir.");
    expect(b?.kartTaslagi.amac).toContain("Testin daha önceki kartı: 0203 (bitti).");
    expect(b?.kanit[1]).toContain("düzeltilmeden geçti");
    expect(
      kesinAcikKartlar([
        { no: "0067", durum: "yapılacak", kesin: true },
        { no: "0092", durum: "bitti", kesin: true },
        { no: "0157", durum: "yapılacak", kesin: false },
      ]),
    ).toEqual(["0067"]);
  });
});

describe("geçen haftaya göre yeni, süren, düzelen", () => {
  const ilk = bozmaBulgulari(
    bozmaRaporu({ "menu-sirasi": "koruma-kayip", "stok-kilidi": "kayit-bayat" }),
    korumalar,
  );
  const belge = belgeBulgulari([
    {
      denetim: "kural-yolu",
      onem: "orta",
      dosya: ".claude/rules/a.md",
      satir: 3,
      aciklama: "yok",
      anahtarlar: ["x"],
      kartlar: ["0056"],
    },
  ]);
  const birinci = bulgulariBirlestir([...ilk, ...belge], undefined, hepsi, new Set(), 430);
  test("ilk hafta: açık kartla eşleşen var olan kartı gösterir, öteki yeni kart alır, numaralar sırayla", () => {
    expect(birinci.map((b) => [b.anahtar, b.durum, b.kart?.tur, b.kart?.no])).toEqual([
      ["bozma:menu-sirasi", "yeni", "yeni", "0431"],
      ["bozma:stok-kilidi", "yeni", "yeni", "0432"],
      ["kural-uyumu:kural-yolu:.claude/rules/a.md:yok", "yeni", "var", "0056"],
    ]);
    const kart = birinci[0]?.kart;
    expect(kart?.tur === "yeni" && kart.metin).toMatch(
      /^# 0431 · menu-sirasi kuralı korumasının kaybı\n[\s\S]*## Durum\n\nyapılacak\n$/,
    );
  });
  test("ikinci hafta: aynı bulgu yeni kart açmadan sürer; bozması kırmızıya düşen düzelir", () => {
    const onceki = raporKur(birinci);
    const ikinci = bulgulariBirlestir(
      bozmaBulgulari(
        bozmaRaporu({ "menu-sirasi": "koruma-kayip", "stok-kilidi": "kirmizi" }),
        korumalar,
      ),
      onceki,
      hepsi,
      new Set(["stok-kilidi"]),
      440,
    );
    expect(ikinci.map((b) => [b.anahtar, b.durum, b.kart?.tur, b.kart?.no])).toEqual([
      ["bozma:menu-sirasi", "suren", "yeni", "0431"],
      ["bozma:stok-kilidi", "duzelen", "var", "0432"],
      // Belge denetimi bu hafta çalıştı ve bulguyu görmedi.
      ["kural-uyumu:kural-yolu:.claude/rules/a.md:yok", "duzelen", "var", "0056"],
    ]);
  });
  test("bulan parça çalışmadıysa ya da koruma bu hafta denenmediyse düzelmez, sürer", () => {
    const onceki = raporKur(birinci);
    expect(
      bulgulariBirlestir([], onceki, calisanParcalar(["belge-denetimi"]), new Set(), 440).map(
        (b) => [b.anahtar, b.durum],
      ),
    ).toEqual([
      ["bozma:menu-sirasi", "suren"],
      ["bozma:stok-kilidi", "suren"],
      ["kural-uyumu:kural-yolu:.claude/rules/a.md:yok", "suren"],
    ]);
    // Bozmalar bu hafta denenmedi: yalnız belge bulgusu düzelir, bozmalar sürer.
    expect(
      bulgulariBirlestir([], onceki, hepsi, new Set(), 440).map((b) => [b.anahtar, b.durum]),
    ).toEqual([
      ["bozma:menu-sirasi", "suren"],
      ["bozma:stok-kilidi", "suren"],
      ["kural-uyumu:kural-yolu:.claude/rules/a.md:yok", "duzelen"],
    ]);
  });
  test("düzelen bulgu bir sonraki hafta yeniden gelirse yenidir", () => {
    const onceki = raporKur(
      bulgulariBirlestir(
        [],
        raporKur(birinci),
        hepsi,
        new Set(["stok-kilidi", "menu-sirasi"]),
        440,
      ),
    );
    expect(bulgulariBirlestir(ilk, onceki, hepsi, new Set(), 450).map((b) => b.durum)).toEqual([
      "yeni",
      "yeni",
    ]);
  });
});

describe("raporun sonucu ve denetçinin cevabı", () => {
  test("parçanın hatası çalışamadı, yapılmayan parça ya da bozma yarıda kaldı", () => {
    expect(raporSonucu(["okuma:sure"], [], 0)).toBe("calisamadi");
    expect(raporSonucu([], ["bozma-orneklemesi"], 0)).toBe("yarida-kaldi");
    expect(raporSonucu([], [], 3)).toBe("yarida-kaldi");
    expect(raporSonucu([], [], 0)).toBe("tamam");
  });
  test("denetçinin cevabındaki son JSON bloğu şemadan geçer, okuyarak bulundu işaretlidir", () => {
    const cevap = cevaptanJson(
      'Okudum.\n```json\n{"x":1}\n```\nSonuç:\n```json\n{"bulgular":[{"baslik":"Tarama satır sonunu görmüyor","onem":"orta","dosyalar":["a.ts"],"kanit":["a.ts:3"],"olcum":"ihlal var","kartlar":["0297"],"guvenlik":false}]}\n```\n',
    );
    const b = okumaBulgulari(okumaCevabiSemasi.parse(cevap));
    expect(b.map((x) => [x.okuyarakBulundu, x.kartlar, x.parca])).toEqual([
      [true, ["0297"], "okuma"],
    ]);
    expect(okumaCevabiSemasi.safeParse(cevaptanJson("bulgu yok")).success).toBe(false);
  });
  test("Claude Code'un çıktısından sonuç, ücret ve hata", () => {
    expect(
      denetciCiktisi(
        JSON.stringify({
          type: "result",
          subtype: "success",
          is_error: false,
          result: "x",
          total_cost_usd: 1.25,
          duration_ms: 9000,
        }),
      ),
    ).toEqual({ sonuc: "x", ucret: 1.25, sureMs: 9000, hata: false, tur: "success" });
    expect(
      denetciCiktisi(JSON.stringify({ subtype: "error_max_budget_usd", is_error: true })),
    ).toMatchObject({ hata: true, tur: "error_max_budget_usd" });
    // Sonuç türü günlüğe yazılır: sabit biçimde değilse "bilinmeyen".
    expect(denetciCiktisi(JSON.stringify({ subtype: "x: a/b.ts" }))?.tur).toBe("bilinmeyen");
    expect(denetciCiktisi(JSON.stringify({ is_error: true }))?.tur).toBe("bilinmeyen");
    expect(denetciCiktisi("düz yazı")).toBeUndefined();
    // Önündeki satırlar (uyarı) okumayı bozmaz; son satır sonuçtur.
    expect(
      denetciCiktisi(`uyarı: bir şey\n${JSON.stringify({ subtype: "success", result: "y" })}\n`),
    ).toMatchObject({ sonuc: "y", hata: false });
    expect(denetciCiktisi("[1,2]")).toBeUndefined();
    expect(okunamayanCikti(" \n")).toBe("cikti-bos");
    expect(okunamayanCikti("uyarı")).toBe("cikti-json-degil");
  });
  test("denetçi yalnız okuma araçlarıyla, kancasız ve bütçeyle çalışır; ortamında yalnız kendi anahtarı", () => {
    const k = denetciKomutu("yönerge", "claude-opus-5-5", 5);
    expect(k).toEqual(
      expect.arrayContaining([
        "--bare",
        "--max-budget-usd",
        "5",
        "--allowedTools",
        "Read,Grep,Glob",
      ]),
    );
    expect(k[k.indexOf("--disallowedTools") + 1]).toContain("Bash");
    const ortam = {
      PATH: "/bin",
      HOME: "/h",
      ANTHROPIC_API_KEY: "a",
      DENETIM_RAPOR_ANAHTARI: "r",
      GH_TOKEN: "g",
      DATABASE_URL: "d",
    };
    expect(denetciOrtami(ortam)).toEqual({ PATH: "/bin", HOME: "/h", ANTHROPIC_API_KEY: "a" });
    expect(cocukOrtami(ortam)).toEqual({
      PATH: "/bin",
      HOME: "/h",
      GH_TOKEN: "g",
      DATABASE_URL: "d",
    });
  });
  test("okunacak kural: o hafta en çok değişen dosyayı gösteren, yoksa haftanın sırası", () => {
    expect(yolKaliplari('---\npaths:\n  - "cekirdek/**"\n  - komutlar/*.mts\n---\n# x')).toEqual([
      "cekirdek/**",
      "komutlar/*.mts",
    ]);
    const kurallar = [
      { dosya: "a.md", kaliplar: ["cekirdek/**"] },
      { dosya: "b.md", kaliplar: ["komutlar/**"] },
      { dosya: "c.md", kaliplar: [] },
    ];
    expect(
      okunacakKural(kurallar, ["komutlar/x.mts", "komutlar/y.mts", "cekirdek/z.ts"], "2026-49"),
    ).toBe("b.md");
    const donen = ["2026-49", "2026-50", "2026-51"].map((h) => okunacakKural(kurallar, [], h));
    expect(new Set(donen)).toEqual(new Set(["a.md", "b.md", "c.md"]));
  });
});

describe("günlüğün neden satırı", () => {
  const kodlar = korumalar.map((k) => k.kod);
  const rapor = raporKur([], {
    sonuc: "calisamadi",
    calisamamaNedenleri: ["test-gecmisi:sure", "okuma:denetci-error_max_budget_usd", "okuma: eski"],
    bozmalar: [
      { kod: "stok-kilidi", sonuc: "koruma-kayip", an: "2026-12-06T00:10:00.000Z" },
      { kod: "yetki-uc-izni", sonuc: "koruma-kayip", an: "2026-12-06T00:10:00.000Z" },
      { kod: "menu-sirasi", sonuc: "kayit-bayat", an: "2026-12-06T00:10:00.000Z" },
      { kod: "kayitta-yok", sonuc: "koruma-kayip", an: "2026-12-06T00:10:00.000Z" },
      { kod: "menu-sirasi", sonuc: "kirmizi", an: "2026-12-06T00:10:00.000Z" },
    ],
    olcumler: {
      bozma: { toplam: 5, kirmizi: 1, kayip: 3, bayat: 1, olculemedi: 0, yapilmadi: 0 },
      hat: { okunan: 120, okunamayan: 7 },
      mekanikDenetim: 0,
      okunanKurallar: [],
    },
    maliyet: { sureSn: 1200, denetciUsd: 1.234, denetciSureSn: 412 },
  });
  test("korumanın sırası kayıttaki yeridir; kayıtta olmayan ve kırmızı sayılmaz", () => {
    expect(korumaSiralari(rapor, kodlar, "koruma-kayip")).toEqual([1, 3]);
    expect(korumaSiralari(rapor, kodlar, "kayit-bayat")).toEqual([2]);
  });
  test("kodlu neden aynen, biçime uymayan neden bilinmeyen", () => {
    expect(nedenKodlari(rapor)).toEqual([
      "test-gecmisi:sure",
      "okuma:denetci-error_max_budget_usd",
      "bilinmeyen",
    ]);
  });
  test("satır nedenleri, harcamayı, okunamayan hattı ve sıraları yazar; koruma kodu yazmaz", () => {
    const satir = nedenSatiri(rapor, kodlar);
    expect(satir).toBe(
      "nedenler: test-gecmisi:sure, okuma:denetci-error_max_budget_usd, bilinmeyen; denetçi 1.23 USD, 412 sn; okunamayan hat 7; kayıp koruma sırası 1, 3; bayat koruma sırası 2",
    );
    expect(
      gunluguTara(satir, {
        dosyalar: korumalar.map((k) => k.dosya),
        izinliDosyalar: new Set(),
        korumaKodlari: kodlar,
        bulguMetinleri: [],
      }),
    ).toEqual({ dosya: 0, koruma: 0, bulgu: 0 });
    expect(nedenSatiri(raporKur([]), kodlar)).toBe(
      "nedenler: yok; denetçi ölçülmedi; okunamayan hat 0; kayıp koruma sırası yok; bayat koruma sırası yok",
    );
  });
  test("test geçmişinin önbelleği boşken okuma süresi uzun", () => {
    expect(testGecmisiSuresi(0)).toBe(ilkTestGecmisiSuresi);
    expect(testGecmisiSuresi(1)).toBe(parcaSuresi["test-gecmisi"]);
    expect(ilkTestGecmisiSuresi).toBeGreaterThan(parcaSuresi["test-gecmisi"]);
  });
});

describe("günlük taraması", () => {
  const bulgular = bulgulariBirlestir(
    [
      ...bozmaBulgulari(bozmaRaporu({ "menu-sirasi": "koruma-kayip" }), korumalar),
      ...gecmisBulgulari(
        {
          sebepsizDusenler: [],
          yavaslayanlar: [
            {
              adim: "birim",
              dosya: "a/w.test.ts",
              ad: "sepet toplamı yuvarlanır",
              sonOrtanca: 3000,
              oncekiOrtanca: 1000,
              neden: "artti",
              olcum: 5,
              kartlar: [],
            },
          ],
        },
        simdi,
      ),
    ],
    undefined,
    hepsi,
    new Set(),
    430,
  );
  const rapor = raporKur(bulgular);
  const yasaklar = {
    dosyalar: ["cekirdek/menu-sirasi.ts", "komutlar/haftalik-denetim.mts", "README.md"],
    izinliDosyalar: new Set(["komutlar/haftalik-denetim.mts"]),
    korumaKodlari: korumalar.map((k) => k.kod),
    bulguMetinleri: bulguParcalari(rapor),
  };
  test("yalnız sayı taşıyan günlük temiz; iş akışının kendi komutu olağan", () => {
    const gunluk = `${ozetSatiri(rapor)}\nnode komutlar/haftalik-denetim.mts\nparçalar: mekanik denetim 59 bulgu\n`;
    expect(gunluguTara(gunluk, yasaklar)).toEqual({ dosya: 0, koruma: 0, bulgu: 0 });
  });
  test("ayrıntı basan bozma kırmızı: bulgunun kendisi, dosya yolu, koruma kodu, test adı", () => {
    const ayrintili = gunluguTara(`${JSON.stringify(rapor.bulgular[0])}\n`, yasaklar);
    expect(temizMi(ayrintili)).toBe(false);
    expect(gunluguTara("bozuldu: cekirdek/menu-sirasi.ts\n", yasaklar).dosya).toBe(1);
    expect(gunluguTara("koruma menu-sirasi kayıp\n", yasaklar).koruma).toBe(1);
    expect(gunluguTara("yavaş: sepet toplamı yuvarlanır\n", yasaklar).bulgu).toBe(1);
    // Kodun bir başka sözcüğün parçası olması sayılmaz.
    expect(gunluguTara("ana-menu-sirasi-yok\n", yasaklar).koruma).toBe(0);
  });
});

describe("raporun gönderimi", () => {
  const istekler: { yetki?: string; govde: string }[] = [];
  const sunucu = createServer((istek, yanit) => {
    let govde = "";
    istek.on("data", (p) => {
      govde += p;
    });
    istek.on("end", () => {
      istekler.push({
        ...(istek.headers.authorization === undefined
          ? {}
          : { yetki: istek.headers.authorization }),
        govde,
      });
      yanit.statusCode = istek.headers.authorization === "Bearer dogru" ? 200 : 401;
      yanit.end();
    });
  });
  const adres = new Promise<string>((coz) =>
    sunucu.listen(0, "127.0.0.1", () => {
      const a = sunucu.address();
      coz(typeof a === "object" && a !== null ? `http://127.0.0.1:${a.port}` : "");
    }),
  );
  afterAll(() => sunucu.close());
  test("anahtarla gönderilir; yanlış anahtar reddedilir; uç ayarlı değilse istek gitmez", async () => {
    const govde = JSON.stringify(raporKur([]));
    expect(await raporuGonder(govde, await adres, "dogru")).toBe("gonderildi");
    expect(istekler.at(-1)).toEqual({ yetki: "Bearer dogru", govde });
    expect(await raporuGonder(govde, await adres, "yanlis")).toBe("reddedildi 401");
    const sayi = istekler.length;
    expect(await raporuGonder(govde, undefined, "dogru")).toBe("uc-ayarli-degil");
    expect(await raporuGonder(govde, "http://ornek.com", "dogru")).toBe("uc-ayarli-degil");
    expect(await raporuGonder("x".repeat(3 * 1024 * 1024), await adres, "dogru")).toBe("cok-buyuk");
    expect(istekler.length).toBe(sayi);
  });
});

describe("kartları dala yazan komut", () => {
  const birinci = bulgulariBirlestir(
    [
      ...bozmaBulgulari(
        bozmaRaporu({ "yetki-uc-izni": "koruma-kayip", "menu-sirasi": "koruma-kayip" }),
        korumalar,
      ),
      ...belgeBulgulari([
        {
          denetim: "kural-yolu",
          onem: "orta",
          dosya: ".claude/rules/a.md",
          aciklama: "yok",
          anahtarlar: ["x"],
          kartlar: ["0056"],
        },
      ]),
    ],
    undefined,
    hepsi,
    new Set(),
    430,
  );
  const rapor = raporKur(birinci);
  const kartlar = new Map([
    ["isler/0056-tur-kontrolu.md", "# 0056 · Tür\n\n## Amaç\n\nx\n\n## Durum\n\nyapılacak\n"],
    ["isler/0432-baskasi.md", "# 0432 · Başkası\n"],
  ]);
  test("güvenlik bulgusunun kartı yazılmaz; çakışan numara yeniden verilir; var olan karta not eklenir", () => {
    const plan = dalPlani(rapor, kartlar);
    expect(plan.atlananGuvenlik).toBe(1);
    expect(plan.dal).toBe("denetim/2026-49");
    expect(plan.dosyalar.map((d) => d.yol)).toEqual([
      kartDosyaAdi("0433", "menu-sirasi kuralı korumasının kaybı"),
      "isler/0056-tur-kontrolu.md",
    ]);
    expect(plan.dosyalar[0]?.metin).toMatch(/^# 0433 · /);
    expect(plan.dosyalar.some((d) => d.metin.includes("yetki-uc-izni"))).toBe(false);
    expect(plan.dosyalar[1]?.metin).toBe(
      "# 0056 · Tür\n\n## Amaç\n\nx\n\n## Notlar\n\n- 2026-12-06 haftalık denetim (2026-49): yok\n\n## Durum\n\nyapılacak\n",
    );
  });
  test("bir karta düşen bulgular tek satırda: üçten çoğu sayıyla", () => {
    expect(notSatiri(rapor, ["a", "b"])).toBe("- 2026-12-06 haftalık denetim (2026-49): a; b");
    expect(notSatiri(rapor, ["a", "b", "c", "d"])).toBe(
      "- 2026-12-06 haftalık denetim (2026-49): 4 bulgu (ör. a)",
    );
  });
  test("notlar başlığı varsa sonuna eklenir, aynı satır ikinci kez eklenmez", () => {
    const k = "# 1\n\n## Notlar\n\n- eski\n\n## Durum\n\nbitti\n";
    expect(notEkle(k, "- yeni")).toBe("# 1\n\n## Notlar\n\n- eski\n- yeni\n\n## Durum\n\nbitti\n");
    expect(notEkle(notEkle(k, "- yeni"), "- yeni")).toBe(notEkle(k, "- yeni"));
  });
  test("dal çalışma kopyasına dokunmadan yazılır; aynı hafta ikinci kez yazılmaz", () => {
    const klasor = mkdtempSync(join(tmpdir(), "denetim-dali-test-"));
    const git = (...a: string[]) => spawnSync("git", a, { cwd: klasor, encoding: "utf8" });
    try {
      git("init", "-q", "-b", "main");
      writeFileSync(join(klasor, "x.md"), "x\n");
      git("add", "x.md");
      git("-c", "user.name=t", "-c", "user.email=t@ornek.com", "commit", "-qm", "ilk");
      const temel = git("rev-parse", "main").stdout.trim();
      const eski = process.cwd();
      process.chdir(klasor);
      try {
        const ortam = {
          GIT_AUTHOR_NAME: "t",
          GIT_AUTHOR_EMAIL: "t@ornek.com",
          GIT_COMMITTER_NAME: "t",
          GIT_COMMITTER_EMAIL: "t@ornek.com",
        };
        Object.assign(process.env, ortam);
        const plan = dalPlani(rapor, kartlar);
        daliYaz(plan, temel, "deneme");
        expect(
          git("ls-tree", "-r", "--name-only", "denetim/2026-49").stdout.trim().split("\n"),
        ).toEqual(expect.arrayContaining(["x.md", plan.dosyalar[0]?.yol]));
        expect(git("status", "--porcelain").stdout).toBe("");
        expect(git("rev-parse", "main").stdout.trim()).toBe(temel);
        expect(() => daliYaz(plan, temel, "ikinci")).toThrow();
      } finally {
        process.chdir(eski);
      }
    } finally {
      rmSync(klasor, { recursive: true, force: true });
    }
  });
});
