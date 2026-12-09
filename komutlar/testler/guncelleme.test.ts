// Site güncellemenin kuralları (kart 0403, karar 0236): tarifin tutarlılığı ve planla aynılığı, önkoşullar (sürüm,
// büyük sürüm, çalışan sürüm, bekçiler, deneme sitesinin beklemesi), sıradaki adım ve onaylar, gözlemin bozulma
// kuralları, kayıt betiği.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import type { AradakiSurumler } from "../../cekirdek/surum-notlari/bilgi.ts";
import type { YayinKaydi } from "../../sahip-paneli/sunucu-kayitlari.ts";
import {
  adimYapildi,
  type BekciDurumu,
  baslangicDurumu,
  bekciDurumuSorgusu,
  type GuncellemeDurumu,
  gozlemNedenleri,
  gozlemUyarilari,
  guncellemeAdimlari,
  guncellemeSureleri,
  guncellemeTarifiHatalari,
  hedefSurumHatalari,
  kayitEklemeBetigi,
  type OnkosulGirdisi,
  olayOzu,
  onkosulHatalari,
  sayilmayanUyariSatirlari,
  siradakiGuncellemeAdimi,
  surumunDonemi,
} from "../guncelleme.mts";

const aradaki = (ek: Partial<AradakiSurumler> = {}): AradakiSurumler => ({
  surumler: ["0.93.0"],
  guvenlik: [],
  magazaSahibineGorunur: [],
  istekler: [],
  degisiklikler: [],
  yedektenDonus: false,
  magazaSahibineNotlari: [],
  notsuzGorunur: false,
  ...ek,
});
const temizBekci: BekciDurumu = {
  sonRapor: "2026-12-05T11:58:00Z",
  raporlar: [{ kontrol: "site-acik", sonuc: "tamam", neden: null }],
  uyarilar: [],
};
const yayin = (surum: string, zaman: string): YayinKaydi =>
  ({
    no: 5,
    tur: "yayin",
    etkin: 5,
    kayit: "abc",
    surum,
    goruntu: "x",
    zaman,
    sonuc: "basarili",
    degisiklikToplami: 0,
    degisiklikNotlari: [],
  }) as YayinKaydi;
const simdi = new Date("2026-12-05T12:00:00Z");
const girdi = (ek: Partial<OnkosulGirdisi> = {}): OnkosulGirdisi => ({
  kodAdi: "deneme-magaza",
  eski: "0.92.0",
  hedef: "0.93.0",
  aradaki: aradaki(),
  etkinSurum: "0.92.0",
  saglikSurumu: "0.92.0",
  saglikHatasi: undefined,
  bekci: temizBekci,
  deneme: {
    donem: {
      baslangic: "2026-12-04T12:00:00Z",
      ilkBaslangic: "2026-12-04T12:00:00Z",
      yayin: yayin("0.93.0", "2026-12-04T12:00:00Z"),
    },
    bekci: temizBekci,
  },
  simdi,
  ...ek,
});

describe("tarif", () => {
  it("tutarlı: tekil kodlar, her önceki kendisinden önce; bozuk örnekler", () => {
    expect(guncellemeTarifiHatalari()).toEqual([]);
    const [ilk, ikinci] = guncellemeAdimlari;
    if (!ilk || !ikinci) throw new Error("tarif boş");
    expect(guncellemeTarifiHatalari([ikinci, ilk])).toContain(
      "istekler: onkosullar kendisinden önce değil",
    );
    expect(guncellemeTarifiHatalari([ilk, ilk])).toContain("onkosullar iki kez");
  });

  it("planın tablosu tarifin her adımını sırayla yazar", () => {
    const plan = readFileSync(
      join(import.meta.dirname, "..", "..", "planlar", "komutlar.md"),
      "utf8",
    );
    const bolum = plan.slice(plan.indexOf("## 2. Bir siteyi güncellemek"), plan.indexOf("## 3."));
    let yer = 0;
    for (const adim of guncellemeAdimlari) {
      const bulunan = bolum.indexOf(`\`${adim.kod}\``, yer);
      expect(bulunan, adim.kod).toBeGreaterThan(-1);
      yer = bulunan;
    }
  });
});

