// Kart 0445: yedeklerden sunucu kurmanın tarifi.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import type { YayinKaydi } from "../../sahip-paneli/sunucu-kayitlari.ts";
import { girdiyiOku } from "../felaket-kur.mts";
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
  planHatalari,
  planSatirlari,
  siradakiAdim,
  sitePlani,
  siteyiBitir,
  yedegiSec,
  yeniDurum,
} from "../felaket-kurulumu.mts";
import {
  kayitDosyasi,
  kayitDosyasiniSec,
  provaKayitDosyasi,
  provaSunucusuTanimi,
  sunucuTanimi,
} from "../sunucu.mts";
import {
  ayariOku,
  bosaYerlestirmeBetigi,
  kurmaBetigi,
  yanaAcmaBetigi,
  yedekVeritabaniAdi,
} from "../yedek.mts";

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

  it("eski sürümün yayınında site klasörü kendi kaydından, olağan yayında çekirdeğin kaydından", () => {
    const eski = { ...kayit(4, {}), kayit: "cekirdek", siteKaydi: "site" };
    const plan = (k: YayinKaydi[]) =>
      sitePlani({ ortam: "deneme", kodAdi: "x", dosyalar: [], ozetler: [], kayitlar: k }).cekirdek;
    expect(plan([kayit(1, {}), eski])).toMatchObject({ kayit: "cekirdek", siteKaydi: "site" });
    expect(plan([kayit(1, {})])).toMatchObject({ kayit: "k1", siteKaydi: "k1" });
  });
});

describe("sitelerin planı", () => {
  const d = (ad: string, boyut = 10) => ({ ad, boyut });

  it("en yeni özetli yedek seçilir; özetli yoksa en yenisi özetsiz", () => {
    const dosyalar = [
      d("20261205T000001Z-gece.dump.age"),
      d("20261206T000001Z-gece.dump.age"),
      d("20261207T000001Z-gece.dump.age"),
      d("20261207T120000Z-onceki.dump.age"),
    ];
    expect(yedegiSec(dosyalar, ["20261206T000001Z-gece.dump.age"])).toEqual({
      ad: "20261206T000001Z-gece.dump.age",
      ozetli: true,
    });
    expect(yedegiSec(dosyalar, [])).toEqual({
      ad: "20261207T120000Z-onceki.dump.age",
      ozetli: false,
    });
  });

  it.each([
    ["boş dosya", [d("20261207T000001Z-gece.dump.age", 0)]],
    ["başka biçimde ad", [d("gece.dump.age"), d("20261207T000001Z.tar.age"), d("not.txt")]],
    ["hiç dosya", []],
  ])("%s yedek sayılmaz", (_ad, dosyalar) => {
    expect(
      yedegiSec(
        dosyalar,
        dosyalar.map((x) => x.ad),
      ),
    ).toBeUndefined();
  });

  it("planın eksikleri: yedeksiz site ve yayın kaydı olmayan site", () => {
    const yedekli = { ad: "20261207T000001Z-gece.dump.age", ozetli: true };
    const cekirdek = { no: 3, kayit: "abc", siteKaydi: "abc", surum: "0.1.0" };
    expect(
      planHatalari([
        { ortam: "deneme", kodAdi: "a", yedek: yedekli, cekirdek },
        { ortam: "deneme", kodAdi: "b", yedek: undefined, cekirdek },
        { ortam: "deneme", kodAdi: "c", yedek: yedekli, cekirdek: undefined },
      ]),
    ).toEqual([
      "deneme/b: ikinci kopyada yedeği yok",
      "deneme/c: gizli kopyada yayın kaydı yok, çekirdeği yayınlanamaz",
    ]);
  });

  it("provanın planı geçici adresleri, gerçeğinki onaylı adımları yazar", () => {
    const plan = {
      ortam: "deneme",
      kodAdi: "ornek-magaza",
      yedek: { ad: "20261207T000001Z-gece.dump.age", ozetli: false },
      cekirdek: { no: 25, kayit: "c3e38c71aaaa", siteKaydi: "c3e38c71aaaa", surum: "0.96.0" },
    };
    const sahip = { ...plan, kodAdi: "altyapi--sahip" };
    const prova = planSatirlari("prova", felaketSunucusuTanimi("prova"), "deneme/x", [
      plan,
      sahip,
    ]).join("\n");
    expect(prova).toContain("https://ornek-magaza.felaket.eticaretmagazasi.com");
    expect(prova).toContain("https://sahip.felaket.eticaretmagazasi.com");
    expect(prova).toContain("(özetsiz)");
    expect(prova).toContain("0.96.0 (c3e38c71, yayın 25)");
    expect(prova).not.toContain("onaylı");
    const gercek = planSatirlari("gercek", felaketSunucusuTanimi("gercek"), "deneme/x", [
      plan,
    ]).join("\n");
    expect(gercek).not.toContain("felaket.eticaretmagazasi.com");
    expect(gercek).toContain("(onaylı)");
  });
});

