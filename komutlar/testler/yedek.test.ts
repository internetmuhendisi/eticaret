// Yedeğin kuralları ve gece betiğinin davranışı (kart 0024, karar 0037). Gece betiği sahte docker,
// age ve flock ile gerçekten çalıştırılır; her kuralın bozuk bir örneği yakalanır.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { dosyaTemizligiAyari } from "../../cekirdek/kayitlar/dosya.ts";
import { gizliKopyaKayitHatalari, gizliKopyaKlasoru } from "../../sahip-paneli/sunucu-kayitlari.ts";
import { sunucuTanimi } from "../sunucu.mts";
import { gizliKopyaKaliplari } from "../sunucudaki-bilgiler.mts";
import {
  anahtarHatalari,
  ayariOku,
  degistirmeBetigi,
  depoAyariMetni,
  dosyaGetirmeBetigi,
  dosyaYedegiBetigi,
  geriAlmaBetigi,
  gizliKopyaAdi,
  gizliKopyaAnahtarHatalari,
  gizliKopyaBetigi,
  ikinciDepoAyariMetni,
  ikinciKonumHatalari,
  ikinciKonumOlcmeBetigi,
  ikinciKopyaBetigi,
  kayitHatalari,
  kayitlariCoz,
  kayittaYedekSizintisi,
  konumHatalari,
  konumOlcmeBetigi,
  kurmaBetigi,
  kurulumHatalari,
  okunanDepoyuSec,
  ozetFarklari,
  ozetiOku,
  provaBetigi,
  provaFarklari,
  provaGovdesi,
  provaTuru,
  siteBilgisiSatiri,
  siteYuklemeKomutu,
  tabloOzetiKomutu,
  veritabaniHatalari,
  type YedekAyari,
  type YedekKaydi,
  yanaAcmaBetigi,
  yedekAyariHatalari,
  yedekKlasoru,
  yedekListesiBetigi,
} from "../yedek.mts";

const acik = `age1${"q".repeat(58)}`;
const anahtar = `AGE-SECRET-KEY-1${"Q".repeat(58)}`;
const iyiAyar: YedekAyari = {
  depo: { konum: "nbg1", kova: "altyapi-yedek-abc123" },
  ikinci_depo: { kova: "altyapi-yedek-ikinci", yetki_alani: "eu" },
  rclone_goruntusu: "rclone/rclone:1.75.2",
  varsayilan_saklama_gun: 30,
  gizli_kopya: { acik_anahtar: `age1${"z".repeat(58)}`, saklama_gun: 30 },
  siteler: { deneme: { "ornek-magaza": { acik_anahtar: acik, saklama_gun: 30 } } },
};
// Kök kabuğunda çalışan gövde (kokBetigi) dış betik için heredoc verisidir: ayrıca denetlenir (kart 0093:
// bitiş satırına yazılan yönlendirme yalnız iç gövdede uyarı veriyordu).
const sozdizimi = (betik: string) => {
  const dis = spawnSync("bash", ["-n"], { input: betik, encoding: "utf8" });
  const ic = /sudo bash -s <<'KOK_SONU'\n([\s\S]*)\nKOK_SONU\n?$/.exec(betik)?.[1];
  if (ic === undefined || dis.status !== 0 || dis.stderr) return dis;
  return spawnSync("bash", ["-n"], { input: ic, encoding: "utf8" });
};

describe("yedek ayarı", () => {
  it("projedeki ayar kuralına uyuyor", () => {
    expect(() => ayariOku()).not.toThrow();
  });

  it("geçerli ayar hatasız", () => {
    expect(yedekAyariHatalari(iyiAyar, "fsn1")).toEqual([]);
  });

  it.each([
    [
      "canlıyla aynı veri merkezi",
      { depo: { konum: "fsn1", kova: "abc" } },
      "aynı veri merkezinde",
    ],
    ["Almanya dışı", { depo: { konum: "hel1", kova: "abc" } }, "Almanya'da değil"],
    ["bozuk kova adı", { depo: { konum: "nbg1", kova: "A_B" } }, "kova"],
    ["sürümü sabit olmayan görüntü", { rclone_goruntusu: "rclone/rclone:latest" }, "sürümü sabit"],
    ["geçersiz süre", { varsayilan_saklama_gun: 0 }, "saklama"],
    // Kart 0380, karar 0226: ikinci depo zorunlu, AB yetki alanında ve asıldan ayrı kovada.
    ["ikinci depo yok", { ikinci_depo: undefined }, "ikinci depo yok"],
    [
      "AB dışı yetki alanı",
      { ikinci_depo: { kova: "altyapi-yedek-ikinci", yetki_alani: "fedramp" } },
      "AB yetki alanında değil",
    ],
    ["bozuk ikinci kova", { ikinci_depo: { kova: "A_B", yetki_alani: "eu" } }, "ikinci kova"],
    [
      "asılla aynı kova",
      { ikinci_depo: { kova: "altyapi-yedek-abc123", yetki_alani: "eu" } },
      "asılla aynı",
    ],
    [
      "bozuk açık anahtar",
      { siteler: { deneme: { x: { acik_anahtar: "AGE-SECRET-KEY-1", saklama_gun: 30 } } } },
      "açık anahtar",
    ],
    [
      "sitede geçersiz süre",
      { siteler: { deneme: { x: { acik_anahtar: acik, saklama_gun: 1.5 } } } },
      "saklama",
    ],
    [
      "dosyaların kalıcı silinme süresinden uzun saklama",
      {
        siteler: {
          deneme: {
            x: { acik_anahtar: acik, saklama_gun: dosyaTemizligiAyari.kaliciSilmeGun + 1 },
          },
        },
      },
      "saklama",
    ],
    // Kart 0444, karar 0259: gizli kopya zorunlu, kendi anahtarıyla.
    ["gizli kopya yok", { gizli_kopya: undefined }, "gizli kopya yok"],
    [
      "gizli kopyada bozuk anahtar",
      { gizli_kopya: { acik_anahtar: "AGE-SECRET-KEY-1", saklama_gun: 30 } },
      "gizli kopya: geçersiz açık anahtar",
    ],
    [
      "gizli kopyada geçersiz süre",
      { gizli_kopya: { acik_anahtar: `age1${"z".repeat(58)}`, saklama_gun: 0 } },
      "gizli kopya: geçersiz saklama",
    ],
    [
      "gizli kopya bir sitenin anahtarıyla",
      { gizli_kopya: { acik_anahtar: acik, saklama_gun: 30 } },
      "sitenin anahtarıyla",
    ],
  ])("%s yakalanır", (_ad, bozuk, beklenen) => {
    const hatalar = yedekAyariHatalari({ ...iyiAyar, ...bozuk } as YedekAyari, "fsn1");
    expect(hatalar.join(" ")).toContain(beklenen);
  });

  it("depo canlı sunucunun kayıtlı veri merkezinden farklı", () => {
    expect(ayariOku().depo.konum).not.toBe(sunucuTanimi.konum);
  });

  it("açık anahtar yerine başka bir şey site satırına giremez", () => {
    expect(() => siteBilgisiSatiri(anahtar, 60, 30)).toThrow();
    expect(siteBilgisiSatiri(acik, 60, 30)).toBe(`${acik} 60 30`);
  });

  it("depo anahtarı kabuğa izinsiz karakter taşıyamaz", () => {
    expect(() => depoAyariMetni("nbg1", "a'; rm", "b")).toThrow();
    expect(depoAyariMetni("nbg1", "ABC", "def")).toContain(
      "endpoint = nbg1.your-objectstorage.com",
    );
  });
});

// Kart 0380, karar 0226: ikinci deponun ayarı AB ucuyla yazılır, değerler kabuğa izinsiz karakter taşıyamaz; kova
// yalnız AB ucundan görünmeli.
describe("ikinci depo", () => {
  it("ayar AB ucunu ve Cloudflare sağlayıcısını yazar, kilit başlığı göndermez", () => {
    const metin = ikinciDepoAyariMetni("0123456789abcdef0123456789abcdef", "ABC", "def");
    expect(metin).toContain(
      "endpoint = https://0123456789abcdef0123456789abcdef.eu.r2.cloudflarestorage.com",
    );
    expect(metin).toContain("provider = Cloudflare");
    expect(metin).toContain("no_check_bucket = true");
    expect(metin).not.toMatch(/lock/i);
    expect(() => ikinciDepoAyariMetni("hesap'; rm", "ABC", "def")).toThrow();
    expect(() => ikinciDepoAyariMetni("0123456789abcdef0123456789abcdef", "a'; rm", "b")).toThrow();
  });
  it.each([
    ["yalnız AB ucundan görünür", "gorunuyor eu\ngorunmuyor genel\n", []],
    ["AB ucundan görünmüyor", "gorunmuyor eu\ngorunmuyor genel\n", ["AB ucundan görünmüyor"]],
    ["genel uçtan da görünüyor", "gorunuyor eu\ngorunuyor genel\n", ["genel uçtan da görünüyor"]],
    ["boş çıktı", "", ["AB ucundan görünmüyor", "genel uçtan da görünüyor"]],
  ])("%s", (_ad, cikti, beklenen) => {
    const hatalar = ikinciKonumHatalari(cikti);
    expect(hatalar).toHaveLength(beklenen.length);
    for (const [i, parca] of beklenen.entries()) expect(hatalar[i]).toContain(parca);
  });
});

// Kart 0380: geri yükleme ve prova seçilen depodan okur; varsayılan asıl depodur, prova kaydı ayrı türle yazılır.
describe("okunan depo", () => {
  afterEach(() => okunanDepoyuSec("asil"));
  it("betikler varsayılanda asıl depodan, seçilince ikinci kopyadan okur", () => {
    const prova = () => provaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar);
    expect(prova()).toContain("DEPO_KAYNAGI=asil\n");
    expect(provaTuru()).toBe("prova");
    okunanDepoyuSec("ikinci");
    for (const betik of [
      prova(),
      yedekListesiBetigi("deneme", "ornek-magaza"),
      yanaAcmaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar),
    ]) {
      expect(betik).toContain("DEPO_KAYNAGI=ikinci\n");
      expect(betik).not.toContain("depo:$KOVA");
    }
    expect(provaTuru()).toBe("prova-ikinci");
  });
  it("elle ikinci kopya gece betiğinin --ikinci adımıdır", () => {
    expect(ikinciKopyaBetigi("deneme", "ornek-magaza")).toContain(
      "gece.sh --ikinci deneme ornek-magaza",
    );
    expect(() => ikinciKopyaBetigi("deneme", "x; rm")).toThrow();
  });
});

