// Siteler ekranının satır kuralları, süzgeçleri ve sunucu özeti (kart 0401, karar 0236): sorunlu tanımı, sürümler,
// teslim durumu, açılış kontrolü, bekçiler; arama, süzgeç, sıralama ve sayfa. Saf işlevler, veritabanısız.
import { describe, expect, it } from "vitest";
import { dildeAdKarsilastir } from "../../../cekirdek/metinler/bicimleyici";
import { listeDurumunuOku } from "../../../cekirdek/yonetim-paneli/liste/tanim";
import type { SiteVerisi } from "../../yoklama/veri";
import { siteListesiAyari, siteListesiTanimi } from "../liste-tanimi";
import { siteListesi } from "../liste-verisi";
import { type BekciRaporu, siteSatiri, surumKarsilastir } from "../satir";
import { sunucuOzeti } from "../veri";

const cevap = (ek: Record<string, unknown> = {}) =>
  ({
    bicim: 1,
    an: "2026-12-03T10:00:00.000Z",
    cekirdek: { surum: "0.90.0", iz: null },
    eklentiler: [],
    satis: { satista: false, siparisAliyor: true },
    isler: { hatali: { toplam: 0, turler: {} }, bekleyen: { toplam: 0, enEskiSaniye: null } },
    siparisler: {
      paraBirimi: "TRY",
      bugun: { ciro: 0, siparis: 0 },
      yediGun: { ciro: 0, siparis: 0 },
      odemeBekleyen: 0,
      bakilacak: 0,
      iade: 0,
    },
    acilis: null,
    ...ek,
  }) as NonNullable<NonNullable<SiteVerisi["yoklama"]>["cevap"]>;

const site = (kodAdi: string, ek: Partial<SiteVerisi> = {}): SiteVerisi => ({
  anahtar: `deneme/${kodAdi}`,
  ortam: "deneme",
  kodAdi,
  kimlik: {
    gorunenAd: `Ad ${kodAdi}`,
    tur: "gercek",
    cekirdekSurumu: "0.90.0",
    adresler: { deneme: null, canli: null },
    teslimDurumu: null,
    teslimTarihi: null,
  },
  yayin: { etkin: 3, etkinSurum: "0.90.0", son: null, geriDonuldu: false },
  yedek: { sonGece: null, sonIkinci: null, sonProva: null, sorunlar: [] },
  acilis: null,
  yoklama: {
    sonuc: "tamam",
    ayrinti: null,
    denemeZamani: "2026-12-03T10:00:00.000Z",
    sureMs: 10,
    cevap: cevap(),
    cevapZamani: "2026-12-03T10:00:00.000Z",
  },
  okunamayan: [],
  ...ek,
});

const g = { sonSurum: "0.90.0", an: (iso: string) => `an:${iso}` };
const satir = (s: SiteVerisi, raporlar: BekciRaporu[] = []) => siteSatiri(s, raporlar, g);
const rapor = (yer: string, sonuc: BekciRaporu["sonuc"], kontrol = "yedek"): BekciRaporu => ({
  kontrol,
  yer,
  sonuc,
  neden: sonuc === "sorun" ? "gece yedeği eski" : null,
  an: new Date("2026-12-03T10:00:00Z"),
});

