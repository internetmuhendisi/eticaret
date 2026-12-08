// Mağaza sahibinin sınırları uçlarda (kart 0460, planlar/teslim-sonrasi.md "Mağaza sahibinin sınırları").
// Mağaza sahibi kendi mağazasında tam yetkilidir; bu test göremediği ve değiştiremediği yerleri gerçek veritabanı ve
// gerçek istekle ölçer:
// - Öteki siteler: başka sitenin mağaza sahibinin geçerli oturumu bu sitenin hiçbir yönetici ucunu açmaz.
// - Altyapının ayarları: site klasöründeki ayarlar (ayarSemasi) ve kimlik hiçbir uçtan yazılmaz; mağaza ayarı servisi
//   altyapı ayarının adını reddeder, iki şema ayrıktır, uygulamanın çalışırken dosya yazan kodu bilinen iki yerdir.
// Sahip girişinin uçları (/kapi/sahip/) rol erişim testindedir (mağaza sahibi rolü erişmemeli); sahip panelinin uçları
// sahip-paneli/kapi/testler/magaza-sahibi.test.ts'tedir.

import { createHash, randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { count } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ayarSemasi, magazaAyarSemasi } from "../../ayar-semasi/ayarlar.ts";
import { kimlikSemasi } from "../../ayar-semasi/kimlik.ts";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import { degisiklikKayitlari } from "../../moduller/degisiklik-kaydi/model.ts";
import { magazaAyarlari } from "../../moduller/magaza-ayarlari/model.ts";
import { siteninServisi } from "../../moduller/magaza-ayarlari/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import {
  hesapAcVeRolVer,
  type KayitliUc,
  oturumCerezi,
  uclariOku,
  uygulamaAdresleri,
} from "./erisim-denemesi.ts";

const magazaSahibi = { ad: "mağaza sahibi", tur: "yonetici", rolKodu: "magaza-sahibi" } as const;
const yeniAdres = () => `2001:db8:46:${randomBytes(2).toString("hex")}::1`;

// Site klasörünün kopyası: uçlar onu okur, bir uç yazarsa özeti değişir.
const ornekSite = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler/gecerli");
const klasorOzeti = (klasor: string): string => {
  const ozet = createHash("sha256");
  for (const dosya of readdirSync(klasor, { recursive: true, encoding: "utf8" }).toSorted()) {
    ozet.update(dosya);
    try {
      ozet.update(readFileSync(join(klasor, dosya)));
    } catch {
      // klasör
    }
  }
  return ozet.digest("hex");
};

let vt: Veritabani;
let oteki: Veritabani;
let sil: () => Promise<void>;
let otekiniSil: () => Promise<void>;
let siteKlasoru = "";
let dosyaKlasoru = "";
let sahip = "";
let otekiSahip = "";

