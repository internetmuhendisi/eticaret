// Site güncelleme komutunun akışı sahte araçlarla (kart 0403, karar 0236): baştan sona sıra, onayın önünde durma,
// hat beklenirken durup kaldığı yerden sürme, güncelleme saati, yayın başarısızken gözleme geçmeme, gözlemde bozulunca
// yalnız bu sitenin dönmesi, "yedekten" değişiklikte dönülmemesi, yarıda kalan gözlemin sürmesi.
import { describe, expect, it } from "vitest";
import type { GuncellemeSitesi } from "../../cekirdek/ayar-semasi/guncelleme-saati.ts";
import type { AradakiSurumler } from "../../cekirdek/surum-notlari/bilgi.ts";
import type { YayinKaydi } from "../../sahip-paneli/sunucu-kayitlari.ts";
import type { BekciDurumu, GuncellemeDurumu, GuncellemeKaydi, OlayOzu } from "../guncelleme.mts";
import {
  type GuncellemeAraclari,
  guncelle,
  komutunBaslangici,
  komutunHedefi,
} from "../site-guncelle.mts";

const aradaki = (ek: Partial<AradakiSurumler> = {}): AradakiSurumler => ({
  surumler: ["0.93.0"],
  guvenlik: [],
  magazaSahibineGorunur: ["0.93.0"],
  istekler: [],
  degisiklikler: [],
  yedektenDonus: false,
  magazaSahibineNotlari: ["Yeni."],
  notsuzGorunur: false,
  ...ek,
});
const site = (satis: "acik" | "kapali" = "kapali"): GuncellemeSitesi => ({
  kimlik: { tur: "gercek" },
  ayarlar: {
    satisaAcilis: { durum: satis },
    saatDilimi: "Europe/Istanbul",
    guncellemeSaati: { baslangic: 2, bitis: 5 },
  },
});
const temiz: BekciDurumu = { sonRapor: null, raporlar: [], uyarilar: [] };
const kaydi = (surum: string, no: number, zaman = "2026-12-03T00:00:00Z"): YayinKaydi =>
  ({
    no,
    tur: "yayin",
    etkin: no,
    kayit: "k",
    surum,
    goruntu: "g",
    zaman,
    sonuc: "basarili",
    degisiklikToplami: 0,
    degisiklikNotlari: [],
  }) as YayinKaydi;

