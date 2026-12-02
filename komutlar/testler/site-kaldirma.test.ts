// Teslim edilmemiş siteyi kaldırmanın kuralları (kart 0350, karar 0212): betik tarifin her sunucu kaydını kaldırır,
// sırası doğru, kabuk sözdizimi geçerli; teslim edilmiş site kaldırılmaz.
import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { sunucuKayitlari } from "../kurulus-tarifi.mts";
import { kaldirmaBetigi, kaldirmaHatalari } from "../site-kaldirma.mts";

const betik = kaldirmaBetigi("deneme", "cini-atolyesi", 7);
const satirlar = betik.split("\n");
const sira = (parca: string) => satirlar.findIndex((s) => s.includes(parca));

describe("kaldırma betiği", () => {
  it("tarifin her sunucu kaydı kaldırılır", () => {
    for (const kayit of sunucuKayitlari("deneme", "cini-atolyesi", 7)) {
      if (kayit.tur === "klasor" || kayit.tur === "dosya") {
        expect(satirlar, kayit.yol).toContain(`sudo rm -rf ${kayit.yol}`);
      } else if (kayit.tur === "ag") {
        expect(betik).toContain(`docker network rm ${kayit.ad}`);
      } else if (kayit.tur === "veritabani") {
        expect(betik).toContain(`'DROP DATABASE IF EXISTS "${kayit.ad}" WITH (FORCE);'`);
      } else if (kayit.tur === "rol") {
        expect(betik).toContain(`'DROP ROLE IF EXISTS "${kayit.ad}";'`);
      }
    }
  });

  it("sıra: kutular, veritabanı (rolden önce), ağ (veritabanı kutusu ağdan çıkarılır), dosyalar", () => {
    expect(sira("docker rm -f")).toBeLessThan(sira("DROP DATABASE"));
    expect(betik.indexOf("DROP DATABASE")).toBeLessThan(betik.indexOf("DROP ROLE"));
    expect(sira("DROP DATABASE")).toBeLessThan(sira("docker network disconnect"));
    expect(sira("docker network disconnect")).toBeLessThan(sira("docker network rm"));
    expect(sira("docker network rm")).toBeLessThan(sira("sudo rm -rf"));
    // Veritabanı kutusu yeniden kurulmaz: öteki siteler kesilmez.
    expect(betik).not.toMatch(/docker (compose|run)|veritabaniKutusunuKur/);
  });

  it("yalnız bu sitenin kutuları ve görüntüleri; başka sitenin adı eşleşmez", () => {
    const kutuKalibi = new RegExp(/name=(\^[^']+\$)'/.exec(betik)?.[1] ?? "yok");
    const goruntuKalibi = new RegExp(/grep -E '(\^[^']+\$)'/.exec(betik)?.[1] ?? "yok");
    expect(kutuKalibi.test("site-deneme-cini-atolyesi-3")).toBe(true);
    expect(kutuKalibi.test("site-deneme-cini-atolyesi-12-arka-plan")).toBe(true);
    expect(kutuKalibi.test("site-deneme-cini-atolyesi-yeni-3")).toBe(false);
    expect(kutuKalibi.test("site-deneme-cini-3")).toBe(false);
    expect(goruntuKalibi.test("altyapi-yayin:deneme-cini-atolyesi-3")).toBe(true);
    expect(goruntuKalibi.test("altyapi-yayin:deneme-cini-atolyesi-yeni-3")).toBe(false);
  });

  it("kabuk sözdizimi geçerli, sonunda bitiş satırı", () => {
    const sonuc = spawnSync("bash", ["-n"], { input: betik, encoding: "utf8" });
    expect(sonuc.stderr).toBe("");
    expect(sonuc.status).toBe(0);
    expect(satirlar.at(-2)).toBe('echo "kaldirildi deneme/cini-atolyesi"');
  });

  it("geçersiz kod adıyla betik kurulmaz", () => {
    expect(() => kaldirmaBetigi("deneme", "../kok", 7)).toThrow();
    expect(() => kaldirmaBetigi("deneme", "a b", 7)).toThrow();
  });
});

describe("kaldırma kuralı", () => {
  const kimlik = (magazaSahibiHesabi: "gerekmez" | "bekliyor" | "tamam") => ({
    kodAdi: "cini-atolyesi",
    gorunenAd: "Çini",
    tur: "gercek" as const,
    adresler: {},
    cekirdekSurumu: "1.0.0",
    teslimDurumu: {
      magazaSahibiHesabi,
      yurtDisiAktarimBelgeleri: "bekliyor" as const,
      hukukcuOnayi: "bekliyor" as const,
    },
    saticisiz: false,
  });

  it("komutla kurulmuş teslim edilmemiş site kaldırılır; teslim edilmiş ve komutla kurulmamış site kaldırılmaz", () => {
    expect(kaldirmaHatalari("cini-atolyesi", kimlik("bekliyor"), true)).toEqual([]);
    expect(kaldirmaHatalari("cini-atolyesi", kimlik("gerekmez"), true)).toEqual([]);
    expect(kaldirmaHatalari("cini-atolyesi", undefined, true)).toEqual([]);
    expect(kaldirmaHatalari("cini-atolyesi", kimlik("tamam"), true)).toEqual([
      expect.stringContaining("teslim edilmiş"),
    ]);
    // Örnek Mağaza gibi projenin kendi sitesi: demo, teslim adımları "gerekmez", ama komutla kurulmadı.
    expect(kaldirmaHatalari("ornek-magaza", kimlik("gerekmez"), false)).toEqual([
      expect.stringContaining('"yeni site kur" komutuyla kurulmadı'),
    ]);
    expect(kaldirmaHatalari("ornek-magaza", undefined, false)).toHaveLength(1);
  });

  it("kimlikte teslim tarihi olan site kaldırılmaz (kart 0382)", () => {
    expect(
      kaldirmaHatalari(
        "cini-atolyesi",
        { ...kimlik("bekliyor"), teslimTarihi: "2026-12-01" },
        true,
      ),
    ).toEqual([expect.stringContaining("2026-12-01 tarihinde teslim edildi")]);
  });
});
