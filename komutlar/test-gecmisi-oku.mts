// Testlerin sonuç ve süre geçmişini okur, sebepsiz düşen ve yavaşlayan testleri çıkarır (kart 0421, tarif
// planlar/duzenli-denetim.md). Hattı yeniden çalıştırmaz: GitHub'daki kontrol hatlarının kaydını (test-gecmisi-*)
// indirir, kaydı olmayan eski hatta günlükten okur. Okunan her hat sunucu/olusan/test-gecmisi/onbellek/ altında
// saklanır, bir daha indirilmez.
// Çalıştırma: pnpm test-gecmisi [--json] [--en-cok <hat sayısı>] (sınır verilmezse pencerenin bütün hatları)
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { kok as depoKoku, zincirler } from "../cekirdek/testler/ice-aktarma-zinciri.ts";
import {
  adimDurumlari,
  gunluktenTestler,
  type HatGecmisi,
  type Kart,
  kartlaEslestir,
  kartYazisi,
  kayitTesteDokunuyorMu,
  sebepsizDusenler,
  sebepsizPenceresiGun,
  type TestAdimi,
  taramaTestiMi,
  testDuzeltildiMi,
  yavaslayanlar,
} from "./test-gecmisi.mts";

const kok = join(import.meta.dirname, "..");
const onbellek = join(kok, "sunucu", "olusan", "test-gecmisi", "onbellek");
const hatDosyasi = "kontrol-hatti.yml";

const gh = (args: string[]): string =>
  execFileSync("gh", args, { cwd: kok, encoding: "utf8", maxBuffer: 512 * 1024 * 1024 });
const ghJson = <T,>(yol: string): T => JSON.parse(gh(["api", yol])) as T;
const git = (args: string[]): string => execFileSync("git", args, { cwd: kok, encoding: "utf8" });

type Hat = {
  id: number;
  run_attempt: number;
  head_sha: string;
  run_started_at?: string;
  created_at: string;
};

const hatlariListele = (depo: string, enCok: number, simdi: Date): Hat[] => {
  const sinir = simdi.getTime() - sebepsizPenceresiGun * 86_400_000;
  const hatlar: Hat[] = [];
  for (let sayfa = 1; hatlar.length < enCok; sayfa++) {
    const { workflow_runs: gelen } = ghJson<{ workflow_runs: Hat[] }>(
      `repos/${depo}/actions/workflows/${hatDosyasi}/runs?status=completed&per_page=100&page=${sayfa}`,
    );
    if (gelen.length === 0) break;
    const icinde = gelen.filter((h) => Date.parse(h.created_at) >= sinir);
    hatlar.push(...icinde);
    if (icinde.length < gelen.length) break;
  }
  return hatlar.slice(0, enCok);
};

// Bir hattın bir denemesi: önce saklanan kaydı, yoksa günlüğü okur. Okunamazsa undefined (günlüğün süresi dolmuş).
const denemeyiOku = (depo: string, hat: Hat, deneme: number): HatGecmisi | undefined => {
  const dosya = join(onbellek, `${hat.id}-${deneme}.json`);
  if (existsSync(dosya)) return JSON.parse(readFileSync(dosya, "utf8")) as HatGecmisi;
  const an = hat.run_started_at ?? hat.created_at;
  let gecmis: HatGecmisi | undefined;
  const { artifacts } = ghJson<{ artifacts: { name: string; expired: boolean }[] }>(
    `repos/${depo}/actions/runs/${hat.id}/artifacts?per_page=100`,
  );
  const ad = `test-gecmisi-${hat.id}-${deneme}`;
  if (artifacts.some((a) => a.name === ad && !a.expired)) {
    const gecici = mkdtempSync(join(onbellek, "indir-"));
    try {
      gh(["run", "download", String(hat.id), "-n", ad, "-D", gecici]);
      const okunan = JSON.parse(readFileSync(join(gecici, "gecmis.json"), "utf8")) as HatGecmisi;
      gecmis = { ...okunan, hat: hat.id, deneme, kayit: hat.head_sha, an };
    } finally {
      rmSync(gecici, { recursive: true, force: true });
    }
  } else {
    let gunluk: string;
    try {
      gunluk = gh(["run", "view", String(hat.id), "--attempt", String(deneme), "--log"]);
    } catch {
      return undefined;
    }
    const { jobs } = ghJson<{
      jobs: { steps?: { name?: string; conclusion?: string | null }[] }[];
    }>(`repos/${depo}/actions/runs/${hat.id}/attempts/${deneme}/jobs`);
    gecmis = {
      surum: 1,
      hat: hat.id,
      deneme,
      kayit: hat.head_sha,
      an,
      kaynak: "gunluk",
      adimlar: adimDurumlari(jobs.flatMap((j) => j.steps ?? [])),
      testler: gunluktenTestler(gunluk),
    };
  }
  writeFileSync(dosya, `${JSON.stringify(gecmis)}\n`);
  return gecmis;
};

