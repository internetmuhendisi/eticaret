// Ölçüm kodları ve çerez bandının kuralları (kart 0370, karar 0219):
// - Ölçüm aracı tema demosunda ve deneme adresinde (asıl adresi olmayan site ya da kutunun deneme adresinden sunduğu
//   site) yüklenmez; sitenin kendi adresinde yüklenir.
// - Bandın ayarı: "olcum-varken" yüklenebilen araç varken, "acik" her zaman, "kapali" hiçbir zaman; bant kapalıyken araç
//   da yoktur. Ayarlar penceresinin grupları yalnız aracı olan gruplardır.
// - Gerçek veritabanıyla panelin değişikliği: kimliklerin yazılması ve kaldırılması, Google Analytics kimliğinin büyük
//   harfe çevrilmesi, kalıba uymayan kimliğin alanın koduyla reddi ve hiçbir şeyin yazılmaması, değişiklik kaydı.
// - Çerez politikası sitede yüklenebilen araçları anar; araç yokken "kullanmaz" der.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { degisiklikKayitlari } from "../../degisiklik-kaydi/model.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { yasalMetniOku } from "../../yasal-metinler/servis.ts";
import { olcumDurumu, olcumKodlariniDegistir, olcumYuklenebilirMi } from "../olcum.ts";

const klasor = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);
const asil = "https://magaza.ornek.test";
const deneme = "https://deneme.ornek.test";
const site = (
  ayarlar: Partial<Site["ayarlar"]> = {},
  adresler: Site["kimlik"]["adresler"] = { canli: asil, deneme },
): Site => ({
  ...klasor,
  kimlik: { ...klasor.kimlik, adresler },
  ayarlar: { ...klasor.ayarlar, ...ayarlar },
});
const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });
const ga = "G-7KX2P4QZ1M";
const meta = "123456789012345";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("ölçümün yüklenebildiği yer", () => {
  it("asıl adreste yüklenir; deneme adresinde ve tema demosunda yüklenmez", () => {
    vi.stubEnv("SITE_ADRESI", "");
    expect(olcumYuklenebilirMi(site())).toBe(true);
    expect(olcumYuklenebilirMi(site({}, { deneme }))).toBe(false);
    expect(olcumYuklenebilirMi(site({ temaDemosu: true }))).toBe(false);
    expect(olcumYuklenebilirMi(site({}, {}))).toBe(false);
    // Kutu kendi adresini söylüyorsa (yerel ortam, testler) o adres sitenin adresidir; deneme adresiyse yüklenmez.
    vi.stubEnv("SITE_ADRESI", `${deneme}/`);
    expect(olcumYuklenebilirMi(site())).toBe(false);
    vi.stubEnv("SITE_ADRESI", "http://localhost:3000");
    expect(olcumYuklenebilirMi(site({}, { deneme }))).toBe(true);
  });

  it("bant ayarı: ölçüm varken, her zaman, kapalı; gruplar yalnız aracı olanlar", () => {
    vi.stubEnv("SITE_ADRESI", "");
    const kodlar = { googleAnalytics: ga };
    expect(olcumDurumu(site(), kodlar)).toEqual({
      araclar: [{ arac: "google-analytics", kimlik: ga, grup: "olcum" }],
      gruplar: ["olcum"],
      bantGorunur: true,
      girilenler: ["google-analytics"],
    });
    expect(olcumDurumu(site(), {})).toMatchObject({ araclar: [], bantGorunur: false });
    expect(olcumDurumu(site({ cerezBandi: "acik" }), {})).toMatchObject({
      araclar: [],
      gruplar: [],
      bantGorunur: true,
    });
    // Bant kapalıyken ziyaretçi izin veremez: araç da yoktur.
    expect(olcumDurumu(site({ cerezBandi: "kapali" }), kodlar)).toMatchObject({
      araclar: [],
      bantGorunur: false,
      girilenler: ["google-analytics"],
    });
    // Deneme adresinde girilen kimlik yüklenmez, bant görünmez.
    expect(olcumDurumu(site({}, { deneme }), kodlar)).toMatchObject({
      araclar: [],
      bantGorunur: false,
    });
    expect(olcumDurumu(site(), { googleAnalytics: ga, metaPiksel: meta }).gruplar).toEqual([
      "olcum",
      "pazarlama",
    ]);
  });
});

