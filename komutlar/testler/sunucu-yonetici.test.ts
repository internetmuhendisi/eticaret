// Sunucuda yönetici açan betiğin kuralları (kart 0048, karar 0054). Parçanın davranışını
// cekirdek/moduller/ekip/testler/sunucuda-yonetici.test.ts ölçer.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  acilisOlcumunuOku,
  bilinenSonucunuOku,
  davetBaglantisiniOku,
  demoDurumunuOku,
  destekKimliginiOku,
  iceAktarmaKimliginiOku,
  kayitsizDurumunuOku,
  sahipSayisiniOku,
  sifreyiOku,
  siteliIslemArgumanlari,
  siteliYoneticiBetigi,
  surumBildirimiSonucunuOku,
  yoneticiBetigi,
} from "../sunucu-yonetici.mts";

const betik = (eposta = "magaza-sahibi@ornek.test", kodAdi = "ornek-magaza") =>
  yoneticiBetigi("ac", "deneme", kodAdi, 3, "yayin-deneme-ornek-magaza:7", eposta);

describe("sunucuda yönetici betiği", () => {
  it("günlüğü kapalı, sitenin kullanıcısıyla, kısıtlı ve yalnız o sitenin gizli dosyasıyla çalışır", () => {
    const metin = betik();
    expect(metin).toContain("--rm --log-driver none");
    expect(metin).toContain("--network site-deneme-ornek-magaza");
    expect(metin).toContain("--read-only --cap-drop ALL --security-opt no-new-privileges:true");
    expect(metin).toContain("/deneme/ornek-magaza/veritabani_adresi:");
    expect(metin).toContain("node yonetici/yonetici.mjs ornek-magaza ac magaza-sahibi@ornek.test");
    expect(spawnSync("bash", ["-n"], { input: metin }).status).toBe(0);
  });

  it.each(["a';touch x;'@ornek.test", "$(touch x)@ornek.test", "a b@ornek.test", "gecersiz"])(
    "kabuğa zarar verecek e-posta betiğe girmez: %s",
    (eposta) => {
      expect(() => betik(eposta)).toThrow();
    },
  );

  it("bozuk kod adı betiğe girmez", () => {
    expect(() => betik(undefined, "a;touch x")).toThrow();
  });

  it("şifre yalnız kendi satırından okunur", () => {
    expect(sifreyiOku("sifre abc\n")).toBe("abc");
    expect(sifreyiOku("hata var\n")).toBeNull();
    expect(sifreyiOku("")).toBeNull();
  });

  it("destek hesabının betiği e-postayı denetler, çıktıdan yalnız kimlik okunur (kart 0461)", () => {
    const metin = yoneticiBetigi(
      "destek-ac",
      "deneme",
      "ornek-magaza",
      3,
      "etiket:1",
      "destek@ornek.test",
    );
    expect(metin.trim().endsWith("ornek-magaza destek-ac destek@ornek.test")).toBe(true);
    expect(() =>
      yoneticiBetigi("destek-ac", "deneme", "ornek-magaza", 3, "etiket:1", "a;b@ornek.test"),
    ).toThrow();
    const kimlik = "0b1e8a52-0d3f-4f43-9c3a-2b1a5e1d9c7f";
    expect(destekKimliginiOku(`destek ${kimlik}\n`)).toBe(kimlik);
    expect(destekKimliginiOku("sifre abc\n")).toBeNull();
    expect(destekKimliginiOku("destek x\n")).toBeNull();
  });

  it("sahip sayısı e-posta istemez, sayı yalnız kendi satırından okunur", () => {
    const metin = yoneticiBetigi("sahip-sayisi", "deneme", "ornek-magaza", 3, "etiket:1");
    expect(metin.trim().endsWith("ornek-magaza sahip-sayisi")).toBe(true);
    expect(sahipSayisiniOku("sahip 2\n")).toBe(2);
    expect(sahipSayisiniOku("hata\n")).toBeNull();
  });

  it("panel denemesi tarayıcıyı hesaptan önce açar", () => {
    const metin = readFileSync(join(import.meta.dirname, "..", "panel-denemesi.mts"), "utf8");
    expect(metin.indexOf("chromium.launch()")).toBeGreaterThan(0);
    expect(metin.indexOf("chromium.launch()")).toBeLessThan(metin.indexOf('betik("ac")'));
    expect(metin.indexOf('betik("sahip-sayisi")')).toBeLessThan(metin.indexOf('betik("ac")'));
  });

  it("parça görüntüde", () => {
    const dockerfile = readFileSync(
      join(import.meta.dirname, "..", "..", "sunucu", "cekirdek", "Dockerfile"),
      "utf8",
    );
    expect(dockerfile).toContain("--outfile=/kaynak/yonetici/yonetici.mjs");
    expect(dockerfile).toContain("COPY --from=derleme /kaynak/yonetici ./yonetici");
  });
});

