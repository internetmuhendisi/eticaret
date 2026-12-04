// Kural dosyalarıyla kodun ve belgelerin mekanik uyumu (kart 0423): her denetim bozuk örnekleriyle.
import { matchesGlob } from "node:path";
import { describe, expect, test } from "vitest";
import {
  agacDenetimi,
  anilanDosyaDenetimi,
  bitenKartDenetimi,
  depoKur,
  hattaCalisanBetikler,
  hattinKomutlari,
  kararDenetimi,
  kararTemeli,
  kartlaEslestir,
  komutDenetimi,
  kopyaKuralDenetimi,
  kurulanKontrolDenetimi,
  satirSiniriDenetimi,
  turKontroluDenetimi,
  yolKaliplariDenetimi,
} from "../belge-denetimi.mts";

const depo = depoKur([
  "cekirdek/surum.ts",
  "cekirdek/moduller/urun/servis.ts",
  "cekirdek/moduller/stok/servis.ts",
  "cekirdek/kapi/testler/a.test.ts",
  "komutlar/yayin.mts",
  "siteler/ornek/kimlik.json",
]);

describe("klasör ağacı", () => {
  const agac = (blok: string) => `# x\n\n## Kod klasörleri (karar 0015)\n\n\`\`\`\n${blok}\`\`\`\n`;
  test("yazılı klasör, dosya ve modül varsa bulgu yok; yer tutucunun altı atlanır", () => {
    const blok = [
      "cekirdek/",
      "  moduller/<modul>/    urun,",
      "                       stok",
      "    model.ts           veri modeli",
      "  surum.ts             sürüm",
      "  kapi/                dört giriş,",
      "                       uç belgesi",
      "siteler/<kod-adi>/     kimlik.json",
      "",
    ].join("\n");
    expect(agacDenetimi("k.md", agac(blok), depo)).toEqual([]);
  });
  test("silinmiş klasör ve listede olup klasörü olmayan modül", () => {
    const blok = [
      "cekirdek/",
      "  moduller/<modul>/    urun, iade",
      "  izleme/              hata",
      "",
    ].join("\n");
    const b = agacDenetimi("k.md", agac(blok), depo);
    expect(b.map((x) => x.aciklama)).toEqual([
      "Modül listesindeki `iade` için `cekirdek/moduller/iade/` yok.",
      "Ağaçta yazılı `cekirdek/izleme` depoda yok.",
    ]);
    expect(b[1]?.satir).toBe(8);
  });
});

describe("kural dosyalarının paths satırları", () => {
  const esle = (d: string, k: string) => matchesGlob(d, k);
  test("dosya göstermeyen kalıp", () => {
    const metin =
      '---\npaths:\n  - "cekirdek/moduller/urun/**"\n  - "**/middleware.ts"\n---\n# x\n';
    expect(yolKaliplariDenetimi("r.md", metin, depo, esle)).toEqual([
      expect.objectContaining({
        satir: 4,
        aciklama: "`paths` satırındaki `**/middleware.ts` hiçbir dosyayı göstermiyor.",
      }),
    ]);
  });
});

describe("belgede adı geçen dosya", () => {
  test("olmayan test ve komut dosyası; göreli yol, yer tutucu, uzantısız ad ve ürün adı sayılmaz", () => {
    const metin = [
      "`cekirdek/kapi/testler/a.test.ts` ve `testler/a.test.ts` var.",
      "`komutlar/silinmis.mts` yok, `komutlar/testler/silinmis.test.ts` de yok.",
      "`siteler/<kod-adi>/kimlik.json`, `tarihce/YYYY-AA.md`, `.md`, `next.js`, `app/.../route.ts` yol değil.",
    ].join("\n");
    expect(anilanDosyaDenetimi("b.md", metin, depo).map((b) => [b.satir, b.aciklama])).toEqual([
      [2, "`komutlar/silinmis.mts` depoda yok."],
      [2, "`komutlar/testler/silinmis.test.ts` depoda yok."],
    ]);
  });
  test("bitmiş kartın bitti sayılır maddelerindeki dosya; açık kartınki denetlenmez", () => {
    const kart = (durum: string) =>
      `# 0001\n\n## Bitti sayılır\n\n- \`komutlar/yok.mts\` yazıldı.\n\n## Durum\n\n${durum}\n`;
    expect(bitenKartDenetimi("isler/0001.md", kart("bitti"), depo)).toEqual([
      expect.objectContaining({ denetim: "biten-kartin-dosyasi", satir: 5 }),
    ]);
    expect(bitenKartDenetimi("isler/0001.md", kart("yapılacak"), depo)).toEqual([]);
  });
});