describe("önkoşullar", () => {
  it("temiz site, deneme sitesinde 24 saat dolmuş: geçer", () => {
    expect(onkosulHatalari(girdi())).toEqual([]);
  });

  it("aynı ya da yeni sürüm, büyük sürüm değişimi", () => {
    expect(onkosulHatalari(girdi({ eski: "0.93.0" }))[0]).toMatch(/güncellenecek bir şey yok/);
    expect(onkosulHatalari(girdi({ hedef: "1.0.0" })).join()).toMatch(/büyük sürüm değişiyor/);
  });

  it("etkin yayın, çalışan sürüm ve sağlık kimliktekiyle aynı olmalı", () => {
    expect(onkosulHatalari(girdi({ etkinSurum: "0.91.0" })).join()).toMatch(/etkin yayını 0.91.0/);
    expect(onkosulHatalari(girdi({ saglikSurumu: "0.91.0" })).join()).toMatch(
      /çalışan sürüm 0.91.0/,
    );
    expect(onkosulHatalari(girdi({ saglikHatasi: "sağlık ucu 502" })).join()).toMatch(
      /cevap vermiyor: sağlık ucu 502/,
    );
  });

  it("bekçide sorunlu rapor ve açık uyarı durdurur, ölçülemeyen ve kapanmış uyarı durdurmaz", () => {
    const bekci: BekciDurumu = {
      sonRapor: "2026-12-05T11:58:00Z",
      raporlar: [
        { kontrol: "yedek", sonuc: "sorun", neden: "yedek 30 saatlik" },
        { kontrol: "eposta", sonuc: "olculemedi", neden: "zaman aşımı" },
      ],
      uyarilar: [
        {
          kontrol: "kuyruk",
          ilk_neden: "iş birikti",
          acilma: "2026-12-05T10:00:00Z",
          kapanma: null,
        },
        {
          kontrol: "disk",
          ilk_neden: "dolu",
          acilma: "2026-12-01T00:00:00Z",
          kapanma: "2026-12-01T01:00:00Z",
        },
      ],
    };
    expect(onkosulHatalari(girdi({ bekci }))).toEqual([
      "bekçi yedek: yedek 30 saatlik",
      "açık bekçi uyarısı kuyruk: iş birikti",
    ]);
  });

  it("deneme sitesi: hedef yayında olmalı, 24 saat (güvenlikte 1 saat) beklenir, o süre içinde uyarı açılmamış olmalı", () => {
    const deneme = (zaman: string, bekci = temizBekci, bitis?: string) => ({
      donem: {
        baslangic: zaman,
        ilkBaslangic: zaman,
        ...(bitis ? { bitis } : {}),
        yayin: yayin("0.93.0", zaman),
      },
      bekci,
    });
    expect(
      onkosulHatalari(girdi({ deneme: { donem: undefined, bekci: temizBekci } })).join(),
    ).toMatch(/0\.93\.0 deneme sitesinde \(ornek-magaza\) hiç yayında olmadı/);
    // Sınırda: tam 24 saat geçer, bir dakika eksik geçmez.
    expect(onkosulHatalari(girdi({ deneme: deneme("2026-12-04T12:00:00Z") }))).toEqual([]);
    expect(onkosulHatalari(girdi({ deneme: deneme("2026-12-04T12:01:00Z") })).join()).toMatch(
      /24 saat\): 1 dakika kaldı/,
    );
    const guvenlik = aradaki({ guvenlik: ["0.93.0"] });
    expect(
      onkosulHatalari(girdi({ aradaki: guvenlik, deneme: deneme("2026-12-05T11:00:00Z") })),
    ).toEqual([]);
    expect(
      onkosulHatalari(girdi({ aradaki: guvenlik, deneme: deneme("2026-12-05T11:30:00Z") })).join(),
    ).toMatch(/güvenlik sürümü, 1 saat\): 30 dakika/);
    const uyari = (acilma: string, kapanma: string | null): BekciDurumu => ({
      sonRapor: null,
      raporlar: [],
      uyarilar: [{ kontrol: "site-acik", ilk_neden: "502", acilma, kapanma }],
    });
    expect(
      onkosulHatalari(
        girdi({
          deneme: deneme(
            "2026-12-04T00:00:00Z",
            uyari("2026-12-04T06:00:00Z", "2026-12-04T06:10:00Z"),
          ),
        }),
      ).join(),
    ).toMatch(/deneme sitesinde bekçi uyarısı site-acik/);
    expect(
      onkosulHatalari(
        girdi({
          deneme: deneme(
            "2026-12-04T00:00:00Z",
            uyari("2026-12-03T06:00:00Z", "2026-12-03T06:10:00Z"),
          ),
        }),
      ),
    ).toEqual([]);
  });

  it("bilerek yapılan denemenin uyarısı (kart 0467): işaretli olayın kapanmış uyarısı sayılmaz ve nedeniyle yazılır; açık uyarı, işaretsiz olayın ve olaya bağlı olmayan uyarı sayılır", () => {
    const olay = "4f1c2b9e-0000-4000-8000-000000000001";
    const u = (kontrol: string, kapanma: string | null, deneme_olayi?: string | null) => ({
      kontrol,
      ilk_neden: `${kontrol} kırmızı`,
      acilma: "2026-12-04T06:00:00Z",
      kapanma,
      ...(deneme_olayi === undefined ? {} : { deneme_olayi }),
    });
    const g = (...uyarilar: BekciDurumu["uyarilar"]): OnkosulGirdisi =>
      girdi({
        deneme: {
          donem: {
            baslangic: "2026-12-04T00:00:00Z",
            ilkBaslangic: "2026-12-04T00:00:00Z",
            yayin: yayin("0.93.0", "2026-12-04T00:00:00Z"),
          },
          bekci: { sonRapor: null, raporlar: [], uyarilar },
        },
      });
    // İşaretli olayın kapanmış uyarısı: sayılmaz, çıktıda "sayılmadı" diye olayla yazılır.
    const isaretli = g(u("hata-artisi", "2026-12-04T07:00:00Z", olay));
    expect(onkosulHatalari(isaretli)).toEqual([]);
    expect(sayilmayanUyariSatirlari(isaretli)).toEqual([
      `sayılmadı: deneme sitesinde bekçi uyarısı hata-artisi: hata-artisi kırmızı (bilerek yapılan deneme, olay ${olay})`,
    ]);
    // İşaretli olayın açık uyarısı sayılır: site şu an sorunlu (güvenli yön).
    expect(onkosulHatalari(g(u("site-acik", null, olay))).join()).toMatch(
      /deneme sitesinde bekçi uyarısı site-acik/,
    );
    expect(sayilmayanUyariSatirlari(g(u("site-acik", null, olay)))).toEqual([]);
    // İşaretsiz olayın (sorgu null döner) ve eski sahip panelinin (alan yok) uyarısı sayılır.
    for (const uyari of [
      u("prova", "2026-12-04T07:00:00Z", null),
      u("prova", "2026-12-04T07:00:00Z"),
    ]) {
      expect(onkosulHatalari(g(uyari)).join()).toMatch(/deneme sitesinde bekçi uyarısı prova/);
      expect(sayilmayanUyariSatirlari(g(uyari))).toEqual([]);
    }
    // İşaret yalnız kendi uyarısını kapsar: aynı pencerede işaretsiz uyarı yine sayılır.
    const karisik = g(
      u("hata-artisi", "2026-12-04T07:00:00Z", olay),
      u("site-acik", "2026-12-04T08:00:00Z", null),
    );
    expect(onkosulHatalari(karisik)).toEqual([
      "deneme sitesinde bekçi uyarısı site-acik: site-acik kırmızı",
    ]);
    expect(sayilmayanUyariSatirlari(karisik)).toHaveLength(1);
    // Pencerenin dışındaki işaretli uyarı sayılmayanlarda da yazılmaz.
    const disarida = g({
      ...u("prova", "2026-12-03T07:00:00Z", olay),
      acilma: "2026-12-03T06:00:00Z",
    });
    expect(sayilmayanUyariSatirlari(disarida)).toEqual([]);
  });

  it("deneme sitesi sonraki sürüme geçmişse (kart 0436): hedefin dönemi bekleme süresini doldurmuş olmalı, dönemindeki uyarı sayılır, sonrakiler sayılmaz, açık uyarı her zaman sayılır", () => {
    const bitmis = (bekci: BekciDurumu, ek: { bitis?: string; ilkBaslangic?: string } = {}) => ({
      donem: {
        baslangic: "2026-12-03T06:00:00Z",
        ilkBaslangic: ek.ilkBaslangic ?? "2026-12-03T06:00:00Z",
        bitis: ek.bitis ?? "2026-12-04T06:00:00Z",
        yayin: yayin("0.93.0", "2026-12-03T06:00:00Z"),
      },
      bekci,
    });
    // Sınırda: tam 24 saat yayında kalmış dönem geçer, bir dakika eksik geçmez (bekleme sürmez, kalıcıdır).
    expect(onkosulHatalari(girdi({ deneme: bitmis(temizBekci) }))).toEqual([]);
    expect(
      onkosulHatalari(
        girdi({ deneme: bitmis(temizBekci, { bitis: "2026-12-04T05:59:00Z" }) }),
      ).join(),
    ).toMatch(/yalnız 1439 dakika yayında kaldı \(24 saat gerekir\)/);
    const uyari = (acilma: string, kapanma: string | null): BekciDurumu => ({
      sonRapor: null,
      raporlar: [],
      uyarilar: [{ kontrol: "prova", ilk_neden: "acilamadi", acilma, kapanma }],
    });
    const hatasi = (bekci: BekciDurumu, ek = {}) =>
      onkosulHatalari(girdi({ deneme: bitmis(bekci, ek) })).join();
    expect(hatasi(uyari("2026-12-04T05:00:00Z", "2026-12-04T09:00:00Z"))).toMatch(
      /deneme sitesinde bekçi uyarısı prova/,
    );
    // Bitişten sonraki 15 dakikada açılan uyarı dönemin son dakikalarındaki sorundur; sonrası sayılmaz.
    expect(hatasi(uyari("2026-12-04T06:14:00Z", "2026-12-04T07:00:00Z"))).toMatch(
      /bekçi uyarısı prova/,
    );
    expect(hatasi(uyari("2026-12-04T06:15:00Z", "2026-12-04T07:00:00Z"))).toBe("");
    expect(hatasi(uyari("2026-12-04T09:00:00Z", null))).toMatch(/bekçi uyarısı prova/);
    // Aynı sürümün önceki döneminde açılan uyarı da sayılır (aynı çekirdek, karar 0205).
    expect(
      hatasi(uyari("2026-12-03T05:00:00Z", "2026-12-03T05:30:00Z"), {
        ilkBaslangic: "2026-12-03T04:00:00Z",
      }),
    ).toMatch(/bekçi uyarısı prova/);
    expect(hatasi(uyari("2026-12-03T05:00:00Z", "2026-12-03T05:30:00Z"))).toBe("");
  });

  it("dönem bekçi uyarı kayıtlarının dışındaysa durur: bekçiler kurulmadan önce ya da saklama süresinden eski", () => {
    const donem = (ilk: string) => ({
      donem: {
        baslangic: ilk,
        ilkBaslangic: ilk,
        bitis: "2026-12-04T06:00:00Z",
        yayin: yayin("0.93.0", ilk),
      },
      bekci: temizBekci,
    });
    expect(onkosulHatalari(girdi({ deneme: donem("2026-12-03T00:00:00Z") }))).toEqual([]);
    expect(onkosulHatalari(girdi({ deneme: donem("2026-12-02T23:59:00Z") })).join()).toMatch(
      /bekçi uyarı kayıtları o anı kapsamıyor/,
    );
    // Saklama süresi 90 gün: tam sınırda geçer, bir dakika sonra kayıtlar o anı kapsamaz.
    expect(
      onkosulHatalari(
        girdi({ simdi: new Date("2027-03-03T00:00:00Z"), deneme: donem("2026-12-03T00:00:00Z") }),
      ).join(),
    ).not.toMatch(/kapsamıyor/);
    const ileri = new Date("2027-03-03T00:01:00Z");
    expect(
      onkosulHatalari(girdi({ simdi: ileri, deneme: donem("2026-12-03T00:00:00Z") })).join(),
    ).toMatch(/bekçi uyarı kayıtları o anı kapsamıyor/);
  });

  it("eski sürümün yayın kuralları önkoşulda söylenir", () => {
    expect(onkosulHatalari(girdi({ eskiSurum: ["site klasörü farklı"] }))).toEqual([
      "eski sürümün yayını: site klasörü farklı",
    ]);
  });

  it("deneme sitesinin kendisi güncellenirken deneme koşulu yok", () => {
    const { deneme: _, ...kendisi } = girdi();
    expect(onkosulHatalari(kendisi)).toEqual([]);
  });
});

