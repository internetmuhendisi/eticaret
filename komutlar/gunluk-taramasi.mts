// Haftalık denetimin kendi günlüğünü taraması (kart 0424, karar 0249). Depo ve hattın günlüğü herkese açıktır: günlükte
// bulgunun ayrıntısı (dosya, test adı, bozma) bulunursa iş kırmızı biter, rapor "günlük temiz değil" der ve o
// çalışmanın günlüğü elle silinir. Taramanın kendi çıktısı da yalnız sayıdır.
//
//   node komutlar/gunluk-taramasi.mts [--gunluk <dosya>] [--rapor <dosya>]
//
// Varsayılan günlük, haftalık işin `tee` ile yazdığı kendi çıktısıdır; hattın bütün günlüğü (`gh run view --log`)
// de verilebilir.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Rapor, raporSemasi } from "./denetim-raporu.mts";

export type Yasaklar = {
  // Depodaki dosyaların yolları (klasörlü olanlar).
  dosyalar: readonly string[];
  // Günlükte bulunması olağan yollar: iş akışının kendi komutları.
  izinliDosyalar: ReadonlySet<string>;
  korumaKodlari: readonly string[];
  // Raporun bulgularından metinler: başlık, kanıt, anahtar.
  bulguMetinleri: readonly string[];
};
export type TaramaSonucu = { dosya: number; koruma: number; bulgu: number };

const kacis = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Kanıtın parçaları: ters tırnaklı ve tırnaklı adlar, 12 harften uzun cümle parçaları.
export const bulguParcalari = (r: Rapor): string[] => {
  const parcalar = new Set<string>();
  for (const b of r.bulgular) {
    for (const metin of [b.baslik, ...b.kanit, b.anahtar.split(":").slice(1).join(":")]) {
      for (const m of metin.matchAll(/`([^`]+)`|"([^"]+)"/g))
        parcalar.add((m[1] ?? m[2] ?? "").trim());
      for (const p of metin.split(/[:;.,()`"]/)) parcalar.add(p.trim());
    }
  }
  return [...parcalar].filter((p) => p.length >= 12);
};

export const gunluguTara = (gunluk: string, y: Yasaklar): TaramaSonucu => {
  const sonuc: TaramaSonucu = { dosya: 0, koruma: 0, bulgu: 0 };
  const kodKalibi =
    y.korumaKodlari.length === 0
      ? undefined
      : new RegExp(`(^|[^\\w-])(${y.korumaKodlari.map(kacis).join("|")})(?![\\w-])`);
  const yollar = y.dosyalar.filter((d) => d.includes("/") && !y.izinliDosyalar.has(d));
  for (const satir of gunluk.split("\n")) {
    if (yollar.some((d) => satir.includes(d))) sonuc.dosya++;
    if (kodKalibi?.test(satir)) sonuc.koruma++;
    if (y.bulguMetinleri.some((m) => satir.includes(m))) sonuc.bulgu++;
  }
  return sonuc;
};
export const temizMi = (s: TaramaSonucu): boolean => s.dosya + s.koruma + s.bulgu === 0;

// İş akışının kendi metninde geçen yollar günlükte olağandır (çalıştırılan komutun satırı).
export const izinliYollar = (isAkisi: string, dosyalar: readonly string[]): Set<string> =>
  new Set(dosyalar.filter((d) => isAkisi.includes(d)));

if (import.meta.main) {
  const kok = join(import.meta.dirname, "..");
  const arg = (ad: string) => {
    const i = process.argv.indexOf(ad);
    return i === -1 ? undefined : process.argv[i + 1];
  };
  const klasor = join(kok, "sunucu", "olusan", "denetim");
  const gunlukDosyasi = arg("--gunluk") ?? join(klasor, "gunluk.txt");
  const raporDosyasi = arg("--rapor") ?? join(klasor, "rapor.json");
  const dosyalar = spawnSync("git", ["ls-files", "-z"], { cwd: kok, encoding: "utf8" })
    .stdout.split("\0")
    .filter(Boolean);
  const rapor = existsSync(raporDosyasi)
    ? raporSemasi.parse(JSON.parse(readFileSync(raporDosyasi, "utf8")))
    : undefined;
  const korumalar = JSON.parse(readFileSync(join(kok, "denetim", "korumalar.json"), "utf8")) as {
    korumalar: { kod: string }[];
  };
  const sonuc = gunluguTara(readFileSync(gunlukDosyasi, "utf8"), {
    dosyalar,
    izinliDosyalar: izinliYollar(
      readFileSync(join(kok, ".github", "workflows", "haftalik-denetim.yml"), "utf8"),
      dosyalar,
    ),
    korumaKodlari: korumalar.korumalar.map((k) => k.kod),
    bulguMetinleri: rapor === undefined ? [] : bulguParcalari(rapor),
  });
  const temiz = temizMi(sonuc);
  if (rapor !== undefined) {
    writeFileSync(raporDosyasi, `${JSON.stringify({ ...rapor, gunlukTemiz: temiz }, null, 2)}\n`);
  }
  console.log(
    `günlük taraması: ${temiz ? "temiz" : "AYRINTI VAR"}; dosya yolu ${sonuc.dosya}, koruma kodu ${sonuc.koruma}, bulgu metni ${sonuc.bulgu} satır`,
  );
  if (!temiz) process.exitCode = 1;
}