describe("satır", () => {
  it("sorunsuz site: açık, yedek tamam, sürüm aynı ve güncel, bekçiler yeşil", () => {
    const s = satir(site("a"), [rapor("deneme/a", "tamam"), rapor("deneme/a", "tamam", "kuyruk")]);
    expect(s).toMatchObject({
      ad: "Ad a",
      canli: { durum: "tamam", cevapVeriyor: true, sonCevap: "an:2026-12-03T10:00:00.000Z" },
      yedek: { durum: "tamam", sorun: null },
      surum: { kimlikte: "0.90.0", calisan: "0.90.0", kaynak: "cevap", farkli: false },
      bekci: { gecen: 2, toplam: 2, sorun: null },
      hataliIs: 0,
      sorunlu: false,
    });
  });

  it("sorunlu: cevap yok, yedek sorunu, bekçinin kırmızısı ya da hatalı iş; her biri tek başına", () => {
    const cevapsiz = site("b", {
      yoklama: {
        ...(site("b").yoklama as NonNullable<SiteVerisi["yoklama"]>),
        sonuc: "ulasilamadi",
      },
    });
    expect(satir(cevapsiz)).toMatchObject({ sorunlu: true, canli: { cevapVeriyor: false } });
    for (const durum of ["reddedildi", "bakimda", "gecersiz-cevap"] as const) {
      const s = site("b", {
        yoklama: { ...(site("b").yoklama as NonNullable<SiteVerisi["yoklama"]>), sonuc: durum },
      });
      expect(satir(s).sorunlu).toBe(true);
    }
    const yedek = site("c", {
      yedek: {
        sonGece: null,
        sonIkinci: null,
        sonProva: null,
        sorunlar: ["gece yedeği kaydı yok"],
      },
    });
    expect(satir(yedek)).toMatchObject({
      sorunlu: true,
      yedek: { durum: "sorun", sorun: "gece yedeği kaydı yok" },
    });
    const bekci = satir(site("d"), [
      rapor("deneme/d", "tamam", "kuyruk"),
      rapor("deneme/d", "sorun"),
    ]);
    expect(bekci).toMatchObject({
      sorunlu: true,
      bekci: { gecen: 1, toplam: 2, sorun: { kontrol: "yedek", neden: "gece yedeği eski" } },
    });
    // Başka sitenin kırmızısı bu siteyi sorunlu yapmaz.
    expect(satir(site("d"), [rapor("deneme/x", "sorun")]).sorunlu).toBe(false);
    const hatali = site("e", {
      yoklama: {
        ...(site("e").yoklama as NonNullable<SiteVerisi["yoklama"]>),
        cevap: cevap({
          isler: {
            hatali: { toplam: 4, turler: { x: 4 } },
            bekleyen: { toplam: 0, enEskiSaniye: null },
          },
        }),
      },
    });
    expect(satir(hatali)).toMatchObject({ sorunlu: true, hataliIs: 4 });
  });

  it("yalnız güncelleme beklemek sorun değildir; ölçülemeyen bekçi kontrolü de değildir", () => {
    const eski = site("f", {
      kimlik: {
        ...(site("f").kimlik as NonNullable<SiteVerisi["kimlik"]>),
        cekirdekSurumu: "0.85.0",
      },
      yayin: { etkin: 3, etkinSurum: "0.85.0", son: null, geriDonuldu: false },
      yoklama: {
        ...(site("f").yoklama as NonNullable<SiteVerisi["yoklama"]>),
        sonuc: "durum-ucu-yok",
        cevap: null,
        cevapZamani: null,
      },
    });
    expect(satir(eski, [rapor("deneme/f", "olculemedi")])).toMatchObject({
      sorunlu: false,
      surum: { kimlikte: "0.85.0", calisan: "0.85.0", kaynak: "yayin", guncellemeBekliyor: true },
      hataliIs: null,
      canli: { durum: "durum-ucu-yok", cevapVeriyor: true },
    });
  });

  it("bekleyen güncellemenin güvenlik sürümleri sürümlerin okunur bilgisinden (kart 0402)", () => {
    const surumlu = (kimlikte: string, sonSurum: string) =>
      siteSatiri(
        site("s", {
          kimlik: {
            ...(site("s").kimlik as NonNullable<SiteVerisi["kimlik"]>),
            cekirdekSurumu: kimlikte,
          },
        }),
        [],
        { ...g, sonSurum },
      ).surum.guvenlik;
    expect(surumlu("0.76.0", "0.91.1")).toEqual(["0.78.0"]);
    expect(surumlu("0.85.0", "0.91.1")).toEqual([]);
    expect(surumlu("0.5.0", "0.9.0")).toEqual(["0.5.1", "0.8.1"]);
    expect(surumlu("0.78.0", "0.91.1")).toEqual([]);
    expect(surumlu("0.8.0", "0.8.1")).toEqual(["0.8.1"]);
  });

  it("çalışan sürüm kimliktekinden farklıysa işaretli (cevaptan ya da yayın kaydından)", () => {
    const geriDonmus = site("g", {
      kimlik: {
        ...(site("g").kimlik as NonNullable<SiteVerisi["kimlik"]>),
        cekirdekSurumu: "0.90.0",
      },
      yoklama: {
        ...(site("g").yoklama as NonNullable<SiteVerisi["yoklama"]>),
        cevap: cevap({ cekirdek: { surum: "0.89.0", iz: null } }),
      },
    });
    expect(satir(geriDonmus).surum).toMatchObject({ calisan: "0.89.0", farkli: true });
    const cevapsiz = site("g", {
      yayin: { etkin: 2, etkinSurum: "0.89.0", son: null, geriDonuldu: true },
      yoklama: null,
    });
    expect(satir(cevapsiz).surum).toMatchObject({
      calisan: "0.89.0",
      kaynak: "yayin",
      farkli: true,
    });
    expect(satir(cevapsiz).canli).toMatchObject({ durum: "sorulmadi", cevapVeriyor: true });
  });

  it("teslim durumu ve açılış kontrolü", () => {
    const demo = site("h", {
      kimlik: { ...(site("h").kimlik as NonNullable<SiteVerisi["kimlik"]>), tur: "demo" },
      acilis: { zaman: "2026-12-01T10:00:00Z", maddeler: [] },
    });
    expect(satir(demo)).toMatchObject({ teslim: "demo", acilis: { durum: "uygulanmaz" } });
    expect(satir(site("h")).teslim).toBe("teslim-bekliyor");
    expect(satir(site("h")).acilis).toMatchObject({ durum: "calistirilmadi", an: null });
    const teslim = site("h", {
      kimlik: {
        ...(site("h").kimlik as NonNullable<SiteVerisi["kimlik"]>),
        teslimTarihi: "2026-12-01",
      },
      acilis: {
        zaman: "2026-12-01T10:00:00Z",
        maddeler: [
          { kod: "a", ad: "A", gecti: true, uygulanmaz: false, neden: "" },
          { kod: "b", ad: "B", gecti: false, uygulanmaz: false, neden: "eksik" },
          { kod: "c", ad: "C", gecti: true, uygulanmaz: true, neden: "" },
        ],
      },
    });
    expect(satir(teslim)).toMatchObject({
      teslim: "teslim-edildi",
      acilis: { durum: "kirmizi", kirmizi: 1, toplam: 2, an: "an:2026-12-01T10:00:00Z" },
    });
    const satista = site("h", {
      yoklama: {
        ...(site("h").yoklama as NonNullable<SiteVerisi["yoklama"]>),
        cevap: cevap({ satis: { satista: true, siparisAliyor: true } }),
      },
    });
    expect(satir(satista).teslim).toBe("satista");
    expect(satir(site("h", { kimlik: null })).teslim).toBeNull();
  });

  it("sürüm karşılaştırması sayıyla: 0.10.0, 0.9.0'dan yenidir", () => {
    expect(surumKarsilastir("0.9.0", "0.10.0")).toBeLessThan(0);
    expect(surumKarsilastir("1.0.0", "0.99.9")).toBeGreaterThan(0);
    expect(surumKarsilastir("0.90.0", "0.90.0")).toBe(0);
  });
});

