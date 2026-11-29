// Çalışan kutuda Demolar ekranının sunacağı paketlerin ölçümü (kart 0359, karar 0211): kutunun betiği gerçek Node ile
// geçici klasörde, sunulanların kuralı elle yazılmış örneklerle.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  ekraninSunduklari,
  kutudakiDemolarBetigi,
  kutudakiDemolariCoz,
  kutudakiDemolarSatiri,
} from "../demo-olcumu.mts";

const geciciler: string[] = [];
afterAll(() => {
  for (const klasor of geciciler) rmSync(klasor, { recursive: true, force: true });
});

const tanim = (kod: string, ek: Record<string, unknown> = {}) => ({
  kod,
  dil: "tr",
  paraBirimi: "TRY",
  saatDilimi: "Europe/Istanbul",
  ...ek,
});

const calistir = (betik: string) => {
  const sonuc = spawnSync("node", ["-e", betik], { encoding: "utf8" });
  expect(sonuc.stderr).toBe("");
  return kutudakiDemolariCoz(sonuc.stdout);
};

describe("kutudaki paketlerin okunması", () => {
  it("her klasörün tanımı okunur, okunamayan tanım null, gizli klasör ve dosya sayılmaz", () => {
    const kok = mkdtempSync(join(tmpdir(), "demo-olcumu-"));
    geciciler.push(kok);
    for (const kod of ["a", "b", "c", ".gizli"]) mkdirSync(join(kok, kod));
    writeFileSync(join(kok, "a", "paket.json"), JSON.stringify(tanim("a")));
    writeFileSync(join(kok, "b", "paket.json"), "{bozuk");
    writeFileSync(join(kok, ".gizli", "paket.json"), JSON.stringify(tanim(".gizli")));
    writeFileSync(join(kok, "dosya"), "x");
    expect(calistir(kutudakiDemolarBetigi(kok))).toEqual({ a: tanim("a"), b: null, c: null });
  });

  it("klasör yoksa boş", () => {
    expect(calistir(kutudakiDemolarBetigi(join(tmpdir(), "olmayan-demo-klasoru")))).toEqual({});
  });

  it("sunucu satırı betiği base64 ile taşır", () => {
    const satir = kutudakiDemolarSatiri("kutu-1");
    expect(satir.startsWith("docker exec kutu-1 node -e ")).toBe(true);
    const b64 = /printf %s (\S+) \| base64 -d/.exec(satir)?.[1] ?? "";
    expect(Buffer.from(b64, "base64").toString()).toBe(kutudakiDemolarBetigi());
  });

  it("JSON nesnesi olmayan çıktı hata verir", () => {
    expect(() => kutudakiDemolariCoz("[]")).toThrow("okunamadı");
    expect(() => kutudakiDemolariCoz("null")).toThrow("okunamadı");
  });
});

describe("ekranın sunduğu paketler", () => {
  const ayarlar = {
    demolarEkrani: true,
    temaDemosu: false,
    kullanilabilirDemolar: undefined,
    baslangicDemosu: undefined,
    dil: "tr",
    paraBirimi: "TRY",
    saatDilimi: "Europe/Istanbul",
  } as const;
  const kutudaki = {
    b: tanim("b"),
    a: tanim("a"),
    usd: tanim("usd", { paraBirimi: "USD" }),
    saat: tanim("saat", { saatDilimi: "America/New_York" }),
    yanlis: tanim("baska"),
    bozuk: null,
  };

  it("uygun paketler sıralı; başka para birimi, saat dilimi, yanlış kod ve okunamayan tanım sunulmaz", () => {
    expect(ekraninSunduklari(ayarlar, kutudaki)).toEqual(["a", "b"]);
  });

  it("liste ve kapalı ekran", () => {
    expect(ekraninSunduklari({ ...ayarlar, kullanilabilirDemolar: ["b"] }, kutudaki)).toEqual([
      "b",
    ]);
    expect(ekraninSunduklari({ ...ayarlar, demolarEkrani: false }, kutudaki)).toEqual([]);
    expect(ekraninSunduklari({ ...ayarlar, temaDemosu: true }, kutudaki)).toEqual([]);
  });
});