describe("kurulan kontrolün hatta çalışması", () => {
  const hat = [
    "      - name: Tür",
    "        run: pnpm tur-kontrolu",
    "      #pnpm yorumdaki-komut hatta çalışmaz",
    "      - run: pnpm testler # pnpm sondaki-yorum",
    "      - run: node komutlar/yaz.mts",
  ].join("\n");
  const betikler = {
    testler: "pnpm birim-testleri && pnpm tarayici-testleri",
    "birim-testleri": "vitest run",
  };
  const hattakiler = hattaCalisanBetikler(hat, betikler);
  test("hattan doğrudan ve betik üzerinden çağrılan komutlar; yorum sayılmaz", () => {
    expect([...hattakiler].sort()).toEqual([
      "birim-testleri",
      "tarayici-testleri",
      "testler",
      "tur-kontrolu",
    ]);
  });
  const satir = (ne: string, durum: string) => `| Kontrol | Ne yapar | ${ne} | ${durum} |`;
  const denetle = (metin: string) =>
    kurulanKontrolDenetimi("k.md", metin, hattakiler, hattinKomutlari(hat));
  test("her yayında ve kuruldu denen kontrolün komutu hattan çağrılmıyorsa bulgu", () => {
    expect(
      denetle(
        satir("Her yayında", "Kuruldu (0001): `pnpm yorumdaki-komut`. Sonra `pnpm tur-kontrolu`"),
      ),
    ).toEqual([
      expect.objectContaining({
        denetim: "kurulan-kontrol",
        satir: 1,
        anahtarlar: ["pnpm yorumdaki-komut"],
      }),
    ]);
  });
  test("komutlardan biri, hattın çağırdığı dosya ya da anılan test yeter; kısmen kurulmuş ve yayında olmayan denetlenmez", () => {
    expect(
      denetle(satir("Her yayında", "Kuruldu: `pnpm hat-sonucu`, `pnpm tur-kontrolu`")),
    ).toEqual([]);
    expect(
      denetle(satir("Her gönderimde", "Kuruldu: `komutlar/yaz.mts` hattın son adımı")),
    ).toEqual([]);
    expect(
      denetle(satir("Her yayında", "Kuruldu: `pnpm kilit`, testi `komutlar/testler/k.test.ts`")),
    ).toEqual([]);
    expect(denetle(satir("Her yayında", "Kısmen kuruldu: `pnpm yok`"))).toEqual([]);
    expect(denetle(satir("Sunucu değişince", "Kuruldu: `pnpm yok`"))).toEqual([]);
  });
});

describe("CLAUDE.md'nin satır sınırı", () => {
  test("200 satır geçer, 201 geçmez", () => {
    expect(satirSiniriDenetimi("CLAUDE.md", `${"a\n".repeat(200)}`)).toEqual([]);
    expect(satirSiniriDenetimi("CLAUDE.md", `${"a\n".repeat(201)}`)).toEqual([
      expect.objectContaining({ denetim: "satir-siniri", aciklama: "201 satır, sınır 200." }),
    ]);
  });
});

