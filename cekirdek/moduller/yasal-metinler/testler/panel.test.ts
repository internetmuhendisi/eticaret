// Yasal metinlerin sürümleri ve panel işlemleri, gerçek veritabanıyla (kart 0368, karar 0217).
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import {
  yasalMetinKaynaklari,
  yasalMetinKodlari,
  yasalSurumNotuSiniri,
} from "../../../kayitlar/yasal-metinler.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { degisiklikKayitlari } from "../../degisiklik-kaydi/model.ts";
import { magazaBilgileriniDegistir } from "../../magaza-ayarlari/bilgiler.ts";
import { musteriler, musteriOnaylari } from "../../musteri/model.ts";
import { musteriKaydet } from "../../musteri/servis.ts";
import { hesapAc } from "../../oturum/servis.ts";
import { yasalMetinKopyalari, yasalMetinSurumleri } from "../model.ts";
import {
  yasalMetinAyrintisi,
  yasalMetinListesi,
  yasalMetniSablonaDondur,
  yasalMetniYayinla,
  yasalSurumGecmisi,
  yasalSurumuOku,
} from "../panel.ts";
import {
  baslangicliSonSurum,
  gecerliYasalSurum,
  onayinMetni,
  sonYasalSurum,
  yasalMetinKilidiAl,
  yasalMetniOku,
} from "../servis.ts";

const site = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);

let vt: Veritabani;
let sil: () => Promise<void>;
let yonetici: DegisikligiYapan;
const yoneticiEpostasi = `yasal-${randomUUID().slice(0, 8)}@ornek.test`;

const bilgiler = (unvan: string) => ({
  magazaAdi: "Deneme Dükkânı",
  iletisimEpostasi: "iletisim@deneme.test",
  iletisimTelefonu: "0312 000 00 00",
  magazaAdresi: {
    ulke: "TR",
    il: "TR-06",
    ilce: "TR-06-007",
    adres: "Deneme Sokak No: 1",
    postaKodu: "06420",
  },
  sosyalHesaplar: [],
  saticiBilgileri: {
    ulke: "TR",
    isletmeTuru: "sirket" as const,
    unvan,
    vergiDairesi: "Kavaklıdere",
    vergiNumarasi: "1111111114",
    mersisNumarasi: "",
    ticaretSicilNumarasi: "",
    kepAdresi: "",
  },
});

beforeAll(async () => {
  vi.stubEnv("SITE_ADRESI", "");
  ({ vt, sil } = await denemeSitesiAc("yasal-panel"));
  const { hesapKimligi } = await vt.transaction((islem) =>
    hesapAc(islem, "yonetici", { eposta: yoneticiEpostasi, sifre: "uzun-bir-sifre-123" }),
  );
  yonetici = { tur: "yonetici", kimlik: hesapKimligi };
  await magazaBilgileriniDegistir(vt, site, yonetici, bilgiler("Deneme Ticaret A.Ş."));
}, 60_000);
afterAll(async () => {
  vi.unstubAllEnvs();
  await sil();
});

const surumSayisi = async (kod: string) =>
  (await vt.select().from(yasalMetinSurumleri).where(eq(yasalMetinSurumleri.metin, kod))).length;

const reddi = (is: Promise<unknown>) =>
  is.then(
    () => undefined,
    (hata: { kod?: string; ayrinti?: unknown }) => ({ kod: hata.kod, ayrinti: hata.ayrinti }),
  );