// Sahte dünya: saat, sitenin ve deneme sitesinin yayını, sağlık cevapları sırayla, bekçi, olaylar.
const dunya = (ek: { saglik?: (string | undefined)[]; baslangic?: string } = {}) => {
  let saat = new Date(ek.baslangic ?? "2026-12-05T12:00:00Z").getTime();
  const cagrilar: string[] = [];
  const kayitlar: GuncellemeKaydi[] = [];
  let surum = "0.92.0";
  const saglik = [...(ek.saglik ?? [])];
  const durumlar: GuncellemeDurumu[] = [];
  const yazilanlar: string[] = [];
  const s = {
    hat: { tur: "bitti", kayit: "abc123" } as ReturnType<GuncellemeAraclari["hat"]>,
    yayinHatasi: undefined as string | undefined,
    geriDonus: { basarili: true } as { basarili: boolean; neden?: string },
    bekci: temiz,
    olaylar: [] as OlayOzu[],
    etkinYayin: undefined as ((kod: string) => YayinKaydi | undefined) | undefined,
    kayitHatasi: false,
    eskiSurum: [] as string[],
  };
  const a: GuncellemeAraclari = {
    simdi: () => new Date(saat),
    bekle: async (ms) => {
      cagrilar.push(`bekle:${ms / 60_000}`);
      saat += ms;
    },
    yaz: (satir) => {
      yazilanlar.push(satir);
    },
    etkinYayin: (kod) =>
      s.etkinYayin?.(kod) ??
      (kod === "ornek-magaza" ? kaydi("0.93.0", 30, "2026-12-03T00:00:00Z") : kaydi(surum, 7)),
    eskiSurumOlc: (kod, v) => {
      cagrilar.push(`eski-surum:${kod}:${v}`);
      return s.eskiSurum;
    },
    // Deneme sitesinin kayıtları etkin yayından kurulur (dönemi o yayının anında başlar).
    yayinKayitlari: (kod) => {
      const etkin = a.etkinYayin(kod);
      return etkin === undefined ? [] : [etkin];
    },
    saglik: async () => {
      // Önkoşulda sağlık eski sürümü, sonra kuyruğun sıradaki cevabını söyler.
      const hata = surum === "0.92.0" ? undefined : saglik.shift();
      return hata === undefined ? { surum } : { hata };
    },
    // Bekçinin son raporu: verilmediyse bir dakika önce (taze).
    bekci: () => ({
      ...s.bekci,
      sonRapor: s.bekci.sonRapor ?? new Date(saat - 60_000).toISOString(),
    }),
    olaylar: (_kod, sinir) => s.olaylar.filter((o) => o.an >= sinir * 1000),
    kimligiGonder: () => {
      cagrilar.push("kimlik");
      return "abc123";
    },
    hat: () => {
      cagrilar.push("hat");
      return s.hat;
    },
    yedekAl: () => {
      cagrilar.push("yedek");
    },
    yayinla: (_kod, yedektenOnayli) => {
      cagrilar.push(`yayinla${yedektenOnayli ? ":yedekten" : ""}`);
      if (s.yayinHatasi) throw new Error(s.yayinHatasi);
      surum = "0.93.0";
    },
    geriDon: async (kod) => {
      cagrilar.push(`geri-don:${kod}`);
      if (s.geriDonus.basarili) surum = "0.92.0";
      return s.geriDonus;
    },
    bildirim: (_kod, eski) => {
      cagrilar.push(`bildirim:${eski}`);
      return "yazildi";
    },
    kayitEkle: (_kod, k) => {
      if (s.kayitHatasi) throw new Error("ssh koptu");
      cagrilar.push(`kayit:${k.sonuc}`);
      kayitlar.push(k);
    },
  };
  return {
    a,
    s,
    cagrilar,
    kayitlar,
    durumlar,
    yazilanlar,
    saatiIlerlet: (ms: number) => (saat += ms),
  };
};

const bas = (): GuncellemeDurumu => ({ eski: "0.92.0", hedef: "0.93.0", yapilan: [] });
const calistir = (
  d: ReturnType<typeof dunya>,
  durum: GuncellemeDurumu,
  g: {
    onaylar?: string[];
    aradaki?: AradakiSurumler;
    site?: GuncellemeSitesi;
    cekirdek?: string;
  } = {},
) =>
  guncelle(
    {
      kodAdi: "deneme-magaza",
      site: g.site ?? site(),
      hedef: "0.93.0",
      aradaki: g.aradaki ?? aradaki(),
      onaylar: g.onaylar ?? ["kimlik"],
      ...(g.cekirdek ? { cekirdek: g.cekirdek } : {}),
    },
    d.a,
    durum,
    (yeni) => d.durumlar.push(yeni),
  );
const son = (d: ReturnType<typeof dunya>) => d.durumlar.at(-1) ?? bas();