describe("sürümün dönemi (kart 0436)", () => {
  const k = (
    no: number,
    surum: string,
    zaman: string,
    ek: Partial<YayinKaydi> = {},
  ): YayinKaydi => ({ ...yayin(surum, zaman), no, etkin: no, kayit: `k${no}`, ...ek });
  const g = (no: number, etkin: number, surum: string, zaman: string): YayinKaydi =>
    k(no, surum, zaman, { tur: "geri-donus", etkin });

  it("sürüyorsa bitişsiz, sonraki yayınla biter; aynı sürümün ikinci yayını dönemi kesmez, kaydı sonuncusudur", () => {
    const kayitlar = [
      k(1, "0.92.0", "2026-12-01T00:00:00Z"),
      k(2, "0.93.0", "2026-12-02T00:00:00Z"),
      k(3, "0.93.0", "2026-12-02T06:00:00Z"),
    ];
    expect(surumunDonemi(kayitlar, "0.93.0")).toMatchObject({
      baslangic: "2026-12-02T00:00:00Z",
      yayin: { no: 3, kayit: "k3" },
    });
    expect(surumunDonemi(kayitlar, "0.93.0")?.bitis).toBeUndefined();
    const sonra = [...kayitlar, k(4, "0.94.0", "2026-12-03T00:00:00Z")];
    expect(surumunDonemi(sonra, "0.93.0")).toMatchObject({
      baslangic: "2026-12-02T00:00:00Z",
      bitis: "2026-12-03T00:00:00Z",
    });
    expect(surumunDonemi(sonra, "0.92.0")?.bitis).toBe("2026-12-02T00:00:00Z");
    expect(surumunDonemi(sonra, "0.95.0")).toBeUndefined();
  });

  it("başarısız yayın sayılmaz; geri dönüş yeni dönem başlatır, son dönem seçilir", () => {
    const kayitlar = [
      k(1, "0.93.0", "2026-12-01T00:00:00Z"),
      k(2, "0.94.0", "2026-12-02T00:00:00Z", { sonuc: "basarisiz" }),
      k(3, "0.94.0", "2026-12-03T00:00:00Z"),
      g(4, 1, "0.93.0", "2026-12-03T01:00:00Z"),
    ];
    expect(surumunDonemi(kayitlar, "0.94.0")).toMatchObject({
      baslangic: "2026-12-03T00:00:00Z",
      bitis: "2026-12-03T01:00:00Z",
      ilkBaslangic: "2026-12-03T00:00:00Z",
      yayin: { no: 3 },
    });
    expect(surumunDonemi(kayitlar, "0.93.0")).toMatchObject({
      baslangic: "2026-12-03T01:00:00Z",
      ilkBaslangic: "2026-12-01T00:00:00Z",
      yayin: { no: 1 },
    });
    expect(surumunDonemi(kayitlar, "0.93.0")?.bitis).toBeUndefined();
  });
});