describe("liste", () => {
  const karsilastir = dildeAdKarsilastir("tr");
  const durum = (sorgu: Record<string, string> = {}) => listeDurumunuOku(siteListesiTanimi, sorgu);
  const satirlar = [
    satir(site("zeytin")),
    satir(
      site("cicek", {
        kimlik: {
          ...(site("x").kimlik as NonNullable<SiteVerisi["kimlik"]>),
          gorunenAd: "Çiçekçi Ayşe",
        },
      }),
    ),
    satir(
      site("bal", { yedek: { sonGece: null, sonIkinci: null, sonProva: null, sorunlar: ["x"] } }),
    ),
    satir(
      site("demo", {
        kimlik: {
          ...(site("x").kimlik as NonNullable<SiteVerisi["kimlik"]>),
          gorunenAd: "Demo",
          tur: "demo",
          cekirdekSurumu: "0.80.0",
        },
      }),
    ),
  ];
  const adlar = (veri: ReturnType<typeof siteListesi>) => veri.satirlar.map((s) => s.kodAdi);

  it("sorunlular önce, sonra dilin harf sırasıyla ad; ada göre sıralamada sorun sayılmaz", () => {
    // Görünen adlar: "Ad bal" (sorunlu), "Ad zeytin", "Çiçekçi Ayşe", "Demo"; Ç, C'den sonra ve D'den önce.
    expect(adlar(siteListesi(satirlar, durum(), karsilastir))).toEqual([
      "bal",
      "zeytin",
      "cicek",
      "demo",
    ]);
    // Adı en sonda gelen sorunlu site: sorunlular önce sıralamasında başta, ada göre sıralamada sonda.
    const zumrut = satir(
      site("zz", {
        kimlik: {
          ...(site("zz").kimlik as NonNullable<SiteVerisi["kimlik"]>),
          gorunenAd: "Zümrüt",
        },
        yedek: { sonGece: null, sonIkinci: null, sonProva: null, sorunlar: ["x"] },
      }),
    );
    const iki = [satir(site("a")), zumrut];
    expect(adlar(siteListesi(iki, durum(), karsilastir))).toEqual(["zz", "a"]);
    expect(adlar(siteListesi(iki, durum({ sirala: "ad" }), karsilastir))).toEqual(["a", "zz"]);
  });

  it("süzgeçler: durum, tür, sürüm; grup içinde veya, gruplar arası ve", () => {
    expect(adlar(siteListesi(satirlar, durum({ durum: "sorunlu" }), karsilastir))).toEqual(["bal"]);
    expect(adlar(siteListesi(satirlar, durum({ durum: "sorunsuz" }), karsilastir))).not.toContain(
      "bal",
    );
    expect(adlar(siteListesi(satirlar, durum({ tur: "demo" }), karsilastir))).toEqual(["demo"]);
    expect(
      adlar(siteListesi(satirlar, durum({ surum: "guncelleme-bekliyor" }), karsilastir)),
    ).toEqual(["demo"]);
    expect(adlar(siteListesi(satirlar, durum({ surum: "guncel" }), karsilastir))).not.toContain(
      "demo",
    );
    expect(
      adlar(siteListesi(satirlar, durum({ tur: "demo,gercek", durum: "sorunlu" }), karsilastir)),
    ).toEqual(["bal"]);
  });

  it("arama adda ve kod adında, Türkçe harfsiz ve büyük harfle", () => {
    expect(adlar(siteListesi(satirlar, durum({ ara: "CICEKCI" }), karsilastir))).toEqual(["cicek"]);
    expect(adlar(siteListesi(satirlar, durum({ ara: "zeyt" }), karsilastir))).toEqual(["zeytin"]);
    expect(adlar(siteListesi(satirlar, durum({ ara: "çiçekçi ayşe" }), karsilastir))).toEqual([
      "cicek",
    ]);
    expect(siteListesi(satirlar, durum({ ara: "yok" }), karsilastir).toplam).toBe(0);
  });

  it("elli sitede 25'erli sayfa; sınır dışı sayfa son sayfaya çekilir", () => {
    const elli = Array.from({ length: 50 }, (_, i) =>
      satir(site(`s${String(i).padStart(2, "0")}`)),
    );
    const ilk = siteListesi(elli, durum(), karsilastir);
    expect(ilk).toMatchObject({
      toplam: 50,
      sayfa: 1,
      sayfaSayisi: 2,
      sayfaBoyu: siteListesiAyari.sayfaBoyu,
    });
    expect(ilk.satirlar).toHaveLength(25);
    const son = siteListesi(elli, durum({ sayfa: "9" }), karsilastir);
    expect(son.sayfa).toBe(2);
    expect(son.satirlar[0]?.kodAdi).toBe("s25");
  });
});

describe("sunucu özeti", () => {
  const simdi = new Date("2026-12-03T10:10:00Z");
  const olcum = (an: number) =>
    [`an ${an}`, "disk 41", "bellek 8000000 3000000", "yuk 0.5 0.6 0.88 4"].join("\n");

  it("disk, bellek ve işlemci yüzdesi; ölçüm 15 dakikadan eskiyse işaretli", () => {
    const taze = sunucuOzeti(olcum(simdi.getTime() / 1000 - 120), {
      simdi,
      bekciSon: null,
      yoklamaSon: null,
    });
    expect(taze).toMatchObject({ disk: 41, bellek: 63, islemci: 22, olcum: { eski: false } });
    expect(taze.bekciler).toBeNull();
    const eski = sunucuOzeti(olcum(simdi.getTime() / 1000 - 16 * 60), {
      simdi,
      bekciSon: simdi,
      yoklamaSon: simdi,
    });
    expect(eski.olcum?.eski).toBe(true);
    expect(eski.bekciler).not.toBeNull();
    expect(sunucuOzeti(null, { simdi, bekciSon: null, yoklamaSon: null })).toMatchObject({
      disk: null,
      bellek: null,
      islemci: null,
      olcum: null,
    });
  });
});