describe("panelin değişikliği ve çerez politikası", () => {
  let vt: Veritabani;
  let sil: () => Promise<void>;
  beforeAll(async () => {
    ({ vt, sil } = await denemeSitesiAc("olcum-kodlari"));
  });
  afterAll(async () => {
    await sil();
  });

  const hatasi = async (is: Promise<unknown>) => {
    try {
      await is;
    } catch (hata) {
      if (hata instanceof BilinenHata) return { kod: hata.kod, ayrinti: hata.ayrinti };
      throw hata;
    }
    throw new Error("Hata bekleniyordu.");
  };

  it("kimlikler yazılır, boş alan aracı kaldırır; Google Analytics kimliği büyük harfe çevrilir; kayda girer", async () => {
    const s = site();
    const kim = yonetici();
    expect(
      await olcumKodlariniDegistir(vt, s, kim, {
        googleAnalytics: ` ${ga.toLowerCase()} `,
        metaPiksel: meta,
      }),
    ).toEqual({ googleAnalytics: ga, metaPiksel: meta });
    expect((await siteninServisi(s).oku(vt)).olcumKodlari).toEqual({
      googleAnalytics: ga,
      metaPiksel: meta,
    });
    const kayitlar = await vt
      .select()
      .from(degisiklikKayitlari)
      .where(eq(degisiklikKayitlari.kim_kimligi, kim.kimlik));
    expect(kayitlar.map((k) => k.islem)).toEqual(["magaza-ayari.degisti"]);
    expect(JSON.stringify(kayitlar[0]?.yeni_deger)).toContain(ga);
    expect(
      await olcumKodlariniDegistir(vt, s, yonetici(), { googleAnalytics: "", metaPiksel: meta }),
    ).toEqual({ metaPiksel: meta });
  });

  it("kalıba uymayan kimlik alanın koduyla reddedilir, hiçbir şey yazılmaz", async () => {
    const s = site();
    await olcumKodlariniDegistir(vt, s, yonetici(), { googleAnalytics: ga, metaPiksel: "" });
    for (const [googleAnalytics, metaPiksel, alanlar] of [
      ["G-12", "", ["googleAnalytics"]],
      ["UA-12345-1", "", ["googleAnalytics"]],
      ["<script>", "", ["googleAnalytics"]],
      [ga, "12345", ["metaPiksel"]],
      [ga, "12345678901234a", ["metaPiksel"]],
      ["G-1", "x", ["googleAnalytics", "metaPiksel"]],
    ] as const) {
      expect(
        await hatasi(olcumKodlariniDegistir(vt, s, yonetici(), { googleAnalytics, metaPiksel })),
      ).toEqual({
        kod: "dogrulama",
        ayrinti: alanlar.map((alan) => ({ alan, kod: "olcum-kimligi-bicimi" })),
      });
    }
    expect((await siteninServisi(s).oku(vt)).olcumKodlari).toEqual({ googleAnalytics: ga });
  });

  it("çerez politikası sitede yüklenebilen araçları anar; araç yokken kullanmaz der", async () => {
    vi.stubEnv("SITE_ADRESI", "");
    const s = site();
    await olcumKodlariniDegistir(vt, s, yonetici(), { googleAnalytics: ga, metaPiksel: meta });
    const politika = await yasalMetniOku(vt, s, "cerez-politikasi");
    expect(politika?.eksikler).toEqual([]);
    expect(politika?.html).toContain(
      "Site yalnız izninizle ölçüm ve pazarlama çerezleri kullanır.",
    );
    expect(politika?.html).toContain("Google Analytics (ölçüm) ve Meta pikseli (pazarlama)");
    expect(politika?.html).toContain("12 ay");
    // Deneme adresindeki site ölçüm yüklemez: politika da araç anmaz.
    const denemede = await yasalMetniOku(vt, site({}, { deneme }), "cerez-politikasi");
    expect(denemede?.html).toContain("Site ölçüm ya da pazarlama çerezi kullanmaz.");
    expect(denemede?.html).not.toContain("Google Analytics");
    expect(denemede?.html).not.toContain("12 ay");
  });
});