describe("hedef sürüm (kart 0436)", () => {
  const bilinenler = ["0.94.0", "0.95.0", "0.96.0", "0.97.0"];
  it("sitenin sürümünden yeni, çekirdekten yeni değil, notu var, biçimi doğru", () => {
    const g = { eski: "0.94.0", cekirdek: "0.97.0", bilinenler };
    expect(hedefSurumHatalari("0.96.0", g)).toEqual([]);
    expect(hedefSurumHatalari("0.97.0", g)).toEqual([]);
    expect(hedefSurumHatalari("0.98.0", { ...g, bilinenler: [...bilinenler, "0.98.0"] })).toEqual([
      "hedef 0.98.0 bu çekirdekten (0.97.0) yeni",
    ]);
    expect(hedefSurumHatalari("0.94.0", g)).toEqual([
      "hedef 0.94.0, sitenin sürümünden (0.94.0) yeni değil",
    ]);
    expect(hedefSurumHatalari("0.95.5", g)).toEqual(["0.95.5 sürümünün notu yok"]);
    expect(hedefSurumHatalari("0.96", g)).toEqual(["hedef sürüm biçimi geçersiz: 0.96"]);
  });
});

describe("sıradaki adım", () => {
  const durum = (ek: Partial<GuncellemeDurumu> = {}): GuncellemeDurumu => ({
    eski: "0.92.0",
    hedef: "0.93.0",
    yapilan: [],
    ...ek,
  });
  const kodu = (s: ReturnType<typeof siradakiGuncellemeAdimi>) =>
    "adim" in s ? `${s.tur}:${s.adim.kod}` : s.tur;

  it("istek yoksa istekler atlanır; kimlik onay ister, gönderilmişse istemez", () => {
    expect(kodu(siradakiGuncellemeAdimi(durum(), aradaki(), []))).toBe("calistir:onkosullar");
    const d = adimYapildi(durum(), "onkosullar");
    expect(kodu(siradakiGuncellemeAdimi(d, aradaki(), []))).toBe("onay-gerekli:kimlik");
    expect(kodu(siradakiGuncellemeAdimi(d, aradaki(), ["kimlik"]))).toBe("calistir:kimlik");
    expect(kodu(siradakiGuncellemeAdimi({ ...d, kayit: "abc" }, aradaki(), []))).toBe(
      "calistir:kimlik",
    );
  });

  it("istek varsa onayla geçilir; yedekten değişiklikte yayın onay ister", () => {
    const d = adimYapildi(durum(), "onkosullar");
    const istekli = aradaki({ istekler: [{ surum: "0.93.0", tur: "ayar", aciklama: "x" }] });
    expect(kodu(siradakiGuncellemeAdimi(d, istekli, []))).toBe("onay-gerekli:istekler");
    const yayindan = ["onkosullar", "kimlik", "hat", "yedek"].reduce(
      (a, k) => adimYapildi(a, k as "hat"),
      durum(),
    );
    expect(kodu(siradakiGuncellemeAdimi(yayindan, aradaki(), []))).toBe("calistir:yayin");
    expect(kodu(siradakiGuncellemeAdimi(yayindan, aradaki({ yedektenDonus: true }), []))).toBe(
      "onay-gerekli:yayin",
    );
  });

  it("bildirim yalnız görünür sürümde; tamam olmayan sonuçta durur", () => {
    const gozlemden = ["onkosullar", "kimlik", "hat", "yedek", "yayin", "gozlem"].reduce(
      (a, k) => adimYapildi(a, k as "hat"),
      durum(),
    );
    expect(kodu(siradakiGuncellemeAdimi(gozlemden, aradaki(), []))).toBe("calistir:kayit");
    expect(
      kodu(siradakiGuncellemeAdimi(gozlemden, aradaki({ magazaSahibineGorunur: ["0.93.0"] }), [])),
    ).toBe("calistir:bildirim");
    expect(kodu(siradakiGuncellemeAdimi(durum({ sonuc: "geri-donuldu" }), aradaki(), []))).toBe(
      "durdu",
    );
  });
});