describe("site güncelleme akışı", () => {
  it("baştan sona: kimlik, hat, yedek, yayın, 30 dakika gözlem, bildirim, kayıt", async () => {
    const d = dunya();
    const sonuc = await calistir(d, bas());
    expect(sonuc).toEqual({ tur: "bitti", sonuc: "tamam" });
    expect(d.cagrilar).toEqual([
      "kimlik",
      "hat",
      "yedek",
      "yayinla",
      ...Array(6).fill("bekle:5"),
      "bildirim:0.92.0",
      "kayit:tamam",
    ]);
    expect(d.kayitlar[0]).toMatchObject({
      eski: "0.92.0",
      yeni: "0.93.0",
      sonuc: "tamam",
      yayinNo: 7,
    });
  });

  it("onaysız kimliğin önünde durur, hiçbir şey göndermez", async () => {
    const d = dunya();
    const sonuc = await calistir(d, bas(), { onaylar: [] });
    expect(sonuc).toMatchObject({ tur: "durdu" });
    expect(sonuc.tur === "durdu" && sonuc.neden).toContain("--onay=kimlik");
    expect(d.cagrilar).toEqual([]);
    expect(son(d).yapilan).toEqual(["onkosullar"]);
  });

  it("önkoşul tutmazsa durur, hiçbir şeye dokunmaz", async () => {
    const d = dunya();
    d.s.bekci = {
      sonRapor: null,
      raporlar: [{ kontrol: "yedek", sonuc: "sorun", neden: "eski" }],
      uyarilar: [],
    };
    const sonuc = await calistir(d, bas());
    expect(sonuc.tur === "durdu" && sonuc.neden).toContain("bekçi yedek: eski");
    expect(d.cagrilar).toEqual([]);
  });

  it("hat beklenirken durur; yeniden çalışınca kimliği yeniden göndermeden sürer", async () => {
    const d = dunya();
    d.s.hat = { tur: "bekle", neden: "hat sürüyor" };
    expect(await calistir(d, bas())).toMatchObject({ tur: "durdu" });
    expect(d.cagrilar).toEqual(["kimlik", "hat"]);
    d.s.hat = { tur: "bitti", kayit: "abc123" };
    const sonuc = await calistir(d, son(d), { onaylar: [] });
    expect(sonuc).toEqual({ tur: "bitti", sonuc: "tamam" });
    expect(d.cagrilar.filter((c) => c === "kimlik")).toHaveLength(1);
  });

  it("satıştaki mağaza güncelleme saatinin dışında yayından önce durur, saatinde sürer", async () => {
    const d = dunya({ baslangic: "2026-12-05T12:00:00Z" });
    expect(await calistir(d, bas(), { site: site("acik") })).toMatchObject({ tur: "durdu" });
    // Yedek de saatini bekler: yayından hemen önce alınır.
    expect(d.cagrilar).toEqual(["kimlik", "hat"]);
    // İstanbul 02.00 = 23.00 UTC.
    d.saatiIlerlet(11 * 3_600_000);
    expect(await calistir(d, son(d), { site: site("acik"), onaylar: [] })).toEqual({
      tur: "bitti",
      sonuc: "tamam",
    });
    expect(d.cagrilar.slice(2, 4)).toEqual(["yedek", "yayinla"]);
  });

  it("yayın başarısızsa gözleme geçmez, kayda yayin-basarisiz yazılır", async () => {
    const d = dunya();
    d.s.yayinHatasi = "Sağlık kontrolü geçmedi";
    expect(await calistir(d, bas())).toMatchObject({ tur: "bitti", sonuc: "yayin-basarisiz" });
    expect(d.cagrilar).toEqual(["kimlik", "hat", "yedek", "yayinla", "kayit:yayin-basarisiz"]);
  });

  it("gözlemde sağlık art arda düşünce yalnız bu site döner, bildirim gitmez, güncelleme durur", async () => {
    const d = dunya({ saglik: [undefined, "502", "502"] });
    const sonuc = await calistir(d, bas());
    expect(sonuc).toMatchObject({ tur: "bitti", sonuc: "geri-donuldu" });
    expect(d.cagrilar.slice(-2)).toEqual(["geri-don:deneme-magaza", "kayit:geri-donuldu"]);
    expect(d.cagrilar).not.toContain("bildirim:0.92.0");
    expect(d.kayitlar[0]?.neden).toMatch(/sağlık art arda/);
    // Durmuş güncelleme yeniden çalışınca sürmez.
    expect(await calistir(d, son(d))).toMatchObject({ tur: "bitti", sonuc: "geri-donuldu" });
    expect(d.cagrilar.filter((c) => c.startsWith("geri-don"))).toHaveLength(1);
  });

  it("geri dönüş olmazsa ileri düzeltilecek", async () => {
    const d = dunya({ saglik: ["502", "502"] });
    d.s.geriDonus = { basarili: false, neden: "0084 koşulu tuttu" };
    expect(await calistir(d, bas())).toMatchObject({ sonuc: "ileri-duzeltilecek" });
    expect(d.kayitlar[0]?.neden).toContain("geri dönülemedi: 0084 koşulu tuttu");
  });

  it("yedekten değişiklik: yayın onay ister, bozulunca geri dönülmez", async () => {
    const d = dunya({ saglik: ["502", "502"] });
    const y = aradaki({ yedektenDonus: true });
    expect(await calistir(d, bas(), { aradaki: y })).toMatchObject({ tur: "durdu" });
    expect(d.cagrilar).toEqual(["kimlik", "hat", "yedek"]);
    const sonuc = await calistir(d, son(d), { aradaki: y, onaylar: ["yayin"] });
    expect(sonuc).toMatchObject({ sonuc: "ileri-duzeltilecek" });
    expect(d.cagrilar).toContain("yayinla:yedekten");
    expect(d.cagrilar.some((c) => c.startsWith("geri-don"))).toBe(false);
  });

  it("yarıda kalan gözlem başladığı andan sürer", async () => {
    const d = dunya();
    const yarim: GuncellemeDurumu = {
      ...bas(),
      yapilan: ["onkosullar", "kimlik", "hat", "yedek", "yayin"],
      kayit: "abc123",
      yayinBasi: "2026-12-05T11:00:00Z",
      gozlemBasi: "2026-12-05T11:40:00Z",
      yayinNo: 7,
    };
    d.a.yayinla("x", false);
    d.cagrilar.length = 0;
    expect(await calistir(d, yarim, { onaylar: [] })).toEqual({ tur: "bitti", sonuc: "tamam" });
    // 11.40'ta başlayan gözlemin 12.00'de 10 dakikası kalmış: iki yoklama.
    expect(d.cagrilar.filter((c) => c.startsWith("bekle"))).toEqual(["bekle:5", "bekle:5"]);
  });

  it("önkoşullar yedekten önce yeniden ölçülür: hat beklenirken deneme sitesinde açılan uyarı yedeği ve yayını durdurur", async () => {
    const d = dunya();
    d.s.hat = { tur: "bekle", neden: "hat sürüyor" };
    await calistir(d, bas());
    d.s.hat = { tur: "bitti", kayit: "abc123" };
    d.s.bekci = {
      sonRapor: null,
      raporlar: [],
      uyarilar: [
        { kontrol: "site-acik", ilk_neden: "502", acilma: "2026-12-05T11:00:00Z", kapanma: null },
      ],
    };
    const sonuc = await calistir(d, son(d), { onaylar: [] });
    expect(sonuc.tur === "durdu" && sonuc.neden).toContain("açık bekçi uyarısı site-acik");
    expect(d.cagrilar).toEqual(["kimlik", "hat", "hat"]);
  });

  it("bilerek yapılan denemenin kapanmış uyarısı (kart 0467) güncellemeyi durdurmaz, önkoşullarda nedeniyle yazılır", async () => {
    const d = dunya();
    d.s.bekci = {
      sonRapor: null,
      raporlar: [],
      uyarilar: [
        {
          kontrol: "hata-artisi",
          ilk_neden: "85 olay",
          acilma: "2026-12-04T11:00:00Z",
          kapanma: "2026-12-04T12:00:00Z",
          deneme_olayi: "olay-1",
        },
      ],
    };
    const sonuc = await calistir(d, bas());
    expect(sonuc).toEqual({ tur: "bitti", sonuc: "tamam" });
    expect(d.yazilanlar).toContain(
      "sayılmadı: deneme sitesinde bekçi uyarısı hata-artisi: 85 olay (bilerek yapılan deneme, olay olay-1)",
    );
    // İşaretsiz aynı uyarı durdurur.
    const d2 = dunya();
    d2.s.bekci = {
      ...d.s.bekci,
      uyarilar: d.s.bekci.uyarilar.map((u) => ({ ...u, deneme_olayi: null })),
    };
    const sonuc2 = await calistir(d2, bas());
    expect(sonuc2.tur === "durdu" && sonuc2.neden).toContain(
      "deneme sitesinde bekçi uyarısı hata-artisi",
    );
    expect(d2.cagrilar).toEqual([]);
  });

  it("deneme sitesinin beklemesi sürerken (kart 0468) kimlik ve hat yapılır, yedekten önce durur; bekleme dolunca sürer", async () => {
    const d = dunya();
    // Örnek Mağaza 0.93.0'a 6 saat önce geçti: 18 saat bekleme kaldı.
    d.s.etkinYayin = (kod) =>
      kod === "ornek-magaza" ? kaydi("0.93.0", 30, "2026-12-05T06:00:00Z") : undefined;
    const ilk = await calistir(d, bas());
    expect(ilk.tur === "durdu" && ilk.neden).toMatch(
      /yedek: önkoşullar tutmuyor:\n {2}deneme sitesinde bekleme sürüyor \(24 saat\): 1080 dakika kaldı/,
    );
    expect(d.cagrilar).toEqual(["kimlik", "hat"]);
    expect(d.yazilanlar).toContain(
      "bekleme     deneme sitesinde bekleme sürüyor (24 saat): 1080 dakika kaldı; kimlik ve hat şimdi, yayın bekleme dolunca",
    );
    expect(son(d).yapilan).toEqual(["onkosullar", "kimlik", "hat"]);
    // Bir dakika eksik: yine durur, yedek alınmaz.
    d.saatiIlerlet(1079 * 60_000);
    const ikinci = await calistir(d, son(d), { onaylar: [] });
    expect(ikinci.tur === "durdu" && ikinci.neden).toMatch(/1 dakika kaldı/);
    expect(d.cagrilar).toEqual(["kimlik", "hat"]);
    // Bekleme doldu: yedek, yayın ve gözlem; kimlik yeniden gönderilmez.
    d.saatiIlerlet(60_000);
    d.s.etkinYayin = undefined;
    const ucuncu = await calistir(d, son(d), { onaylar: [] });
    expect(ucuncu).toEqual({ tur: "bitti", sonuc: "tamam" });
    expect(d.cagrilar.slice(0, 4)).toEqual(["kimlik", "hat", "yedek", "yayinla"]);
  });

  it("bekleme sürerken başka bir önkoşul tutmazsa (kart 0468) hiçbir şey gönderilmez", async () => {
    const d = dunya();
    d.s.etkinYayin = (kod) =>
      kod === "ornek-magaza" ? kaydi("0.93.0", 30, "2026-12-05T06:00:00Z") : undefined;
    d.s.bekci = {
      sonRapor: null,
      raporlar: [{ kontrol: "yedek", sonuc: "sorun", neden: "eski" }],
      uyarilar: [],
    };
    const sonuc = await calistir(d, bas());
    expect(sonuc.tur === "durdu" && sonuc.neden).toContain("bekçi yedek: eski");
    expect(sonuc.tur === "durdu" && sonuc.neden).toContain("bekleme sürüyor");
    expect(d.cagrilar).toEqual([]);
  });

  it("yedekten sonra güncelleme saati geçtiyse yedek saatinde yeniden alınır", async () => {
    // İstanbul 04.55: yedek alınır, yayından önce komut yarıda kalır.
    const d = dunya({ baslangic: "2026-12-05T01:55:00Z" });
    const yarim: GuncellemeDurumu = {
      ...bas(),
      yapilan: ["onkosullar", "kimlik", "hat", "yedek"],
      kayit: "abc123",
    };
    d.saatiIlerlet(10 * 60_000);
    expect(await calistir(d, yarim, { site: site("acik"), onaylar: [] })).toMatchObject({
      tur: "durdu",
    });
    expect(d.cagrilar).toEqual([]);
    expect(son(d).yapilan).not.toContain("yedek");
    d.saatiIlerlet(21 * 3_600_000);
    expect(await calistir(d, son(d), { site: site("acik"), onaylar: [] })).toMatchObject({
      sonuc: "tamam",
    });
    expect(d.cagrilar.slice(0, 2)).toEqual(["yedek", "yayinla"]);
  });

  it("yayın komutu bitip durum yazılmadan yarıda kaldıysa yeniden yayınlanmaz", async () => {
    const d = dunya();
    d.a.yayinla("x", false);
    d.cagrilar.length = 0;
    const yarim: GuncellemeDurumu = {
      ...bas(),
      yapilan: ["onkosullar", "kimlik", "hat", "yedek"],
      kayit: "abc123",
      yayinBasi: "2026-12-05T11:59:00Z",
    };
    expect(await calistir(d, yarim, { onaylar: [] })).toMatchObject({ sonuc: "tamam" });
    expect(d.cagrilar).not.toContain("yayinla");
    expect(d.kayitlar[0]?.yayinNo).toBe(7);
  });

  it("geri dönüş başarılı dese de etkin sürüm eskiye dönmediyse ileri düzeltilecek", async () => {
    const d = dunya({ saglik: ["502", "502"] });
    d.s.etkinYayin = (kod) =>
      kod === "deneme-magaza" && d.cagrilar.some((c) => c.startsWith("geri-don"))
        ? kaydi("0.93.0", 9)
        : undefined;
    expect(await calistir(d, bas())).toMatchObject({ sonuc: "ileri-duzeltilecek" });
    expect(d.kayitlar[0]?.neden).toContain("etkin sürüm 0.93.0");
  });

  it("sunucuda yeni hata geri döndürür; tarayıcıdaki yeni hata ve yayından önce görülen hata döndürmez", async () => {
    const gun = 86_400_000;
    const yayin = Date.parse("2026-12-05T12:00:00Z");
    const olay = (an: number, imza: string, tarayici = false): OlayOzu => ({ an, imza, tarayici });
    const temizGecer = dunya();
    temizGecer.s.olaylar = [
      olay(yayin - gun, "sunucu|Error|temizlik"),
      olay(yayin + 60_000, "sunucu|Error|temizlik"),
      olay(yayin + 60_000, "tarayici|ChunkLoadError|x", true),
    ];
    expect(await calistir(temizGecer, bas())).toMatchObject({ sonuc: "tamam" });
    const bozulan = dunya();
    bozulan.s.olaylar = [olay(yayin + 60_000, "sunucu|TypeError|x")];
    expect(await calistir(bozulan, bas())).toMatchObject({ sonuc: "geri-donuldu" });
    expect(bozulan.kayitlar[0]?.neden).toBe("yeni hata: sunucu|TypeError|x");
  });

  it("sonuç kayda yazılamazsa sonraki çalışma yalnız kaydı yeniden yazar", async () => {
    const d = dunya();
    d.s.kayitHatasi = true;
    await expect(calistir(d, bas())).rejects.toThrow("ssh koptu");
    expect(son(d)).toMatchObject({ sonuc: "tamam", kayitYazildi: false });
    d.s.kayitHatasi = false;
    d.cagrilar.length = 0;
    expect(await calistir(d, son(d), { onaylar: [] })).toMatchObject({ sonuc: "tamam" });
    expect(d.cagrilar).toEqual(["kayit:tamam"]);
    expect(son(d).kayitYazildi).toBe(true);
  });
});