// Kart 0350, karar 0212: mağaza sahibinin daveti ve demo içe aktarma, yayının site klasörü ve paketleri bağlanarak.
describe("sitenin klasörünü isteyen yönetici işlemleri", () => {
  const yayin = "/srv/altyapi/yayin/deneme/cini/4";
  const siteli = (girdi: Parameters<typeof siteliYoneticiBetigi>[0], klasor = yayin) =>
    siteliYoneticiBetigi(girdi, "deneme", "cini", 5, "yayin-deneme-cini:4", klasor);
  const davet = {
    islem: "sahip-davet" as const,
    gonderen: "altyapi@ornek.test",
    eposta: "ayse@ornek.test",
    ad: "Ayşe 'Yılmaz' $(touch x)",
  };

  it("site klasörü ve paketler salt okunur, sitenin kullanıcısıyla, günlüksüz; ad base64url gider", () => {
    const metin = siteli(davet);
    expect(metin).toContain("--rm --log-driver none --network site-deneme-cini");
    expect(metin).toContain("--read-only");
    expect(metin).toContain(`-v ${yayin}/site:/siteler/cini:ro`);
    expect(metin).toContain(`-v ${yayin}/demolar:/cekirdek/demolar:ro`);
    expect(metin).toContain("-e SITE_KLASORU=/siteler/cini");
    const ad = Buffer.from(davet.ad, "utf8").toString("base64url");
    expect(metin).toContain(
      `yonetici.mjs cini sahip-davet altyapi@ornek.test ayse@ornek.test ${ad}`,
    );
    expect(metin).not.toContain("touch");
    expect(spawnSync("bash", ["-n"], { input: metin }).status).toBe(0);
  });

  it("demo isteği ve durumu", () => {
    expect(
      siteliIslemArgumanlari({
        islem: "demo-iste",
        isteyen: "altyapi@ornek.test",
        demo: "demo2",
        ornekVeri: true,
        temaDegissin: true,
      }),
    ).toBe("demo-iste altyapi@ornek.test demo2 ornekli tema");
    expect(
      siteliIslemArgumanlari({
        islem: "demo-iste",
        isteyen: "altyapi@ornek.test",
        demo: "demo2",
        ornekVeri: false,
        temaDegissin: false,
      }),
    ).toBe("demo-iste altyapi@ornek.test demo2 orneksiz");
    const kimlik = "0f1e2d3c-4b5a-4987-8a6b-5c4d3e2f1a0b";
    expect(siteliIslemArgumanlari({ islem: "demo-durum", kimlik })).toBe(`demo-durum ${kimlik}`);
  });

  it("açılış ölçümü: argümansız işlem, tek satır JSON okunur, bozuğu okunmaz (kart 0374)", () => {
    expect(siteliIslemArgumanlari({ islem: "acilis-durumu" })).toBe("acilis-durumu");
    expect(acilisOlcumunuOku('baska satir\nacilis {"ornekUrunSayisi":0}\n')).toEqual({
      ornekUrunSayisi: 0,
    });
    expect(acilisOlcumunuOku("acilis {bozuk}")).toBeNull();
    expect(acilisOlcumunuOku("Beklenmeyen hata, işlem geri alındı.")).toBeNull();
  });

  it("sürüm bildirimi: yalnız sürüm biçimi kabuğa gider, sonuç satırı okunur (kart 0403)", () => {
    expect(siteliIslemArgumanlari({ islem: "surum-bildirimi", eski: "0.85.0" })).toBe(
      "surum-bildirimi 0.85.0",
    );
    for (const eski of ["0.85", "0.85.0;rm -rf /", "$(id)", " 0.85.0"]) {
      expect(() => siteliIslemArgumanlari({ islem: "surum-bildirimi", eski })).toThrow();
    }
    expect(surumBildirimiSonucunuOku("x\nsurum yazildi\n")).toBe("yazildi");
    expect(surumBildirimiSonucunuOku("surum gorunur-degil")).toBe("gorunur-degil");
    expect(surumBildirimiSonucunuOku("surum baska")).toBeNull();
  });

  it("kayıtsız dosyalar: yalnız bu iki işlemde dosya klasörü salt okunur bağlanır, neden base64url gider (kart 0416)", () => {
    const dosyalar = "/srv/altyapi/dosyalar/deneme/cini";
    const durum = siteliYoneticiBetigi(
      { islem: "kayitsiz-durum" },
      "deneme",
      "cini",
      5,
      "yayin-deneme-cini:4",
      yayin,
      dosyalar,
    );
    expect(durum).toContain(`-v ${dosyalar}:/dosyalar:ro -e DOSYA_KLASORU=/dosyalar`);
    expect(durum).toContain("yonetici.mjs cini kayitsiz-durum");
    const neden = "demo 'sıfırlaması' $(touch x)";
    const bilinen = siteliYoneticiBetigi(
      { islem: "kayitsiz-bilinen", sayi: 420, neden },
      "deneme",
      "cini",
      5,
      "yayin-deneme-cini:4",
      yayin,
      dosyalar,
    );
    expect(bilinen).toContain(
      `kayitsiz-bilinen 420 ${Buffer.from(neden, "utf8").toString("base64url")}`,
    );
    expect(bilinen).not.toContain("touch");
    expect(spawnSync("bash", ["-n"], { input: bilinen }).status).toBe(0);
    // Öteki işlemler dosya klasörünü bağlamaz, verilse de.
    expect(
      siteliYoneticiBetigi(davet, "deneme", "cini", 5, "yayin-deneme-cini:4", yayin, dosyalar),
    ).not.toContain("/dosyalar");
    // Klasörsüz ya da bozuk klasörle ve bozuk sayıyla betik kurulmaz.
    expect(() => siteli({ islem: "kayitsiz-durum" })).toThrow();
    expect(() =>
      siteliYoneticiBetigi({ islem: "kayitsiz-durum" }, "deneme", "cini", 5, "e:1", yayin, "/a b"),
    ).toThrow();
    for (const sayi of [-1, 1.5, 10_000_000]) {
      expect(() =>
        siteliIslemArgumanlari({ islem: "kayitsiz-bilinen", sayi, neden: "x" }),
      ).toThrow();
    }
    expect(kayitsizDurumunuOku("x\nkayitsiz 3 bilinen 420\n")).toEqual({ yeni: 3, bilinen: 420 });
    expect(kayitsizDurumunuOku("kayitsiz x")).toBeNull();
    expect(bilinenSonucunuOku("bilinen 420")).toEqual({ tamam: true, eklenen: 420 });
    expect(bilinenSonucunuOku("kayitsiz-tutmadi 421")).toEqual({ tamam: false, kayitsiz: 421 });
    expect(bilinenSonucunuOku("Neden geçersiz")).toBeNull();
  });

  it.each([
    ["kod adı", () => siteliYoneticiBetigi(davet, "deneme", "a;b", 5, "e:1", yayin)],
    ["yayın klasörü", () => siteli(davet, "/srv/a b")],
    ["gönderen", () => siteli({ ...davet, gonderen: "$(x)@ornek.test" })],
    ["e-posta", () => siteli({ ...davet, eposta: "a b@ornek.test" })],
    [
      "demo kodu",
      () =>
        siteli({
          islem: "demo-iste",
          isteyen: "a@ornek.test",
          demo: "demo;x",
          ornekVeri: true,
          temaDegissin: false,
        }),
    ],
    ["kimlik", () => siteli({ islem: "demo-durum", kimlik: "x; touch y" })],
  ])("kabuğa zarar verecek %s betiğe girmez", (_, kur) => {
    expect(kur).toThrow();
  });

  it("çıktı yalnız kendi satırından okunur", () => {
    expect(davetBaglantisiniOku("davet hazir\nbaglanti https://a.test/x#anahtar=y\n")).toBe(
      "https://a.test/x#anahtar=y",
    );
    expect(davetBaglantisiniOku("baglanti http://a.test\n")).toBeNull();
    expect(iceAktarmaKimliginiOku("ice-aktarma abc\n")).toBe("abc");
    expect(iceAktarmaKimliginiOku("hata\n")).toBeNull();
    expect(demoDurumunuOku("demo bekliyor\n")).toEqual({ durum: "bekliyor" });
    expect(demoDurumunuOku("demo basarisiz beklenmeyen\n")).toEqual({
      durum: "basarisiz",
      hata: "beklenmeyen",
    });
    expect(demoDurumunuOku("")).toBeNull();
  });

  it("görüntüdeki parça sharp'ı gömmez (demo servisi)", () => {
    const dockerfile = readFileSync(
      join(import.meta.dirname, "..", "..", "sunucu", "cekirdek", "Dockerfile"),
      "utf8",
    );
    const satir = dockerfile.slice(
      dockerfile.indexOf("cekirdek/moduller/ekip/sunucuda-yonetici.ts"),
      dockerfile.indexOf("--outfile=/kaynak/yonetici/yonetici.mjs"),
    );
    expect(satir).toContain("--external:sharp");
  });
});