describe("gözlem", () => {
  const yayinBasi = new Date("2026-12-05T02:00:00Z");
  const an = (dk: number) => yayinBasi.getTime() + dk * 60_000;
  const temiz = { yayinBasi, saglik: [undefined, undefined], bekci: temizBekci, olaylar: [] };

  it("temiz gözlem; tek sağlık hatası bozmaz, art arda iki hata bozar", () => {
    expect(gozlemNedenleri(temiz)).toEqual([]);
    expect(gozlemNedenleri({ ...temiz, saglik: ["502", undefined, "502"] })).toEqual([]);
    expect(gozlemNedenleri({ ...temiz, saglik: [undefined, "502", "yanıt yok"] })).toEqual([
      "sağlık art arda iki yoklamada düştü: yanıt yok",
    ]);
  });

  it("yayından sonra açılan bekçi uyarısı bozar, önceki bozmaz", () => {
    const uyari = (acilma: number) => ({
      sonRapor: null,
      raporlar: [],
      uyarilar: [
        {
          kontrol: "kuyruk",
          ilk_neden: "birikti",
          acilma: new Date(acilma).toISOString(),
          kapanma: null,
        },
      ],
    });
    expect(gozlemNedenleri({ ...temiz, bekci: uyari(an(-1)) })).toEqual([]);
    expect(gozlemNedenleri({ ...temiz, bekci: uyari(an(0)) })).toEqual([
      "bekçi uyarısı kuyruk: birikti",
    ]);
  });

  it("yayından önceki yedi günde görülen olay bilinir; görülmemiş ya da daha eski olay yeni hatadır", () => {
    const olay = (dk: number, imza: string) => ({ an: an(dk), imza, tarayici: false });
    const gun = 24 * 60;
    expect(
      gozlemNedenleri({
        ...temiz,
        olaylar: [olay(-gun, "dosya|temizlik|"), olay(10, "dosya|temizlik|")],
      }),
    ).toEqual([]);
    expect(
      gozlemNedenleri({
        ...temiz,
        olaylar: [olay(10, "uc|TypeError|x"), olay(20, "uc|TypeError|x")],
      }),
    ).toEqual(["yeni hata: uc|TypeError|x"]);
    expect(
      gozlemNedenleri({ ...temiz, olaylar: [olay(-8 * gun, "a|b|c"), olay(5, "a|b|c")] }),
    ).toEqual(["yeni hata: a|b|c"]);
    expect(guncellemeSureleri.olayGecmisiMs).toBe(7 * gun * 60_000);
  });

  it("olayın özü: saniye ya da ISO zaman, kaynak, tür ve iletinin başı", () => {
    expect(
      olayOzu({
        timestamp: 1_765_000_000.5,
        tags: { kaynak: "uc" },
        exception: { values: [{ type: "Error", value: "x".repeat(100) }] },
      }),
    ).toEqual({ an: 1_765_000_000_500, imza: `uc|Error|${"x".repeat(80)}`, tarayici: false });
    // Sayılar silinir: aynı hatanın her tekrarı aynı imza; tarayıcının olayı işaretlidir.
    const tekrar = (ileti: string) =>
      olayOzu({
        tags: { kaynak: "tarayici" },
        exception: { values: [{ type: "E", value: ileti }] },
      });
    expect(tekrar("Sipariş 1042 2300 ms").imza).toBe(tekrar("Sipariş 77 15 ms").imza);
    expect(tekrar("x").tarayici).toBe(true);
    expect(olayOzu({ timestamp: "2026-12-05T02:00:00Z" }).an).toBe(yayinBasi.getTime());
  });
});

