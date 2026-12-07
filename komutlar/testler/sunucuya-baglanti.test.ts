// Kart 0454: test sürecinde sunucuya, Hetzner'e ve Cloudflare'e giden yol durur. 2026-12-07'de bir birim testinin
// alt süreci ana sunucunun ön kapısını sitesiz kurdu; bu testler aynı yolları ağa çıkmadan dener.
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { cloudflare } from "../cloudflare.mts";
import {
  disApiEngeli,
  hetzner,
  sahteSshDegiskeni,
  sshKomutu,
  sunucuyaBaglantiEngeli,
  testSureciMi,
} from "../sunucu.mts";

const komutlar = join(import.meta.dirname, "..");
const klasor = mkdtempSync(join(tmpdir(), "sahte-ssh-"));
writeFileSync(join(klasor, "ssh"), "#!/bin/sh\necho sahte\n");
chmodSync(join(klasor, "ssh"), 0o755);
afterAll(() => rmSync(klasor, { recursive: true, force: true }));

// Gerçek ssh'ın durduğu klasör (bu bilgisayarda).
const gercekPath = process.env["PATH"] ?? "";

describe("kural", () => {
  it("test sürecini Vitest ve Playwright işçisinden tanır", () => {
    expect(testSureciMi({})).toBe(false);
    expect(testSureciMi({ VITEST: "true" })).toBe(true);
    expect(testSureciMi({ TEST_WORKER_INDEX: "0" })).toBe(true);
    // Bu süreç bir testtir.
    expect(testSureciMi()).toBe(true);
  });

  it("test dışında hiçbir şey durmaz", () => {
    expect(sunucuyaBaglantiEngeli({ PATH: gercekPath })).toBeUndefined();
    expect(disApiEngeli({ PATH: gercekPath })).toBeUndefined();
  });

  it.each([
    ["sahte bildirilmemiş", { VITEST: "true", PATH: `${klasor}:${gercekPath}` }],
    [
      "sahte bildirilmiş ama PATH'in başında gerçek ssh",
      { VITEST: "true", PATH: `/usr/bin:${klasor}:${gercekPath}`, [sahteSshDegiskeni]: klasor },
    ],
    ["sahte boş", { VITEST: "true", PATH: `${klasor}:${gercekPath}`, [sahteSshDegiskeni]: "" }],
    [
      "başka klasör sahte bildirilmiş",
      { VITEST: "true", PATH: gercekPath, [sahteSshDegiskeni]: "/usr/bin" },
    ],
  ])("test sürecinde %s: ssh durur", (_ad, ortam) => {
    // /usr/bin'de ssh yoksa bu örnek başka bir gerçek ssh klasörüyle aynı sonucu verir.
    expect(sunucuyaBaglantiEngeli(ortam)).toContain("Test sürecinde sunucuya bağlanılmaz");
  });

  it("test sürecinde sahte ssh PATH'in başında ve bildirilmişse geçer; dış API her zaman durur", () => {
    const ortam = { VITEST: "true", PATH: `${klasor}:${gercekPath}`, [sahteSshDegiskeni]: klasor };
    expect(sunucuyaBaglantiEngeli(ortam)).toBeUndefined();
    expect(disApiEngeli(ortam)).toContain("Hetzner ve Cloudflare");
  });
});

describe("gerçek çağrılar ağa çıkmadan durur", () => {
  it("sshKomutu belgelere ayrılmış adreste bile ssh açmaz", () => {
    // 192.0.2.1 hiçbir sunucu değildir (RFC 5737): koruma bozulsa da ağa zarar vermez.
    expect(() => sshKomutu("192.0.2.1", "true", { sure: 2000 })).toThrow("kart 0454");
  });

  it("Hetzner ve Cloudflare isteği gitmez", async () => {
    await expect(hetzner("/servers")).rejects.toThrow("kart 0454");
    await expect(cloudflare("/zones")).rejects.toThrow("kart 0454");
  });

  // Olayın kendisi: testin alt süreci ortamı devralır ve komutun işlevini çağırır.
  it("alt süreçte de durur", () => {
    const betik = `
      const s = await import(${JSON.stringify(join(komutlar, "sunucu.mts"))});
      try { s.sshKomutu("192.0.2.1", "true", { sure: 2000 }); console.log("ACILDI"); }
      catch (e) { console.log(e.message); }`;
    const sonuc = spawnSync(process.execPath, ["--input-type=module", "-e", betik], {
      encoding: "utf8",
      timeout: 60_000,
    });
    expect(sonuc.stdout).toContain("kart 0454");
    expect(sonuc.stdout).not.toContain("ACILDI");
  });

  it("bildirilmiş sahte ssh çalışır", () => {
    const betik = `
      const s = await import(${JSON.stringify(join(komutlar, "sunucu.mts"))});
      console.log(s.sshKomutu("192.0.2.1", "true").stdout.trim());`;
    const sonuc = spawnSync(process.execPath, ["--input-type=module", "-e", betik], {
      encoding: "utf8",
      timeout: 60_000,
      env: { ...process.env, PATH: `${klasor}:${gercekPath}`, [sahteSshDegiskeni]: klasor },
    });
    expect(sonuc.stdout.trim()).toBe("sahte");
  });
});

// ssh açan ya da Hetzner/Cloudflare'e istek gönderen her komut dosyası korumayı çağırır.
const korumasizlar = (dosyalar: Record<string, string>): string[] =>
  Object.entries(dosyalar).flatMap(([ad, metin]) => {
    const sorunlar: string[] = [];
    const sshAcar = /spawn(Sync)?\(\s*"ssh"|\[\s*"ssh",|^\s*"ssh",\s*$/m.test(metin);
    if (
      sshAcar &&
      !/sunucuyaBaglanabilir\(\)/.test(metin) &&
      !/export const sunucuyaBaglanabilir/.test(metin)
    )
      sorunlar.push(`${ad}: ssh açıyor, sunucuyaBaglanabilir() çağırmıyor`);
    if (/api\.(hetzner\.cloud|cloudflare\.com)/.test(metin) && !/disApiEngeli\(\)/.test(metin))
      sorunlar.push(`${ad}: dış API'ye istek gönderiyor, disApiEngeli() çağırmıyor`);
    return sorunlar;
  });

describe("tarama", () => {
  const tara = (k: string): Record<string, string> =>
    Object.fromEntries(
      readdirSync(k).flatMap((ad) => {
        const yol = join(k, ad);
        if (ad === "testler" || ad === "node_modules" || ad.startsWith(".")) return [];
        if (statSync(yol).isDirectory()) return Object.entries(tara(yol));
        return /\.(mts|ts)$/.test(ad) ? [[yol, readFileSync(yol, "utf8")]] : [];
      }),
    );

  it("projedeki her ssh açan ve dış API'ye giden dosya korumalı", () => {
    const dosyalar = tara(komutlar);
    expect(Object.values(dosyalar).filter((m) => m.includes('"ssh",')).length).toBeGreaterThan(3);
    expect(korumasizlar(dosyalar)).toEqual([]);
  });

  it.each([
    ['spawnSync("ssh", [...])', 'const x = spawnSync("ssh", ["a"]);'],
    ["dizideki ssh", 'const ssh = [\n  "ssh",\n  ...s,\n];'],
    ["Hetzner", 'await fetch("https://api.hetzner.cloud/v1/servers");'],
    ["Cloudflare", 'await fetch("https://api.cloudflare.com/client/v4/zones");'],
  ])("bozuk örnek (%s) yakalanır", (_ad, metin) => {
    expect(korumasizlar({ "ornek.mts": metin })).toHaveLength(1);
  });
});