describe("komutun seçenekleri", () => {
  it.each([
    [
      ["--prova"],
      { kip: "prova", anaDustu: false, onayli: false, adimOnaylari: [], sonAdim: undefined },
    ],
    [
      ["--prova", "--onayli", "--son-adim=sunucu"],
      { kip: "prova", anaDustu: false, onayli: true, adimOnaylari: [], sonAdim: "sunucu" },
    ],
    [
      ["--gercek", "--ana-dustu", "--onayli", "--adim-onayi=adresler"],
      {
        kip: "gercek",
        anaDustu: true,
        onayli: true,
        adimOnaylari: ["adresler"],
        sonAdim: undefined,
      },
    ],
  ])("%j", (argumanlar, beklenen) => {
    expect(girdiyiOku(argumanlar)).toEqual(beklenen);
  });

  it.each([
    [[], "Kip seçin"],
    [["--prova", "--gercek"], "Kip seçin"],
    [["--prova", "--ana-dustu"], "yalnız --gercek"],
    [["--prova", "--kuru"], "Bilinmeyen seçenek"],
    [["--prova", "--son-adim=yok"], "Bilinmeyen adım"],
  ])("%j reddedilir", (argumanlar, hata) => {
    expect(() => girdiyiOku(argumanlar)).toThrow(hata);
  });
});

describe("yedeklerden kurulan sunucunun yedek parçaları", () => {
  it("prova sunucusunda gece işinin zamanlayıcısı kurulmaz", () => {
    const ayar = ayariOku();
    const hesap = "0".repeat(32);
    expect(kurmaBetigi(ayar, "deneme", "[ikinci]\n", hesap)).toContain(
      "enable --now altyapi-yedek.timer",
    );
    const prova = kurmaBetigi(ayar, "deneme", "[ikinci]\n", hesap, { zamanlayici: false });
    expect(prova).not.toContain("altyapi-yedek.timer");
    expect(prova).not.toContain("/etc/systemd/system/");
  });

  it("sahip panelinin yedeği kendi veritabanına ve kullanıcısına açılır", () => {
    expect(yedekVeritabaniAdi("altyapi--sahip")).toBe("sahip_paneli");
    expect(yedekVeritabaniAdi("ornek-magaza")).toBe("site_ornek_magaza");
    const betik = yanaAcmaBetigi(
      "deneme",
      "altyapi--sahip",
      "20261207T000001Z-gece.dump.age",
      `AGE-SECRET-KEY-1${"A".repeat(58)}`,
    );
    expect(betik).toContain('"sahip_paneli__geri"');
    expect(betik).not.toContain("site_altyapi__sahip");
  });

  it("yerleştirme yalnız canlı veritabanı boşken siler; denetimler silmeden önce", () => {
    const betik = bosaYerlestirmeBetigi("deneme", "ornek-magaza");
    const sil = betik.indexOf("DROP DATABASE");
    expect(betik.indexOf('if [ "$var" != 2 ]')).toBeLessThan(sil);
    expect(betik.indexOf('if [ "$tablo" != 0 ]')).toBeLessThan(sil);
    expect(betik).toContain(
      'ALTER DATABASE "site_ornek_magaza__geri" RENAME TO "site_ornek_magaza"',
    );
  });
});

