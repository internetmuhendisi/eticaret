// Siteler ekranının ve site ayrıntısının verisi gerçek veritabanıyla (kart 0401, karar 0236): her sütun kaynağıyla
// aynı (yoklamanın kaydı, yayın kaydı, kimlik, yedek kaydının kopyası, açılış sonucu, bekçi raporları); kapalı,
// eski sürümlü ve sürümü uyuşmayan site doğru işaretli. Sunucunun kayıtları geçici klasördedir. Yerel veritabanı
// kutusu açık olmalı (pnpm veritabani-baslat).
import { randomBytes } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baglan, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { listeDurumunuOku } from "../../../cekirdek/yonetim-paneli/liste/tanim";
import { bekciRaporlari, bekciUyarilari } from "../../bekci/model";
import {
  sahteDurumCevabi,
  sahteSiteKur,
  sahteYedekKaydi,
} from "../../testler/sahte-sunucu-kayitlari";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { siteDurumlari } from "../../yoklama/model";
import { siteAyrintisiVerisi } from "../ayrinti-verisi";
import { siteListesiTanimi } from "../liste-tanimi";
import { sitelerEkraniVerisi } from "../veri";

const ad = `sahip_siteler_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const kok = mkdtempSync(join(tmpdir(), "sahip-siteler-"));
const simdi = new Date("2026-12-03T12:00:00Z");
let vt: Veritabani;

const cevap = sahteDurumCevabi;
const siteKur = (kodAdi: string, secenek: Parameters<typeof sahteSiteKur>[2] = {}) =>
  sahteSiteKur(kok, kodAdi, secenek);
const yedekKaydi = (site: string, tur: string, zaman: string, sonuc = "basarili", sebep = "") =>
  sahteYedekKaydi(site, tur, zaman, { sonuc, sebep });

const yoklamaYaz = (site: string, sonuc: string, cevabi: unknown, cevapZamani: Date | null) =>
  vt.insert(siteDurumlari).values({
    site: `deneme/${site}`,
    sonuc,
    ayrinti: null,
    deneme_zamani: new Date("2026-12-03T11:58:00Z"),
    sure_ms: 20,
    cevap: cevabi,
    cevap_zamani: cevapZamani,
  });

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  vt = baglan(adres(ad, vtSifresi, ad));
  await sahipVeritabaniniGuncelle(vt);
});
beforeEach(async () => {
  await vt.delete(siteDurumlari);
  await vt.delete(bekciRaporlari);
  await vt.delete(bekciUyarilari);
  rmSync(join(kok, "yayin"), { recursive: true, force: true });
  rmSync(join(kok, "okuma"), { recursive: true, force: true });
  mkdirSync(join(kok, "okuma", "acilis", "deneme"), { recursive: true });
});
afterAll(async () => {
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
  rmSync(kok, { recursive: true, force: true });
});

// Dört site: sağlıklı demo, cevap vermeyen satıştaki mağaza (son bilinen cevabıyla), durum ucu olmayan eski sürümlü
// mağaza ve çalışan sürümü kimliktekinden farklı mağaza.
const dortSite = async () => {
  siteKur("bir", { tur: "demo" });
  siteKur("iki", { teslimTarihi: "2026-11-30" });
  siteKur("uc", { kimlikte: "0.85.0" });
  siteKur("dort", { kimlikte: "0.90.0", calisan: "0.89.0" });
  const gece = (site: string, sonuc = "basarili", sebep = "") => [
    yedekKaydi(site, "gece", "2026-12-03T01:00:00Z", sonuc, sebep),
    yedekKaydi(site, "dosya", "2026-12-03T01:05:00Z"),
    yedekKaydi(site, "ikinci", "2026-12-03T01:10:00Z"),
  ];
  writeFileSync(
    join(kok, "okuma", "yedek-kaydi.jsonl"),
    [
      ...gece("bir"),
      ...gece("iki"),
      ...gece("uc", "basarisiz", "disk dolu"),
      ...gece("dort"),
      yedekKaydi("bir", "prova", "2026-11-30T02:00:00Z"),
    ].join("\n"),
  );
  writeFileSync(
    join(kok, "okuma", "acilis", "deneme", "iki.json"),
    JSON.stringify({
      zaman: "2026-11-30T09:00:00Z",
      maddeler: [
        { kod: "a", ad: "Madde A", gecti: true, uygulanmaz: false, neden: "" },
        { kod: "b", ad: "Madde B", gecti: true, uygulanmaz: true, neden: "" },
      ],
    }),
  );
  await yoklamaYaz("bir", "tamam", cevap(), new Date("2026-12-03T11:58:00Z"));
  await yoklamaYaz(
    "iki",
    "ulasilamadi",
    cevap({
      satis: { satista: true, siparisAliyor: true },
      isler: {
        hatali: { toplam: 2, turler: { "eposta-gonder": 2 } },
        bekleyen: { toplam: 0, enEskiSaniye: null },
      },
    }),
    new Date("2026-12-03T10:42:00Z"),
  );
  await yoklamaYaz("uc", "durum-ucu-yok", null, null);
  // Dördüncü sitenin para birimi avro: tutarı kendi biriminde yazılır, toplanmaz.
  await yoklamaYaz(
    "dort",
    "tamam",
    cevap({
      cekirdek: { surum: "0.89.0", iz: null },
      siparisler: {
        paraBirimi: "EUR",
        bugun: { ciro: 12_345, siparis: 1 },
        yediGun: { ciro: 12_345, siparis: 1 },
        odemeBekleyen: 0,
        bakilacak: 0,
        iade: 0,
      },
    }),
    simdi,
  );
  const an = new Date("2026-12-03T11:59:00Z");
  await vt.insert(bekciRaporlari).values([
    { kontrol: "site-acik", yer: "deneme/bir", sonuc: "tamam", neden: null, an, sure_ms: 1 },
    { kontrol: "yedek", yer: "deneme/bir", sonuc: "tamam", neden: null, an, sure_ms: 1 },
    // Daha eski rapor son sonuç sayılmaz.
    {
      kontrol: "yedek",
      yer: "deneme/bir",
      sonuc: "sorun",
      neden: "eski",
      an: new Date("2026-12-03T09:00:00Z"),
      sure_ms: 1,
    },
    { kontrol: "site-acik", yer: "deneme/iki", sonuc: "sorun", neden: "502", an, sure_ms: 1 },
    {
      kontrol: "kuyruk",
      yer: "deneme/iki",
      sonuc: "olculemedi",
      neden: "site kapalı",
      an,
      sure_ms: 1,
    },
    { kontrol: "disk", yer: "sunucu", sonuc: "tamam", neden: null, an, sure_ms: 1 },
  ]);
  await vt.insert(bekciUyarilari).values({
    kontrol: "site-acik",
    yer: "deneme/iki",
    ilk_neden: "502",
    son_neden: "502 · 3 denemede cevap yok",
    acilma: new Date("2026-12-03T11:40:00Z"),
  });
  mkdirSync(join(kok, "okuma", "bekci"), { recursive: true });
  writeFileSync(
    join(kok, "okuma", "bekci", "olcumler.txt"),
    [
      `an ${Math.floor(simdi.getTime() / 1000) - 120}`,
      "disk 41",
      "bellek 8000000 2960000",
      "yuk 1 1 0.88 4",
    ].join("\n"),
  );
};

const veri = (sorgu: Record<string, string> = {}) =>
  sitelerEkraniVerisi(vt, listeDurumunuOku(siteListesiTanimi, sorgu), {
    kok,
    simdi,
    sonSurum: "0.90.0",
  });

describe("siteler ekranının verisi", () => {
  it("her sütun kaynağıyla aynı; sorunlular önce", async () => {
    await dortSite();
    const { liste, kutular, sunucu } = await veri();
    expect(liste.satirlar.map((s) => s.kodAdi)).toEqual(["iki", "uc", "bir", "dort"]);
    const satir = (kod: string) => liste.satirlar.find((s) => s.kodAdi === kod);
    expect(satir("bir")).toMatchObject({
      ad: "Ad bir",
      teslim: "demo",
      canli: { durum: "tamam", cevapVeriyor: true },
      yedek: { durum: "tamam", sorun: null },
      surum: { kimlikte: "0.90.0", calisan: "0.90.0", kaynak: "cevap", farkli: false },
      acilis: { durum: "uygulanmaz" },
      hataliIs: 0,
      bekci: { gecen: 2, toplam: 2, sorun: null },
      sorunlu: false,
    });
    expect(satir("iki")).toMatchObject({
      teslim: "satista",
      canli: { durum: "ulasilamadi", cevapVeriyor: false },
      acilis: { durum: "gecti", kirmizi: 0, toplam: 1 },
      hataliIs: 2,
      bekci: { gecen: 0, toplam: 2, sorun: { kontrol: "site-acik", neden: "502" } },
      sorunlu: true,
    });
    expect(satir("iki")?.canli.sonCevap).toBe("1 sa. önce");
    expect(satir("uc")).toMatchObject({
      teslim: "teslim-bekliyor",
      canli: { durum: "durum-ucu-yok", cevapVeriyor: true },
      yedek: { durum: "sorun" },
      surum: { kimlikte: "0.85.0", calisan: "0.85.0", kaynak: "yayin", guncellemeBekliyor: true },
      acilis: { durum: "calistirilmadi" },
      hataliIs: null,
      sorunlu: true,
    });
    expect(satir("uc")?.yedek.sorun).toMatch(/disk dolu/);
    expect(satir("dort")).toMatchObject({
      surum: { kimlikte: "0.90.0", calisan: "0.89.0", farkli: true, guncellemeBekliyor: false },
      sorunlu: false,
    });
    expect(kutular).toEqual({ site: 4, sorunlu: 2, guncelleme: 1, satista: 1 });
    expect(sunucu).toMatchObject({ disk: 41, bellek: 63, islemci: 22, olcum: { eski: false } });
    expect(sunucu.bekciler).not.toBeNull();
    expect(sunucu.yoklama).not.toBeNull();
  });

  it("süzgeç ve arama yalnız listeyi daraltır, sayı kutuları bütün sitelerdendir", async () => {
    await dortSite();
    const sorunlu = await veri({ durum: "sorunlu" });
    expect(sorunlu.liste.satirlar.map((s) => s.kodAdi)).toEqual(["iki", "uc"]);
    expect(sorunlu.kutular.site).toBe(4);
    expect((await veri({ surum: "farkli" })).liste.satirlar.map((s) => s.kodAdi)).toEqual(["dort"]);
    expect((await veri({ ara: "AD UC" })).liste.satirlar.map((s) => s.kodAdi)).toEqual(["uc"]);
  });

  it("elli sitede ilk sayfa 25 site, ikinci sayfa kalanlar", async () => {
    for (let i = 0; i < 50; i += 1) siteKur(`s${String(i).padStart(2, "0")}`);
    const ilk = await veri();
    expect(ilk.liste).toMatchObject({ toplam: 50, sayfaSayisi: 2 });
    expect(ilk.liste.satirlar).toHaveLength(25);
    expect((await veri({ sayfa: "2" })).liste.satirlar[0]?.kodAdi).toBe("s25");
  });

  it("site yoksa boş liste; ölçüm dosyası yoksa sunucu özeti boş", async () => {
    const bos = await veri();
    expect(bos.liste.toplam).toBe(0);
    expect(bos.sunucu).toMatchObject({ disk: null, olcum: null, bekciler: null, yoklama: null });
  });
});

describe("site ayrıntısı", () => {
  const ayrinti = (kod: string) =>
    siteAyrintisiVerisi(vt, "deneme", kod, { kok, simdi, sonSurum: "0.90.0" });

  it("sağlıklı site: bekçinin her site kontrolü, yayınlar en yeni önce, yedekler, satış özeti sitenin para biriminde", async () => {
    await dortSite();
    const v = await ayrinti("bir");
    expect(v?.sonBilinen).toBe(false);
    expect(v?.kontroller.map((k) => k.kod)).toEqual([
      "site-acik",
      "sertifika",
      "arama-motoru",
      "yedek",
      "prova",
      "kuyruk",
      "hatali-isler",
      "eposta",
      "hata-artisi",
    ]);
    expect(v?.kontroller.find((k) => k.kod === "yedek")).toMatchObject({
      sonuc: "tamam",
      neden: null,
    });
    // Başka sitenin raporu (ikinci sitenin kuyruğu) bu sitenin kontrolü sayılmaz.
    expect(v?.kontroller.find((k) => k.kod === "kuyruk")).toMatchObject({ sonuc: null });
    expect(v?.kontroller.find((k) => k.kod === "sertifika")).toMatchObject({
      sonuc: null,
      an: null,
    });
    expect(v?.yayinlar.map((y) => [y.no, y.sonuc, y.etkin])).toEqual([
      [3, "basarisiz", false],
      [2, "basarili", true],
      [1, "basarili", false],
    ]);
    expect(v?.yedekler?.map((y) => y.tur)).toEqual(["prova", "ikinci", "dosya", "gece"]);
    expect(v?.cevap?.satis.bugun.ciro).toMatch(/1\.840,00/);
    expect(v?.cevap?.satis.yediGun).toMatchObject({ siparis: "11" });
    expect(v?.cevap?.satis.yediGun.ciro).toMatch(/9\.460,50/);
    expect(v?.cevap?.eklentiler).toEqual(["stoga-gelince-haber-ver"]);
    expect(v?.cevap?.bekleyen).toEqual({ toplam: "3", enEskiSaniye: 125 });
  });

  it("cevap vermeyen site: son bilinen işaretli, satış ve işler son cevaptan, açık uyarı geçmişte", async () => {
    await dortSite();
    const v = await ayrinti("iki");
    expect(v?.sonBilinen).toBe(true);
    expect(v?.cevap?.hataliTurler).toEqual([{ tur: "eposta-gonder", sayi: "2" }]);
    expect(v?.uyarilar).toHaveLength(1);
    expect(v?.uyarilar[0]).toMatchObject({ kontrol: "site-acik", acik: true, kapanma: null });
    expect(v?.uyarilar[0]?.neden).toMatch(/3 denemede/);
    expect(v?.acilis?.maddeler).toHaveLength(2);
    expect(v?.teslimTarihi).toBe("2026-11-30");
  });

  it("eski sürümlü site: cevap yok, sürüm yayın kaydından; olmayan site null", async () => {
    await dortSite();
    const v = await ayrinti("uc");
    expect(v?.cevap).toBeNull();
    expect(v?.sonBilinen).toBe(false);
    expect(v?.satir.surum).toMatchObject({ kaynak: "yayin", calisan: "0.85.0" });
    const avro = await ayrinti("dort");
    expect(avro?.cevap?.satis.bugun.ciro).toMatch(/€/);
    expect(avro?.cevap?.satis.bugun.ciro).not.toMatch(/₺/);
    expect(await ayrinti("olmayan")).toBeNull();
    expect(await siteAyrintisiVerisi(vt, "canli", "bir", { kok, simdi })).toBeNull();
  });
});