describe("liste ve ayrıntı", () => {
  it("her metin listede, şablondan sürüm 1 olarak; sürüm bir kez yazılır", async () => {
    const liste = await yasalMetinListesi(vt, site);
    expect(liste.map((m) => [m.kod, m.sira, m.kaynak])).toEqual(
      yasalMetinKodlari.map((kod) => [kod, 1, "sablon"]),
    );
    await yasalMetinListesi(vt, site);
    expect(await surumSayisi("kvkk-aydinlatma")).toBe(1);
    const kayit = await vt
      .select({ islem: degisiklikKayitlari.islem })
      .from(degisiklikKayitlari)
      .where(eq(degisiklikKayitlari.islem, "yasal-metin.baslangic"));
    expect(kayit).toHaveLength(yasalMetinKodlari.length);
  });

  it("ayrıntıda işaretli metin, bilgilerin değerleri ve boş bilgi; şablonla aynı", async () => {
    const ayrinti = await yasalMetinAyrintisi(vt, site, "mesafeli-satis");
    expect(ayrinti?.sablon).toContain("{saticiUnvani}");
    expect(ayrinti?.bilgiler.find((b) => b.bilgi === "saticiUnvani")?.deger).toBe(
      "Deneme Ticaret A.Ş.",
    );
    expect(ayrinti?.bilgiler.find((b) => b.bilgi === "mersisNumarasi")?.deger).toBeNull();
    // Yalnız metinde geçen bilgiler: mesafeli satışta iade talebi süresi yok.
    expect(ayrinti?.bilgiler.some((b) => b.bilgi === "iadeTalebiSuresi")).toBe(false);
    expect(ayrinti?.eksikler).toEqual([]);
    expect(ayrinti?.sablonlaAyni).toBe(true);
    expect(ayrinti?.sablonunYeniSurumuVar).toBe(false);
  });
});

