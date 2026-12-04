// Bozma örneklemesi (kart 0422, karar 0249). Korumaların kaydından (denetim/korumalar.json) haftanın örneğini seçer,
// her bozmayı tek tek uygular, yalnız beklenen testi çalıştırır, dosyayı geri alır ve kopyanın temiz kaldığını ölçer.
// Aynı anda tek test çalışır. Süre sınırı dolunca kalanı yapmaz ve raporda "yapılmadı" der.
// Bozmanın kendisi ve sonucu günlüğe yazılmaz (hattın günlüğü herkese açık, karar 0249): günlüğe yalnız sayılar,
// ayrıntı rapor dosyasına gider.
// Çalıştırma: pnpm bozma-orneklemesi [--hafta 2026-49] [--sure <dakika>] [--onceki <rapor.json>]
//   [--kod <kod,kod>] [--hepsi] [--rapor <dosya>] [--kayit <kayıt dosyası>]
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  type BozmaSonucu,
  bozmayiUygula,
  type Koruma,
  kayitHatalari,
  kayitSemasi,
  kritikMi,
  ornekSec,
  playwrightSayilari,
  tarayiciMi,
  testSonucundan,
  vitestSayilari,
} from "./korumalar.mts";

const kok = join(import.meta.dirname, "..");
export const kayitDosyasi = join(kok, "denetim", "korumalar.json");
const calismaKlasoru = join(kok, "sunucu", "olusan", "bozma-orneklemesi");

export type BozmaRaporu = {
  kod: string;
  kritik: boolean;
  sonuc: BozmaSonucu | "yapilmadi";
  neden?: string;
  sure?: number; // milisaniye
  an: string;
};
export type OrneklemeRaporu = {
  surum: 1;
  hafta: string;
  baslangic: string;
  bitis: string;
  kayitHatalari: string[];
  bozmalar: BozmaRaporu[];
};

// ISO hafta: "2026-49".
export const isoHafta = (an: Date): string => {
  const g = new Date(Date.UTC(an.getUTCFullYear(), an.getUTCMonth(), an.getUTCDate()));
  const gun = g.getUTCDay() || 7;
  g.setUTCDate(g.getUTCDate() + 4 - gun);
  const yilBasi = Date.UTC(g.getUTCFullYear(), 0, 1);
  const no = Math.ceil(((g.getTime() - yilBasi) / 86_400_000 + 1) / 7);
  return `${g.getUTCFullYear()}-${String(no).padStart(2, "0")}`;
};

const playwrightAyari = (testDosyasi: string): string =>
  testDosyasi.startsWith("sahip-paneli/")
    ? "playwright.sahip.config.ts"
    : /(^|\/)hiz\//.test(testDosyasi)
      ? "playwright.hiz.config.ts"
      : "playwright.config.ts";

// Testi çalıştırır, düşen ve geçen test sayısını döner; araç sonuç yazamadıysa undefined.
const testiCalistir = (k: Koruma, sureMs: number): { gecen: number; dusen: number } | undefined => {
  mkdirSync(calismaKlasoru, { recursive: true });
  const cikti = join(calismaKlasoru, "sonuc.json");
  rmSync(cikti, { force: true });
  // Hattın test geçmişi raporcusu bu çalışmalarda yazmaz (kart 0421).
  const { TEST_GECMISI: _, ...ortam } = process.env;
  const ad =
    k.test.ad === undefined ? [] : tarayiciMi(k) ? ["--grep", k.test.ad] : ["-t", k.test.ad];
  const komut = tarayiciMi(k)
    ? [
        "exec",
        "playwright",
        "test",
        "--config",
        playwrightAyari(k.test.dosya),
        "--no-deps",
        "--reporter=json",
        k.test.dosya,
        ...ad,
      ]
    : ["exec", "vitest", "run", k.test.dosya, ...ad, "--reporter=json", `--outputFile=${cikti}`];
  const r = spawnSync("pnpm", komut, {
    cwd: kok,
    env: { ...ortam, PLAYWRIGHT_JSON_OUTPUT_NAME: cikti },
    stdio: ["ignore", "ignore", "ignore"],
    timeout: sureMs,
    killSignal: "SIGKILL",
  });
  if (r.error !== undefined || !existsSync(cikti)) return undefined;
  try {
    const json = JSON.parse(readFileSync(cikti, "utf8"));
    return tarayiciMi(k) ? playwrightSayilari(json) : vitestSayilari(json);
  } catch {
    return undefined;
  }
};

const dosyaTemizMi = (dosya: string): boolean =>
  spawnSync("git", ["status", "--porcelain", "--", dosya], {
    cwd: kok,
    encoding: "utf8",
  }).stdout.trim() === "";

// Testin bozmasız sonucu, test başına bir kez: bozmasız da düşen test bozmayı ölçemez (ortam hatası, kendisi
// ara sıra düşüyor). Yalnız kırmızı sonuçta sorulur; koruma kayıp zaten testin geçtiğini gösterir.
const bozmasizSonuclar = new Map<string, BozmaSonucu>();
const bozmasizSonuc = (k: Koruma, sureMs: number): BozmaSonucu => {
  const anahtar = `${k.test.dosya}\u0000${k.test.ad ?? ""}`;
  let sonuc = bozmasizSonuclar.get(anahtar);
  if (sonuc === undefined) {
    sonuc = testSonucundan(testiCalistir(k, sureMs));
    bozmasizSonuclar.set(anahtar, sonuc);
  }
  return sonuc;
};