describe("eski sürüm (kart 0436)", () => {
  it("hedef çekirdekten eskiyse yayın kuralları önkoşulda ölçülür; tutmazsa kimlik gönderilmeden durur", async () => {
    const d = dunya();
    d.s.eskiSurum = ["site klasörü farklı"];
    const sonuc = await calistir(d, bas(), { cekirdek: "0.95.0" });
    expect(sonuc).toMatchObject({ tur: "durdu" });
    expect(sonuc.tur === "durdu" && sonuc.neden).toMatch(
      /eski sürümün yayını: site klasörü farklı/,
    );
    expect(d.cagrilar).toEqual(["eski-surum:deneme-magaza:0.93.0"]);
  });

  it("hedef çekirdeğin sürümüyse ölçülmez", async () => {
    const d = dunya();
    await calistir(d, bas(), { cekirdek: "0.93.0" });
    expect(d.cagrilar.some((c) => c.startsWith("eski-surum"))).toBe(false);
  });
});

describe("komutun hedefi (kart 0436)", () => {
  const yarim: GuncellemeDurumu = { eski: "0.85.0", hedef: "0.96.0", yapilan: ["kimlik"] };
  it("--surum önce; yarım güncellemenin hedefi; geri dönülmüş ya da yayını düşmüş güncellemenin kimlikteki hedefi; yoksa çekirdek", () => {
    expect(komutunHedefi("0.95.0", undefined, "0.85.0", "0.97.0")).toBe("0.95.0");
    expect(komutunHedefi(undefined, undefined, "0.85.0", "0.97.0")).toBe("0.97.0");
    expect(komutunHedefi(undefined, yarim, "0.96.0", "0.97.0")).toBe("0.96.0");
    const bitti = (sonuc: GuncellemeDurumu["sonuc"], kayitYazildi = true): GuncellemeDurumu => ({
      ...yarim,
      sonuc,
      kayitYazildi,
    });
    expect(komutunHedefi(undefined, bitti("tamam", false), "0.96.0", "0.97.0")).toBe("0.96.0");
    expect(komutunHedefi(undefined, bitti("tamam"), "0.96.0", "0.97.0")).toBe("0.97.0");
    expect(komutunHedefi(undefined, bitti("geri-donuldu"), "0.96.0", "0.97.0")).toBe("0.96.0");
    expect(komutunHedefi(undefined, bitti("yayin-basarisiz"), "0.96.0", "0.97.0")).toBe("0.96.0");
    // Kimlik o hedefte değilse (elle değiştirilmiş) yeniden deneme sayılmaz.
    expect(komutunHedefi(undefined, bitti("geri-donuldu"), "0.85.0", "0.97.0")).toBe("0.97.0");
  });
});