describe("yayın", () => {
  it("yeni sürüm vitrinde geçerli olur, kayda metinsiz girer; eski onay eski metni gösterir", async () => {
    const eski = await yasalMetniOku(vt, site, "uyelik-sozlesmesi");
    // Gerçek kayıt: onay satırı sürüm 1'in kimliğini ve dolu metnin kopyasını alır.
    const musteriEpostasi = `musteri-${randomUUID().slice(0, 8)}@ornek.test`;
    await musteriKaydet(
      vt,
      {
        eposta: musteriEpostasi,
        sifre: "uzun-bir-sifre-123",
        uyelikOnayi: true,
        pazarlamaIzni: false,
      },
      3600,
      site,
    );
    const [onay] = await vt
      .select({
        metinSurumu: musteriOnaylari.metin_surumu,
        metinKopyasi: musteriOnaylari.metin_kopyasi,
      })
      .from(musteriOnaylari)
      .innerJoin(musteriler, eq(musteriler.kimlik, musteriOnaylari.musteri_kimligi))
      .where(
        and(eq(musteriler.eposta, musteriEpostasi), eq(musteriOnaylari.tur, "uyelik-sozlesmesi")),
      );
    expect(onay?.metinSurumu).toBe(eski?.surum.kimlik);
    const yeni = await yasalMetniYayinla(vt, site, yonetici, {
      kod: "uyelik-sozlesmesi",
      gorulen: eski?.surum.kimlik ?? "",
      sablon: "<h3>Yeni bölüm</h3><p>Üyelik {saticiUnvani} ile yapılır.<script>x()</script></p>",
      not: "Kısaltıldı",
    });
    expect(yeni.sira).toBe(2);
    const vitrin = await yasalMetniOku(vt, site, "uyelik-sozlesmesi");
    expect(vitrin?.html).toBe(
      '<h2 id="bolum-1">Yeni bölüm</h2><p>Üyelik Deneme Ticaret A.Ş. ile yapılır.</p>',
    );
    expect(vitrin?.surum).toMatchObject({
      sira: 2,
      kaynak: "magaza",
      sablon_surumu: null,
      not: "Kısaltıldı",
    });
    // Eski onay, mağaza bilgileri sonradan değişse de onay anındaki metni aynen gösterir.
    await magazaBilgileriniDegistir(vt, site, yonetici, bilgiler("Başka Unvan Ltd."));
    expect(await onayinMetni(vt, onay?.metinKopyasi ?? "")).toBe(eski?.html);
    expect(eski?.html).toContain("Deneme Ticaret A.Ş.");
    expect((await yasalMetniOku(vt, site, "uyelik-sozlesmesi"))?.html).toContain(
      "Başka Unvan Ltd.",
    );
    await magazaBilgileriniDegistir(vt, site, yonetici, bilgiler("Deneme Ticaret A.Ş."));
    const [kayit] = await vt
      .select()
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.islem, "yasal-metin.yayinlandi"),
          eq(degisiklikKayitlari.kayit_kimligi, yeni.kimlik),
        ),
      );
    expect(kayit?.kim_kimligi).toBe(yonetici.tur === "sistem" ? null : yonetici.kimlik);
    expect(kayit?.yeni_deger).toEqual({ metin: "uyelik-sozlesmesi", sira: 2, kaynak: "magaza" });
    expect(JSON.stringify(kayit)).not.toContain("Üyelik");
    expect(JSON.stringify(kayit)).not.toContain("Kısaltıldı");
  });

  it("aynı metin notla da yeni sürüm yazmaz, degisiklik-yok alır", async () => {
    const son = await sonYasalSurum(vt, "uyelik-sozlesmesi");
    expect(
      await reddi(
        yasalMetniYayinla(vt, site, yonetici, {
          kod: "uyelik-sozlesmesi",
          gorulen: son?.kimlik ?? "",
          sablon: son?.sablon ?? "",
          not: "Yalnız not",
        }),
      ),
    ).toMatchObject({ kod: "dogrulama", ayrinti: [{ alan: "sablon", kod: "degisiklik-yok" }] });
    expect(await surumSayisi("uyelik-sozlesmesi")).toBe(2);
  });

  it("şablondaki metni aynen yayınlamak kaynağı değiştirmez", async () => {
    const son = await gecerliYasalSurum(vt, site, "cerez-politikasi");
    expect(son?.kaynak).toBe("sablon");
    expect(
      await reddi(
        yasalMetniYayinla(vt, site, yonetici, {
          kod: "cerez-politikasi",
          gorulen: son?.kimlik ?? "",
          sablon: son?.sablon ?? "",
        }),
      ),
    ).toMatchObject({ kod: "dogrulama", ayrinti: [{ alan: "sablon", kod: "degisiklik-yok" }] });
    expect((await sonYasalSurum(vt, "cerez-politikasi"))?.kaynak).toBe("sablon");
  });

  it("ekranın gördüğü sürüm eskiyse çakışır, hiçbir şey yazılmaz", async () => {
    const [ilk] = await vt
      .select()
      .from(yasalMetinSurumleri)
      .where(
        and(eq(yasalMetinSurumleri.metin, "uyelik-sozlesmesi"), eq(yasalMetinSurumleri.sira, 1)),
      );
    expect(
      await reddi(
        yasalMetniYayinla(vt, site, yonetici, {
          kod: "uyelik-sozlesmesi",
          gorulen: ilk?.kimlik ?? "",
          sablon: "<p>Eski ekrandan</p>",
        }),
      ),
    ).toMatchObject({ kod: "cakisma" });
    expect(
      await reddi(
        yasalMetniSablonaDondur(vt, site, yonetici, {
          kod: "uyelik-sozlesmesi",
          gorulen: ilk?.kimlik ?? "",
        }),
      ),
    ).toMatchObject({ kod: "cakisma" });
    expect(await surumSayisi("uyelik-sozlesmesi")).toBe(2);
  });

  it("açık duran yayının arkasındaki yayın metnin kilidinde bekler, son sürümü kilitten sonra okuyup çakışır", async () => {
    const son = await sonYasalSurum(vt, "iade-kosullari");
    let birak = () => {};
    let kilitAlindi = () => {};
    const alindi = new Promise<void>((tamam) => {
      kilitAlindi = tamam;
    });
    const bekle = new Promise<void>((tamam) => {
      birak = tamam;
    });
    try {
      // İlk yayın kendi işleminde metnin kilidini tutar.
      const ilk = vt.transaction(async (islem) => {
        await yasalMetinKilidiAl(islem, "iade-kosullari");
        kilitAlindi();
        await bekle;
        // İlk yayının yazdığı sürüm (yayın gibi kilidin içinde).
        await islem.insert(yasalMetinSurumleri).values({
          metin: "iade-kosullari",
          sira: (son?.sira ?? 0) + 1,
          sablon: "<p>Birinci</p>",
          kaynak: "magaza",
        });
      });
      await Promise.race([alindi, ilk]);
      const ikinci = reddi(
        yasalMetniYayinla(vt, site, yonetici, {
          kod: "iade-kosullari",
          gorulen: son?.kimlik ?? "",
          sablon: "<p>İkinci</p>",
        }),
      );
      await kilitBekleyeniGor(vt);
      birak();
      await ilk;
      expect(await ikinci).toMatchObject({ kod: "cakisma" });
      expect(await surumSayisi("iade-kosullari")).toBe((son?.sira ?? 0) + 1);
      expect((await sonYasalSurum(vt, "iade-kosullari"))?.sablon).toBe("<p>Birinci</p>");
    } finally {
      birak();
    }
  }, 60_000);

  it.each([
    ["boş metin", "<p> </p><script>x</script>", [{ alan: "sablon", kod: "too_small" }]],
    [
      "kayıtta olmayan bilgi",
      "<p>{olmayan}</p>",
      [{ alan: "sablon", kod: "bilgi-bilinmiyor", bilgi: "olmayan" }],
    ],
    ["kapanmamış koşullu parça", "<p>{?kepAdresi}x</p>", [{ alan: "sablon", kod: "kosul-bozuk" }]],
    [
      "iç içe koşullu parça",
      "<p>{?kepAdresi}a{?telefon}b{/}{/}</p>",
      [{ alan: "sablon", kod: "kosul-bozuk" }],
    ],
    [
      "bağlantı adresindeki bilgi",
      '<p><a href="https://{siteAdresi}">x</a></p>',
      [{ alan: "sablon", kod: "isaret-etikette" }],
    ],
    [
      "bloktan taşan koşullu parça",
      "<p>{?kepAdresi}a</p><p>b{/}</p>",
      [{ alan: "sablon", kod: "kosul-bloktan-tasiyor" }],
    ],
    ["çok uzun metin", `<p>${"a".repeat(60_001)}</p>`, [{ alan: "sablon", kod: "too_big" }]],
  ])("%s alanın koduyla reddedilir, hiçbir şey yazılmaz", async (_, sablon, ayrinti) => {
    const son = await sonYasalSurum(vt, "kvkk-aydinlatma");
    expect(
      await reddi(
        yasalMetniYayinla(vt, site, yonetici, {
          kod: "kvkk-aydinlatma",
          gorulen: son?.kimlik ?? "",
          sablon,
        }),
      ),
    ).toEqual({ kod: "dogrulama", ayrinti });
    expect(await surumSayisi("kvkk-aydinlatma")).toBe(son?.sira);
  });

  it("uzun not reddedilir", async () => {
    const son = await sonYasalSurum(vt, "kvkk-aydinlatma");
    expect(
      await reddi(
        yasalMetniYayinla(vt, site, yonetici, {
          kod: "kvkk-aydinlatma",
          gorulen: son?.kimlik ?? "",
          sablon: "<p>Kısa</p>",
          not: "n".repeat(yasalSurumNotuSiniri + 1),
        }),
      ),
    ).toEqual({ kod: "dogrulama", ayrinti: [{ alan: "not", kod: "too_big" }] });
  });
});

