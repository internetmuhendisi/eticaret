// Prova sunucusunun sonuç ucu gerçek veritabanıyla (kart 0411, karar 0248): yalnız ana anahtardan türeyen prova
// anahtarı yazar; anahtarsız, yanlış, fazla parçalı, uzun anahtarla ve ana anahtar yokken hiçbir şey yazılmaz.
// Bekçinin prova kontrolü prova sunucusunun son sonucunu ana sunucunun yedek kaydıyla birlikte okur.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { provaKarari } from "../../bekci/kurallar";
import { provaSonucuUcu } from "../../kapi/prova";
import type { YedekKaydi } from "../../sunucu-kayitlari";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { provalariKat, provaSunucusuTuru } from "../kayit";
import { provaSonuclari } from "../model";
import { type ProvaSonucu, provaAnahtari, provaSonucunuYaz } from "../sonuc";

const kok = "https://sahip.test";
const ad = `sahip_prova_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const ana = randomBytes(32).toString("hex");
let vt: Veritabani;
const eskiAdres = process.env["VERITABANI_ADRESI"];
const eskiAna = process.env["SAHIP_ANA_ANAHTARI"];

let istemci = 0;
const gonder = (govde: unknown, yetki?: string) =>
  provaSonucuUcu(
    new Request(`${kok}/kapi/herkese-acik/prova-sonucu`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.96.0.${++istemci}`,
        ...(yetki === undefined ? {} : { authorization: yetki }),
      },
      body: JSON.stringify(govde),
    }),
  );

const sonuc: ProvaSonucu = {
  site: "deneme/ornek-magaza",
  yedek: "20261204T013000Z.dump.age",
  sonuc: "basarili",
  sebep: "",
  tablolar: 112,
  satirlar: 5400,
  dosyalar: 330,
  farklar: [],
  sureMs: 41_000,
};

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  const sahipAdresi = adres(ad, vtSifresi, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = sahipAdresi;
  process.env["SAHIP_ANA_ANAHTARI"] = ana;
});