describe("sunucu betikleri", () => {
  const hesap = "0123456789abcdef0123456789abcdef";
  const depoAyari = `${depoAyariMetni("nbg1", "ERISIMDEGERI", "GIZLIDEGER")}\n${ikinciDepoAyariMetni(hesap, "IKINCIERISIM", "IKINCIGIZLI")}`;

  it.each([
    ["kurulum", kurmaBetigi(iyiAyar, "deneme", depoAyari, hesap)],
    ["prova", provaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar)],
    ["yana açma", yanaAcmaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar)],
    [
      "dosya getirme",
      dosyaGetirmeBetigi(
        "deneme",
        { kodAdi: "ornek-magaza", numara: 1 },
        "site_ornek_magaza__geri",
        anahtar,
      ),
    ],
    ["dosya yedeği", dosyaYedegiBetigi("deneme", "ornek-magaza")],
    ["yer değiştirme", degistirmeBetigi("deneme", "ornek-magaza")],
    ["geri alma", geriAlmaBetigi("deneme", "ornek-magaza")],
    ["konum", konumOlcmeBetigi("deneme")],
    ["ikinci konum", ikinciKonumOlcmeBetigi("deneme")],
    ["gece", readFileSync(join(yedekKlasoru, "gece.sh"), "utf8")],
    ["ortak", readFileSync(join(yedekKlasoru, "ortak.sh"), "utf8")],
  ])("%s betiğinin sözdizimi doğru", (_ad, betik) => {
    const sonuc = sozdizimi(betik);
    expect(sonuc.stderr).toBe("");
    expect(sonuc.status).toBe(0);
  });

  it("sahip panelinin provası canlıya sahip panelinin kullanıcısıyla bağlanır, geçici kutu değişmez (kart 0445)", () => {
    const sahip = provaBetigi("deneme", "altyapi--sahip", "20261106T000000Z.dump.age", anahtar);
    const canliSatirlari = sahip.split("\n").filter((s) => s.includes("veritabani-deneme"));
    expect(canliSatirlari.length).toBeGreaterThan(0);
    for (const satir of canliSatirlari) {
      expect(satir).not.toContain("site_altyapi__sahip");
    }
    expect(canliSatirlari.join("\n")).toContain("sahip_paneli");
    // Prova sunucusunun betiği (canlısız) aynı kalır: geçici kutudaki rol sitenin adını taşır.
    expect(provaGovdesi("deneme", "altyapi--sahip", "$dosya", "", false)).toContain(
      'CREATE ROLE "site_altyapi__sahip"',
    );
  });

  it("gizli değerler kök kabuğunun girdisinde kalır, sudo'nun komut satırına çıkmaz", () => {
    const kurma = kurmaBetigi(iyiAyar, "deneme", depoAyari, hesap);
    const prova = provaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar);
    for (const [betik, deger] of [
      [kurma, "GIZLIDEGER"],
      [kurma, "IKINCIGIZLI"],
      [prova, anahtar],
    ] as const) {
      expect(betik.startsWith("set -eu\nsudo bash -s <<'KOK_SONU'\n")).toBe(true);
      // Değer yalnız heredoc satırlarında ya da kabuk değişkeninde geçer; age'e süreç ikamesiyle gider.
      for (const satir of betik.split("\n").filter((s) => s.includes(deger))) {
        expect(satir).toMatch(/^(secret_access_key = |anahtar=')/);
      }
    }
    expect(prova).toContain("age -d -i <(printf");
  });

  it("uydurma dosya adı ve anahtar betiğe giremez", () => {
    expect(() => provaBetigi("deneme", "x", "a;b.dump.age", anahtar)).toThrow();
    expect(() => provaBetigi("deneme", "x", "20261106T000000Z.dump.age", "yanlis")).toThrow();
    expect(() => yanaAcmaBetigi("deneme", "x", "../y", anahtar)).toThrow();
  });

  it("geçici prova kutusu ağsızdır, canlı veritabanına yalnız okumak için bakar", () => {
    const prova = provaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar);
    expect(prova).toContain("--network none");
    // Canlı veritabanının kutusuna giden satırlar yalnız okur.
    const canli = prova.split("\n").filter((satir) => satir.includes("veritabani-deneme"));
    expect(canli.length).toBeGreaterThan(0);
    expect(canli.join("\n")).not.toMatch(/DROP|ALTER|CREATE|pg_restore/);
    expect(prova).toContain(
      "pg_restore -U site_ornek_magaza --no-owner --no-acl --exit-on-error -d prova",
    );
  });

  // Sitenin kodu yönetici oturumunda çalışırsa site süper kullanıcı olur (kart 0068, karar 0206). Yedeği
  // yükleyen ve tabloların özetini alan komut sitenin kullanıcısıyla çalışır; saldırının kendisi veri
  // ayrımı testinde gerçek veritabanıyla denenir.
  it("yedek ve tablo özeti yönetici olarak çalışmaz", () => {
    for (const betik of [
      provaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar),
      yanaAcmaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar),
    ]) {
      const yuklemeler = betik.split("\n").filter((satir) => satir.includes("pg_restore"));
      expect(yuklemeler.length).toBe(1);
      expect(yuklemeler.join("\n")).toContain("pg_restore -U site_ornek_magaza ");
      expect(betik).not.toContain("--role");
    }
    const prova = provaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar);
    const ozetler = prova.split("\n").filter((satir) => satir.includes("OZET_SONU'"));
    expect(ozetler).toHaveLength(2);
    for (const satir of ozetler) expect(satir).toContain("psql -U site_ornek_magaza ");
    expect(() => tabloOzetiKomutu("k", "postgres", "site_x")).toThrow();
    expect(() => siteYuklemeKomutu("k", "postgres", "site_x")).toThrow();
  });

  it("yana açma sunucu günlüğüne satır içeriği yazmaz, ayarı yüklemeden sonra kaldırır", () => {
    const betik = yanaAcmaBetigi("deneme", "x", "20261106T000000Z.dump.age", anahtar);
    const ac = betik.indexOf("log_min_error_statement = panic");
    const yukleme = betik.indexOf("pg_restore");
    const kapat = betik.indexOf("RESET ALL");
    expect(betik).toContain("log_min_messages = panic");
    expect(ac).toBeGreaterThan(0);
    expect(yukleme).toBeGreaterThan(ac);
    expect(kapat).toBeGreaterThan(yukleme);
    expect(betik.indexOf("UST_BILGI_SONU")).toBeGreaterThan(kapat);
  });

  it("pg_restore çıktısı (müşteri verisi taşıyabilir) gösterilmez", () => {
    for (const betik of [
      provaBetigi("deneme", "x", "20261106T000000Z.dump.age", anahtar),
      yanaAcmaBetigi("deneme", "x", "20261106T000000Z.dump.age", anahtar),
    ]) {
      expect(betik).toMatch(/pg_restore [^\n]*2>\/dev\/null/);
    }
  });

  it("yer değiştirme tek işlemdedir, hiçbir şey silmez; geri alma önce eskiyi arar", () => {
    const degistir = degistirmeBetigi("deneme", "x");
    expect(degistir.indexOf("BEGIN;")).toBeLessThan(degistir.indexOf("ALTER DATABASE"));
    expect(degistir).toContain("COMMIT;");
    expect(degistir).not.toContain("DROP");
    const geri = geriAlmaBetigi("deneme", "x");
    expect(geri.indexOf("say 'site_x__eski'")).toBeGreaterThan(-1);
    expect(geri.indexOf("exit 1")).toBeLessThan(geri.indexOf("ALTER DATABASE"));
    expect(geri.indexOf("COMMIT;")).toBeLessThan(geri.indexOf("DROP DATABASE"));
  });

  it("geri alma canlı yoksa yalnız eskiyi adlandırır, canlıyı silmez", () => {
    const geri = geriAlmaBetigi("deneme", "x");
    const kosul = geri.indexOf("say 'site_x'");
    expect(kosul).toBeGreaterThan(-1);
    expect(geri.indexOf("BEGIN;")).toBeGreaterThan(kosul);
    expect(geri).toMatch(/else\n[^\n]*RENAME TO "site_x"/);
  });

  it("yana açma canlı veritabanına yazmaz, hatada yan veritabanını siler", () => {
    const betik = yanaAcmaBetigi("deneme", "ornek-magaza", "20261106T000000Z.dump.age", anahtar);
    expect(betik).toContain('-d "site_ornek_magaza__geri"');
    expect(betik).not.toMatch(/-d "?site_ornek_magaza"?(\s|$)/);
    expect(betik).toContain(
      "pg_restore -U site_ornek_magaza --no-owner --no-acl --exit-on-error -d site_ornek_magaza__geri",
    );
  });
});

describe("özet karşılaştırması", () => {
  const ozet = (satirlar: string) => ozetiOku(`A sema s1\n${satirlar}`, "A");
  const temel = ozet("A tablo public.x|2|abc\nA tablo public.y|0|def");

  it("aynı özet farksız", () => {
    expect(ozetFarklari(temel, ozet("A tablo public.y|0|def\nA tablo public.x|2|abc"))).toEqual([]);
  });

  it.each([
    ["eksik satır", "A tablo public.x|1|abc\nA tablo public.y|0|def", "1"],
    ["farklı içerik", "A tablo public.x|2|zzz\nA tablo public.y|0|def", "içerik"],
    ["eksik tablo", "A tablo public.x|2|abc", "yedekte yok"],
    [
      "fazla tablo",
      "A tablo public.x|2|abc\nA tablo public.y|0|def\nA tablo public.z|0|d",
      "yalnız",
    ],
  ])("%s yakalanır", (_ad, satirlar, beklenen) => {
    expect(ozetFarklari(temel, ozet(satirlar)).join(" ")).toContain(beklenen);
  });

  it("farklı düzen ve boş özet eşit sayılmaz", () => {
    expect(
      ozetFarklari(temel, ozetiOku("A sema s2\nA tablo public.x|2|abc", "A")).join(" "),
    ).toContain("düzeni");
    expect(ozetFarklari(ozetiOku("", "A"), ozetiOku("", "A")).length).toBeGreaterThan(0);
  });
});