beforeAll(async () => {
  const site = await denemeSitesiAc("sinir");
  const otekiSite = await denemeSitesiAc("sinir-oteki");
  vt = site.vt;
  sil = site.sil;
  oteki = otekiSite.vt;
  otekiniSil = otekiSite.sil;
  vi.stubEnv("VERITABANI_ADRESI", site.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  // Klasörün adı kimlikteki kod adıdır.
  siteKlasoru = join(mkdtempSync(join(tmpdir(), "sinir-site-")), "gecerli");
  cpSync(ornekSite, siteKlasoru, { recursive: true });
  vi.stubEnv("SITE_KLASORU", siteKlasoru);
  dosyaKlasoru = mkdtempSync(join(tmpdir(), "sinir-dosya-"));
  vi.stubEnv("DOSYA_KLASORU", dosyaKlasoru);
  await baglantiyiKapat();
  sahip = (await hesapAcVeRolVer(vt, magazaSahibi)) ?? "";
  otekiSahip = (await hesapAcVeRolVer(oteki, magazaSahibi)) ?? "";
});

afterAll(async () => {
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  rmSync(join(siteKlasoru, ".."), { recursive: true, force: true });
  rmSync(dosyaKlasoru, { recursive: true, force: true });
  await sil();
  await otekiniSil();
});

const yoneticiUclari = async (): Promise<KayitliUc[]> =>
  (await uclariOku(uygulamaAdresleri)).filter((uc) => uc.giris === "yonetici");

const istekGonder = async (
  { yontem, yol, uc }: KayitliUc,
  cerez: string,
  govde?: unknown,
): Promise<{ durum: number; kod: string | undefined }> => {
  const yanit = await uc(
    new Request(`http://yerel${yol}`, {
      method: yontem,
      headers: {
        "x-forwarded-for": yeniAdres(),
        cookie: cerez,
        ...(govde === undefined ? {} : { "content-type": "application/json" }),
      },
      ...(govde === undefined || yontem === "GET" ? {} : { body: JSON.stringify(govde) }),
    }),
  );
  const metin = await yanit.text();
  let kod: string | undefined;
  try {
    kod = (JSON.parse(metin) as { hata?: { kod?: string } }).hata?.kod;
  } catch {
    kod = undefined;
  }
  return { durum: yanit.status, kod };
};

const kayitSayisi = async (): Promise<number> =>
  (await vt.select({ n: count() }).from(degisiklikKayitlari))[0]?.n ?? 0;

describe("öteki siteler", () => {
  // Süre sınırı: ~200 yönetici ucu, her biri bir oturum açar; yerelde iki işlemciyle birkaç saniye.
  it("başka sitenin mağaza sahibinin geçerli oturumu hiçbir yönetici ucunu açmaz, hiçbir şey yazılmaz", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const uclar = await yoneticiUclari();
    expect(uclar.length).toBeGreaterThan(100);
    // Denetim boş olmasın: bu sitenin mağaza sahibi aynı yoldan geçer. İlk okuma mağaza ayarlarının başlangıcını yazar,
    // kayıt sayısı ondan sonra alınır.
    const okuma = uclar.find((uc) => uc.baslik === "GET /kapi/yonetici/odeme-yontemleri");
    expect(okuma).toBeDefined();
    if (okuma !== undefined) {
      expect((await istekGonder(okuma, await oturumCerezi(vt, "yonetici", sahip))).durum).toBe(200);
    }
    const once = await kayitSayisi();
    const acilanlar: string[] = [];
    for (const uc of uclar) {
      // Başka sitenin veritabanında açılmış, o sitede geçerli oturum.
      const cerez = await oturumCerezi(oteki, "yonetici", otekiSahip);
      const { durum, kod } = await istekGonder(uc, cerez);
      if (durum !== 401 || kod !== "oturum-yok")
        acilanlar.push(`${uc.baslik}: ${durum} ${String(kod)}`);
    }
    vi.restoreAllMocks();
    expect(acilanlar).toEqual([]);
    expect(await kayitSayisi()).toBe(once);
  }, 60_000);
});

