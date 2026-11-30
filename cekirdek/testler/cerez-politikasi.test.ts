// Çerez politikasının çerez listesi zorunlu çerez kaydıyla aynıdır (kart 0370, karar 0219):
// - Şablonun "Zorunlu çerezler" listesi kayıttaki maddelerdir, sırasıyla ("<li><madde>:").
// - Kayıt sitenin kullandığı çerez adlarını ve tarayıcı depo anahtarlarını içerir; kodda adı kayıtta olmayan depo
//   anahtarı ya da kayıtta olmayan bir yerden çerez yazılmaz (yeni çerez yazan dosya kayda ve buraya eklenir).
// - Ziyaretçinin seçimi zorunlu bir çerezdedir ve kayıttadır.
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import trSablonlari from "../bolgeler/yasal/tr.json" with { type: "json" };
import { cerezTercihi } from "../kayitlar/cerezler";
import { favoriCerezi, favoriDepoAnahtari } from "../kayitlar/favori";
import { girisAdimiCerezi, oturumCerezAdlari } from "../kayitlar/oturum";
import { sepetCerezi, sepetDepoAnahtari, sepetKuponAnahtari } from "../kayitlar/sepet";
import { siparisErisimCerezi, siparisTakipCerezi } from "../kayitlar/siparis";
import { temaDemosu } from "../kayitlar/tema";
import { zorunluCerezler } from "../kayitlar/zorunlu-cerezler";
import { odemeOturumuAnahtari, odemeTaslagiAnahtari } from "../vitrin/odeme/kart-donusu";

const kok = join(import.meta.dirname, "..", "..");
const atlananlar = new Set([
  "node_modules",
  ".next",
  "test-results",
  "testler",
  "demolar",
  "katalog",
]);
const dosyalar = (klasor: string): string[] =>
  readdirSync(klasor, { withFileTypes: true }).flatMap((girdi) => {
    if (atlananlar.has(girdi.name)) return [];
    const yol = join(klasor, girdi.name);
    return girdi.isDirectory() ? dosyalar(yol) : /\.(ts|tsx)$/.test(girdi.name) ? [yol] : [];
  });
const kodDosyalari = ["cekirdek", "bilesenler"].flatMap((klasor) => dosyalar(join(kok, klasor)));

const maddeler = Object.values(zorunluCerezler);
const kayittakiCerezler = new Set<string>(maddeler.flatMap((m) => [...m.cerezler]));
const kayittakiDepolar = new Set<string>(maddeler.flatMap((m) => [...m.depolar]));

// Çerez yazan yerler: tarayıcıda document.cookie, ara katmanda cookies.set, kapıda Set-Cookie başlığı.
const cerezYazanDosyalar = [
  "cekirdek/vitrin/cerez-tercihi.ts",
  // Ölçüm aracının çerezlerini izin geri alınınca siler.
  "cekirdek/vitrin/olcum-araclari.ts",
  "cekirdek/vitrin/sepet/depo.ts",
  "cekirdek/vitrin/favori-deposu.ts",
  "cekirdek/uygulama/proxy.ts",
  "cekirdek/kapi/uc.ts",
];
const cerezYazimi = /document\.cookie\s*=|\.cookies\.set\(|"Set-Cookie"/;
const depoYazimi = /(?:localStorage|sessionStorage|depo)\.setItem\(\s*([^,\s)]+)/g;

const depoAnahtarlari = (icerik: string): string[] =>
  [...icerik.matchAll(depoYazimi)].map((eslesme) => eslesme[1] ?? "");

describe("çerez politikası ve zorunlu çerezler", () => {
  it("şablonun zorunlu çerez listesi kayıttaki maddelerdir, sırasıyla", () => {
    const html = trSablonlari["cerez-politikasi"].html;
    const liste = /<h3>Zorunlu çerezler<\/h3><p>[^<]*<\/p><ul>(.*?)<\/ul>/.exec(html)?.[1] ?? "";
    const basliklar = [...liste.matchAll(/<li>([^:<]+):/g)].map((e) => e[1]);
    expect(basliklar).toEqual(maddeler.map((m) => m.bas));
  });

  it("kayıt sitenin çerez adlarını ve depo anahtarlarını içerir", () => {
    for (const ad of [
      ...Object.values(oturumCerezAdlari).flatMap((adlar) => Object.values(adlar)),
      girisAdimiCerezi,
      sepetCerezi.ad,
      favoriCerezi.ad,
      siparisErisimCerezi.ad,
      siparisTakipCerezi.ad,
      cerezTercihi.ad,
      temaDemosu.cerez,
    ]) {
      expect(kayittakiCerezler.has(ad), ad).toBe(true);
    }
    // Bağlantıdaki anahtarın sekmedeki yeri formun dosyasında yazılıdır.
    const anahtarYerleri = [
      "cekirdek/moduller/oturum/sifirlama-formlari.tsx",
      "cekirdek/yonetim-paneli/davet-kabul-formu.tsx",
    ].map(
      (dosya) => /const anahtarYeri = "([^"]+)"/.exec(readFileSync(join(kok, dosya), "utf8"))?.[1],
    );
    for (const anahtar of [
      ...anahtarYerleri.map(String),
      sepetDepoAnahtari,
      sepetKuponAnahtari,
      favoriDepoAnahtari,
      odemeOturumuAnahtari,
      odemeTaslagiAnahtari,
    ]) {
      expect(kayittakiDepolar.has(anahtar), anahtar).toBe(true);
    }
  });

  it("depo anahtarı yalnız kayıttaki sabitlerle yazılır, çerez yalnız bilinen yerlerde yazılır", () => {
    const bilinenAnahtarlar = new Set([
      "sepetDepoAnahtari",
      "sepetKuponAnahtari",
      "favoriDepoAnahtari",
      "odemeOturumuAnahtari",
      "oncekiAnahtari",
      "anahtar",
      "anahtarYeri",
    ]);
    const bulgular: string[] = [];
    for (const dosya of kodDosyalari) {
      const icerik = readFileSync(dosya, "utf8");
      const yol = relative(kok, dosya);
      for (const anahtar of depoAnahtarlari(icerik)) {
        if (!bilinenAnahtarlar.has(anahtar)) bulgular.push(`${yol}: setItem(${anahtar}`);
      }
      if (cerezYazimi.test(icerik) && !cerezYazanDosyalar.includes(yol)) {
        bulgular.push(`${yol}: çerez yazıyor`);
      }
    }
    expect(bulgular).toEqual([]);
  });

  it("bozuk örnekler yakalanır", () => {
    expect(depoAnahtarlari('window.localStorage.setItem("yeni-anahtar", "1")')).toEqual([
      '"yeni-anahtar"',
    ]);
    expect(cerezYazimi.test("document.cookie = `izleme=1`")).toBe(true);
    expect(cerezYazimi.test('yanit.cookies.set("izleme", "1")')).toBe(true);
  });
});