// Kart 0363, karar 0240: prova yedeği yedeğin alındığı anın özetiyle karşılaştırır; yedekten sonra canlıya yazılan
// satır fark sayılmaz. Özeti olmayan eski yedek canlıyla karşılaştırılır.
describe("provanın karşılaştırması", () => {
  const dosyalar = "YEDEK dosya 2 2 2\nCANLI dosya 2 2 2";
  const cikti = (...satirlar: string[]) => [...satirlar, dosyalar].join("\n");
  const yedek = "YEDEK sema s1\nYEDEK tablo public.x|2|abc\nYEDEK tablo public.y|0|def";
  const ani = "ANLIK sema s1\nANLIK tablo public.x|2|abc\nANLIK tablo public.y|0|def";
  // Yedekten hemen sonra canlıya bir satır yazıldı.
  const canliSonra = "CANLI sema s1\nCANLI tablo public.x|3|yeni\nCANLI tablo public.y|0|def";

  it("yedekten sonra canlıya yazılan satır fark sayılmaz: yedeğin anıyla aynı", () => {
    expect(provaFarklari(cikti(yedek, ani))).toMatchObject({
      karsilastirilan: "yedegin-ani",
      farklar: [],
    });
  });

  it("aynı durum eski kuralda (canlıyla) kırmızıdır", () => {
    const sonuc = provaFarklari(cikti(yedek, "ANLIK yok", canliSonra));
    expect(sonuc.karsilastirilan).toBe("canli");
    expect(sonuc.farklar.join(" ")).toContain("public.x");
  });

  it("yedekten bir satır eksikse yedeğin anıyla da kırmızıdır", () => {
    const eksik = "YEDEK sema s1\nYEDEK tablo public.x|1|abd\nYEDEK tablo public.y|0|def";
    expect(provaFarklari(cikti(eksik, ani)).farklar.join(" ")).toContain("public.x");
  });

  it("yedekte tablo eksik ya da düzen farklıysa kırmızıdır", () => {
    expect(
      provaFarklari(cikti("YEDEK sema s1\nYEDEK tablo public.x|2|abc", ani)).farklar.join(" "),
    ).toContain("yedekte yok");
    expect(
      provaFarklari(cikti(yedek.replace("YEDEK sema s1", "YEDEK sema s2"), ani)).farklar.join(" "),
    ).toContain("düzeni");
  });

  it("özet var ama açılamadıysa (ANLIK satırı yok) canlıya düşmez, kırmızıdır", () => {
    const sonuc = provaFarklari(cikti(yedek, canliSonra.replace(/x\|3\|yeni/, "x|2|abc")));
    expect(sonuc.karsilastirilan).toBe("yedegin-ani");
    expect(sonuc.farklar.length).toBeGreaterThan(0);
  });

  it("yedek açılamadıysa (boş özet) kırmızıdır", () => {
    expect(provaFarklari(cikti(ani)).farklar.length).toBeGreaterThan(0);
  });

  it("dosya farkları canlının diskiyle ölçülür, yedeğin anıyla da", () => {
    const sonuc = provaFarklari([yedek, ani, "YEDEK dosya 2 2 2", "CANLI dosya 2 1 1"].join("\n"));
    expect(sonuc.farklar.join(" ")).toContain("diskte yok");
  });

  it("prova betiği özeti yedeğin adıyla ozetler/ altından okur, yoksa canlının özetini alır", () => {
    const betik = provaBetigi(
      "deneme",
      "ornek-magaza",
      "20261106T000000Z-gece.dump.age",
      `AGE-SECRET-KEY-1${"Q".repeat(58)}`,
    );
    expect(betik).toContain('"$OKU/deneme/ornek-magaza/ozetler/20261106T000000Z-gece.dump.age"');
    const yok = betik.indexOf('echo "ANLIK yok"');
    expect(yok).toBeGreaterThan(0);
    expect(betik.indexOf("CANLI tablo", yok)).toBeGreaterThan(yok);
    expect(spawnSync("bash", ["-n"], { input: betik }).status).toBe(0);
  });
});

describe("denetimin kararları", () => {
  const simdi = Date.parse("2026-11-06T12:00:00Z");
  const site = { ortam: "deneme", kodAdi: "ornek-magaza" };
  const kayit = (ek: Partial<YedekKaydi>): YedekKaydi => ({
    zaman: "2026-11-06T00:00:10Z",
    ortam: "deneme",
    site: "ornek-magaza",
    tur: "gece",
    sonuc: "basarili",
    sebep: "",
    dosya: "x",
    boyut: 10,
    ...ek,
  });

  // Kart 0380: dosya yedeğiyle birlikte ikinci kopyanın kaydı da gece işinin parçasıdır; yeşil örneklerde ikisi de var.
  const ikinciKaydi = kayit({ tur: "ikinci", dosya: "3" });
  const dosyaKaydi = [kayit({ tur: "dosya", dosya: "0" }), ikinciKaydi];

  it("taze ve başarılı gece ve dosya yedeği yeşil", () => {
    expect(kayitHatalari([kayit({}), ...dosyaKaydi], [site], simdi)).toEqual([]);
  });

  // Kart 0093: dosya yedeği de son 26 saatte başarılı olmalı; elle alınan (--dosya) da sayılır.
  it.each([
    ["kaydı yok", [], "dosya yedeği kaydı yok"],
    ["başarısız", [kayit({ tur: "dosya", sonuc: "basarisiz", sebep: "klasor-yok" })], "klasor-yok"],
    [
      "eski",
      [kayit({ tur: "dosya", zaman: "2026-11-05T00:00:10Z" })],
      "son dosya yedeği 26 saatten eski",
    ],
  ])("dosya yedeği %s kırmızı", (_ad, dosyalar, beklenen) => {
    const hatalar = kayitHatalari(
      [kayit({}), ikinciKaydi, ...(dosyalar as YedekKaydi[])],
      [site],
      simdi,
    );
    expect(hatalar.join(" ")).toContain(beklenen);
    expect(hatalar).toHaveLength(1);
  });

  // Kart 0380, karar 0226: ikinci kopya da son 26 saatte başarılı olmalı; elle (--ikinci) de sayılır.
  it.each([
    ["kaydı yok", [], "ikinci kopya kaydı yok"],
    [
      "başarısız",
      [kayit({ tur: "ikinci", sonuc: "basarisiz", sebep: "tutmadi" })],
      "son ikinci kopya başarısız (tutmadi)",
    ],
    [
      "eski",
      [kayit({ tur: "ikinci", zaman: "2026-11-05T00:00:10Z" })],
      "son ikinci kopya 26 saatten eski",
    ],
  ])("ikinci kopya %s kırmızı", (_ad, ikinciler, beklenen) => {
    const hatalar = kayitHatalari(
      [kayit({}), kayit({ tur: "dosya", dosya: "0" }), ...(ikinciler as YedekKaydi[])],
      [site],
      simdi,
    );
    expect(hatalar.join(" ")).toContain(beklenen);
    expect(hatalar).toHaveLength(1);
  });

  it.each([
    ["kayıt yok", [], "kaydı yok"],
    ["başarısız", [kayit({ sonuc: "basarisiz", sebep: "yuklenemedi" })], "yuklenemedi"],
    ["eski", [kayit({ zaman: "2026-11-05T00:00:10Z" })], "26 saatten eski"],
    ["elle alınan gece yerine geçmez", [kayit({ tur: "elle" })], "kaydı yok"],
    [
      "anahtarsız site",
      [kayit({}), kayit({ site: "site_yeni", sonuc: "basarisiz", sebep: "anahtar-yok" })],
      "anahtar-yok",
    ],
    [
      "yarım temizlik",
      [kayit({}), kayit({ tur: "temizlik", sonuc: "basarisiz", sebep: "temizlik-yarim" })],
      "temizlik",
    ],
  ])("%s kırmızı", (_ad, kayitlar, beklenen) => {
    expect(kayitHatalari(kayitlar as YedekKaydi[], [site], simdi).join(" ")).toContain(beklenen);
  });

  it("temizlik hatası 26 saat sonra da kırmızı, onaylanınca kalkar", () => {
    const eskiHata = kayit({
      zaman: "2026-11-01T00:00:10Z",
      tur: "temizlik",
      sonuc: "basarisiz",
      sebep: "temizlik-yarim",
    });
    const taze = kayit({});
    expect(kayitHatalari([eskiHata, taze], [site], simdi).join(" ")).toContain("temizlik");
    const onay = kayit({ zaman: "2026-11-02T00:00:10Z", tur: "temizlik-onay" });
    expect(kayitHatalari([eskiHata, onay, taze, ...dosyaKaydi], [site], simdi)).toEqual([]);
    const sonrakiHata = { ...eskiHata, zaman: "2026-11-03T00:00:10Z" };
    expect(
      kayitHatalari([eskiHata, onay, sonrakiHata, taze, ...dosyaKaydi], [site], simdi),
    ).toHaveLength(1);
  });

  it("anahtarsız veritabanı ve yarım geri yükleme artığı kırmızı", () => {
    expect(veritabaniHatalari(["deneme site_ornek_magaza"], iyiAyar)).toEqual([]);
    expect(veritabaniHatalari(["deneme site_yeni"], iyiAyar)[0]).toContain("anahtarı yok");
    expect(veritabaniHatalari(["canli site_ornek_magaza"], iyiAyar)[0]).toContain("anahtarı yok");
    expect(veritabaniHatalari(["deneme site_ornek_magaza__eski"], iyiAyar)[0]).toContain("artığı");
  });

  it("sunucudaki ya da bilgisayardaki anahtar ayarla aynı olmalı", () => {
    const sunucuda = new Map([["deneme/ornek-magaza", acik]]);
    expect(anahtarHatalari(iyiAyar, sunucuda, () => acik)).toEqual([]);
    expect(anahtarHatalari(iyiAyar, new Map(), () => acik)[0]).toContain("sunucudaki");
    expect(anahtarHatalari(iyiAyar, sunucuda, () => undefined)[0]).toContain("bilgisayarda yok");
    const baska = `age1${"p".repeat(58)}`;
    expect(anahtarHatalari(iyiAyar, sunucuda, () => baska)[0]).toContain("eşleşmiyor");
  });

  it("sonraki başarılı gece işi anahtarsız site hatasını kapatır", () => {
    const hatali = kayit({ site: "site_yeni", sonuc: "basarisiz", sebep: "anahtar-yok" });
    expect(kayitHatalari([kayit({}), hatali, ...dosyaKaydi], [site], simdi)).toHaveLength(1);
    expect(kayitHatalari([hatali, kayit({}), ...dosyaKaydi], [site], simdi)).toEqual([]);
  });

  it("yarım yazılmış kayıt satırı okumayı düşürmez", () => {
    expect(kayitlariCoz('{"tur":"gece"}\n{"tur":"ge').map((k) => k.tur)).toEqual(["gece"]);
  });

  it("kayıtlarda anahtar araması", () => {
    expect(kayittaYedekSizintisi("temiz metin", ["DEGER"])).toEqual([]);
    expect(kayittaYedekSizintisi("x DEGER y", ["DEGER"])).toHaveLength(1);
    expect(kayittaYedekSizintisi(`x ${anahtar} y`, ["DEGER"])).toHaveLength(1);
    expect(kayittaYedekSizintisi("temiz", [""])).toEqual([]);
  });

  it("konum ölçümü: yalnız kendi ucundan görünmeli", () => {
    const iyi = "gorunuyor nbg1\ngorunmuyor fsn1\ngorunmuyor hel1\n";
    expect(konumHatalari(iyi, "nbg1")).toEqual([]);
    expect(konumHatalari("gorunmuyor nbg1\ngorunmuyor fsn1\ngorunmuyor hel1", "nbg1")).toHaveLength(
      1,
    );
    expect(konumHatalari("gorunuyor nbg1\ngorunuyor fsn1\ngorunmuyor hel1", "nbg1")[0]).toContain(
      "fsn1",
    );
  });

  it("kurulum ölçümü: değişmiş betik ve kapalı zamanlayıcı kırmızı", () => {
    expect(kurulumHatalari("disabled\ninactive\nx\ny\n755 0\n").join(" ")).toMatch(
      /etkin değil.*çalışmıyor.*gece\.sh.*ortak\.sh.*köke/,
    );
  });
});

