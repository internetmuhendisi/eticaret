// Bekçilerin toplayıcısının kurulumu ve sunucu denetimindeki kuralı (kart 0400, karar 0241).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { bekciDenetimHatalari, kurmaBetigi } from "../bekci.mts";

const klasor = join(import.meta.dirname, "..", "..", "sunucu", "bekci");
const ozet = (ad: string) =>
  createHash("sha256")
    .update(readFileSync(join(klasor, ad)))
    .digest("hex");
const ozetler = ["topla.sh", "altyapi-bekci.service", "altyapi-bekci.timer"].map(ozet);
const cikti = (
  ek: Partial<{ etkin: string; calisan: string; yas: string; izin: string; anahtar: string }> = {},
  liste = ozetler,
) =>
  [
    ek.etkin ?? "enabled",
    ek.calisan ?? "active",
    ...liste,
    ek.yas ?? "120",
    ek.izin ?? "644",
    ek.anahtar ?? "anahtar-var",
  ].join("\n");

describe("sunucu denetiminin bekçi kuralı", () => {
  it("kurulu, açık ve taze toplayıcı temiz", () => {
    expect(bekciDenetimHatalari(cikti())).toEqual([]);
  });

  it("her bozukluk kendi hatasını verir", () => {
    expect(bekciDenetimHatalari(cikti({ etkin: "disabled" }))).toEqual([
      "bekçilerin zamanlayıcısı etkin değil (pnpm bekci-kur)",
    ]);
    expect(bekciDenetimHatalari(cikti({ calisan: "inactive" }))).toEqual([
      "bekçilerin zamanlayıcısı çalışmıyor",
    ]);
    expect(bekciDenetimHatalari(cikti({}, ["eski", ...ozetler.slice(1)]))).toEqual([
      "topla.sh projedekiyle aynı değil (pnpm bekci-kur)",
    ]);
    expect(bekciDenetimHatalari(cikti({ yas: "901" }))).toEqual([
      "bekçilerin son ölçümü 15 dakika önce",
    ]);
    expect(bekciDenetimHatalari(cikti({ yas: "900" }))).toEqual([]);
    expect(bekciDenetimHatalari(cikti({ yas: "yok", izin: "yok" }))).toEqual([
      "bekçilerin ölçümü yok",
    ]);
    expect(bekciDenetimHatalari(cikti({ izin: "600" }))).toEqual([
      "bekçilerin ölçümü herkese okunur değil (600)",
    ]);
    expect(bekciDenetimHatalari(cikti({ anahtar: "anahtar-yok" }))).toEqual([
      "bekçilerin hata izleme okuma anahtarı yok (pnpm sunucu-hata-izleme)",
    ]);
    // Kurulu olmayan sunucu: systemctl ve sha256sum boş döner.
    expect(bekciDenetimHatalari("not-found\ninactive\n")).toHaveLength(7);
  });

  it("kurma betiği bash sözdiziminden geçer, dosyaları ve zamanlayıcıyı kurar", () => {
    const betik = kurmaBetigi();
    expect(spawnSync("bash", ["-n"], { input: betik }).status).toBe(0);
    const ic = betik.slice(betik.indexOf("KOK_SONU'\n") + 10, betik.lastIndexOf("KOK_SONU"));
    expect(spawnSync("bash", ["-n"], { input: ic }).status).toBe(0);
    expect(betik).toContain("/srv/altyapi/bekci/topla.sh");
    expect(betik).toContain("/etc/systemd/system/altyapi-bekci.timer");
    expect(betik).toContain("systemctl enable --now altyapi-bekci.timer");
    expect(betik).toContain(readFileSync(join(klasor, "topla.sh"), "utf8"));
  });
});