describe("tarayıcının hatası ve başlangıç durumu", () => {
  const yayinBasi = new Date("2026-12-05T02:00:00Z");
  const sonra = yayinBasi.getTime() + 60_000;

  it("tarayıcıda yeni hata geri döndürmez, uyarı olarak söylenir; yayından önce görüleni söylenmez", () => {
    const g = {
      yayinBasi,
      saglik: [],
      bekci: temizBekci,
      olaylar: [
        { an: sonra, imza: "tarayici|ChunkLoadError|#", tarayici: true },
        { an: yayinBasi.getTime() - 60_000, imza: "tarayici|Eski|", tarayici: true },
        { an: sonra, imza: "tarayici|Eski|", tarayici: true },
      ],
    };
    expect(gozlemNedenleri(g)).toEqual([]);
    expect(gozlemUyarilari(g)).toEqual(["tarayıcıda yeni hata: tarayici|ChunkLoadError|#"]);
  });

  it("bekçi 15 dakikadan uzun süredir rapor yazmıyorsa önkoşul tutmaz", () => {
    const bekci = (sonRapor: string | null) => ({ ...temizBekci, sonRapor });
    expect(onkosulHatalari(girdi({ bekci: bekci("2026-12-05T11:45:00Z") }))).toEqual([]);
    expect(onkosulHatalari(girdi({ bekci: bekci("2026-12-05T11:44:59Z") })).join()).toMatch(
      /rapor yazmıyor/,
    );
    expect(onkosulHatalari(girdi({ bekci: bekci(null) })).join()).toMatch(/hiç anından/);
  });

  it("başlangıç: yarım sürer, başka hedefe sürülmez; geri dönülmüş ve yayını düşmüş güncellemeden sonra çalışan sürümden", () => {
    const d = (ek: Partial<GuncellemeDurumu>): GuncellemeDurumu => ({
      eski: "0.92.0",
      hedef: "0.93.0",
      yapilan: ["onkosullar"],
      ...ek,
    });
    expect(baslangicDurumu(undefined, "0.92.0", "0.93.0")).toEqual({
      eski: "0.92.0",
      hedef: "0.93.0",
      yapilan: [],
    });
    expect(baslangicDurumu(d({}), "0.93.0", "0.93.0")).toEqual(d({}));
    expect(baslangicDurumu(d({}), "0.93.0", "0.94.0")).toMatchObject({
      hata: expect.stringMatching(/yarım/),
    });
    expect(
      baslangicDurumu(d({ sonuc: "tamam", kayitYazildi: false }), "0.93.0", "0.93.0"),
    ).toMatchObject({
      sonuc: "tamam",
    });
    for (const sonuc of ["geri-donuldu", "yayin-basarisiz"] as const) {
      expect(baslangicDurumu(d({ sonuc, kayitYazildi: true }), "0.93.0", "0.94.0")).toMatchObject({
        eski: "0.92.0",
        hedef: "0.94.0",
      });
    }
    // İleri düzeltilecekte site yeni sürümde çalışır; biten güncellemenin hedefi kimliktedir.
    expect(
      baslangicDurumu(d({ sonuc: "ileri-duzeltilecek", kayitYazildi: true }), "0.93.0", "0.94.0"),
    ).toMatchObject({ eski: "0.93.0" });
    expect(
      baslangicDurumu(d({ sonuc: "tamam", kayitYazildi: true }), "0.93.0", "0.94.0"),
    ).toMatchObject({
      eski: "0.93.0",
    });
  });
});

describe("kayıt ve sorgu", () => {
  it("kayıt satırı base64 ile gider, açılınca aynı JSON; dosya 0644", () => {
    const kayit = {
      zaman: "2026-12-05T03:00:00Z",
      eski: "0.92.0",
      yeni: "0.93.0",
      sonuc: "tamam" as const,
      yayinNo: 22,
    };
    const betik = kayitEklemeBetigi("/srv/altyapi/okuma/guncelleme/deneme/x.jsonl", kayit);
    const parca = /echo (\S+) \| base64 -d/.exec(betik)?.[1] ?? "";
    expect(JSON.parse(Buffer.from(parca, "base64").toString("utf8"))).toEqual(kayit);
    expect(betik).toContain("chmod 0644 /srv/altyapi/okuma/guncelleme/deneme/x.jsonl");
  });

  it("bekçi sorgusu yalnız ortam/kod adı biçimindeki yeri alır", () => {
    expect(bekciDurumuSorgusu("deneme/ornek-magaza")).toContain("yer = 'deneme/ornek-magaza'");
    for (const yer of ["deneme/x'; drop table y; --", "deneme", "Deneme/x"]) {
      expect(() => bekciDurumuSorgusu(yer)).toThrow();
    }
  });
});