describe("komutun başlangıcı (kart 0436)", () => {
  const bilinenler = ["0.85.0", "0.94.0", "0.95.0", "0.96.0", "0.97.0"];
  const bas = (surum: string | undefined, onceki: GuncellemeDurumu | undefined, kimlik: string) =>
    komutunBaslangici(surum, onceki, kimlik, "0.97.0", bilinenler);

  it("kimlik gönderildikten sonra komutun önerdiği satırla (--surum) ve seçeneksiz sürer", () => {
    const yarim: GuncellemeDurumu = {
      eski: "0.85.0",
      hedef: "0.96.0",
      yapilan: ["onkosullar", "kimlik"],
      kayit: "abc",
    };
    expect(bas("0.96.0", yarim, "0.96.0")).toEqual(yarim);
    expect(bas(undefined, yarim, "0.96.0")).toEqual(yarim);
    expect(bas("0.97.0", yarim, "0.96.0")).toMatchObject({ hata: expect.stringMatching(/yarım/) });
  });

  it("geri dönülmüş güncellemeyi yeniden dener: hedef korunur, çalışan sürümden başlar", () => {
    const geri: GuncellemeDurumu = {
      eski: "0.85.0",
      hedef: "0.96.0",
      yapilan: ["onkosullar", "kimlik", "hat", "yedek", "yayin"],
      sonuc: "geri-donuldu",
      kayitYazildi: true,
    };
    const beklenen = { eski: "0.85.0", hedef: "0.96.0", yapilan: [] };
    expect(bas(undefined, geri, "0.96.0")).toEqual(beklenen);
    expect(bas("0.96.0", geri, "0.96.0")).toEqual(beklenen);
  });

  it("yeni güncellemede hedef denetlenir; çekirdeğe giden güncellemede önkoşula bırakılır", () => {
    expect(bas("0.96.0", undefined, "0.94.0")).toEqual({
      eski: "0.94.0",
      hedef: "0.96.0",
      yapilan: [],
    });
    expect(bas("0.94.0", undefined, "0.94.0")).toMatchObject({
      hata: expect.stringMatching(/sitenin sürümünden \(0\.94\.0\) yeni değil/),
    });
    expect(bas("0.95.5", undefined, "0.94.0")).toMatchObject({
      hata: expect.stringMatching(/notu yok/),
    });
    expect(bas(undefined, undefined, "0.97.0")).toEqual({
      eski: "0.97.0",
      hedef: "0.97.0",
      yapilan: [],
    });
  });
});