// Kart 0444, karar 0259: gizli kopyanın kayıt ve anahtar kuralları, kurulumun yazdığı liste.
describe("gizli kopyanın denetimi", () => {
  const simdi = Date.parse("2026-12-08T12:00:00Z");
  const kayit = (tur: string, sonuc: string, zaman = "2026-12-08T00:10:00Z"): YedekKaydi => ({
    zaman,
    ortam: "deneme",
    site: "altyapi--gizli-kopya",
    tur,
    sonuc,
    sebep: sonuc === "basarili" ? "" : "bos",
    dosya: "",
    boyut: 0,
  });

  it("taze ve başarılı kopya ile ikinci kopyası yeşil", () => {
    expect(
      gizliKopyaKayitHatalari(
        [kayit("gizli", "basarili"), kayit("ikinci", "basarili")],
        ["deneme"],
        simdi,
      ),
    ).toEqual([]);
  });

  it.each([
    ["kaydı yok", [kayit("ikinci", "basarili")], "gizli kopya kaydı yok"],
    [
      "son kopya başarısız",
      [kayit("gizli", "basarili"), kayit("gizli", "basarisiz"), kayit("ikinci", "basarili")],
      "son gizli kopya başarısız (bos)",
    ],
    [
      "26 saatten eski",
      [kayit("gizli", "basarili", "2026-12-07T09:00:00Z"), kayit("ikinci", "basarili")],
      "son gizli kopya 26 saatten eski",
    ],
    ["ikinci kopyası yok", [kayit("gizli", "basarili")], "ikinci kopyası kaydı yok"],
  ])("%s kırmızı", (_ad, kayitlar, beklenen) => {
    expect(gizliKopyaKayitHatalari(kayitlar, ["deneme"], simdi).join(" ")).toContain(beklenen);
  });

  it("başka sitenin kaydı gizli kopya sayılmaz", () => {
    expect(
      gizliKopyaKayitHatalari(
        [{ ...kayit("gizli", "basarili"), site: "ornek-magaza" }, kayit("ikinci", "basarili")],
        ["deneme"],
        simdi,
      ).join(" "),
    ).toContain("gizli kopya kaydı yok");
  });

  it("sunucudaki ve bilgisayardaki anahtar ayarla aynı olmalı", () => {
    const ayardaki = iyiAyar.gizli_kopya.acik_anahtar;
    expect(gizliKopyaAnahtarHatalari(iyiAyar, `${ayardaki}\n`, ayardaki)).toEqual([]);
    expect(gizliKopyaAnahtarHatalari(iyiAyar, acik, ayardaki).join(" ")).toContain("sunucudaki");
    expect(gizliKopyaAnahtarHatalari(iyiAyar, ayardaki, undefined).join(" ")).toContain(
      "bu bilgisayarda yok",
    );
    expect(gizliKopyaAnahtarHatalari(iyiAyar, ayardaki, acik).join(" ")).toContain("eşleşmiyor");
  });

  it("kurulum bilgiyi ve ortamın listesini yazar; ad betikle, kayıtla ve komutla aynı", () => {
    const betik = kurmaBetigi(iyiAyar, "deneme", "[depo]\n", "0123456789abcdef0123456789abcdef");
    expect(betik).toContain(
      `/srv/altyapi/yedek/gizli-kopya.yeni" <<'YEDEK_DOSYA_SONU'\n${iyiAyar.gizli_kopya.acik_anahtar} 2592000 86400\n`,
    );
    expect(betik).toContain(
      `/srv/altyapi/yedek/gizli-kopya.deneme.liste.yeni" <<'YEDEK_DOSYA_SONU'\n${gizliKopyaKaliplari("deneme", true).join("\n")}\n`,
    );
    const ortak = readFileSync(join(yedekKlasoru, "ortak.sh"), "utf8");
    expect(ortak).toContain(`GIZLI_KOPYA_ADI="${gizliKopyaAdi}"`);
    expect(gizliKopyaKlasoru).toBe(gizliKopyaAdi);
  });
});