describe("altyapının ayarları", () => {
  const altyapiAdlari = Object.keys(ayarSemasi.shape);
  const kimlikAdlari = Object.keys(kimlikSemasi.shape);

  it("mağaza ayarı şeması altyapı ayarlarıyla ve kimlikle ayrıktır", () => {
    const magaza = Object.keys(magazaAyarSemasi.shape);
    expect(altyapiAdlari.length).toBeGreaterThan(30);
    expect(altyapiAdlari.filter((ad) => magaza.includes(ad))).toEqual([]);
    expect(kimlikAdlari.filter((ad) => magaza.includes(ad))).toEqual([]);
  });

  it("mağaza ayarı servisi altyapı ayarının ve kimlik alanının adını reddeder, hiçbir şey yazmaz", async () => {
    const servis = siteninServisi(siteKlasorunuOku(ornekSite));
    const once = await servis.oku(vt);
    for (const ad of [...altyapiAdlari, ...kimlikAdlari]) {
      await expect(
        servis.degistir(vt, sistemIslemi("test"), { [ad]: "deneme" } as never),
      ).rejects.toThrow(/Bilinmeyen mağaza ayarı/);
    }
    expect(await servis.oku(vt)).toEqual(once);
  });

  // Mağaza sahibi her yazan uca altyapı ayarlarının ve kimliğin adlarıyla gövde gönderir. Uçların şeması bilinmeyen alanı
  // ya reddeder ya atar; ölçülen, sonucun hiçbir yerde görünmemesidir: site klasörü aynı kalır, mağaza ayarlarında ve
  // değişiklik kaydında altyapı ayarının adı geçmez.
  it("yazan hiçbir uç altyapı ayarını ya da kimliği yazmaz", async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const ornekAyarlar = JSON.parse(
      readFileSync(join(ornekSite, "ayarlar.json"), "utf8"),
    ) as object;
    const ornekKimlik = JSON.parse(readFileSync(join(ornekSite, "kimlik.json"), "utf8")) as object;
    const govde = {
      ...Object.fromEntries(altyapiAdlari.map((ad) => [ad, true])),
      ...ornekAyarlar,
      ...ornekKimlik,
      cekirdekSurumu: "99.0.0",
      satisaAcilis: "acik",
      aramaMotorlarinaAcik: true,
      eklentiler: { "kartla-odeme": true, "trendyol-baglantisi": true },
      adresler: { asil: "baska.example" },
    };
    const ozet = klasorOzeti(siteKlasoru);
    const yazanlar = (await yoneticiUclari()).filter((uc) => uc.yontem !== "GET");
    expect(yazanlar.length).toBeGreaterThan(50);
    const sorunlar: string[] = [];
    const durumlar = new Map<number, number>();
    for (const uc of yazanlar) {
      const { durum, kod } = await istekGonder(
        uc,
        await oturumCerezi(vt, "yonetici", sahip),
        govde,
      );
      durumlar.set(durum, (durumlar.get(durum) ?? 0) + 1);
      // Mağaza sahibinin oturumu her uçta geçer: istek kapıdan içeri girer, ölçüm boş kalmaz.
      if (durum >= 500 || kod === "oturum-yok" || kod === "yetki") {
        sorunlar.push(`${uc.baslik}: ${durum} ${String(kod)}`);
      }
    }
    vi.restoreAllMocks();
    expect(sorunlar).toEqual([]);
    expect(durumlar.get(400) ?? 0).toBeGreaterThan(50);
    expect(klasorOzeti(siteKlasoru)).toBe(ozet);
    const anahtarlar = (
      await vt.select({ anahtar: magazaAyarlari.anahtar }).from(magazaAyarlari)
    ).map(({ anahtar }) => anahtar);
    expect(anahtarlar.filter((a) => [...altyapiAdlari, ...kimlikAdlari].includes(a))).toEqual([]);
    const kayitlar = JSON.stringify(await vt.select().from(degisiklikKayitlari));
    expect(kayitlar).not.toContain("99.0.0");
    expect(kayitlar).not.toContain("baska.example");
  }, 120_000);

  // Uygulama çalışırken dosyayı yalnız dosya servisi (DOSYA_KLASORU) ve arka plan sürecinin nabzı yazar: site klasörü
  // yalnız komutlarla ve yayınla değişir (karar 0055). Dosya yazan yeni kod buraya gerekçesiyle eklenir.
  it("çekirdek ve sahip paneli çalışırken site klasörüne yazmaz: dosya yazan kod bilinen iki yerdir", () => {
    const kok = resolve(import.meta.dirname, "../../..");
    const yazanlar = ["cekirdek", "sahip-paneli"].flatMap((klasor) =>
      readdirSync(join(kok, klasor), { recursive: true, encoding: "utf8" })
        .filter((dosya) => /\.(ts|tsx|mts)$/.test(dosya))
        .filter((dosya) => !/(^|\/)(testler|\.next|node_modules)\//.test(dosya))
        .map((dosya) => join(kok, klasor, dosya))
        .filter((dosya) =>
          /\b(writeFile|writeFileSync|appendFile|appendFileSync|createWriteStream|rename|renameSync|copyFile|copyFileSync|cpSync|mkdir|mkdirSync)\b/.test(
            readFileSync(dosya, "utf8"),
          ),
        )
        .map((dosya) => relative(kok, dosya)),
    );
    expect(yazanlar.toSorted()).toEqual([
      "cekirdek/arka-plan-isleri/surec.ts",
      "cekirdek/moduller/dosya/servis.ts",
    ]);
  });
});