// Kayıt bilgisayarda yoksa bir kez getirilir; getirilemezse undefined (dokunmuş sayılır).
const kayitVarMi = (kayit: string): boolean => {
  try {
    git(["cat-file", "-e", `${kayit}^{commit}`]);
    return true;
  } catch {
    try {
      git(["fetch", "--quiet", "origin", kayit]);
      return true;
    } catch {
      return false;
    }
  }
};
const farklar = new Map<string, string[] | undefined>();
const degisenDosyalar = (eski: string, yeni: string): string[] | undefined => {
  const k = `${eski}..${yeni}`;
  if (!farklar.has(k)) {
    farklar.set(
      k,
      kayitVarMi(eski) && kayitVarMi(yeni)
        ? git(["diff", "--name-only", eski, yeni]).split("\n").filter(Boolean)
        : undefined,
    );
  }
  return farklar.get(k);
};
const iletiler = new Map<string, string[] | undefined>();
const aradakiIletiler = (eski: string, yeni: string): string[] | undefined => {
  const k = `${eski}..${yeni}`;
  if (!iletiler.has(k)) {
    iletiler.set(
      k,
      kayitVarMi(eski) && kayitVarMi(yeni)
        ? git(["log", "--format=%B%x00", `${eski}..${yeni}`])
            .split("\0")
            .filter((i) => i.trim())
        : undefined,
    );
  }
  return iletiler.get(k);
};
const taramaOnbellegi = new Map<string, boolean>();
// Bugünkü kaynağı okunamayan test (silinmiş) tarama sayılır: bilinmeyen dokunmuş sayılır.
const tarama = (dosya: string): boolean => {
  let v = taramaOnbellegi.get(dosya);
  if (v === undefined) {
    const tam = join(depoKoku, dosya);
    v = existsSync(tam) ? taramaTestiMi(readFileSync(tam, "utf8")) : true;
    taramaOnbellegi.set(dosya, v);
  }
  return v;
};
const zincirOnbellegi = new Map<string, Set<string>>();
const zincir = (dosya: string): Set<string> => {
  let z = zincirOnbellegi.get(dosya);
  if (z === undefined) {
    const tam = join(depoKoku, dosya);
    z = existsSync(tam)
      ? new Set([...zincirler(tam).keys()].map((y) => y.slice(depoKoku.length + 1)))
      : new Set<string>();
    zincirOnbellegi.set(dosya, z);
  }
  return z;
};

