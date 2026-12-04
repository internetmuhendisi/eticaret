// Site güncelleme komutunun akışı sahte araçlarla (kart 0403, karar 0236): baştan sona sıra, onayın önünde durma,
// hat beklenirken durup kaldığı yerden sürme, güncelleme saati, yayın başarısızken gözleme geçmeme, gözlemde bozulunca
// yalnız bu sitenin dönmesi, "yedekten" değişiklikte dönülmemesi, yarıda kalan gözlemin sürmesi.
import { describe, expect, it } from "vitest";
import type { GuncellemeSitesi } from "../../cekirdek/ayar-semasi/guncelleme-saati.ts";
import type { AradakiSurumler } from "../../cekirdek/surum-notlari/bilgi.ts";
import type { YayinKaydi } from "../../sahip-paneli/sunucu-kayitlari.ts";
import type { BekciDurumu, GuncellemeDurumu, GuncellemeKaydi } from "../guncelleme.mts";
import { type GuncellemeAraclari, guncelle } from "../site-guncelle.mts";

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
const temiz: BekciDurumu = { raporlar: [], uyarilar: [] };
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
  const s = {
    hat: { tur: "bitti", kayit: "abc123" } as ReturnType<GuncellemeAraclari["hat"]>,
    yayinHatasi: undefined as string | undefined,
    geriDonus: { basarili: true } as { basarili: boolean; neden?: string },
    bekci: temiz,
  };
  const a: GuncellemeAraclari = {
    simdi: () => new Date(saat),
    bekle: async (ms) => {
      cagrilar.push(`bekle:${ms / 60_000}`);
      saat += ms;
    },
    yaz: () => {},
    etkinYayin: (kod) =>
      kod === "ornek-magaza" ? kaydi("0.93.0", 30, "2026-12-03T00:00:00Z") : kaydi(surum, 7),
    saglik: async () => {
      // Önkoşulda sağlık eski sürümü, sonra kuyruğun sıradaki cevabını söyler.
      const hata = surum === "0.92.0" ? undefined : saglik.shift();
      return hata === undefined ? { surum } : { hata };
    },
    bekci: () => s.bekci,
    olaylar: () => [],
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
      cagrilar.push(`kayit:${k.sonuc}`);
      kayitlar.push(k);
    },
  };
  return { a, s, cagrilar, kayitlar, durumlar, saatiIlerlet: (ms: number) => (saat += ms) };
};

const bas = (): GuncellemeDurumu => ({ eski: "0.92.0", hedef: "0.93.0", yapilan: [] });
const calistir = (
  d: ReturnType<typeof dunya>,
  durum: GuncellemeDurumu,
  g: { onaylar?: string[]; aradaki?: AradakiSurumler; site?: GuncellemeSitesi } = {},
) =>
  guncelle(
    {
      kodAdi: "deneme-magaza",
      site: g.site ?? site(),
      hedef: "0.93.0",
      aradaki: g.aradaki ?? aradaki(),
      onaylar: g.onaylar ?? ["kimlik"],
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
    d.s.bekci = { raporlar: [{ kontrol: "yedek", sonuc: "sorun", neden: "eski" }], uyarilar: [] };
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
    expect(d.cagrilar).toEqual(["kimlik", "hat", "yedek"]);
    // İstanbul 02.00 = 23.00 UTC.
    d.saatiIlerlet(11 * 3_600_000);
    expect(await calistir(d, son(d), { site: site("acik"), onaylar: [] })).toEqual({
      tur: "bitti",
      sonuc: "tamam",
    });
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
});
