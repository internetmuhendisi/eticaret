// Haftalık denetim (kart 0424, karar 0249): dört bakışı sırayla çalıştırır, raporu tek biçimde yazar.
// GitHub'ın zamanlanmış hattında (.github/workflows/haftalik-denetim.yml) çalışır; bilgisayarda da çalışır.
//
//   node komutlar/haftalik-denetim.mts [--sure <dakika>] [--onceki <rapor.json>] [--parca a,b] [--model <ad>]
//                                      [--butce <usd>]
//
// Günlük herkese açıktır: her parçanın çıktısı sunucu/olusan/denetim/<parça>.log dosyasına gider, ekrana yalnız sayılar
// yazılır. Rapor sunucu/olusan/denetim/rapor.json'dadır. Ağır işler sırayla çalışır (aynı anda tek test takımı).
// Süre dolunca kalan parçalar yapılmaz, rapor "yarıda kaldı" der.
import { spawnSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { join, matchesGlob } from "node:path";
import type { Bulgu as BelgeBulgusu } from "./belge-denetimi.mts";
import { isoHafta, type OrneklemeRaporu } from "./bozma-orneklemesi.mts";
import {
  belgeBulgulari,
  bozmaBulgulari,
  bulgulariBirlestir,
  calisanParcalar,
  gecmisBulgulari,
  nedenSatiri,
  okumaBulgulari,
  okumaCevabiSemasi,
  ozetSatiri,
  type Parca,
  parcalar,
  type Rapor,
  raporSemasi,
} from "./denetim-raporu.mts";
import { kayitSemasi } from "./korumalar.mts";
import { onbellekYolu } from "./test-gecmisi.mts";

const kok = join(import.meta.dirname, "..");
export const denetimKlasoru = join(kok, "sunucu", "olusan", "denetim");

// Parçaların en çok süresi (dakika). Bozma örneklemesi kalanı alır; kendi içinde de bozma başına sınırı vardır.
export const parcaSuresi = { "belge-denetimi": 5, "test-gecmisi": 10, okuma: 25 } as const;
// Test geçmişinin önbelleği boşken (ilk çalışma ya da önbellek silinmiş) her hat GitHub'dan indirilir: 409 deneme
// için 3–4 istek ve deneme başına 1–2 sn (2026-12-06'da ölçüldü). Önbellek her çalışmada saklanır (karar 0251).
export const ilkTestGecmisiSuresi = 40;
export const testGecmisiSuresi = (onbellektekiHat: number): number =>
  onbellektekiHat === 0 ? ilkTestGecmisiSuresi : parcaSuresi["test-gecmisi"];
export const varsayilanSure = 85; // iş akışının 90 dakikalık sınırının içinde (karar 0249)
export const varsayilanButce = 5; // denetçinin bir haftalık kullanım sınırı (ABD doları), ilk ölçümle ayarlanır

// Gizli bilgiler yalnız gereken çocuğa gider: denetçinin anahtarı yalnız okumaya, raporun anahtarı hiçbir parçaya.
export const gizliAdlar = ["ANTHROPIC_API_KEY", "DENETIM_RAPOR_ANAHTARI"] as const;
export type Ortam = Record<string, string | undefined>;
export const cocukOrtami = (ortam: Ortam): Ortam =>
  Object.fromEntries(
    Object.entries(ortam).filter(([ad]) => !(gizliAdlar as readonly string[]).includes(ad)),
  );
export const denetciOrtami = (ortam: Ortam): Ortam => {
  const izinli = ["PATH", "HOME", "LANG", "ANTHROPIC_API_KEY", "TMPDIR"];
  return Object.fromEntries(Object.entries(ortam).filter(([ad]) => izinli.includes(ad)));
};

// ——— Okuma: bu haftanın kuralı ———

export type KuralDosyasi = { dosya: string; kaliplar: string[] };
export const yolKaliplari = (metin: string): string[] => {
  const bas = metin.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  return [...bas.matchAll(/^\s+-\s+"?([^"\n]+)"?\s*$/gm)].map((m) => (m[1] ?? "").trim());
};
// Önce o hafta değişen koda dokunan kural (en çok değişen dosyayı gösteren), yoksa haftanın sırasıyla dönen kural.
export const okunacakKural = (
  kurallar: readonly KuralDosyasi[],
  degisenler: readonly string[],
  hafta: string,
): string | undefined => {
  const sirali = [...kurallar].sort((a, b) => a.dosya.localeCompare(b.dosya));
  const puan = (k: KuralDosyasi) =>
    degisenler.filter((d) => k.kaliplar.some((p) => matchesGlob(d, p))).length;
  const enIyi = sirali.map((k) => ({ k, p: puan(k) })).sort((a, b) => b.p - a.p)[0];
  if (enIyi !== undefined && enIyi.p > 0) return enIyi.k.dosya;
  const [yil = 0, no = 0] = hafta.split("-").map(Number);
  return sirali[(yil * 53 + no) % Math.max(sirali.length, 1)]?.dosya;
};

// Denetçinin yönergesi elle yazılmaz: okuma talimatından ve bu haftanın alanından üretilir (tarif, bağımsızlık).
export const okumaYonergesi = (talimat: string, kural: string): string =>
  [
    "Bu projenin haftalık denetiminin okuma bölümünü yapıyorsun. Aşağıdaki talimata göre çalış.",
    "",
    talimat.trim(),
    "",
    "## Bu haftanın okuma alanı",
    "",
    `Kural dosyası: ${kural}`,
    "",
    "Önce kuralı, sonra onu uygulayan kodu ve koruyan testi ya da taramayı oku. Hiçbir dosyayı değiştirme.",
    "Bulduktan sonra isler/ klasöründeki açık kartlarda (Durum: yapılacak ya da çalışılıyor) aynı dosya ve sorunu ara;",
    "varsa kartın numarasını yaz, yeni kart açma.",
    "",
    "## Cevabın biçimi",
    "",
    "Cevabının sonunda yalnız bir ```json bloğu olsun, şu biçimde (en çok 10 bulgu; bulgu yoksa boş liste):",
    "",
    "```json",
    JSON.stringify(
      {
        bulgular: [
          {
            baslik: "kısa başlık",
            onem: "orta | dusuk",
            dosyalar: ["kural ve kod dosyalarının yolları"],
            kanit: ["dosya:satır ile kuralın cümlesi ve kodun ona uymayan satırı"],
            olcum: "bugün ihlal var mı, yoksa yalnız koruma mı zayıf; ölçülmediyse 'ölçülmedi'",
            kartlar: ["eşleşen açık kartın dört haneli numarası"],
            guvenlik: false,
          },
        ],
      },
      null,
      2,
    ),
    "```",
    "",
    "guvenlik: bulgu yetki, veri ayrımı ya da gizli bilgiyle ilgiliyse true.",
  ].join("\n");

// Denetçinin cevabındaki son JSON bloğu.
export const cevaptanJson = (metin: string): unknown => {
  const bloklar = [...metin.matchAll(/```json\s*\n([\s\S]*?)```/g)];
  const ham = bloklar.at(-1)?.[1] ?? metin.slice(metin.indexOf("{"), metin.lastIndexOf("}") + 1);
  try {
    return JSON.parse(ham);
  } catch {
    return undefined;
  }
};

// Claude Code'un --output-format json çıktısı: tek bir JSON nesnesi. Önünde başka satır varsa son satır okunur.
const sonucNesnesi = (metin: string): Record<string, unknown> | undefined => {
  const satirlar = metin.trim().split("\n");
  for (const aday of [metin.trim(), satirlar.at(-1) ?? ""]) {
    try {
      const j: unknown = JSON.parse(aday);
      if (typeof j === "object" && j !== null && !Array.isArray(j))
        return j as Record<string, unknown>;
    } catch {}
  }
  return undefined;
};
// Okunamayan çıktının neden kodu: boş mu, JSON değil mi (günlüğe yalnız bu kod yazılır).
export const okunamayanCikti = (metin: string): "cikti-bos" | "cikti-json-degil" =>
  metin.trim() === "" ? "cikti-bos" : "cikti-json-degil";
export const denetciCiktisi = (
  metin: string,
): { sonuc: string; ucret?: number; sureMs?: number; hata: boolean; tur: string } | undefined => {
  const j = sonucNesnesi(metin);
  if (j === undefined) return undefined;
  return {
    sonuc: typeof j["result"] === "string" ? j["result"] : "",
    ...(typeof j["total_cost_usd"] === "number" ? { ucret: j["total_cost_usd"] } : {}),
    ...(typeof j["duration_ms"] === "number" ? { sureMs: j["duration_ms"] } : {}),
    hata: j["is_error"] === true || j["subtype"] !== "success",
    // Sonuç türü günlüğe neden olarak yazılır: yalnız sabit biçimdeki tür, öteki her şey "bilinmeyen".
    tur:
      typeof j["subtype"] === "string" && /^[a-z_]{1,40}$/.test(j["subtype"])
        ? j["subtype"]
        : "bilinmeyen",
  };
};

export const denetciKomutu = (yonerge: string, model: string, butce: number): string[] => [
  "-p",
  yonerge,
  "--bare",
  "--output-format",
  "json",
  "--model",
  model,
  "--max-budget-usd",
  String(butce),
  "--no-session-persistence",
  "--allowedTools",
  "Read,Grep,Glob",
  "--disallowedTools",
  "Bash,Edit,Write,NotebookEdit,WebFetch,WebSearch,Agent",
];

// Raporun sonucu: parçanın hatası "çalışamadı", süre "yarıda kaldı".
export const raporSonucu = (
  calisamamaNedenleri: readonly string[],
  yapilmayanlar: readonly Parca[],
  yapilmayanBozma: number,
): Rapor["sonuc"] =>
  calisamamaNedenleri.length > 0
    ? "calisamadi"
    : yapilmayanlar.length > 0 || yapilmayanBozma > 0
      ? "yarida-kaldi"
      : "tamam";

const enBuyukKart = (): number =>
  Math.max(
    0,
    ...readdirSync(join(kok, "isler")).map((d) => Number(d.match(/^(\d{4})-/)?.[1] ?? 0)),
  );

const arg = (ad: string): string | undefined => {
  const i = process.argv.indexOf(ad);
  return i === -1 ? undefined : process.argv[i + 1];
};

if (import.meta.main) {
  const baslangic = new Date();
  const sinirMs = Number(arg("--sure") ?? varsayilanSure) * 60_000;
  const kalanMs = () => sinirMs - (Date.now() - baslangic.getTime());
  const istenen = (arg("--parca")?.split(",") ?? [...parcalar]) as Parca[];
  const model = arg("--model") ?? "claude-opus-5-5";
  const butce = Number(arg("--butce") ?? varsayilanButce);
  const hafta = isoHafta(baslangic);
  const onceki = arg("--onceki");
  mkdirSync(denetimKlasoru, { recursive: true });
  const dosya = (ad: string) => join(denetimKlasoru, ad);
  const yapilmayanlar: Parca[] = [];
  const calisamamaNedenleri: string[] = [];
  const yeniler: ReturnType<typeof belgeBulgulari> = [];
  const olcumler: Rapor["olcumler"] = {
    bozma: { toplam: 0, kirmizi: 0, kayip: 0, bayat: 0, olculemedi: 0, yapilmadi: 0 },
    hat: { okunan: 0, okunamayan: 0 },
    mekanikDenetim: 0,
    okunanKurallar: [],
  };
  let bozmalar: Rapor["bozmalar"] = [];
  let denetci: { ucret?: number; sureMs?: number } = {};

  // Çocuğun çıktısı kendi dosyasına gider; günlüğe yalnız sayı satırı.
  const calistir = (
    parca: Parca,
    komut: string,
    argumanlar: string[],
    sureMs: number,
    ortam: Ortam,
    // Hata akışı ayrı dosyaya: denetçinin JSON çıktısına uyarı karışmasın.
    ayriHata = false,
  ) => {
    const fd = openSync(dosya(`${parca}.log`), "w");
    const hataFd = ayriHata ? openSync(dosya(`${parca}-hata.log`), "w") : fd;
    try {
      const r = spawnSync(komut, argumanlar, {
        cwd: kok,
        env: ortam as NodeJS.ProcessEnv,
        stdio: ["ignore", fd, hataFd],
        timeout: sureMs,
      });
      // Komut hiç başlatılamadıysa (bulunamadı) süre dolmuş sayılmaz.
      const zamanAsimi = (r.error as NodeJS.ErrnoException | undefined)?.code === "ETIMEDOUT";
      return zamanAsimi || r.signal !== null
        ? "sure"
        : r.error !== undefined
          ? "baslatilamadi"
          : r.status === 0
            ? "tamam"
            : `cikis-${r.status}`;
    } finally {
      closeSync(fd);
      if (hataFd !== fd) closeSync(hataFd);
    }
  };
  const yapilabilirMi = (parca: Parca, enAzMs: number): boolean => {
    if (!istenen.includes(parca)) return false;
    if (kalanMs() < enAzMs) {
      yapilmayanlar.push(parca);
      return false;
    }
    return true;
  };
  const sure = (dk: number) => Math.min(dk * 60_000, kalanMs());
  // Parça kendi sınırında takıldıysa çalışamadı; denetimin kalan süresi kestiyse yarıda kaldı.
  const sonucuYaz = (parca: Parca, durum: string, dk: number, baslarkenKalan: number): void => {
    if (durum === "sure" && baslarkenKalan < dk * 60_000) yapilmayanlar.push(parca);
    else calisamamaNedenleri.push(`${parca}:${durum}`);
  };

  // 1. Mekanik belge denetimi (kart 0423).
  if (yapilabilirMi("belge-denetimi", 60_000)) {
    const kalan = kalanMs();
    const d = calistir(
      "belge-denetimi",
      "node",
      ["komutlar/belge-denetimi.mts", "--rapor", dosya("belge-denetimi.json")],
      sure(parcaSuresi["belge-denetimi"]),
      cocukOrtami(process.env),
    );
    if (d === "tamam") {
      const b = JSON.parse(readFileSync(dosya("belge-denetimi.json"), "utf8")) as {
        bulgular: (BelgeBulgusu & { kartlar: string[] })[];
      };
      olcumler.mekanikDenetim = b.bulgular.length;
      yeniler.push(...belgeBulgulari(b.bulgular));
    } else sonucuYaz("belge-denetimi", d, parcaSuresi["belge-denetimi"], kalan);
  }

  // 2. Testlerin geçmişi (kart 0421): hattın sakladığı kayıtlar, yalnız okuma yetkisiyle.
  if (yapilabilirMi("test-gecmisi", 2 * 60_000)) {
    const kalan = kalanMs();
    const onbellek = join(kok, onbellekYolu);
    const dk = testGecmisiSuresi(existsSync(onbellek) ? readdirSync(onbellek).length : 0);
    const d = calistir(
      "test-gecmisi",
      "node",
      ["komutlar/test-gecmisi-oku.mts", "--rapor", dosya("test-gecmisi.json")],
      sure(dk),
      cocukOrtami(process.env),
    );
    if (d === "tamam") {
      const g = JSON.parse(readFileSync(dosya("test-gecmisi.json"), "utf8"));
      olcumler.hat = { okunan: g.hat.okunan, okunamayan: g.hat.okunamayan };
      yeniler.push(...gecmisBulgulari(g, baslangic));
    } else sonucuYaz("test-gecmisi", d, dk, kalan);
  }

  // 3. Denetçinin okuması (kart 0423): Claude Code, yalnız okuma araçlarıyla ve yalnız kendi anahtarıyla.
  if (yapilabilirMi("okuma", 5 * 60_000)) {
    const kurallar = readdirSync(join(kok, ".claude", "rules"))
      .filter((d) => d.endsWith(".md"))
      .map((d) => {
        const yol = `.claude/rules/${d}`;
        return { dosya: yol, kaliplar: yolKaliplari(readFileSync(join(kok, yol), "utf8")) };
      });
    const degisenler = spawnSync("git", ["log", "--since=7.days", "--name-only", "--format="], {
      cwd: kok,
      encoding: "utf8",
    })
      .stdout.split("\n")
      .filter(Boolean);
    const kural = okunacakKural(kurallar, degisenler, hafta);
    if (kural === undefined) calisamamaNedenleri.push("okuma:kural-yok");
    else {
      olcumler.okunanKurallar = [kural];
      const kalan = kalanMs();
      const yonerge = okumaYonergesi(
        readFileSync(join(kok, "denetim", "okuma-talimati.md"), "utf8"),
        kural,
      );
      const d = calistir(
        "okuma",
        "claude",
        denetciKomutu(yonerge, model, butce),
        sure(parcaSuresi.okuma),
        denetciOrtami(process.env),
        true,
      );
      const ham = readFileSync(dosya("okuma.log"), "utf8");
      const cikti = denetciCiktisi(ham);
      if (cikti !== undefined)
        denetci = {
          ...(cikti.ucret === undefined ? {} : { ucret: cikti.ucret }),
          ...(cikti.sureMs === undefined ? {} : { sureMs: cikti.sureMs }),
        };
      const cevap =
        cikti === undefined ? undefined : okumaCevabiSemasi.safeParse(cevaptanJson(cikti.sonuc));
      // Denetçinin kendi sonuç türü (bütçe, dönüş sınırı, hata) çıkış kodundan daha çok şey söyler.
      if (d === "sure") sonucuYaz("okuma", d, parcaSuresi.okuma, kalan);
      else if (cikti === undefined)
        calisamamaNedenleri.push(`okuma:${d === "tamam" ? okunamayanCikti(ham) : d}`);
      else if (cikti.hata || d !== "tamam") calisamamaNedenleri.push(`okuma:denetci-${cikti.tur}`);
      else if (cevap?.success !== true) calisamamaNedenleri.push("okuma:bicim");
      else yeniler.push(...okumaBulgulari(cevap.data));
    }
  }

  // 4. Bozma örneklemesi (kart 0422): kalan süreyi alır, en son çalışır (en ağır iş).
  if (yapilabilirMi("bozma-orneklemesi", 5 * 60_000)) {
    const dk = Math.floor((kalanMs() - 2 * 60_000) / 60_000);
    const d = calistir(
      "bozma-orneklemesi",
      "node",
      [
        "komutlar/bozma-orneklemesi.mts",
        "--hafta",
        hafta,
        "--sure",
        String(dk),
        "--rapor",
        dosya("bozma-orneklemesi.json"),
        ...(onceki === undefined ? [] : ["--onceki", onceki]),
      ],
      kalanMs(),
      cocukOrtami(process.env),
    );
    if (d === "tamam") {
      const r = JSON.parse(
        readFileSync(dosya("bozma-orneklemesi.json"), "utf8"),
      ) as OrneklemeRaporu;
      const say = (s: string) => r.bozmalar.filter((b) => b.sonuc === s).length;
      olcumler.bozma = {
        toplam: r.bozmalar.length,
        kirmizi: say("kirmizi"),
        kayip: say("koruma-kayip"),
        bayat: say("kayit-bayat"),
        olculemedi: say("olculemedi"),
        yapilmadi: say("yapilmadi"),
      };
      bozmalar = r.bozmalar.map(({ kod, sonuc, an }) => ({ kod, sonuc, an }));
      const { korumalar } = kayitSemasi.parse(
        JSON.parse(readFileSync(join(kok, "denetim", "korumalar.json"), "utf8")),
      );
      yeniler.push(...bozmaBulgulari(r, korumalar));
      // Bozma örneklemesi süreyi kendisi bölüşür; takılırsa denetimin kalan süresi kesmiştir.
    } else sonucuYaz("bozma-orneklemesi", d, Number.POSITIVE_INFINITY, 0);
  }

  for (const p of parcalar)
    if (!istenen.includes(p) && !yapilmayanlar.includes(p)) yapilmayanlar.push(p);
  const oncekiRapor =
    onceki !== undefined && existsSync(onceki)
      ? raporSemasi.parse(JSON.parse(readFileSync(onceki, "utf8")))
      : undefined;
  const calisan = calisanParcalar(yapilmayanlar);
  for (const n of calisamamaNedenleri) calisan.delete(n.split(":")[0] as Parca);
  const bitis = new Date();
  const rapor = raporSemasi.parse({
    surum: 1,
    hafta,
    baslangic: baslangic.toISOString(),
    bitis: bitis.toISOString(),
    kayit: spawnSync("git", ["rev-parse", "HEAD"], { cwd: kok, encoding: "utf8" }).stdout.trim(),
    ...(process.env["GITHUB_RUN_ID"] === undefined
      ? {}
      : {
          hat: {
            numara: Number(process.env["GITHUB_RUN_ID"]),
            deneme: Number(process.env["GITHUB_RUN_ATTEMPT"] ?? 1),
          },
        }),
    sonuc: raporSonucu(calisamamaNedenleri, yapilmayanlar, olcumler.bozma.yapilmadi),
    yapilmayanlar,
    calisamamaNedenleri,
    gunlukTemiz: true,
    bulgular: bulgulariBirlestir(
      yeniler,
      oncekiRapor,
      calisan,
      new Set(bozmalar.filter((b) => b.sonuc === "kirmizi").map((b) => b.kod)),
      enBuyukKart(),
    ),
    bozmalar,
    olcumler,
    maliyet: {
      sureSn: Math.round((bitis.getTime() - baslangic.getTime()) / 1000),
      ...(denetci.ucret === undefined ? {} : { denetciUsd: denetci.ucret }),
      ...(denetci.sureMs === undefined ? {} : { denetciSureSn: Math.round(denetci.sureMs / 1000) }),
    },
  });
  writeFileSync(dosya("rapor.json"), `${JSON.stringify(rapor, null, 2)}\n`);
  console.log(
    `parçalar: mekanik denetim ${olcumler.mekanikDenetim} bulgu; ${olcumler.hat.okunan} hat okundu; okuma ${rapor.bulgular.filter((b) => b.okuyarakBulundu).length} bulgu; bozma ${olcumler.bozma.toplam} (kayıp ${olcumler.bozma.kayip}, bayat ${olcumler.bozma.bayat}, ölçülemedi ${olcumler.bozma.olculemedi}, yapılmadı ${olcumler.bozma.yapilmadi})`,
  );
  console.log(ozetSatiri(rapor));
  console.log(
    nedenSatiri(
      rapor,
      kayitSemasi
        .parse(JSON.parse(readFileSync(join(kok, "denetim", "korumalar.json"), "utf8")))
        .korumalar.map((k) => k.kod),
    ),
  );
  if (rapor.sonuc === "calisamadi") process.exitCode = 1;
}
