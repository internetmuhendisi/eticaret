// Kart 0445: yedeklerden sunucu kurmanın tarifi.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { YayinKaydi } from "../../sahip-paneli/sunucu-kayitlari.ts";
import {
  adimiBitir,
  durumuOku,
  durumuYaz,
  etkinYayin,
  felaketAdimlari,
  felaketKayitDosyasi,
  felaketSunucusuTanimi,
  gercekKonum,
  gizliKopyadanKurulurMu,
  kipinAdimlari,
  siradakiAdim,
  siteyiBitir,
  yeniDurum,
} from "../felaket-kurulumu.mts";
import {
  kayitDosyasi,
  kayitDosyasiniSec,
  provaKayitDosyasi,
  provaSunucusuTanimi,
  sunucuTanimi,
} from "../sunucu.mts";

describe("hedef sunucu", () => {
  it("prova Nürnberg'de, kendi duvarıyla, silme korumasız; kaydı ana sunucununkinden ayrı", () => {
    const t = felaketSunucusuTanimi("prova");
    expect(t).toMatchObject({ konum: "nbg1", tip: sunucuTanimi.tip, silmeKorumasi: false });
    expect(t.ad).not.toBe(sunucuTanimi.ad);
    expect(t.ad).not.toBe(provaSunucusuTanimi.ad);
    expect(t.duvarAdi).not.toBe(sunucuTanimi.duvarAdi);
    expect(kayitDosyasiniSec(t)).toBe(felaketKayitDosyasi);
    expect(felaketKayitDosyasi).not.toBe(kayitDosyasi);
    expect(felaketKayitDosyasi).not.toBe(provaKayitDosyasi);
  });

  it("gerçek kurulum silme korumalı, kaydı felaket kaydında", () => {
    const t = felaketSunucusuTanimi("gercek", "nbg1");
    expect(t).toMatchObject({ konum: "nbg1", silmeKorumasi: true });
    expect(kayitDosyasiniSec(t)).toBe(felaketKayitDosyasi);
    expect(kayitDosyasiniSec(sunucuTanimi)).toBe(kayitDosyasi);
  });

  // Kullanıcı kararı (2026-12-08): ana veri merkezi ayaktaysa orada, değilse öteki Alman veri merkezinde.
  it("gerçek felakette yer duruma göre", () => {
    expect(gercekKonum(true)).toBe(sunucuTanimi.konum);
    expect(gercekKonum(false)).not.toBe(sunucuTanimi.konum);
    expect(["fsn1", "nbg1"]).toContain(gercekKonum(false));
  });
});

describe("gizli kopyanın süzgeci", () => {
  const prova = (yol: string) => gizliKopyadanKurulurMu("prova", yol, "deneme");
  const gercek = (yol: string) => gizliKopyadanKurulurMu("gercek", yol, "deneme");

  it("provada yalnız iç anahtarlar ve kayıtlar kurulur", () => {
    for (const yol of [
      "gizli/deneme/ornek-magaza/iki_asama_anahtari",
      "gizli/deneme/altyapi--sahip/iki_asama_anahtari",
      "gizli/deneme/altyapi--sahip/sahip_ana_anahtari",
      "yayin/deneme/ornek-magaza/kayit.jsonl",
      "sahip/kayit.jsonl",
      "okuma/guncelleme/deneme/ornek-magaza.jsonl",
    ]) {
      expect(prova(yol), yol).toBe(true);
      expect(gercek(yol), yol).toBe(true);
    }
  });

  // Dış etkiler: e-posta, ödeme ve Trendyol anahtarları provada sunucuya gitmez.
  it.each([
    "gizli/deneme/toprak-atolye/eposta_anahtari",
    "gizli/deneme/altyapi--sahip/eposta_anahtari",
    "gizli/deneme/ornek-magaza/kartla_odeme_anahtari",
    "gizli/deneme/ornek-magaza/kartla_odeme_gizli_anahtari",
    "gizli/deneme/ornek-magaza/trendyol_api_anahtari",
    "gizli/deneme/ornek-magaza/trendyol_api_gizli_anahtari",
    "gizli/deneme/ornek-magaza/trendyol_satici_numarasi",
    "gizli/deneme/altyapi--sahip/denetim_rapor_anahtari",
    "gizli/deneme/altyapi--sahip/eposta_olay_anahtari",
  ])("provada %s kurulmaz, gerçekte kurulur", (yol) => {
    expect(prova(yol)).toBe(false);
    expect(gercek(yol)).toBe(true);
  });

  it.each([
    ["etkin dosyası", "yayin/deneme/ornek-magaza/etkin"],
    ["sahip panelinin etkin dosyası", "sahip/etkin"],
    ["yeniden üretilen değer", "gizli/deneme/ornek-magaza/veritabani_adresi"],
    ["listede olmayan dosya", "gizli/deneme/ornek-magaza/bilinmeyen"],
    ["yol kaçışı", "gizli/deneme/../../etc/passwd"],
    ["mutlak yol", "/etc/shadow"],
    ["veri", "veritabani/deneme/veri/18"],
  ])("%s hiçbir kipte kurulmaz", (_ad, yol) => {
    expect(prova(yol)).toBe(false);
    expect(gercek(yol)).toBe(false);
  });
});

