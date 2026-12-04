// Bilinen kayıtsız dosyalar (kart 0416, karar 0247), gerçek veritabanı ve klasörle: bilinen sayılan dosya gece raporunda
// bildirilmez, sayılır; listede olmayan yeni kayıtsız dosya bildirilir; bilinen yapmak yalnız görülen sayı tutunca
// o anki bütün yeni kayıtsız dosyaları yazar, tutmazsa hiçbir şey yazmaz; nedenin kuralı serviste ve veritabanında.
import { mkdtempSync, rmSync, unlinkSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { IsBaglami } from "../../../arka-plan-isleri/kuyruk.ts";
import { dosyaKlasoruDegiskeni, dosyaTemizligiAyari } from "../../../kayitlar/dosya.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { dosyaTemizligiIsi } from "../isler.ts";
import { bilinenKayitsizDosyalar } from "../model.ts";
import { dosyaTemizligi, kayitsizlariBilinenYap } from "../temizlik.ts";

const { kaydedilen } = vi.hoisted(() => ({ kaydedilen: [] as { baglam: unknown }[] }));
vi.mock("../../../izleme/hata-katmani.ts", () => ({
  hatayiKaydet: (_: unknown, baglam: unknown) => kaydedilen.push({ baglam }),
}));

let site: Awaited<ReturnType<typeof denemeSitesiAc>>;
let vt: Veritabani;
let klasor: string;
const simdi = new Date();

// Yeni dosya sınırından eski, kaydı olmayan bir dosya.
const eskiDosya = (ad: string) => {
  const yol = join(klasor, ad);
  writeFileSync(yol, "x");
  const once = (simdi.getTime() - (dosyaTemizligiAyari.yeniDosyaDakika + 1) * 60_000) / 1000;
  utimesSync(yol, once, once);
  return yol;
};
const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.webp";
const b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.jpg";
const c = "cccccccc-cccc-4ccc-8ccc-cccccccccccc.webp";

beforeAll(async () => {
  site = await denemeSitesiAc("bilinen-kayitsiz");
  vt = site.vt;
}, 60_000);

beforeEach(async () => {
  if (klasor) rmSync(klasor, { recursive: true, force: true });
  klasor = mkdtempSync(join(tmpdir(), "bilinen-kayitsiz-"));
  await vt.delete(bilinenKayitsizDosyalar);
  kaydedilen.length = 0;
});

afterAll(async () => {
  await site?.sil();
  if (klasor) rmSync(klasor, { recursive: true, force: true });
});

describe("bilinen kayıtsız dosyalar", () => {
  it("görülen sayı tutunca o anki bütün kayıtsız dosyalar nedeniyle bilinen olur, rapordan çıkar, sayılır", async () => {
    eskiDosya(a);
    eskiDosya(b);
    expect((await dosyaTemizligi(vt, klasor, simdi)).kayitsiz).toEqual([a, b]);
    expect(
      await kayitsizlariBilinenYap(vt, klasor, { beklenen: 2, neden: "demo sıfırlaması" }, simdi),
    ).toEqual({ tamam: true, eklenen: 2 });
    const satirlar = await vt.select().from(bilinenKayitsizDosyalar);
    expect(satirlar.map((s) => [s.ad, s.neden]).sort()).toEqual([
      [a, "demo sıfırlaması"],
      [b, "demo sıfırlaması"],
    ]);
    const sonra = await dosyaTemizligi(vt, klasor, simdi);
    expect(sonra.kayitsiz).toEqual([]);
    expect(sonra.bilinenKayitsiz).toBe(2);
  });

  it("bilinenlerden sonra gelen yeni kayıtsız dosya bildirilir, bilinenler sayılmaya devam eder", async () => {
    eskiDosya(a);
    await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "eski" }, simdi);
    eskiDosya(c);
    const sonuc = await dosyaTemizligi(vt, klasor, simdi);
    expect(sonuc.kayitsiz).toEqual([c]);
    expect(sonuc.bilinenKayitsiz).toBe(1);
  });

  it("görülen sayı tutmazsa hiçbir şey yazılmaz", async () => {
    eskiDosya(a);
    eskiDosya(b);
    expect(await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "x" }, simdi)).toEqual({
      tamam: false,
      kod: "sayi-tutmadi",
      kayitsiz: 2,
    });
    expect(await vt.select().from(bilinenKayitsizDosyalar)).toEqual([]);
  });

  it("yeni dosya (sınırdan genç) sayılmaz ve bilinen yapılmaz", async () => {
    eskiDosya(a);
    writeFileSync(join(klasor, c), "y");
    expect(await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "x" }, simdi)).toEqual({
      tamam: true,
      eklenen: 1,
    });
    expect((await vt.select().from(bilinenKayitsizDosyalar)).map((s) => s.ad)).toEqual([a]);
  });

  it("boş, uzun ve denetim karakterli neden reddedilir, hiçbir şey yazılmaz", async () => {
    eskiDosya(a);
    for (const neden of ["", "   ", "x".repeat(301), "a\u0007b"]) {
      expect(await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden }, simdi)).toEqual({
        tamam: false,
        kod: "neden-gecersiz",
      });
    }
    expect(await vt.select().from(bilinenKayitsizDosyalar)).toEqual([]);
    // 300 harf sınırdadır.
    expect(
      await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "x".repeat(300) }, simdi),
    ).toEqual({ tamam: true, eklenen: 1 });
  });

  it("veritabanı boş ve 300 harften uzun nedeni reddeder", async () => {
    await expect(vt.insert(bilinenKayitsizDosyalar).values({ ad: a, neden: "" })).rejects.toThrow();
    await expect(
      vt.insert(bilinenKayitsizDosyalar).values({ ad: a, neden: "x".repeat(301) }),
    ).rejects.toThrow();
  });

  it("diskten kalkan bilinen dosya sayılmaz, satırı kalır", async () => {
    const yol = eskiDosya(a);
    await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "x" }, simdi);
    unlinkSync(yol);
    const sonuc = await dosyaTemizligi(vt, klasor, simdi);
    expect(sonuc.bilinenKayitsiz).toBe(0);
    expect(sonuc.kayitsiz).toEqual([]);
    expect(await vt.select().from(bilinenKayitsizDosyalar)).toHaveLength(1);
  });

  it("ikinci işaretleme yeni dosya yokken hiçbir şeyi değiştirmez, ilk nedeni ezmez", async () => {
    eskiDosya(a);
    await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "ilk" }, simdi);
    expect(
      await kayitsizlariBilinenYap(vt, klasor, { beklenen: 0, neden: "ikinci" }, simdi),
    ).toEqual({ tamam: true, eklenen: 0 });
    expect((await vt.select().from(bilinenKayitsizDosyalar)).map((s) => s.neden)).toEqual(["ilk"]);
  });
});