describe("şablona dönüş ve geçmiş", () => {
  it("şablona dönüş bugünkü şablonu yeni sürüm olarak yayınlar; ikincisi bir şey yazmaz", async () => {
    const son = await sonYasalSurum(vt, "uyelik-sozlesmesi");
    const donus = await yasalMetniSablonaDondur(vt, site, yonetici, {
      kod: "uyelik-sozlesmesi",
      gorulen: son?.kimlik ?? "",
    });
    expect(donus.sira).toBe(3);
    const ayrinti = await yasalMetinAyrintisi(vt, site, "uyelik-sozlesmesi");
    expect(ayrinti?.sablonlaAyni).toBe(true);
    expect(ayrinti?.surum.kaynak).toBe("sablon");
    await yasalMetniSablonaDondur(vt, site, yonetici, {
      kod: "uyelik-sozlesmesi",
      gorulen: donus.kimlik,
    });
    expect(await surumSayisi("uyelik-sozlesmesi")).toBe(3);
  });

  it("sürüm geçmişi en yeni önce, yayınlayanın e-postası ve onay sayısıyla", async () => {
    const gecmis = await yasalSurumGecmisi(vt, site, "uyelik-sozlesmesi");
    expect(gecmis.map((s) => [s.sira, s.kaynak, s.yayinlayan])).toEqual([
      [3, "sablon", yoneticiEpostasi],
      [2, "magaza", yoneticiEpostasi],
      [1, "sablon", null],
    ]);
    expect(gecmis.find((s) => s.sira === 2)?.not).toBe("Kısaltıldı");
    // Birinci testteki onay sürüm 1'e verildi.
    expect(gecmis.find((s) => s.sira === 1)?.onaySayisi).toBe(1);
    expect(gecmis.find((s) => s.sira === 3)?.onaySayisi).toBe(0);
  });

  it("eski sürüm okunur, geçerli olduğu aralıkla; başka metnin sürümü okunmaz", async () => {
    const gecmis = await yasalSurumGecmisi(vt, site, "uyelik-sozlesmesi");
    const ikinci = gecmis.find((s) => s.sira === 2);
    const ucuncu = gecmis.find((s) => s.sira === 3);
    const okunan = await yasalSurumuOku(vt, site, "uyelik-sozlesmesi", ikinci?.kimlik ?? "");
    expect(okunan).toMatchObject({ sira: 2, baslangic: ikinci?.zaman, bitis: ucuncu?.zaman });
    expect(okunan?.html).toContain("Yeni bölüm");
    expect(
      (await yasalSurumuOku(vt, site, "uyelik-sozlesmesi", ucuncu?.kimlik ?? ""))?.bitis,
    ).toBeNull();
    expect(await yasalSurumuOku(vt, site, "kvkk-aydinlatma", ikinci?.kimlik ?? "")).toBeNull();
  });

  it("aynı anda sekiz okumada ilk sürüm bir kez yazılır", async () => {
    const { vt: ayri, sil: ayriSil } = await denemeSitesiAc("yasal-ilk-surum");
    try {
      const okunanlar = await Promise.all(
        Array.from({ length: 8 }, () => yasalMetniOku(ayri, site, "kvkk-aydinlatma")),
      );
      expect(new Set(okunanlar.map((m) => m?.surum.kimlik)).size).toBe(1);
      expect(
        (
          await ayri
            .select()
            .from(yasalMetinSurumleri)
            .where(eq(yasalMetinSurumleri.metin, "kvkk-aydinlatma"))
        ).length,
      ).toBe(1);
    } finally {
      await ayriSil();
    }
  });

  it("açık duran ilk sürüm yazımının arkasındaki okuma metnin kilidinde bekler, ikinci sürüm 1 yazılmaz", async () => {
    const { vt: ayri, sil: ayriSil } = await denemeSitesiAc("yasal-ilk-kilit");
    let birak = () => {};
    try {
      let kilitAlindi = () => {};
      const alindi = new Promise<void>((tamam) => {
        kilitAlindi = tamam;
      });
      const bekle = new Promise<void>((tamam) => {
        birak = tamam;
      });
      const ilk = ayri.transaction(async (islem) => {
        await yasalMetinKilidiAl(islem, "iade-kosullari");
        kilitAlindi();
        await bekle;
        return baslangicliSonSurum(islem, site, "iade-kosullari");
      });
      // Rakip, ilk işlem kilidi aldıktan sonra başlar (kart 0230).
      await Promise.race([alindi, ilk]);
      const ikinci = yasalMetniOku(ayri, site, "iade-kosullari");
      await kilitBekleyeniGor(ayri);
      birak();
      const [yazilan, okunan] = await Promise.all([ilk, ikinci]);
      expect(okunan?.surum.kimlik).toBe(yazilan?.kimlik);
      expect(
        (
          await ayri
            .select()
            .from(yasalMetinSurumleri)
            .where(eq(yasalMetinSurumleri.metin, "iade-kosullari"))
        ).length,
      ).toBe(1);
    } finally {
      birak();
      await ayriSil();
    }
  }, 60_000);

  it("şablonun yeni sürümü siteye kendiliğinden geçmez, ayrıntı söyler", async () => {
    const { vt: ayri, sil: ayriSil } = await denemeSitesiAc("yasal-eski-sablon");
    try {
      await ayri.insert(yasalMetinSurumleri).values({
        metin: "cerez-politikasi",
        sira: 1,
        sablon: "<p>Eski şablon</p>",
        kaynak: "sablon",
        sablon_surumu: "tr-0",
      });
      const ayrinti = await yasalMetinAyrintisi(ayri, site, "cerez-politikasi");
      expect(ayrinti?.sablon).toBe("<p>Eski şablon</p>");
      expect(ayrinti?.sablonunYeniSurumuVar).toBe(true);
      expect(ayrinti?.sablonlaAyni).toBe(false);
      expect(
        (await yasalMetinListesi(ayri, site)).find((m) => m.kod === "cerez-politikasi")
          ?.sablonunYeniSurumuVar,
      ).toBe(true);
    } finally {
      await ayriSil();
    }
  });
});