describe("adımlar", () => {
  it("gizli kopya sahip panelinden ve gizli bilgi üretiminden, adresler yayından önce", () => {
    const sira = felaketAdimlari.map((a) => a.kod);
    const once = (a: string, b: string) =>
      expect(sira.indexOf(a), `${a} < ${b}`).toBeLessThan(sira.indexOf(b));
    once("gizli-kopya", "veritabani");
    once("gizli-kopya", "sahip-paneli");
    once("adresler", "cekirdekler");
    once("adresler", "sahip-paneli");
    once("siteler", "cekirdekler");
    once("cekirdekler", "dogrulama");
    expect(new Set(sira).size).toBe(sira.length);
  });

  it("bağlama yalnız gerçek felakette, onaylı", () => {
    expect(kipinAdimlari("prova").map((a) => a.kod)).not.toContain("baglama");
    expect(kipinAdimlari("gercek").find((a) => a.kod === "baglama")?.onayli).toBe(true);
  });
});

describe("durum dosyası", () => {
  const klasor = mkdtempSync(join(tmpdir(), "felaket-"));
  afterAll(() => rmSync(klasor, { recursive: true, force: true }));

  it("yarıda kalan kurulum kaldığı adımdan sürer, süreler yazılı", () => {
    const dosya = join(klasor, "felaket-prova.json");
    expect(durumuOku("prova", dosya)).toBeNull();
    let durum = yeniDurum("prova", new Date(0));
    expect(siradakiAdim(durum)?.kod).toBe("sunucu");
    durum = adimiBitir(durum, "sunucu", 1000, 61_000);
    durum = siteyiBitir(durum, "siteler", "deneme/ornek-magaza", 0, 5000);
    durumuYaz(durum, dosya);
    const okunan = durumuOku("prova", dosya);
    expect(okunan?.adimlar["sunucu"]?.sureMs).toBe(60_000);
    expect(okunan?.siteler["siteler"]?.["deneme/ornek-magaza"]?.sureMs).toBe(5000);
    expect(okunan && siradakiAdim(okunan)?.kod).toBe("gizli-kopya");
    expect(() => durumuOku("gercek", dosya)).toThrow("başka kipin durumu");
  });

  it("bütün adımlar bitince sıradaki yok", () => {
    let durum = yeniDurum("prova", new Date(0));
    for (const a of kipinAdimlari("prova")) durum = adimiBitir(durum, a.kod, 0, 1);
    expect(siradakiAdim(durum)).toBeUndefined();
  });
});

describe("sitenin çekirdek kaydı", () => {
  const kayit = (no: number, ek: Partial<YayinKaydi>): YayinKaydi => ({
    no,
    tur: "yayin",
    etkin: no,
    kayit: `k${no}`,
    surum: `0.${no}.0`,
    goruntu: "g",
    zaman: "2026-12-01T00:00:00Z",
    sonuc: "basarili",
    degisiklikToplami: 0,
    degisiklikNotlari: [],
    ...ek,
  });

  it("trafiği alan son başarılı yayın; başarısız yayın ve geri dönülen yayın sayılmaz", () => {
    expect(etkinYayin([])).toBeUndefined();
    expect(etkinYayin([kayit(1, { sonuc: "basarisiz" })])).toBeUndefined();
    expect(etkinYayin([kayit(1, {}), kayit(2, {}), kayit(3, { sonuc: "basarisiz" })])?.kayit).toBe(
      "k2",
    );
    const donulmus = [
      kayit(1, {}),
      kayit(2, {}),
      { ...kayit(3, {}), tur: "geri-donus" as const, etkin: 1, kayit: "k1", surum: "0.1.0" },
    ];
    expect(etkinYayin(donulmus)?.kayit).toBe("k1");
  });
});
