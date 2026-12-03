// Açılış kontrolünün yedek sorunlarını siteye göre süzmesi (kart 0374). Kurallar acilis-kurallari.test.ts'te.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { kimlikSemasi } from "../../cekirdek/ayar-semasi/kimlik.ts";
import {
  acilisSonucuBetigi,
  dkimGecerli,
  dmarcGecerli,
  kimligeOnayYaz,
  kutuHatasi,
  postaAlirMi,
  siteninYedekSorunlari,
  spfGecerli,
  sunucuKonumu,
} from "../acilis-kontrolu.mts";
import { yayinOrtami } from "../on-kapi.mts";

describe("açılış kontrolü", () => {
  it("genel yedek sorunları ve yalnız bu sitenin sorunları kalır, başka sitenin sorunu düşer", () => {
    expect(
      siteninYedekSorunlari(
        [
          "deponun yeri ölçülemedi",
          `${yayinOrtami}/toprak-atolye: son gece yedeği 26 saatten eski (x)`,
          `${yayinOrtami}/ornek-magaza: son gece yedeği 26 saatten eski (x)`,
          `canli/toprak-atolye: son gece yedeği 26 saatten eski (x)`,
        ],
        "toprak-atolye",
      ),
    ).toEqual([
      "deponun yeri ölçülemedi",
      `${yayinOrtami}/toprak-atolye: son gece yedeği 26 saatten eski (x)`,
    ]);
    // Veritabanı listesinin biçimi: "<ortam> site_<kod>: …" (kod adının tireleri alt çizgi).
    expect(
      siteninYedekSorunlari(
        [
          `${yayinOrtami} site_toprak_atolye: anahtar yok`,
          `${yayinOrtami} site_ornek_magaza: yarım geri yükleme artığı var`,
          `canli site_toprak_atolye: anahtar yok`,
        ],
        "toprak-atolye",
      ),
    ).toEqual([`${yayinOrtami} site_toprak_atolye: anahtar yok`]);
  });

  it("sunucunun veri merkezi kayıttaki yazılıştan", () => {
    expect(sunucuKonumu("fsn1 (Falkenstein DC Park 1)")).toBe("fsn1");
  });

  it("SPF, DMARC ve DKIM kayıtlarının yorumu", () => {
    expect(spfGecerli(["v=spf1 include:_spf.ornek.test ~all"])).toBe(true);
    expect(spfGecerli(["V=SPF1 -all", "google-site-verification=x"])).toBe(true);
    expect(spfGecerli(["v=spf1 -all", "v=spf1 ~all"])).toBe(false);
    expect(spfGecerli(["v=spf10 -all"])).toBe(false);
    expect(spfGecerli([])).toBe(false);
    expect(dmarcGecerli(["v=DMARC1; p=none"])).toBe(true);
    expect(dmarcGecerli(["v=dmarc1;p=reject"])).toBe(true);
    expect(dmarcGecerli(["p=none"])).toBe(false);
    expect(dkimGecerli(["v=DKIM1; k=rsa; p=MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQ"])).toBe(true);
    expect(dkimGecerli(["v=DKIM1; k=rsa; p="])).toBe(false);
    expect(dkimGecerli([])).toBe(false);
  });

  it("eski çekirdekte kutunun kullanım satırı açık nedene çevrilir, öteki hata aynen kalır", () => {
    expect(kutuHatasi("Kullanım: yonetici.mjs <kod adı> ac|kapat")).toMatch(
      /yayındaki çekirdek bu ölçümü bilmiyor/,
    );
    expect(kutuHatasi("Ölçüm yazılmamış bir başlangıç kaydına rastladı")).toBe(
      "Ölçüm yazılmamış bir başlangıç kaydına rastladı",
    );
  });
});

// Kart 0399: son tam sonuç okuma klasörüne 0644 yazılır, sahip paneli oradan okur. Betik geçici klasörde çalışır.
describe("açılış kontrolünün sonucu sunucuya yazılır", () => {
  const kok = mkdtempSync(join(tmpdir(), "acilis-sonucu-"));
  afterAll(() => rmSync(kok, { recursive: true, force: true }));
  const sonuc = {
    zaman: "2026-12-03T10:00:00.000Z",
    maddeler: [
      { kod: "yedek", ad: "Yedek", gecti: false, uygulanmaz: false, neden: "gece yedeği 'yok'" },
      { kod: "beyan", ad: "Beyan", gecti: true, uygulanmaz: true, neden: "" },
    ],
  };

  it("dosyayı yazar, ikinci çalışmada yenisiyle değiştirir; kabuğa zarar veren site adı reddedilir", () => {
    const calistir = (girdi: typeof sonuc) =>
      spawnSync("bash", ["-s"], {
        input: acilisSonucuBetigi("deneme", "ornek-magaza", girdi, { kok, sudo: "" }),
        encoding: "utf8",
      });
    expect(calistir(sonuc).status).toBe(0);
    const dosya = join(kok, "acilis", "deneme", "ornek-magaza.json");
    expect(JSON.parse(readFileSync(dosya, "utf8"))).toEqual(sonuc);
    expect(statSync(dosya).mode & 0o777).toBe(0o644);
    const yeni = { ...sonuc, zaman: "2026-12-04T10:00:00.000Z" };
    expect(calistir(yeni).status).toBe(0);
    expect(JSON.parse(readFileSync(dosya, "utf8"))).toEqual(yeni);
    expect(() => acilisSonucuBetigi("deneme", "a;rm", sonuc)).toThrow("Geçersiz site");
    expect(() =>
      acilisSonucuBetigi("deneme", "x", {
        ...sonuc,
        maddeler: [{ ...sonuc.maddeler[0], neden: "\nACILIS_SONUCU_SONU" } as never],
      }),
    ).toThrow("ayrılmış");
  });

  // Kart 0383: alan adı e-posta alıyor mu. MX'siz alan adı adres kaydıyla alır (RFC 5321), null MX almaz (RFC 7505).
  it("MX kaydı ya da örtük MX e-posta alır, null MX ve kayıtsız alan adı almaz", () => {
    expect(postaAlirMi([{ exchange: "mx.ornek.net" }], false)).toBe(true);
    expect(postaAlirMi("yok", true)).toBe(true);
    expect(postaAlirMi("yok", false)).toBe(false);
    expect(postaAlirMi([{ exchange: "" }], true)).toBe(false);
    expect(postaAlirMi([{ exchange: "." }], true)).toBe(false);
  });

  it("onay kimliğe yalnız özeti yazar, öteki alanlar değişmez ve kimlik geçerli kalır", () => {
    const kimlik = readFileSync(
      join(import.meta.dirname, "../../siteler/toprak-atolye/kimlik.json"),
      "utf8",
    );
    const ozet = "a".repeat(64);
    const yeni = JSON.parse(kimligeOnayYaz(kimlik, ozet));
    expect(yeni).toEqual({ ...JSON.parse(kimlik), bildirimAlicilariOnayi: ozet });
    expect(kimlikSemasi.safeParse(yeni).success).toBe(true);
    expect(
      kimlikSemasi.safeParse({ ...yeni, bildirimAlicilariOnayi: "deniz@ornek.net" }).success,
    ).toBe(false);
    expect(kimligeOnayYaz(kimlik, ozet).endsWith("}\n")).toBe(true);
  });
});