describe("veritabanı", () => {
  it("sürümler ve kopyalar değiştirilemez, silinemez, boşaltılamaz", async () => {
    await expect(vt.execute(sql`update yasal_metin_surumleri set zaman = now()`)).rejects.toThrow();
    await expect(vt.execute(sql`delete from yasal_metin_surumleri`)).rejects.toThrow();
    await expect(vt.execute(sql`truncate yasal_metin_surumleri cascade`)).rejects.toThrow();
    await expect(vt.execute(sql`update yasal_metin_kopyalari set zaman = now()`)).rejects.toThrow();
    await expect(vt.execute(sql`delete from yasal_metin_kopyalari`)).rejects.toThrow();
    await expect(vt.execute(sql`truncate yasal_metin_kopyalari cascade`)).rejects.toThrow();
    expect((await vt.select().from(yasalMetinKopyalari)).length).toBeGreaterThan(0);
  });

  it("kaynak denetimi kayıtla aynı; şablon kaynağı şablon sürümü ister", async () => {
    const [denetim] = await vt
      .execute<{ tanim: string }>(
        sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'yasal_metin_surumleri_kaynak'`,
      )
      .then((s) => s.rows);
    expect([...(denetim?.tanim.matchAll(/'([a-z]+)'/g) ?? [])].map((e) => e[1]).sort()).toEqual(
      [...yasalMetinKaynaklari].sort(),
    );
    await expect(
      vt
        .insert(yasalMetinSurumleri)
        .values({ metin: "ticari-ileti", sira: 9, sablon: "<p>x</p>", kaynak: "sablon" }),
    ).rejects.toThrow();
    await expect(
      vt.insert(yasalMetinSurumleri).values({
        metin: "ticari-ileti",
        sira: 9,
        sablon: "<p>x</p>",
        kaynak: "magaza",
        sablon_surumu: "tr-1",
      }),
    ).rejects.toThrow();
  });
});