// Kip süreç açılırken ortam değişkeniyle seçilir: ölçüm ayrı süreçte.
describe("felaket provasının adres kipi", () => {
  const olc = (ortam: Record<string, string>) => {
    const betik = `
      const k = await import(${JSON.stringify(join(import.meta.dirname, "..", "on-kapi.mts"))});
      const y = await import(${JSON.stringify(join(import.meta.dirname, "..", "yayin.mts"))});
      const s = await import(${JSON.stringify(join(import.meta.dirname, "..", "sunucu.mts"))});
      const kutu = y.yayinKutusuTanimi("deneme", "ornek-magaza", 1, 3);
      const ortami = kutu.services ? Object.values(kutu.services)[0].environment : kutu.environment;
      // Ön kapı kurulmaz: yalnız saf engel sorulur (test hiçbir sunucuya bağlanmaz).
      const onKapi = k.felaketOnKapiEngeli(s.anaSunucuKayitlari()[0].ipv4) ?? null;
      console.log(JSON.stringify({
        deneme: k.denemeAdresi("ornek-magaza"),
        sahip: k.sahipAdresi,
        kimlik: k.kimlikAdresiHatasi({ kodAdi: "ornek-magaza", adresler: { deneme: "https://ornek-magaza.deneme.eticaretmagazasi.com" } }) ?? null,
        asil: k.bakimBilgisiCoz("toprak-atolye", JSON.stringify({ adresler: { canli: "https://seramik.eticaretmagazasi.com" } }), "{}").asil ?? null,
        siteAdresi: ortami?.SITE_ADRESI ?? null,
        onKapi,
        kayit: s.varsayilanKayitDosyasi().split('/').at(-1),
      }));`;
    const sonuc = spawnSync(process.execPath, ["--input-type=module", "-e", betik], {
      encoding: "utf8",
      env: { ...process.env, ...ortam },
      timeout: 60_000,
    });
    if (sonuc.status !== 0) throw new Error(sonuc.stderr);
    return JSON.parse(sonuc.stdout.trim().split("\n").at(-1) ?? "{}");
  };

  it("provada adresler felaket alanında, asıl adres yok, kutu felaket adresini bilir, ana sunucuya ön kapı kurulmaz", () => {
    const prova = olc({ ALTYAPI_FELAKET_PROVASI: "1" });
    expect(prova.deneme).toBe("ornek-magaza.felaket.eticaretmagazasi.com");
    expect(prova.sahip).toBe("sahip.felaket.eticaretmagazasi.com");
    // Kimlikler deneme alanını taşımaya devam eder.
    expect(prova.kimlik).toBeNull();
    expect(prova.asil).toBeNull();
    expect(prova.siteAdresi).toBe("https://ornek-magaza.felaket.eticaretmagazasi.com");
    expect(prova.onKapi).toContain("Felaket provası ana sunucunun ön kapısını kuramaz");
    // Var olan komutlar kayıttaki ilk sunucuyu hedef alır: provada o felaket sunucusudur.
    expect(prova.kayit).toBe("felaket-sunucusu.json");
  });

  it("olağan kipte hiçbiri değişmez", () => {
    const olagan = olc({ ALTYAPI_FELAKET_PROVASI: "" });
    expect(olagan.deneme).toBe("ornek-magaza.deneme.eticaretmagazasi.com");
    expect(olagan.sahip).toBe("sahip.eticaretmagazasi.com");
    expect(olagan.kimlik).toBeNull();
    expect(olagan.asil).toMatchObject({ ad: "seramik.eticaretmagazasi.com" });
    expect(olagan.siteAdresi).toBeNull();
    expect(olagan.onKapi).toBeNull();
    expect(olagan.kayit).toBe("sunucular.json");
  });
});