// Gece betiği sahte araçlarla çalışır: docker hangi çağrının geldiğini dosyaya yazar, davranışı
// ortam değişkenleriyle bozulur.
describe("gece betiğinin davranışı", () => {
  // Veritabanı yedeğinin kayıtları: dosya yedeği (kart 0093) ve onun temizliği dışarıda.
  const vtKayitlari = (r: { kayit: YedekKaydi[] }) =>
    r.kayit.filter(
      (k) =>
        k.tur !== "dosya" &&
        k.tur !== "ikinci" &&
        k.dosya !== "dosyalar" &&
        k.site !== "altyapi--gizli-kopya",
    );
  const koklar: string[] = [];
  const { PATH: yol } = process.env;
  afterAll(() => {
    for (const k of koklar) rmSync(k, { recursive: true, force: true });
  });

  const kur = (siteler: string[]) => {
    const kok = mkdtempSync(join(tmpdir(), "yedek-gece-"));
    koklar.push(kok);
    const k = join(kok, "yedek");
    const arac = join(kok, "arac");
    mkdirSync(join(k, "gecici"), { recursive: true });
    mkdirSync(join(k, "siteler", "deneme"), { recursive: true });
    mkdirSync(arac);
    // Sitelerin dosya klasörleri (kart 0093): varsayılan olarak boş.
    const d = join(kok, "dosyalar");
    for (const s of siteler) mkdirSync(join(d, "deneme", s), { recursive: true });
    copyFileSync(join(yedekKlasoru, "gece.sh"), join(k, "gece.sh"));
    copyFileSync(join(yedekKlasoru, "ortak.sh"), join(k, "ortak.sh"));
    copyFileSync(join(yedekKlasoru, "ozet.sql"), join(k, "ozet.sql"));
    writeFileSync(
      join(k, "ayar"),
      "KOVA=kova\nIKINCI_KOVA=ikinci-kova\nIKINCI_HESAP=0123456789abcdef0123456789abcdef\nRCLONE_GORUNTUSU=rclone/rclone:1.75.2\n",
    );
    for (const s of siteler) writeFileSync(join(k, "siteler", "deneme", s), `${acik} 60 30\n`);
    // Gizli kopya (kart 0444): bilgisi, gerçek listesi ve sunucunun kökünde tek kopyası olan örnek dosyalar.
    const a = join(kok, "altyapi");
    writeFileSync(join(k, "gizli-kopya"), `${acik} 60 30\n`);
    writeFileSync(
      join(k, "gizli-kopya.deneme.liste"),
      `${gizliKopyaKaliplari("deneme", true).join("\n")}\n`,
    );
    for (const s of siteler) {
      mkdirSync(join(a, "gizli", "deneme", s), { recursive: true });
      writeFileSync(join(a, "gizli", "deneme", s, "iki_asama_anahtari"), "gizli");
      writeFileSync(join(a, "gizli", "deneme", s, "veritabani_adresi"), "uretilir");
      mkdirSync(join(a, "yayin", "deneme", s), { recursive: true });
      writeFileSync(join(a, "yayin", "deneme", s, "kayit.jsonl"), "{}\n");
    }
    const betik = (ad: string, metin: string) => {
      writeFileSync(join(arac, ad), `#!/bin/bash\n${metin}\n`);
      chmodSync(join(arac, ad), 0o755);
    };
    betik(
      "docker",
      `printf '%s\\n' "$*" >> "$CAGRILAR"
case "$*" in
  *"psql -U postgres -d"*"ON_ERROR_STOP=1"*)
    # Anlık görüntünün oturumu (kart 0363): görüntüyü verir, kapanana kadar girdiyi kaydeder.
    while IFS= read -r satir; do
      printf '%s\\n' "$satir" >> "$OTURUM"
      case "$satir" in *pg_export_snapshot*) [ -z "\${GORUNTU_BOZUK:-}" ] || exit 3; echo 00000003-0000001B-1 ;; esac
    done
    exit 0 ;;
  *"psql -U site_"*"-f -"*|*"psql -U sahip_paneli"*"-f -"*)
    cat > "$OZET_GIRDISI"; [ -z "\${OZET_BOZUK:-}" ] || exit 1; [ -z "\${OZET_BOS:-}" ] || exit 0; printf 'public.x|2|abc\\n'; exit 0 ;;
  *"psql -U postgres -Atc"*) [ -z "\${LISTE_BOZUK:-}" ] || exit 1; printf '%s\\n' \${VERITABANLARI:-}; exit 0 ;;
  *pg_dump*) [ -z "\${DOKUM_BOZUK:-}" ] || exit 1; [ -n "\${DOKUM_BOS:-}" ] || printf 'PGDMPveri'; exit 0 ;;
  *"ps --format"*) [ -z "\${KUTU_BOZUK:-}" ] || exit 1; printf '%s\\n' \${KUTULAR:-veritabani-deneme}; exit 0 ;;
  *"copy depo:"*" ikinci:"*) [ -z "\${IKINCI_BOZUK:-}" ] || exit 1; exit 0 ;;
  *"check --one-way depo:"*) [ -z "\${IKINCI_TUTMADI:-}" ] || exit 1; exit 0 ;;
  *"size --json ikinci:"*) printf '{"count":3,"bytes":42}'; exit 0 ;;
  *"dosyalar/**"*) [ -z "\${DEPO_LISTE_BOZUK:-}" ] || exit 1; [ -z "\${DEPO_DOSYALARI:-}" ] || printf '%s\\n' \${DEPO_DOSYALARI}; exit 0 ;;
  *" copy /veri "*)
    [ -z "\${DOSYA_YUKLEME_BOZUK:-}" ] || exit 1
    kaynak="$(printf '%s\\n' "$@" | sed -n 's|:/veri:ro$||p')"
    find "$kaynak" -type f -printf '%s;%f\\n' >> "$DEPO_KAYDI"; exit 0 ;;
  *"--files-from /g/sil"*)
    bag="$(printf '%s\\n' "$@" | sed -n 's|:/g:ro$||p')"
    cat "$bag/sil" >> "$SILINEN"; exit 0 ;;
  *"--format sp"*) [ -z "\${DOSYA_BOYUT_BOZUK:-}" ] || { echo "1;x"; exit 0; }; cat "$DEPO_KAYDI" 2>/dev/null; exit 0 ;;
  *"--files-only"*) printf '%s\\n' \${GENC_DOSYA-yeni.dump.age}; exit 0 ;;
  *copyto*"/ozetler/"*) [ -z "\${OZET_YUKLEME_BOZUK:-}" ] || exit 1; exit 0 ;;
  *copyto*) [ -z "\${YUKLEME_BOZUK:-}" ] || exit 1; exit 0 ;;
  *"--dirs-only"*) [ -n "\${OZETSIZ:-}" ] || echo ozetler/; exit 0 ;;
  *lsf*) printf '%s\\n' "\${UZAK_BOYUT:-11}"; exit 0 ;;
  *cleanup-hidden*) [ -z "\${TEMIZLIK_BOZUK:-}" ] || exit 1; exit 0 ;;
  *) exit 0 ;;
esac`,
    );
    // İlk şifrelenen döküm, ikincisi yedeğin anlık özeti (kart 0363).
    betik(
      "age",
      'g="$AGE_GIRDISI"; [ ! -e "$g" ] || g="$AGE_GIRDISI.ozet"; [ ! -e "$AGE_GIRDISI.ozet" ] || g="$AGE_GIRDISI.gizli"; cat > "$g"; printf "12345678901"; exit 0',
    );
    betik("flock", "exit 0");
    // Sitenin dosyası sitenin kullanıcısıyla okunur (setpriv); burada kullanıcı değişmez.
    betik("setpriv", 'while [ "$1" != "--" ]; do shift; done; shift; exec "$@"');
    const calistir = (args: string[], ortam: Record<string, string> = {}) => {
      const sonuc = spawnSync("bash", [join(k, "gece.sh"), ...args], {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${arac}:${yol}`,
          YEDEK_KOKU: k,
          GIZLI_KOKU: join(kok, "gizli"),
          CAGRILAR: join(kok, "cagrilar"),
          AGE_GIRDISI: join(kok, "age-girdisi"),
          ALTYAPI_KOKU: a,
          DOSYA_KOKU: d,
          DEPO_KAYDI: join(kok, "depo-kaydi"),
          SILINEN: join(kok, "silinen"),
          OKUMA_KOKU: join(kok, "okuma"),
          OTURUM: join(kok, "oturum"),
          OZET_GIRDISI: join(kok, "ozet-girdisi"),
          ...ortam,
        },
      });
      return {
        durum: sonuc.status,
        kayit: existsSync(join(k, "kayit.jsonl"))
          ? readFileSync(join(k, "kayit.jsonl"), "utf8")
              .trim()
              .split("\n")
              .map((s) => JSON.parse(s) as YedekKaydi)
          : [],
        // Sitelerin çağrıları; gizli kopyanınkiler (kart 0444) ayrı alandadır.
        cagrilar: existsSync(join(kok, "cagrilar"))
          ? readFileSync(join(kok, "cagrilar"), "utf8")
              .split("\n")
              .filter((satir) => !satir.includes("altyapi--gizli-kopya"))
              .join("\n")
          : "",
        gizliCagrilar: existsSync(join(kok, "cagrilar"))
          ? readFileSync(join(kok, "cagrilar"), "utf8")
              .split("\n")
              .filter((satir) => satir.includes("altyapi--gizli-kopya"))
          : [],
        sifrelenen: existsSync(join(kok, "age-girdisi"))
          ? readFileSync(join(kok, "age-girdisi"), "utf8")
          : "",
        ozet: existsSync(join(kok, "age-girdisi.ozet"))
          ? readFileSync(join(kok, "age-girdisi.ozet"), "utf8")
          : "",
        oturum: existsSync(join(kok, "oturum")) ? readFileSync(join(kok, "oturum"), "utf8") : "",
        // Gizli kopyanın paketi (age'e giden tar): içindeki dosyaların adları.
        gizliPaket: existsSync(join(kok, "age-girdisi.gizli"))
          ? spawnSync("tar", ["-tf", join(kok, "age-girdisi.gizli")], { encoding: "utf8" })
              .stdout.trim()
              .split("\n")
              .filter(Boolean)
              .sort()
          : [],
        ozetGirdisi: existsSync(join(kok, "ozet-girdisi"))
          ? readFileSync(join(kok, "ozet-girdisi"), "utf8")
          : "",
        gecici: spawnSync("ls", ["-A", join(k, "gecici")], { encoding: "utf8" }).stdout.trim(),
      };
    };
    const siteYaz = (site: string, metin: string) =>
      writeFileSync(join(k, "siteler", "deneme", site), metin);
    const kayitYaz = (metin: string) => writeFileSync(join(k, "kayit.jsonl"), metin);
    const dosyaYaz = (site: string, ad: string, icerik = "veri") =>
      writeFileSync(join(d, "deneme", site, ad), icerik);
    const depoKaydi = () =>
      existsSync(join(kok, "depo-kaydi")) ? readFileSync(join(kok, "depo-kaydi"), "utf8") : "";
    const silinen = () =>
      existsSync(join(kok, "silinen")) ? readFileSync(join(kok, "silinen"), "utf8") : "";
    const okuma = join(kok, "okuma", "yedek-kaydi.jsonl");
    return {
      calistir,
      siteYaz,
      kayitYaz,
      dosyaYaz,
      depoKaydi,
      silinen,
      dosyaKoku: d,
      okuma,
      k,
      altyapi: a,
    };
  };

  // Kart 0399 (karar 0239): sahip paneli kaydı okuma klasöründeki 0644 kopyadan okur; yedek klasörü köke kapalı kalır.
  it("her çıkışta kaydın okunabilir kopyası okuma klasörüne konur (başarılı, başarısız, kilitsiz)", () => {
    const basarili = kur(["ornek-magaza"]);
    expect(basarili.calistir([], { VERITABANLARI: "site_ornek_magaza" }).durum).toBe(0);
    expect(readFileSync(basarili.okuma, "utf8")).toBe(
      readFileSync(join(basarili.k, "kayit.jsonl"), "utf8"),
    );
    expect(statSync(basarili.okuma).mode & 0o777).toBe(0o644);
    expect(statSync(join(basarili.okuma, "..")).mode & 0o777).toBe(0o755);

    const basarisiz = kur(["ornek-magaza"]);
    expect(
      basarisiz.calistir([], { VERITABANLARI: "site_ornek_magaza", DOKUM_BOZUK: "1" }).durum,
    ).toBe(1);
    expect(readFileSync(basarisiz.okuma, "utf8")).toContain('"sonuc":"basarisiz"');
  });

  it("başarılı gece: kilitle yükler, kayda yazar, temizler, geçici dosya kalmaz", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { VERITABANLARI: "site_ornek_magaza" });
    expect(r.durum).toBe(0);
    expect(vtKayitlari(r).at(-1)).toMatchObject({ tur: "temizlik", sonuc: "basarili" });
    expect(vtKayitlari(r).at(-2)).toMatchObject({
      site: "ornek-magaza",
      tur: "gece",
      sonuc: "basarili",
      boyut: 11,
    });
    expect(r.cagrilar).toContain("--s3-no-check-bucket");
    expect(r.cagrilar).toMatch(
      /copyto .*--s3-object-lock-mode COMPLIANCE --s3-object-lock-retain-until-date \d{4}-/,
    );
    expect(r.cagrilar).toContain(
      "delete --max-depth 1 --min-age 90s depo:kova/deneme/ornek-magaza",
    );
    expect(r.gecici).toBe("");
  });

  // Kart 0363, karar 0240: döküm ve özet aynı anlık görüntüden; özet yedeğin adıyla ozetler/ altına, aynı kilitle.
  describe("yedeğin anlık özeti", () => {
    const goruntu = "00000003-0000001B-1";

    it("döküm ve özet aynı görüntüyü okur, özet şifrelenip kilitle yüklenir, oturum kapanır", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(0);
      expect(r.cagrilar).toMatch(new RegExp(`pg_dump -U postgres -Fc --snapshot=${goruntu} `));
      expect(r.cagrilar).toMatch(new RegExp(`pg_dump -U postgres -s .*--snapshot=${goruntu} `));
      expect(r.ozetGirdisi).toContain(`SET TRANSACTION SNAPSHOT '${goruntu}';`);
      expect(r.ozetGirdisi).toContain(readFileSync(join(yedekKlasoru, "ozet.sql"), "utf8"));
      expect(r.cagrilar).toContain("psql -U site_ornek_magaza -d site_ornek_magaza");
      expect(r.ozet).toMatch(/^ANLIK sema [0-9a-f]{64}\nANLIK tablo public\.x\|2\|abc\n$/);
      const dosya = vtKayitlari(r).find((k) => k.tur === "gece")?.dosya;
      expect(r.cagrilar).toMatch(
        new RegExp(
          `copyto /veri/ozet-${dosya} depo:kova/deneme/ornek-magaza/ozetler/${dosya} .*--s3-object-lock-mode COMPLIANCE`,
        ),
      );
      expect(r.oturum.trim().split("\n").at(-1)).toBe("COMMIT;");
      expect(r.cagrilar).toContain("delete --min-age 90s depo:kova/deneme/ornek-magaza/ozetler");
    });

    it.each([
      [{ GORUNTU_BOZUK: "1" }, "goruntu-alinamadi"],
      [{ OZET_BOZUK: "1" }, "ozet-alinamadi"],
      // Hata vermeden boş dönen özet (tablo satırı yok) de alınamamış sayılır.
      [{ OZET_BOS: "1" }, "ozet-alinamadi"],
    ] as const)("%o: yüklemez, başarısız yazar", (ortam, sebep) => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { ...ortam, VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(vtKayitlari(r).at(-1)).toMatchObject({ sonuc: "basarisiz", sebep });
      expect(r.cagrilar).not.toContain("copyto");
      expect(r.cagrilar).not.toContain("delete");
      expect(r.gecici).toBe("");
    });

    it("özet yüklenemezse başarısızdır, eski yedekler silinmez", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { OZET_YUKLEME_BOZUK: "1", VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(vtKayitlari(r).at(-1)).toMatchObject({
        sonuc: "basarisiz",
        sebep: "ozet-yuklenemedi",
      });
      expect(r.cagrilar).not.toContain("delete");
    });

    it("özet klasörü olmayan sitede yalnız yedekler temizlenir", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir(["--temizle", "deneme", "ornek-magaza"], { OZETSIZ: "1" });
      expect(r.durum).toBe(0);
      expect(r.cagrilar).toContain("delete --max-depth 1 --min-age 90s");
      expect(r.cagrilar).not.toContain("ozetler");
    });
  });

  // Kart 0380, karar 0226: sitenin depodaki klasörü kilit başlığı olmadan ikinci depoya kopyalanır, sonra ölçülür.
  describe("ikinci kopya", () => {
    const ikinciler = (r: { kayit: YedekKaydi[] }) =>
      r.kayit.filter((k) => k.tur === "ikinci" && k.site !== "altyapi--gizli-kopya");
    it("başarılı gecede kopyalanır, ölçülür ve sayısıyla kayda yazılır; kilit başlığı gitmez", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(0);
      expect(ikinciler(r)).toEqual([
        expect.objectContaining({ site: "ornek-magaza", sonuc: "basarili", dosya: "3", boyut: 42 }),
      ]);
      const kopya = r.cagrilar.split("\n").find((satir) => satir.includes(" copy depo:"));
      expect(kopya).toContain(
        "copy depo:kova/deneme/ornek-magaza ikinci:ikinci-kova/deneme/ornek-magaza",
      );
      expect(kopya).toContain("--s3-no-check-bucket");
      expect(kopya).not.toContain("lock");
      expect(r.cagrilar).toContain(
        "check --one-way depo:kova/deneme/ornek-magaza ikinci:ikinci-kova/deneme/ornek-magaza",
      );
    });
    it.each([
      ["kopyalanamazsa", { IKINCI_BOZUK: "1" }, "kopyalanamadi"],
      ["ölçüm tutmazsa", { IKINCI_TUTMADI: "1" }, "tutmadi"],
    ])("%s başarısız yazılır, çıkış kırmızıdır, asıl yedek başarılı kalır", (_ad, ortam, sebep) => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { ...ortam, VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(ikinciler(r)).toEqual([expect.objectContaining({ sonuc: "basarisiz", sebep })]);
      expect(vtKayitlari(r).find((k) => k.tur === "gece")).toMatchObject({ sonuc: "basarili" });
    });
    it("asıl yedek başarısız olsa da depodaki son hâl kopyalanır", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { DOKUM_BOZUK: "1", VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(ikinciler(r)).toEqual([expect.objectContaining({ sonuc: "basarili" })]);
    });
    it("tek site elle (--ikinci) kopyalanır", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir(["--ikinci", "deneme", "ornek-magaza"]);
      expect(r.durum).toBe(0);
      expect(r.kayit.map((k) => k.tur)).toEqual(["ikinci"]);
    });
  });

  // Kart 0380: okuma yeri ortak parçada seçilir; yazan işler asıl depoya yazar.
  it("ortak parça okuma yerini seçer, ikinci kova yoksa ve bilinmeyen kaynakta durur", () => {
    const kok = mkdtempSync(join(tmpdir(), "yedek-oku-"));
    koklar.push(kok);
    const oku = (ayar: string, kaynak?: string) => {
      writeFileSync(join(kok, "ayar"), ayar);
      return spawnSync(
        "bash",
        [
          "-c",
          `${kaynak === undefined ? "" : `DEPO_KAYNAGI=${kaynak}; `}. "${join(yedekKlasoru, "ortak.sh")}" && printf '%s' "$OKU"`,
        ],
        { encoding: "utf8", env: { ...process.env, YEDEK_KOKU: kok } },
      );
    };
    const tam = "KOVA=kova\nIKINCI_KOVA=ikinci-kova\n";
    expect(oku(tam).stdout).toBe("depo:kova");
    expect(oku(tam, "asil").stdout).toBe("depo:kova");
    expect(oku(tam, "ikinci").stdout).toBe("ikinci:ikinci-kova");
    const eksik = oku("KOVA=kova\n", "ikinci");
    expect(eksik.status).not.toBe(0);
    expect(eksik.stdout).toBe("");
    expect(oku(tam, "baska").status).not.toBe(0);
  });

  it("döküm bozuksa yüklemez, başarısız yazar, temizlemez", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { DOKUM_BOZUK: "1", VERITABANLARI: "site_ornek_magaza" });
    expect(r.durum).toBe(1);
    expect(vtKayitlari(r).at(-1)).toMatchObject({ sonuc: "basarisiz", sebep: "dokum-alinamadi" });
    expect(r.cagrilar).not.toContain("copyto");
    expect(r.cagrilar).not.toContain("delete");
    expect(r.gecici).toBe("");
  });

  it("yükleme ya da boyut tutmazsa başarısız ve eski yedekler silinmez", () => {
    for (const [ortam, sebep] of [
      [{ YUKLEME_BOZUK: "1" }, "yuklenemedi"],
      [{ UZAK_BOYUT: "5" }, "boyut-tutmadi"],
    ] as const) {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir([], { ...ortam, VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(vtKayitlari(r).at(-1)).toMatchObject({ sonuc: "basarisiz", sebep });
      expect(r.cagrilar).not.toContain("delete");
    }
  });

  it("anahtarı olmayan veritabanı atlanmaz, kırmızıdır", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { VERITABANLARI: "site_ornek_magaza site_yeni" });
    expect(r.durum).toBe(1);
    expect(r.kayit.at(-1)).toMatchObject({ site: "site_yeni", sebep: "anahtar-yok" });
  });

  it("site listesi okunamazsa kırmızıdır", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { LISTE_BOZUK: "1" });
    expect(r.durum).toBe(1);
    expect(r.kayit.at(-1)).toMatchObject({ sebep: "site-listesi-okunamadi" });
  });

  it("bir sitenin hatası ötekini durdurmaz", () => {
    const { calistir } = kur(["a-site", "b-site"]);
    const r = calistir([], { VERITABANLARI: "site_a_site site_b_site", UZAK_BOYUT: "5" });
    expect(vtKayitlari(r).map((k) => k.site)).toEqual(["a-site", "b-site"]);
  });

  it("temizlik hata verirse (silme işareti) kayda yazılır, çıkış kırmızıdır", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { TEMIZLIK_BOZUK: "1", VERITABANLARI: "site_ornek_magaza" });
    expect(r.durum).toBe(1);
    expect(vtKayitlari(r).at(-1)).toMatchObject({ tur: "temizlik", sebep: "temizlik-yarim" });
  });

  it("döküm şifrelemeye eksiksiz gider: imza denetimi baştaki baytları yutmaz", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir(["deneme", "ornek-magaza", "elle"]);
    expect(r.sifrelenen).toBe("PGDMPveri");
  });

  it("boş döküm başarılı sayılmaz (age boş girdiyi de şifreler)", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { DOKUM_BOS: "1", VERITABANLARI: "site_ornek_magaza" });
    expect(r.durum).toBe(1);
    expect(vtKayitlari(r).at(-1)).toMatchObject({ sonuc: "basarisiz", sebep: "dokum-bos" });
    expect(r.cagrilar).not.toContain("copyto");
  });

  it("yedek işi kurulmamış ortamın veritabanı da görünür", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], {
      KUTULAR: "veritabani-deneme veritabani-canli",
      VERITABANLARI: "site_ornek_magaza",
    });
    expect(r.cagrilar).toContain("exec veritabani-canli psql");
    expect(r.kayit.some((k) => k.ortam === "canli" && k.sebep === "anahtar-yok")).toBe(true);
    expect(r.durum).toBe(1);
  });

  it("kutu listesi okunamazsa kırmızıdır", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { KUTU_BOZUK: "1", VERITABANLARI: "site_ornek_magaza" });
    expect(r.durum).toBe(1);
    expect(r.kayit.some((k) => k.sebep === "kutu-listesi-okunamadi")).toBe(true);
  });

  it("bozuk site satırıyla temizlik hiçbir şey silmez, kayda yazar", () => {
    const { calistir, siteYaz } = kur(["ornek-magaza"]);
    siteYaz("ornek-magaza", `${acik}\n`);
    const r = calistir(["--temizle", "deneme", "ornek-magaza"]);
    expect(r.durum).toBe(1);
    expect(r.cagrilar).not.toContain("delete");
    expect(r.kayit.at(-1)).toMatchObject({ tur: "temizlik", sebep: "site-bilgisi-bozuk" });
  });

  it("süresi dolmamış yedek görünmüyorsa temizlik silmez: en yeni yedek kalır", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir(["--temizle", "deneme", "ornek-magaza"], { GENC_DOSYA: "" });
    expect(r.durum).toBe(1);
    expect(r.cagrilar).not.toContain("delete");
    expect(r.kayit.at(-1)).toMatchObject({ tur: "temizlik", sebep: "yeni-yedek-yok" });
    // İşaret altındaki yedek geri gelsin: işaretler yine kaldırılır.
    expect(r.cagrilar).toContain("cleanup-hidden");
  });

  it("kayıt büyüyünce kısalır, onay bekleyen temizlik hatası kalır", () => {
    const { calistir, kayitYaz } = kur(["ornek-magaza"]);
    const hata =
      '{"zaman":"2026-01-01T00:00:00Z","ortam":"deneme","site":"ornek-magaza","tur":"temizlik","sonuc":"basarisiz","sebep":"temizlik-yarim","dosya":"","boyut":0}';
    const dolgu =
      '{"zaman":"2026-01-02T00:00:00Z","ortam":"deneme","site":"ornek-magaza","tur":"gece","sonuc":"basarili","sebep":"","dosya":"x","boyut":1}';
    kayitYaz(`${hata}\n${`${dolgu}\n`.repeat(3100)}`);
    const r = calistir(["deneme", "ornek-magaza", "elle"]);
    expect(r.kayit.length).toBeLessThan(2100);
    expect(r.kayit[0]).toMatchObject({ tur: "temizlik", sonuc: "basarisiz" });
    expect(r.kayit.at(-1)).toMatchObject({ tur: "elle" });
  });

  // Kart 0444, karar 0259: sunucuda tek kopyası olan bilgilerin şifreli paketi.
  describe("gizli kopya", () => {
    const gizliKayitlar = (r: { kayit: YedekKaydi[] }) =>
      r.kayit.filter((k) => k.site === "altyapi--gizli-kopya");

    it("başarılı gecede listedeki dosyalar paketlenir, kilitle yüklenir, temizlenir ve ikinci depoya gider", () => {
      const { calistir } = kur(["ornek-magaza", "toprak-atolye"]);
      const r = calistir([], { VERITABANLARI: "site_ornek_magaza site_toprak_atolye" });
      expect(r.durum).toBe(0);
      // Yeniden üretilen veritabanı şifresi pakete girmez.
      expect(r.gizliPaket).toEqual([
        "gizli/deneme/ornek-magaza/iki_asama_anahtari",
        "gizli/deneme/toprak-atolye/iki_asama_anahtari",
        "yayin/deneme/ornek-magaza/kayit.jsonl",
        "yayin/deneme/toprak-atolye/kayit.jsonl",
      ]);
      expect(gizliKayitlar(r).map((k) => [k.tur, k.sonuc])).toEqual([
        ["gizli", "basarili"],
        ["temizlik", "basarili"],
        ["ikinci", "basarili"],
      ]);
      expect(gizliKayitlar(r)[0]?.dosya).toMatch(/^\d{8}T\d{6}Z\.tar\.age$/);
      expect(r.gizliCagrilar.join("\n")).toMatch(
        /copyto \/veri\/\d{8}T\d{6}Z\.tar\.age depo:kova\/deneme\/altyapi--gizli-kopya\/.* --s3-object-lock-mode COMPLIANCE/,
      );
      expect(r.gizliCagrilar.join("\n")).toContain(
        "copy depo:kova/deneme/altyapi--gizli-kopya ikinci:ikinci-kova/deneme/altyapi--gizli-kopya",
      );
      expect(r.gecici).toBe("");
    });

    it("bağ izlenmez, listede olmayan dosya girmez", () => {
      const { calistir, altyapi } = kur(["ornek-magaza"]);
      mkdirSync(join(altyapi, "gizli", "deneme", "baska"), { recursive: true });
      symlinkSync(
        join(altyapi, "gizli", "deneme", "ornek-magaza", "veritabani_adresi"),
        join(altyapi, "gizli", "deneme", "baska", "iki_asama_anahtari"),
      );
      writeFileSync(join(altyapi, "gizli", "deneme", "ornek-magaza", "baska_dosya"), "x");
      const r = calistir([], { VERITABANLARI: "site_ornek_magaza" });
      expect(r.gizliPaket).toEqual([
        "gizli/deneme/ornek-magaza/iki_asama_anahtari",
        "yayin/deneme/ornek-magaza/kayit.jsonl",
      ]);
    });

    it("hiç dosya bulunamazsa başarısızdır, temizlenmez", () => {
      const { calistir, altyapi } = kur(["ornek-magaza"]);
      rmSync(join(altyapi, "gizli"), { recursive: true });
      rmSync(join(altyapi, "yayin"), { recursive: true });
      const r = calistir([], { VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(gizliKayitlar(r)[0]).toMatchObject({ tur: "gizli", sonuc: "basarisiz", sebep: "bos" });
      expect(r.gizliCagrilar.join("\n")).not.toContain("delete");
      expect(r.gecici).toBe("");
    });

    it("bilgisi ya da listesi yoksa başarısızdır", () => {
      const bilgisiz = kur(["ornek-magaza"]);
      rmSync(join(bilgisiz.k, "gizli-kopya"));
      const r = bilgisiz.calistir([], { VERITABANLARI: "site_ornek_magaza" });
      expect(r.durum).toBe(1);
      expect(gizliKayitlar(r)[0]).toMatchObject({ sonuc: "basarisiz", sebep: "anahtar-yok" });
      const listesiz = kur(["ornek-magaza"]);
      rmSync(join(listesiz.k, "gizli-kopya.deneme.liste"));
      const l = listesiz.calistir([], { VERITABANLARI: "site_ornek_magaza" });
      expect(gizliKayitlar(l)[0]).toMatchObject({ sonuc: "basarisiz", sebep: "liste-yok" });
    });

    it("yüklenemezse ya da boyut tutmazsa başarısızdır, eskiler silinmez", () => {
      for (const [bozma, sebep] of [
        [{ YUKLEME_BOZUK: "1" }, "yuklenemedi"],
        [{ UZAK_BOYUT: "3" }, "boyut-tutmadi"],
      ] as const) {
        const { calistir } = kur(["ornek-magaza"]);
        const r = calistir([], { VERITABANLARI: "site_ornek_magaza", ...bozma });
        expect(r.durum).toBe(1);
        expect(gizliKayitlar(r)[0]).toMatchObject({ tur: "gizli", sonuc: "basarisiz", sebep });
        expect(r.gizliCagrilar.join("\n")).not.toContain("delete");
      }
    });

    it("elle (--gizli) alınır ve ikinci depoya kopyalanır; sitesi olmayan ortamda alınmaz", () => {
      const { calistir } = kur(["ornek-magaza"]);
      const r = calistir(["--gizli", "deneme"]);
      expect(r.durum).toBe(0);
      expect(gizliKayitlar(r).map((k) => k.tur)).toEqual(["gizli", "ikinci"]);
      expect(gizliKopyaBetigi("deneme")).toContain("gece.sh --gizli deneme");
      const sitesiz = kur([]);
      expect(gizliKayitlar(sitesiz.calistir([]))).toEqual([]);
    });
  });

  it("dosya adı yedeğin türünü taşır", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir(["deneme", "ornek-magaza", "geri-yukleme-oncesi"]);
    expect(r.kayit.at(-1)?.dosya).toMatch(/^\d{8}T\d{6}Z-geri-yukleme-oncesi\.dump\.age$/);
    expect(() => provaBetigi("deneme", "x", r.kayit.at(-1)?.dosya ?? "", anahtar)).not.toThrow();
  });

  // Dosyalar (kart 0093, karar 0207).
  const ad1 = "11111111-1111-4111-8111-111111111111.webp";
  const ad2 = "22222222-2222-4222-8222-222222222222.pdf";
  const zamanAdi = (ms: number) =>
    new Date(ms)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}Z$/, "Z");
  const dosyaKayitlari = (r: { kayit: YedekKaydi[] }) =>
    r.kayit.filter((k) => k.tur === "dosya" || k.dosya === "dosyalar");

  it("dosyalar kilitle bir kez gider, geçici adlı dosya gitmez, eski kopyalar temizlenir", () => {
    const { calistir, dosyaYaz, depoKaydi } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    dosyaYaz("ornek-magaza", ad2);
    dosyaYaz("ornek-magaza", `${ad1}.yaziliyor`);
    // Depoda yalnız eski (kilidi bitmeye yakın) bir kopya var: o dosya ve hiç kopyası olmayan dosya gider.
    const r = calistir([], {
      VERITABANLARI: "site_ornek_magaza",
      DEPO_DOSYALARI: `dosyalar/${ad1}.20200101T000000Z.age`,
    });
    expect(r.durum).toBe(0);
    expect(dosyaKayitlari(r)).toMatchObject([
      { tur: "dosya", sonuc: "basarili", dosya: "2", boyut: 22 },
      { tur: "temizlik", sonuc: "basarili", dosya: "dosyalar" },
    ]);
    const giden = depoKaydi().trim().split("\n").sort();
    expect(giden).toHaveLength(2);
    expect(giden[0]).toMatch(new RegExp(`^11;${ad1.replace(".", "\\.")}\\.\\d{8}T\\d{6}Z\\.age$`));
    expect(giden[1]).toMatch(/^11;22222222-.*\.pdf\.\d{8}T\d{6}Z\.age$/);
    expect(r.cagrilar).toMatch(
      /copy \/veri depo:kova\/deneme\/ornek-magaza\/dosyalar --s3-no-check-bucket --s3-object-lock-mode COMPLIANCE --s3-object-lock-retain-until-date \d{4}-/,
    );
    // Depodaki tek kopya diskteki dosyanın en yeni kopyasıdır: silinmez.
    expect(r.cagrilar).not.toContain("--files-from /g/sil");
    expect(r.cagrilar).toContain("backend cleanup-hidden depo:kova/deneme/ornek-magaza/dosyalar");
    expect(r.gecici).toBe("");
  });

  it("süresi dolan kopya silinir; diskteki dosyanın ve en eski veritabanı yedeğinden yeni kopyanın en yenisi kalır", () => {
    const { calistir, dosyaYaz, silinen } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    const ad3 = "33333333-3333-4333-8333-333333333333.png";
    const ad4 = "44444444-4444-4444-8444-444444444444.png";
    const taze = zamanAdi(Date.now() - 5_000);
    const r = calistir([], {
      VERITABANLARI: "site_ornek_magaza",
      // En eski veritabanı yedeği 2020-06-15.
      GENC_DOSYA: "20200615T000000Z-gece.dump.age 20261101T000000Z-gece.dump.age",
      DEPO_DOSYALARI: [
        `dosyalar/${ad1}.20200101T000000Z.age`,
        `dosyalar/${ad1}.20210101T000000Z.age`,
        `dosyalar/${ad1}.${taze}.age`,
        `dosyalar/${ad3}.20200101T000000Z.age`,
        `dosyalar/${ad4}.20200701T000000Z.age`,
      ].join(" "),
    });
    expect(r.durum).toBe(0);
    expect(silinen().trim().split("\n").sort()).toEqual([
      `${ad1}.20200101T000000Z.age`,
      `${ad1}.20210101T000000Z.age`,
      `${ad3}.20200101T000000Z.age`,
    ]);
    expect(dosyaKayitlari(r).at(-1)).toMatchObject({
      tur: "temizlik",
      sonuc: "basarili",
      dosya: "dosyalar",
      boyut: 3,
    });
  });

  it("diskteki dosyanın en yeni kopyası eski olsa da silinmez", () => {
    const { calistir, dosyaYaz, silinen } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    // Gönderim yapılsa da sahte depo listesi değişmez: en yeni kopya 2021'dir.
    calistir([], {
      VERITABANLARI: "site_ornek_magaza",
      GENC_DOSYA: "20261101T000000Z-gece.dump.age",
      DEPO_DOSYALARI: `dosyalar/${ad1}.20200101T000000Z.age dosyalar/${ad1}.20210101T000000Z.age`,
    });
    expect(silinen().trim()).toBe(`${ad1}.20200101T000000Z.age`);
  });

  it("bağ, özel dosya ve satır sonlu ad okunmaz; dosya sitenin kullanıcısıyla, bağı izlemeden okunur", () => {
    const { calistir, dosyaYaz, depoKaydi, dosyaKoku } = kur(["ornek-magaza"]);
    const klasor = join(dosyaKoku, "deneme", "ornek-magaza");
    const gizli = join(dosyaKoku, "baska-sitenin-dosyasi");
    writeFileSync(gizli, "GIZLI-ICERIK");
    symlinkSync(gizli, join(klasor, ad1));
    // Satır sonlu ad, bağın adını taşır: adlar satırla ayrılsaydı bağ okunurdu.
    dosyaYaz("ornek-magaza", `x\n${ad1}`);
    spawnSync("mkfifo", [join(klasor, "55555555-5555-4555-8555-555555555555.png")]);
    const r = calistir(["--dosya", "deneme", "ornek-magaza"]);
    expect(r.durum).toBe(0);
    expect(r.kayit.at(-1)).toMatchObject({ tur: "dosya", sonuc: "basarili", dosya: "0" });
    expect(depoKaydi()).toBe("");
    expect(r.sifrelenen).not.toContain("GIZLI");
    // Okuma işlevi bağı izlemez.
    const oku = spawnSync(
      "bash",
      [
        "-c",
        `. ${join(yedekKlasoru, "ortak.sh")}; site_dosyasi_oku 1 "$1"`,
        "-",
        join(klasor, ad1),
      ],
      {
        encoding: "utf8",
        env: {
          ...process.env,
          PATH: `${join(dosyaKoku, "..", "arac")}:${process.env["PATH"]}`,
          YEDEK_KOKU: join(dosyaKoku, "..", "yedek"),
        },
      },
    );
    expect(oku.status).not.toBe(0);
    expect(oku.stdout).toBe("");
  });

  it("kilidi uzun süren kopyası olan dosya yeniden gönderilmez", () => {
    const { calistir, dosyaYaz, depoKaydi } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    // Saklama 60 sn, yenileme payı 30 sn: 10 sn önceki kopya taze, 40 sn önceki eski.
    const r = calistir(["--dosya", "deneme", "ornek-magaza"], {
      DEPO_DOSYALARI: `dosyalar/${ad1}.20200101T000000Z.age dosyalar/${ad1}.${zamanAdi(Date.now() - 10_000)}.age`,
    });
    expect(r.durum).toBe(0);
    expect(depoKaydi()).toBe("");
    expect(r.kayit.at(-1)).toMatchObject({ tur: "dosya", sonuc: "basarili", dosya: "0" });
    const eski = kur(["ornek-magaza"]);
    eski.dosyaYaz("ornek-magaza", ad1);
    const r2 = eski.calistir(["--dosya", "deneme", "ornek-magaza"], {
      DEPO_DOSYALARI: `dosyalar/${ad1}.${zamanAdi(Date.now() - 40_000)}.age`,
    });
    expect(r2.kayit.at(-1)).toMatchObject({ tur: "dosya", sonuc: "basarili", dosya: "1" });
    // Tek site çağrısı temizlemez.
    expect(r2.cagrilar).not.toContain("delete");
  });

  it("dosyasız site başarılıdır, silecek kopyası yoksa temizlik çağrılmaz", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir([], { VERITABANLARI: "site_ornek_magaza" });
    expect(r.durum).toBe(0);
    expect(dosyaKayitlari(r)).toMatchObject([{ tur: "dosya", sonuc: "basarili", dosya: "0" }]);
    expect(r.cagrilar).not.toContain("ornek-magaza/dosyalar");
  });

  it.each([
    ["klasörü yoksa", { klasorYok: true }, "klasor-yok"],
    ["depo listesi okunamazsa", { DEPO_LISTE_BOZUK: "1" }, "liste-okunamadi"],
    ["yükleme tutmazsa", { DOSYA_YUKLEME_BOZUK: "1" }, "yuklenemedi"],
    ["boyut tutmazsa", { DOSYA_BOYUT_BOZUK: "1" }, "boyut-tutmadi"],
  ] as const)("dosya yedeği %s başarısızdır, kopyalar silinmez", (_ad, ayar, sebep) => {
    const { calistir, dosyaYaz, dosyaKoku } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    if ("klasorYok" in ayar) rmSync(join(dosyaKoku, "deneme", "ornek-magaza"), { recursive: true });
    const { klasorYok: _, ...ortam } = { klasorYok: false, ...ayar };
    const r = calistir([], {
      ...(ortam as Record<string, string>),
      VERITABANLARI: "site_ornek_magaza",
      DEPO_DOSYALARI: `dosyalar/${ad1}.20200101T000000Z.age`,
    });
    expect(r.durum).toBe(1);
    expect(dosyaKayitlari(r)).toMatchObject([{ tur: "dosya", sonuc: "basarisiz", sebep }]);
    expect(r.cagrilar).not.toContain("delete --min-age 90s depo:kova/deneme/ornek-magaza/dosyalar");
    // Veritabanı yedeği yine alınır.
    expect(vtKayitlari(r).find((k) => k.tur === "gece")).toMatchObject({ sonuc: "basarili" });
    expect(r.gecici).toBe("");
  });

  it("dosyalar parti parti gönderilir, geçici klasör hepsini birden tutmaz", () => {
    const { calistir, dosyaYaz, depoKaydi } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    dosyaYaz("ornek-magaza", ad2);
    const r = calistir(["--dosya", "deneme", "ornek-magaza"], { DOSYA_PARTI_SINIRI: "1" });
    expect(r.durum).toBe(0);
    expect(r.cagrilar.match(/ copy \/veri /g)).toHaveLength(2);
    expect(depoKaydi().trim().split("\n")).toHaveLength(2);
    expect(r.gecici).toBe("");
  });

  it("dosya temizliği hata verirse kayda yazılır, çıkış kırmızıdır", () => {
    const { calistir, dosyaYaz } = kur(["ornek-magaza"]);
    dosyaYaz("ornek-magaza", ad1);
    const r = calistir([], {
      VERITABANLARI: "site_ornek_magaza",
      TEMIZLIK_BOZUK: "1",
      DEPO_DOSYALARI: `dosyalar/${ad1}.20200101T000000Z.age`,
    });
    expect(r.durum).toBe(1);
    expect(dosyaKayitlari(r).at(-1)).toMatchObject({
      tur: "temizlik",
      sonuc: "basarisiz",
      sebep: "temizlik-yarim",
      dosya: "dosyalar",
    });
  });

  it("tek site çağrısında temizlik yapılmaz", () => {
    const { calistir } = kur(["ornek-magaza"]);
    const r = calistir(["deneme", "ornek-magaza", "elle"]);
    expect(r.durum).toBe(0);
    expect(r.kayit.at(-1)).toMatchObject({ tur: "elle", sonuc: "basarili" });
    expect(r.cagrilar).not.toContain("delete");
  });
});