afterAll(async () => {
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  if (eskiAna === undefined) delete process.env["SAHIP_ANA_ANAHTARI"];
  else process.env["SAHIP_ANA_ANAHTARI"] = eskiAna;
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

beforeEach(async () => {
  process.env["SAHIP_ANA_ANAHTARI"] = ana;
  await vt.delete(provaSonuclari);
});

describe("prova sonucu ucu", () => {
  it("prova anahtarıyla sonuç yazılır; satır gizli değer taşımaz", async () => {
    const yanit = await gonder(sonuc, `Bearer ${provaAnahtari(ana)}`);
    expect(yanit.status).toBe(200);
    const [satir] = await vt.select().from(provaSonuclari);
    expect(satir).toMatchObject({
      site: "deneme/ornek-magaza",
      yedek: sonuc.yedek,
      sonuc: "basarili",
      sebep: "",
      sure_ms: 41_000,
      ayrinti: { tablolar: 112, satirlar: 5400, dosyalar: 330, farklar: [] },
    });
    expect(JSON.stringify(satir)).not.toContain(provaAnahtari(ana));
  });

  it.each([
    ["anahtarsız", undefined],
    ["yanlış anahtar", `Bearer ${provaAnahtari(randomBytes(32).toString("hex"))}`],
    ["ana anahtarın kendisi", `Bearer ${ana}`],
    ["sitenin durum anahtarı biçimi", `Bearer ${"a".repeat(64)}`],
    ["fazla parça", `Bearer ${provaAnahtari(ana)} x`],
    ["başka tür", `Basic ${provaAnahtari(ana)}`],
    ["uzun", `Bearer ${"a".repeat(300)}`],
  ])("%s: oturum-yok, hiçbir şey yazılmaz", async (_, yetki) => {
    const yanit = await gonder(sonuc, yetki);
    expect(yanit.status).toBe(401);
    expect((await yanit.json()).hata.kod).toBe("oturum-yok");
    expect(await vt.select().from(provaSonuclari)).toEqual([]);
  });

  it("ana anahtar yokken uç kapalıdır", async () => {
    const dogru = provaAnahtari(ana);
    delete process.env["SAHIP_ANA_ANAHTARI"];
    expect((await gonder(sonuc, `Bearer ${dogru}`)).status).toBe(401);
    expect(await vt.select().from(provaSonuclari)).toEqual([]);
  });

  it.each([
    ["site yolu", { site: "../ornek-magaza" }],
    ["bilinmeyen ortam", { site: "uretim/ornek-magaza" }],
    ["yedek adı", { yedek: "../../etc/passwd" }],
    ["sonuç", { sonuc: "belki" }],
    ["sebep", { sebep: "serbest metin" }],
    ["çok fark", { farklar: Array.from({ length: 21 }, () => "x") }],
    ["bilinmeyen alan", { anahtar: "x" }],
  ])("geçersiz girdi (%s) yazılmaz", async (_, degisen) => {
    const yanit = await gonder({ ...sonuc, ...degisen }, `Bearer ${provaAnahtari(ana)}`);
    expect(yanit.status).toBe(400);
    expect(await vt.select().from(provaSonuclari)).toEqual([]);
  });

  it("sahip panelinin iki tireli yedeği kabul edilir", async () => {
    const yanit = await gonder(
      { ...sonuc, site: "deneme/altyapi--sahip" },
      `Bearer ${provaAnahtari(ana)}`,
    );
    expect(yanit.status).toBe(200);
  });

  it("90 günden eski satırlar yazımda silinir", async () => {
    const simdi = new Date("2026-12-04T02:00:00Z");
    await provaSonucunuYaz(vt, sonuc, new Date(simdi.getTime() - 91 * 86_400_000));
    await provaSonucunuYaz(vt, sonuc, new Date(simdi.getTime() - 89 * 86_400_000));
    await provaSonucunuYaz(vt, sonuc, simdi);
    expect(await vt.select().from(provaSonuclari)).toHaveLength(2);
  });
});

describe("bekçinin prova kontrolü", () => {
  const simdi = new Date("2026-12-04T12:00:00Z");
  const yer = { ortam: "deneme", kodAdi: "ornek-magaza" };
  const elle = (zaman: string, sonuc = "basarili"): YedekKaydi => ({
    zaman,
    ortam: "deneme",
    site: "ornek-magaza",
    tur: "prova",
    sonuc,
    sebep: sonuc === "basarili" ? "" : "fark-var",
    dosya: "x.dump.age",
    boyut: 0,
  });
  const sunucudan = (an: string, sonuc = "basarili", site = "deneme/ornek-magaza") => ({
    site,
    yedek: "y.dump.age",
    sonuc,
    sebep: sonuc === "basarili" ? "" : "fark-var",
    an: new Date(an),
  });

  it("eski elle provanın yanında prova sunucusunun yeni sonucu yeşildir", () => {
    const kayit = provalariKat([elle("2026-11-01T00:00:00Z")], [sunucudan("2026-12-04T02:00:00Z")]);
    expect(provaKarari(yer, kayit, simdi).sonuc).toBe("tamam");
    expect(kayit?.at(-1)?.tur).toBe(provaSunucusuTuru);
  });

  it("prova sunucusunun son sonucu kırmızıysa sorundur, eski başarılı elle prova kurtarmaz", () => {
    const kayit = provalariKat(
      [elle("2026-12-03T00:00:00Z")],
      [sunucudan("2026-12-04T02:00:00Z", "basarisiz")],
    );
    expect(provaKarari(yer, kayit, simdi)).toMatchObject({ sonuc: "sorun" });
  });

  it("elle sonradan yapılan başarılı prova prova sunucusunun bulduğu bozukluğu örtmez", () => {
    const kayit = provalariKat(
      [elle("2026-12-04T10:00:00Z")],
      [sunucudan("2026-12-04T02:00:00Z", "basarisiz")],
    );
    expect(provaKarari(yer, kayit, simdi)).toMatchObject({ sonuc: "sorun" });
    expect(kayit?.map((k) => k.tur)).toEqual([provaSunucusuTuru, "prova"]);
  });

  it("başka sitenin sonucu bu siteyi kurtarmaz; yedek kaydı okunamadıysa ölçülemedi kalır", () => {
    const kayit = provalariKat([], [sunucudan("2026-12-04T02:00:00Z", "basarili", "deneme/x")]);
    expect(provaKarari(yer, kayit, simdi)).toMatchObject({ sonuc: "sorun" });
    expect(
      provaKarari(yer, provalariKat(null, [sunucudan("2026-12-04T02:00:00Z")]), simdi),
    ).toMatchObject({ sonuc: "olculemedi" });
  });
});