describe("karar kayıtlarının değişmemesi", () => {
  const ilk = "# 0001\n\n## Karar\n\nA yolu.\n";
  test("aynı kalan ve yalnız yerine geçti notu alan kayıt", () => {
    expect(kararDenetimi("k.md", ilk, ilk)).toEqual([]);
    expect(
      kararDenetimi(
        "k.md",
        ilk,
        "# 0001\n\nBu kararın yerine 0009 numaralı karar geçti.\n\n## Karar\n\nA yolu.\n",
      ),
    ).toEqual([]);
  });
  test("değişmiş satır ve sonradan eklenmiş satır", () => {
    expect(kararDenetimi("k.md", ilk, "# 0001\n\n## Karar\n\nB yolu.\n")).toEqual([
      expect.objectContaining({
        satir: 5,
        aciklama: "Karar kaydının yazıldığı hâldeki bir satırı değişmiş ya da silinmiş.",
      }),
    ]);
    expect(kararDenetimi("k.md", ilk, `${ilk}\n- Sonradan eklenen sınır.\n`)).toEqual([
      expect.objectContaining({ satir: 7 }),
    ]);
  });
  test("yazıldığı hâl: yazan kart bitene kadarki son kayıt; bitti kaydı yoksa başka kartın ilk kaydına kadar", () => {
    const k = (kayit: string, mesaj: string, zaman: number) => ({ kayit, mesaj, zaman });
    const kayitlar = [
      k("a", "Kategoriler, karar 0063 (kart 0077)", 1),
      k("b", "Bağımsız kontrolün bulguları", 2),
      k("c", "Kart 0121 açıldı, sınır eklendi (kart 0110)", 5),
    ];
    expect(kararTemeli(kayitlar, new Map([["0077", [3]]]))).toBe("b");
    expect(kararTemeli(kayitlar, new Map([["0077", [9]]]))).toBe("c");
    expect(kararTemeli(kayitlar, new Map())).toBe("b");
    // Kartın eski bir bitti kaydı (kayıttan önce) sayılmaz.
    expect(kararTemeli(kayitlar, new Map([["0077", [0]]]))).toBe("b");
    expect(
      kararTemeli(
        [k("a", "Veri ayrımı (kartlar 0012, 0036)", 1), k("b", "Sınırlar, kart 0036", 2)],
        new Map(),
      ),
    ).toBe("b");
  });
});

describe("belgede adı geçen komut", () => {
  test("package.json'da olmayan betik; pnpm'in kendi komutları sayılmaz", () => {
    const metin =
      "`pnpm tur-kontrolu` ve `pnpm exec vitest` var, `pnpm silinmis-komut` yok, `pnpm -r tur-kontrolu`.";
    expect(komutDenetimi("b.md", metin, new Set(["tur-kontrolu"]))).toEqual([
      expect.objectContaining({ aciklama: "`pnpm silinmis-komut` package.json'da yok." }),
    ]);
  });
});

describe("kopyalanmış kural", () => {
  test("12 sözcükten uzun aynı cümle iki dosyada; aynı dosyada ve kısa cümle sayılmaz", () => {
    const cumle =
      "Bir konunun kuralını tek dosyada yaz ve öteki bütün yerler yalnız o dosyaya bağlantı versin.";
    expect(
      kopyaKuralDenetimi([
        { dosya: "a.md", metin: `- ${cumle}\n- Kısa kural.` },
        { dosya: "b.md", metin: `Giriş.\n${cumle.replace("Bir", "bir")}\nKısa kural.` },
        {
          dosya: "c.md",
          metin: `${"Başka uzun bir cümle burada yazılı ve hiçbir yerde tekrar edilmiyor gerçekten tamam. "}`,
        },
      ]),
    ).toEqual([
      expect.objectContaining({
        dosya: "b.md",
        satir: 2,
        aciklama: "Aynı cümle a.md:1'de de yazılı.",
      }),
    ]);
    expect(kopyaKuralDenetimi([{ dosya: "a.md", metin: `${cumle}\n${cumle}` }])).toEqual([]);
  });
});

describe("test dosyalarının tür kontrolü", () => {
  test("tür kontrolünün listesinde olmayan testler klasör başına bir bulgu", () => {
    const b = turKontroluDenetimi(
      ["a/testler/x.test.ts", "a/testler/y.test.ts", "b/testler/z.test.ts"],
      new Set(["b/testler/z.test.ts"]),
    );
    expect(b).toEqual([
      expect.objectContaining({
        denetim: "tur-kontrolu-disi",
        aciklama:
          "`a/testler/` altındaki 2 test dosyası `pnpm tur-kontrolu`'ndan geçmiyor (ör. `a/testler/x.test.ts`).",
      }),
    ]);
  });
});

describe("açık kartla eşleşme", () => {
  test("kartın metni bulgunun bütün anahtarlarını içermeli, kart açık olmalı", () => {
    const b = turKontroluDenetimi(["a/x.test.ts"], new Set())[0];
    if (b === undefined) throw new Error("bulgu yok");
    expect(
      kartlaEslestir(b, [
        { no: "0056", durum: "yapılacak", metin: "`tsconfig.json` ... `pnpm tur-kontrolu`" },
        { no: "0057", durum: "bitti", metin: "`tsconfig.json` ... `pnpm tur-kontrolu`" },
        { no: "0058", durum: "yapılacak", metin: "yalnız `pnpm tur-kontrolu`" },
      ]),
    ).toEqual(["0056"]);
  });
});