const kartlariOku = (): Kart[] => {
  const klasor = join(kok, "isler");
  return readdirSync(klasor)
    .filter((d) => /^\d{4}-.*\.md$/.test(d))
    .map((d) => {
      const metin = readFileSync(join(klasor, d), "utf8");
      return { no: d.slice(0, 4), durum: metin.match(/## Durum\s+(\S+)/)?.[1] ?? "", metin };
    });
};
const testDosyalari = (): string[] =>
  git(["ls-files", "*.test.ts", "*.test.tsx"]).split("\n").filter(Boolean);

if (import.meta.main) {
  const args = process.argv.slice(2);
  const enCok = args.includes("--en-cok")
    ? Number(args[args.indexOf("--en-cok") + 1]) || Number.POSITIVE_INFINITY
    : Number.POSITIVE_INFINITY;
  const simdi = new Date();
  mkdirSync(onbellek, { recursive: true });
  const depo = gh(["repo", "view", "--json", "nameWithOwner", "--jq", ".nameWithOwner"]).trim();
  const hatlar: HatGecmisi[] = [];
  let okunamayan = 0;
  for (const hat of hatlariListele(depo, enCok, simdi)) {
    for (let deneme = 1; deneme <= hat.run_attempt; deneme++) {
      const g = denemeyiOku(depo, hat, deneme);
      if (g === undefined) okunamayan++;
      else hatlar.push(g);
    }
  }
  const dokunuyorMu = (adim: TestAdimi) => (dosya: string, eski: string, yeni: string) => {
    const degisen = degisenDosyalar(eski, yeni);
    return (
      degisen === undefined ||
      kayitTesteDokunuyorMu(adim, dosya, degisen, zincir(dosya), adim === "birim" && tarama(dosya))
    );
  };
  const duzeltildiMi = (
    dosya: string,
    hat: number,
    onceki: string | undefined,
    eski: string,
    yeni: string,
  ) =>
    testDuzeltildiMi({
      dosya,
      tarama: tarama(dosya),
      hat,
      oncekiKayit: onceki,
      degisenler: onceki === undefined ? undefined : degisenDosyalar(onceki, yeni),
      iletiler: aradakiIletiler(eski, yeni),
    });
  const sebepsiz = (
    Object.keys({
      birim: 0,
      tarayici: 0,
      "tarayici-gelistirme": 0,
      sahip: 0,
      hiz: 0,
    }) as TestAdimi[]
  ).flatMap((adim) =>
    sebepsizDusenler(
      hatlar.map((h) => ({ ...h, testler: h.testler.filter((t) => t.adim === adim) })),
      dokunuyorMu(adim),
      simdi,
      duzeltildiMi,
    ),
  );
  const yavas = yavaslayanlar(hatlar, simdi);
  const kartlar = kartlariOku();
  const adSayisi = new Map<string, number>();
  for (const d of testDosyalari()) {
    const a = d.split("/").at(-1) ?? d;
    adSayisi.set(a, (adSayisi.get(a) ?? 0) + 1);
  }
  const kartla = <T extends { dosya: string; ad: string }>(t: T) => ({
    ...t,
    kartlar: kartlaEslestir(t, kartlar, adSayisi.get(t.dosya.split("/").at(-1) ?? "") ?? 0),
  });
  const sonuc = {
    an: simdi.toISOString(),
    hat: {
      okunan: hatlar.length,
      kayittan: hatlar.filter((h) => h.kaynak === "kayit").length,
      okunamayan,
    },
    sebepsizDusenler: sebepsiz.map(kartla),
    yavaslayanlar: yavas.map(kartla),
  };
  const raporDosyasi = args.includes("--rapor") ? args[args.indexOf("--rapor") + 1] : undefined;
  if (raporDosyasi !== undefined) {
    // Haftalık denetim (kart 0424): ayrıntı dosyaya, günlüğe yalnız sayılar.
    writeFileSync(raporDosyasi, `${JSON.stringify(sonuc, null, 2)}\n`);
    console.log(
      `test geçmişi: ${sonuc.hat.okunan} hat denemesi, okunamayan ${okunamayan}; sebepsiz düşen ${sonuc.sebepsizDusenler.length}, yavaşlayan ${sonuc.yavaslayanlar.length}`,
    );
  } else if (args.includes("--json")) {
    console.log(JSON.stringify(sonuc, null, 2));
  } else {
    console.log(
      `${sonuc.hat.okunan} hat denemesi okundu (${sonuc.hat.kayittan} kayıttan, ${sonuc.hat.okunan - sonuc.hat.kayittan} günlükten), okunamayan ${okunamayan}`,
    );
    console.log(
      `\nSebepsiz düşen testler (son ${sebepsizPenceresiGun} gün): ${sonuc.sebepsizDusenler.length}`,
    );
    for (const t of sonuc.sebepsizDusenler) {
      console.log(`- ${t.adim} · ${t.dosya} > ${t.ad}`);
      console.log(
        `  ${t.dususler.length} düşüş: ${t.dususler.map((d) => `${d.hat}/${d.deneme}${d.tur === "duzeltilmeden" ? " (düzeltilmeden geçti)" : ""}`).join(", ")}; kart: ${kartYazisi(t.kartlar)}`,
      );
    }
    console.log(`\nYavaşlayan testler: ${sonuc.yavaslayanlar.length}`);
    for (const t of sonuc.yavaslayanlar) {
      const sn = (ms?: number) => (ms === undefined ? "?" : `${(ms / 1000).toFixed(1)} sn`);
      console.log(`- ${t.adim} · ${t.dosya} > ${t.ad}`);
      console.log(
        `  ${t.neden === "artti" ? "arttı" : "sınıra yakın"}: ortanca ${sn(t.sonOrtanca)} (önceki ${sn(t.oncekiOrtanca)}, sınır ${sn(t.sinir)}); kart: ${kartYazisi(t.kartlar)}`,
      );
    }
  }
}