// Bir bozma: uygula, testi çalıştır, geri al. Geri alınamazsa (kopya kirli kaldı) atar: örnekleme durmalıdır.
export const bozmayiDene = (k: Koruma, sureMs: number): Omit<BozmaRaporu, "an" | "kritik"> => {
  const yol = join(kok, k.dosya);
  if (!dosyaTemizMi(k.dosya)) throw new Error(`${k.dosya} bozmadan önce temiz değil`);
  const ozgun = existsSync(yol) ? readFileSync(yol, "utf8") : undefined;
  const uygulama = bozmayiUygula(ozgun, k);
  if (uygulama.durum === "bayat")
    return { kod: k.kod, sonuc: "kayit-bayat", neden: uygulama.neden };
  const basla = Date.now();
  let sayilar: { gecen: number; dusen: number } | undefined;
  try {
    writeFileSync(yol, uygulama.metin);
    sayilar = testiCalistir(k, sureMs);
  } finally {
    writeFileSync(yol, ozgun as string);
  }
  if (!dosyaTemizMi(k.dosya)) throw new Error(`${k.dosya} bozmadan sonra geri alınamadı`);
  let sonuc = testSonucundan(sayilar);
  let neden: string | undefined;
  if (sonuc === "kirmizi" && bozmasizSonuc(k, sureMs) !== "koruma-kayip") {
    sonuc = "olculemedi";
    neden = "test bozmasız da geçmiyor";
  }
  return {
    kod: k.kod,
    sonuc,
    ...(sonuc === "olculemedi"
      ? { neden: neden ?? "test sonuçlanmadı (yüklenemedi, araç düştü ya da süre doldu)" }
      : {}),
    sure: Date.now() - basla,
  };
};

const arg = (ad: string): string | undefined => {
  const i = process.argv.indexOf(ad);
  return i === -1 ? undefined : process.argv[i + 1];
};

if (import.meta.main) {
  const baslangic = new Date();
  const hafta = arg("--hafta") ?? isoHafta(baslangic);
  const sureSiniriMs = Number(arg("--sure") ?? 80) * 60_000;
  const raporDosyasi = arg("--rapor") ?? join(calismaKlasoru, "rapor.json");
  const ham = JSON.parse(readFileSync(arg("--kayit") ?? kayitDosyasi, "utf8"));
  const hatalar = kayitHatalari(ham, (y) =>
    existsSync(join(kok, y)) ? readFileSync(join(kok, y), "utf8") : undefined,
  );
  const { korumalar } = kayitSemasi.parse(ham);
  const sonDenemeler: Record<string, string> = {};
  const onceki = arg("--onceki");
  if (onceki !== undefined && existsSync(onceki)) {
    for (const b of (JSON.parse(readFileSync(onceki, "utf8")) as OrneklemeRaporu).bozmalar) {
      if (b.sonuc !== "yapilmadi") sonDenemeler[b.kod] = b.an;
    }
  }
  const kodlar = arg("--kod")?.split(",");
  const ornek = process.argv.includes("--hepsi")
    ? korumalar
    : kodlar !== undefined
      ? korumalar.filter((k) => kodlar.includes(k.kod))
      : ornekSec(korumalar, sonDenemeler, hafta, baslangic);
  const bozmalar: BozmaRaporu[] = [];
  for (const k of ornek) {
    const kalan = sureSiniriMs - (Date.now() - baslangic.getTime());
    const an = new Date().toISOString();
    if (kalan <= 60_000) {
      bozmalar.push({
        kod: k.kod,
        kritik: kritikMi(k),
        sonuc: "yapilmadi",
        neden: "süre sınırı doldu",
        an,
      });
      continue;
    }
    // Tek bozma kalan sürenin ve ağırlığının sınırını aşamaz.
    const sinir = Math.min(kalan, tarayiciMi(k) ? 25 * 60_000 : 10 * 60_000);
    bozmalar.push({ ...bozmayiDene(k, sinir), kritik: kritikMi(k), an });
    process.stdout.write(".");
  }
  const rapor: OrneklemeRaporu = {
    surum: 1,
    hafta,
    baslangic: baslangic.toISOString(),
    bitis: new Date().toISOString(),
    kayitHatalari: hatalar,
    bozmalar,
  };
  mkdirSync(join(raporDosyasi, ".."), { recursive: true });
  writeFileSync(raporDosyasi, `${JSON.stringify(rapor, null, 2)}\n`);
  const say = (s: string) => bozmalar.filter((b) => b.sonuc === s).length;
  console.log(
    `\nbozma örneklemesi ${hafta}: ${bozmalar.length} bozma; kırmızı ${say("kirmizi")}, koruma kayıp ${say("koruma-kayip")}, kayıt bayat ${say("kayit-bayat")}, ölçülemedi ${say("olculemedi")}, yapılmadı ${say("yapilmadi")}; kayıt hatası ${hatalar.length}; ${Math.round((Date.parse(rapor.bitis) - baslangic.getTime()) / 1000)} sn`,
  );
}