describe("gece işi", () => {
  const calistir = async () => {
    const onceki = process.env[dosyaKlasoruDegiskeni];
    process.env[dosyaKlasoruDegiskeni] = klasor;
    try {
      await dosyaTemizligiIsi.calistir({}, { vt } as IsBaglami);
    } finally {
      if (onceki === undefined) delete process.env[dosyaKlasoruDegiskeni];
      else process.env[dosyaKlasoruDegiskeni] = onceki;
    }
  };

  it("yalnız bilinen kayıtsız dosya varken uyarmaz", async () => {
    eskiDosya(a);
    eskiDosya(b);
    await kayitsizlariBilinenYap(vt, klasor, { beklenen: 2, neden: "demo sıfırlaması" }, simdi);
    await calistir();
    expect(kaydedilen).toEqual([]);
  });

  it("yeni kayıtsız dosya çıkınca yalnız onu bildirir, bilinenlerin sayısını yazar", async () => {
    eskiDosya(a);
    await kayitsizlariBilinenYap(vt, klasor, { beklenen: 1, neden: "eski" }, simdi);
    eskiDosya(c);
    await calistir();
    expect(kaydedilen).toHaveLength(1);
    expect(kaydedilen[0]?.baglam).toMatchObject({
      kayitsiz: 1,
      bilinenKayitsiz: 1,
      kayitsizOrnek: [c],
    });
  });
});
