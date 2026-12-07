// Eski sürümün yayını (kart 0436, karar 0252): deneme sitesinde sürümü kuran yayının seçilmesi, kurallar (sürüm,
// deneme sitesinin kendisi, yayınlanmamış sürüm, ana dalın geçmişi, parmak izi, site klasörünün aynılığı) ve site
// klasörünün karşılaştırılması (kimlikte yalnız sürüm farkı yok sayılır).
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { YayinKaydi } from "../../sahip-paneli/sunucu-kayitlari.ts";
import {
  denemedekiSurumYayini,
  type EskiSurumGirdisi,
  eskiSurumHatalari,
  siteKlasoruFarklari,
} from "../yayin-hazirligi.mts";

const kayit = (no: number, surum: string, ek: Partial<YayinKaydi> = {}): YayinKaydi => ({
  no,
  tur: "yayin",
  etkin: no,
  kayit: `kayit${no}`,
  surum,
  goruntu: "g",
  zaman: "2026-12-07T00:00:00Z",
  sonuc: "basarili",
  degisiklikToplami: 0,
  degisiklikNotlari: [],
  cekirdekIzi: `iz${surum}:abc`,
  ...ek,
});

describe("deneme sitesindeki yayın", () => {
  it("sürümü kuran son başarılı yayın; başarısız yayın ve geri dönüş sayılmaz", () => {
    const kayitlar = [
      kayit(1, "0.94.0"),
      kayit(2, "0.96.0"),
      kayit(3, "0.96.0", { kayit: "yeniden" }),
      kayit(4, "0.96.0", { sonuc: "basarisiz" }),
      kayit(5, "0.96.0", { tur: "geri-donus", etkin: 3 }),
      kayit(6, "0.97.0"),
    ];
    expect(denemedekiSurumYayini(kayitlar, "0.96.0")?.no).toBe(3);
    expect(denemedekiSurumYayini(kayitlar, "0.95.0")).toBeUndefined();
  });
});

describe("eski sürümün kuralları", () => {
  const girdi = (ek: Partial<EskiSurumGirdisi> = {}): EskiSurumGirdisi => ({
    surum: "0.96.0",
    cekirdek: "0.97.0",
    kodAdi: "toprak-atolye",
    denemeSitesi: "ornek-magaza",
    denemeYayini: kayit(3, "0.96.0"),
    kayitVar: true,
    ataMi: true,
    iz: "iz0.96.0:abc",
    farklar: [],
    ...ek,
  });

  it("deneme sitesinde kurulmuş, ana dalın geçmişinde, aynı parmak izli, aynı site klasörüyle geçer", () => {
    expect(eskiSurumHatalari(girdi())).toEqual([]);
    // İzden önceki kayıtlarda iz yoktur: hesaplanan iz yeter, çakışmayı yayın kilidi ayrıca denetler.
    const izsiz = kayit(3, "0.96.0");
    delete izsiz.cekirdekIzi;
    expect(eskiSurumHatalari(girdi({ denemeYayini: izsiz }))).toEqual([]);
  });

  it("çekirdekten eski olmayan sürüm, deneme sitesinin kendisi ve orada kurulmamış sürüm durur", () => {
    expect(eskiSurumHatalari(girdi({ surum: "0.97.0" }))).toEqual([
      "kimlikteki sürüm 0.97.0 bu çekirdekten (0.97.0) eski değil",
    ]);
    expect(eskiSurumHatalari(girdi({ kodAdi: "ornek-magaza" })).join()).toMatch(
      /deneme sitesi \(ornek-magaza\) eski sürüme yayınlanmaz/,
    );
    expect(eskiSurumHatalari(girdi({ denemeYayini: undefined }))).toEqual([
      "0.96.0 deneme sitesinde (ornek-magaza) başarıyla yayınlanmamış",
    ]);
  });

  it("ana dalın geçmişinde olmayan kayıt, hesaplanamayan ya da farklı parmak izi, farklı site klasörü durur", () => {
    expect(eskiSurumHatalari(girdi({ ataMi: false }))).toEqual([
      "çekirdeğin kaydı kayit3 ana dalın geçmişinde değil",
    ]);
    expect(eskiSurumHatalari(girdi({ iz: undefined }))).toEqual([
      "çekirdeğin kaydının (kayit3) parmak izi hesaplanamadı",
    ]);
    expect(eskiSurumHatalari(girdi({ iz: "iz0.96.0:baska" })).join()).toMatch(
      /parmak izi .* aynı değil/,
    );
    expect(eskiSurumHatalari(girdi({ iz: "v2:x" })).join()).toMatch(
      /başka biçimde .*karşılaştırılamaz/,
    );
    expect(eskiSurumHatalari(girdi({ kayitVar: false, ataMi: false }))).toEqual([
      "çekirdeğin kaydı kayit3 bu bilgisayarda yok (git fetch)",
    ]);
    expect(eskiSurumHatalari(girdi({ farklar: ["ayarlar.json"] })).join()).toMatch(
      /site klasörü kayit3 kaydındakinden farklı .*: ayarlar\.json/,
    );
  });
});

describe("site klasörünün karşılaştırılması", () => {
  const klasorler: string[] = [];
  afterEach(() => {
    for (const k of klasorler.splice(0)) rmSync(k, { recursive: true, force: true });
  });
  const kur = (dosyalar: Record<string, string>): string => {
    const kok = mkdtempSync(join(tmpdir(), "site-"));
    klasorler.push(kok);
    for (const [ad, icerik] of Object.entries(dosyalar)) {
      mkdirSync(join(kok, ad, ".."), { recursive: true });
      writeFileSync(join(kok, ad), icerik);
    }
    return kok;
  };
  const kimlik = (ek: Record<string, unknown> = {}) =>
    JSON.stringify({ kodAdi: "x", cekirdekSurumu: "0.85.0", teslimTarihi: "2026-12-01", ...ek });
  const eski = () =>
    kur({ "kimlik.json": kimlik(), "ayarlar.json": "{}", "marka/logo.png": "png" });

  it("kimlikte yalnız sürüm farklıysa fark yok", () => {
    const yeni = kur({
      "kimlik.json": kimlik({ cekirdekSurumu: "0.96.0" }),
      "ayarlar.json": "{}",
      "marka/logo.png": "png",
    });
    expect(siteKlasoruFarklari(yeni, eski())).toEqual([]);
  });

  it("kimliğin başka alanı, değişen, eklenen ve silinen dosya, okunamayan kimlik fark sayılır", () => {
    const yeni = kur({
      "kimlik.json": kimlik({ cekirdekSurumu: "0.96.0", teslimTarihi: "2026-12-02" }),
      "ayarlar.json": '{"a":1}',
      "testler/yeni.test.ts": "",
    });
    expect(siteKlasoruFarklari(yeni, eski())).toEqual([
      "ayarlar.json",
      "kimlik.json",
      "marka/logo.png",
      "testler/yeni.test.ts",
    ]);
    const bozuk = kur({ "kimlik.json": "{", "ayarlar.json": "{}", "marka/logo.png": "png" });
    expect(siteKlasoruFarklari(bozuk, eski())).toEqual(["kimlik.json"]);
  });
});
