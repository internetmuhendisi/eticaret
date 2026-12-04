// Haftalık denetimin kartlarını bilgisayarda bir dala yazar (kart 0424, karar 0249). Kullanıcının isteğiyle çalışır.
//
//   node komutlar/denetim-dali.mts --rapor <rapor.json>
//
// Dal `denetim/<yıl>-<hafta>`, ana dalın son kaydından açılır; çalışma kopyasına ve ana dala dokunulmaz (geçici
// dizinle git'in kendi araçları). Dal gönderilmez, ana dala kullanıcının onayıyla alınır.
// - Yeni bulgunun kartı yazılır; numara bugün ana dalda varsa en büyük numaradan yeniden verilir.
// - Var olan açık karta bulgu "Notlar" başlığına tarihli satır olarak eklenir.
// - Güvenlik ve yetki bulgusunun kartı yazılmaz: düzeltmeyle birlikte depoya girer (karar 0249).
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { kartDosyaAdi, type Rapor, raporSemasi } from "./denetim-raporu.mts";

export type DalDosyasi = { yol: string; metin: string };
export type DalPlani = { dal: string; dosyalar: DalDosyasi[]; atlananGuvenlik: number };

// Bir karta düşen bulgular tek satırda: üçe kadar başlıklarıyla, fazlası sayıyla.
export const notSatiri = (rapor: Rapor, basliklar: readonly string[]): string => {
  const bas = `- ${rapor.bitis.slice(0, 10)} haftalık denetim (${rapor.hafta})`;
  return basliklar.length <= 3
    ? `${bas}: ${basliklar.join("; ")}`
    : `${bas}: ${basliklar.length} bulgu (ör. ${basliklar[0]})`;
};
export const notEkle = (kart: string, satir: string): string => {
  if (kart.includes(satir)) return kart;
  const bas = kart.indexOf("\n## Notlar\n");
  if (bas !== -1) {
    // Notlar'ın sonuna: bir sonraki başlıktan (ya da dosyanın sonundan) önce.
    const son = kart.indexOf("\n## ", bas + 1);
    const ic = (son === -1 ? kart.slice(bas) : kart.slice(bas, son)).replace(/\n+$/, "");
    return `${kart.slice(0, bas)}${ic}\n${satir}\n${son === -1 ? "" : kart.slice(son)}`;
  }
  return kart.replace(/\n## Durum\n/, `\n## Notlar\n\n${satir}\n\n## Durum\n`);
};

// Ana daldaki kartlar: dosya adı → metin (olduğu gibi, sondaki satır sonuyla).
export const dalPlani = (rapor: Rapor, kartlar: ReadonlyMap<string, string>): DalPlani => {
  const dosyalar: DalDosyasi[] = [];
  let enBuyuk = Math.max(
    0,
    ...[...kartlar.keys()].map((d) => Number(d.match(/^isler\/(\d{4})-/)?.[1] ?? 0)),
  );
  const notlar = new Map<string, string[]>();
  let atlananGuvenlik = 0;
  for (const b of rapor.bulgular) {
    if (b.durum !== "yeni" || b.kart === undefined) continue;
    if (b.guvenlik) {
      atlananGuvenlik++;
      continue;
    }
    if (b.kart.tur === "var") {
      const yol = [...kartlar.keys()].find((d) => d.startsWith(`isler/${b.kart?.no}-`));
      if (yol === undefined) continue;
      notlar.set(yol, [...(notlar.get(yol) ?? []), b.baslik]);
      continue;
    }
    let no = b.kart.no;
    let metin = b.kart.metin;
    if (
      [...kartlar.keys()].some((d) => d.startsWith(`isler/${no}-`)) ||
      dosyalar.some((d) => d.yol.startsWith(`isler/${no}-`))
    ) {
      enBuyuk = Math.max(enBuyuk, ...dosyalar.map((d) => Number(d.yol.slice(6, 10))));
      no = String(++enBuyuk).padStart(4, "0");
      metin = metin.replace(/^# \d{4} · /, `# ${no} · `);
    }
    dosyalar.push({ yol: kartDosyaAdi(no, b.kart.ad), metin });
  }
  for (const [yol, basliklar] of notlar)
    dosyalar.push({ yol, metin: notEkle(kartlar.get(yol) as string, notSatiri(rapor, basliklar)) });
  return { dal: `denetim/${rapor.hafta}`, dosyalar, atlananGuvenlik };
};

const git = (args: string[], ortam: NodeJS.ProcessEnv = process.env, girdi?: string): string => {
  const r = spawnSync("git", args, {
    encoding: "utf8",
    env: ortam,
    ...(girdi === undefined ? {} : { input: girdi }),
  });
  if (r.status !== 0) throw new Error(`git ${args[0]}: ${r.stderr.trim()}`);
  return r.stdout.trim();
};

// Çalışma kopyasına dokunmadan, geçici bir dizinle ana dalın üstüne bir kayıt kurar ve dalı ona yöneltir.
export const daliYaz = (plan: DalPlani, temel: string, mesaj: string): string => {
  const klasor = mkdtempSync(join(tmpdir(), "denetim-dali-"));
  const ortam = { ...process.env, GIT_INDEX_FILE: join(klasor, "dizin") };
  try {
    git(["read-tree", temel], ortam);
    for (const d of plan.dosyalar) {
      const nesne = git(["hash-object", "-w", "--stdin"], ortam, d.metin);
      git(["update-index", "--add", "--cacheinfo", `100644,${nesne},${d.yol}`], ortam);
    }
    const agac = git(["write-tree"], ortam);
    const kayit = git(["commit-tree", agac, "-p", temel, "-m", mesaj], ortam);
    git(["update-ref", `refs/heads/${plan.dal}`, kayit, ""]);
    return kayit;
  } finally {
    rmSync(klasor, { recursive: true, force: true });
  }
};

if (import.meta.main) {
  const i = process.argv.indexOf("--rapor");
  if (i === -1) throw new Error("--rapor <dosya> gerekli");
  const rapor = raporSemasi.parse(JSON.parse(readFileSync(process.argv[i + 1] ?? "", "utf8")));
  const temel = git(["rev-parse", "main"]);
  const kartlar = new Map(
    git(["ls-tree", "--name-only", "main", "isler/"])
      .split("\n")
      .filter((d) => /^isler\/\d{4}-.+\.md$/.test(d))
      .map(
        (d) => [d, spawnSync("git", ["show", `main:${d}`], { encoding: "utf8" }).stdout] as const,
      ),
  );
  const plan = dalPlani(rapor, kartlar);
  const dalVar =
    spawnSync("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${plan.dal}`]).status === 0;
  if (dalVar) {
    console.log(`${plan.dal} dalı zaten var; aynı hafta ikinci kez yazılmaz.`);
    process.exitCode = 1;
  } else if (plan.dosyalar.length === 0) {
    console.log(`yazılacak kart yok (güvenlik bulgusu ${plan.atlananGuvenlik}, yalnız panelde)`);
  } else {
    // Dal zaten varsa durur: aynı hafta ikinci kez yazılmaz (update-ref'in boş eski değeri).
    const kayit = daliYaz(
      plan,
      temel,
      `Haftalık denetim ${rapor.hafta}: ${plan.dosyalar.length} kart\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`,
    );
    console.log(
      `${plan.dal} dalı yazıldı (${kayit.slice(0, 8)}): ${plan.dosyalar.length} kart dosyası; güvenlik bulgusu ${plan.atlananGuvenlik} yazılmadı. Dal gönderilmedi.`,
    );
  }
}
