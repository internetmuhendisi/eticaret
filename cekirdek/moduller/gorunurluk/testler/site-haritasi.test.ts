// Arama motorları (kart 0372, karar 0222): robots.txt'nin iki metni ve ön kapıyla aynılığı; site haritası gerçek
// veritabanıyla (yalnız dizine giren sayfalar, silinen kayıt çıkar, büyük tür bölünür, adresler asıl adresle).
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import {
  robotsUcu,
  siteHaritasiUcu,
  yoldakiParca,
} from "../../../kapi/herkese-acik/arama-motoru.ts";
import {
  siteHaritasiAdresi,
  siteHaritasiParcaAdresi,
  siteHaritasiParcasiniCoz,
} from "../../../kayitlar/arama-motoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import nextAyari from "../../../uygulama/next.config.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kayitAdresleri, vitrinAdresleri } from "../../../vitrin/adresler.ts";
import { etiketServisi } from "../../etiket/servis.ts";
import { siteninFiyatServisi } from "../../fiyat/servis.ts";
import { sabitSayfaServisi } from "../../icerik/sayfa.ts";
import { icerikServisi } from "../../icerik/servis.ts";
import { kategoriEkle, kategoriSil } from "../../kategori/servis.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { markaServisi } from "../../marka/servis.ts";
import { urunServisi } from "../../urun/servis.ts";
import {
  aramaMotorunaAcikMi,
  kapaliRobotsMetni,
  robotsMetni,
  taranabilenKapiYollari,
  taranmayanYollar,
} from "../arama-motoru.ts";
import { siteHaritasiDizini, siteHaritasiParcasi } from "../site-haritasi.ts";

vi.setConfig({ testTimeout: 60_000 });

const kok = "https://magaza.ornek.test";
const ornek = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);
const siteKur = (ayarlar: Partial<Site["ayarlar"]>): Site => ({
  ...ornek,
  kimlik: { ...ornek.kimlik, adresler: { ...ornek.kimlik.adresler, canli: kok } },
  ayarlar: { ...ornek.ayarlar, saatDilimi: "Europe/Istanbul", ...ayarlar },
});
const site = siteKur({ aramaMotorlarinaAcik: true });

const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
beforeAll(() => {
  ortak[siteAnahtari] = site;
});
afterAll(() => {
  delete ortak[siteAnahtari];
});

const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });
const urunSrv = urunServisi(() => "Europe/Istanbul");
const icerikSrv = icerikServisi(() => "Europe/Istanbul");

const silinecekler: (() => Promise<void>)[] = [];
afterEach(async () => {
  for (const sil of silinecekler.splice(0)) await sil();
});

describe("robots.txt", () => {
  it("kapalı metin bütün siteyi kapatır ve ön kapınınkiyle aynıdır", () => {
    expect(robotsMetni(false, kok)).toBe("User-agent: *\nDisallow: /\n");
    const caddy = readFileSync(
      resolve(import.meta.dirname, "../../../../sunucu/on-kapi/Caddyfile"),
      "utf8",
    );
    const blok =
      /\(arama-kapali\) \{[\s\S]*?handle \/robots\.txt \{\s*respond "([\s\S]*?)" 200/.exec(caddy);
    expect(blok?.[1]).toBe(kapaliRobotsMetni);
  });

  it("açık metin site haritasını mutlak adresle gösterir, panel, kapı, hesap, sepet ve ödemeyi kapatır, görselleri açar", () => {
    const satirlar = robotsMetni(true, kok).split("\n");
    expect(satirlar[0]).toBe("User-agent: *");
    expect(satirlar).not.toContain("Disallow: /");
    for (const yol of [
      "/yonetim",
      "/kapi/",
      "/hesabim",
      "/sepet",
      "/odeme",
      "/siparis-alindi",
      "/giris",
    ]) {
      expect(satirlar, yol).toContain(`Disallow: ${yol}`);
    }
    for (const yol of taranabilenKapiYollari) {
      expect(yol.startsWith("/kapi/")).toBe(true);
      expect(satirlar).toContain(`Allow: ${yol}`);
    }
    expect(satirlar).toContain(`Sitemap: ${kok}${siteHaritasiAdresi}`);
  });

  it("kapatılan yollar dizine giren hiçbir sayfanın başı değildir", () => {
    const acik = [
      vitrinAdresleri.anasayfa,
      vitrinAdresleri.blog,
      kayitAdresleri.kategori("giyim"),
      kayitAdresleri.marka("a"),
      kayitAdresleri.etiket("a"),
      kayitAdresleri.urun("a"),
      kayitAdresleri["blog-yazisi"]("a"),
      kayitAdresleri.sayfa("a"),
      "/yasal/kvkk-aydinlatma",
      siteHaritasiAdresi,
      siteHaritasiParcaAdresi("urunler", 1),
    ];
    for (const yol of acik) {
      expect(
        taranmayanYollar.filter((kapali) => kapali !== "/" && yol.startsWith(kapali)),
        yol,
      ).toEqual([]);
    }
  });

  it("ayar kapalıyken ve tema demosunda kapalıdır", async () => {
    expect(aramaMotorunaAcikMi(siteKur({ aramaMotorlarinaAcik: false }))).toBe(false);
    expect(aramaMotorunaAcikMi(siteKur({ aramaMotorlarinaAcik: true, temaDemosu: true }))).toBe(
      false,
    );
    expect(aramaMotorunaAcikMi(site)).toBe(true);
    const iste = (yol: string) => new Request(`http://yerel/kapi/herkese-acik/${yol}`);
    expect(await (await robotsUcu(iste("robots"))).text()).toBe(robotsMetni(true, kok));
    ortak[siteAnahtari] = siteKur({ aramaMotorlarinaAcik: false });
    try {
      const yanit = await robotsUcu(iste("robots"));
      expect(yanit.headers.get("content-type")).toBe("text/plain; charset=utf-8");
      expect(await yanit.text()).toBe(kapaliRobotsMetni);
      // Site haritası da verilmez; veritabanına gidilmez.
      expect((await siteHaritasiUcu(iste("site-haritasi"))).status).toBe(404);
      expect((await siteHaritasiUcu(iste("site-haritasi?parca=urunler-1.xml"))).status).toBe(404);
    } finally {
      ortak[siteAnahtari] = site;
    }
  });

  it("arama motorlarının bildiği adresler dosyalardan önce kapının uçlarına yönlenir", async () => {
    const yonlendirmeler = await nextAyari.rewrites?.();
    expect(yonlendirmeler).toMatchObject({
      beforeFiles: [
        { source: "/robots.txt", destination: "/kapi/herkese-acik/robots" },
        { source: siteHaritasiAdresi, destination: "/kapi/herkese-acik/site-haritasi" },
        // Parçanın adı yolda kalır (Next.js'in yönlendirmesi sorgu eklemez, ölçüldü).
        { source: "/site-haritasi/:parca", destination: "/kapi/herkese-acik/site-haritasi" },
      ],
    });
  });

  it("parçanın adı yönlendirilen isteğin özgün yolundan okunur", () => {
    expect(yoldakiParca("/site-haritasi/urunler-2.xml")).toBe("urunler-2.xml");
    expect(yoldakiParca("/kapi/herkese-acik/site-haritasi")).toBeUndefined();
    expect(yoldakiParca("/site-haritasi")).toBeUndefined();
  });

  it("parçanın adı tür ve sırayla çözülür, öteki ad bulunamaz", () => {
    expect(siteHaritasiParcasiniCoz("urunler-2.xml")).toEqual({ tur: "urunler", sira: 2 });
    for (const ad of [
      "urunler-0.xml",
      "urunler.xml",
      "yok-1.xml",
      "urunler-1.txt",
      "../urunler-1.xml",
    ]) {
      expect(siteHaritasiParcasiniCoz(ad), ad).toBeNull();
    }
  });
});

const adresleri = (xml: string | null): string[] =>
  [...(xml ?? "").matchAll(/<loc>([^<]*)<\/loc>/g)].map((e) => e[1] ?? "");

describe("site haritası", () => {
  it("yalnız dizine giren sayfaları asıl adresle ve son değişiklik anıyla listeler; silinen kayıt çıkar", async () => {
    const deneme = await denemeSitesiAc("site-haritasi");
    silinecekler.push(deneme.sil);
    const { vt } = deneme;
    const kategori = await kategoriEkle(vt, yonetici(), { ad: "Giyim" });
    const silinecekKategori = await kategoriEkle(vt, yonetici(), { ad: "Eski" });
    const ornekKategori = await kategoriEkle(vt, yonetici(), { ad: "Örnek kategori" });
    await markaServisi.ekle(vt, yonetici(), { ad: "Marka" });
    await etiketServisi.ekle(vt, yonetici(), { ad: "Yeni" });
    const urun = (ad: string, durum: "yayinda" | "taslak" | "gizli" | "arsiv" | "zamanlanmis") =>
      urunSrv.urunEkle(vt, yonetici(), {
        ad,
        vergiSinifi: null,
        durum,
        ...(durum === "zamanlanmis" ? { yayinZamani: "2099-01-01T10:00" } : {}),
        kategoriler: [kategori],
      });
    await urun("Yayındaki", "yayinda");
    await urun("Taslak", "taslak");
    await urun("Gizli", "gizli");
    await urun("Arşiv", "arsiv");
    await urun("Zamanı gelmemiş", "zamanlanmis");
    const ornekUrun = await urun("Örnek", "yayinda");
    const silinecekUrun = await urun("Silinecek", "yayinda");
    // Demodan aktarılmış örnek ürün (karar 0204): sayfası noindex, haritada yok.
    const [iceAktarma] = (
      await vt.execute<{ kimlik: string }>(
        sql`insert into demo_ice_aktarmalari (demo, ornek_veri, durum, isteyen) values ('demo1', true, 'tamamlandi', ${randomUUID()}) returning kimlik`,
      )
    ).rows;
    await vt.execute(
      sql`update urunler set ice_aktarma_kimligi = ${iceAktarma?.kimlik} where kimlik = ${ornekUrun}`,
    );
    // Demodan gelen öteki kayıtlar da haritada yok (bağımsız kontrolün bulgusu).
    await vt.execute(
      sql`update kategoriler set ice_aktarma_kimligi = ${iceAktarma?.kimlik} where kimlik = ${ornekKategori}`,
    );
    await sabitSayfaServisi.sayfaEkle(vt, yonetici(), { baslik: "Hakkımızda", durum: "yayinda" });
    await sabitSayfaServisi.sayfaEkle(vt, yonetici(), { baslik: "Taslak sayfa", durum: "taslak" });
    await icerikSrv.yaziEkle(vt, yonetici(), { baslik: "Yayındaki yazı", durum: "yayinda" });
    await icerikSrv.yaziEkle(vt, yonetici(), { baslik: "Taslak yazı" });

    await kategoriSil(vt, yonetici(), silinecekKategori);
    await urunSrv.urunSil(vt, yonetici(), silinecekUrun);

    const parca = (tur: Parameters<typeof siteHaritasiParcasi>[2], sira = 1) =>
      siteHaritasiParcasi(vt, site, tur, sira, { kok });

    // Blog kapalıyken (varsayılan) ne blog listesi ne yazı.
    expect(adresleri(await parca("sayfalar"))).toEqual([`${kok}/`, `${kok}/sayfa/hakkimizda`]);
    expect(await parca("blog")).toBeNull();
    expect(adresleri(await siteHaritasiDizini(vt, site, { kok }))).toEqual(
      ["sayfalar", "kategoriler", "markalar", "etiketler", "urunler"].map(
        (tur) => `${kok}/site-haritasi/${tur}-1.xml`,
      ),
    );
    expect(adresleri(await parca("kategoriler"))).toEqual([`${kok}/kategori/giyim`]);
    expect(adresleri(await parca("markalar"))).toEqual([`${kok}/marka/marka`]);
    expect(adresleri(await parca("etiketler"))).toEqual([`${kok}/etiket/yeni`]);
    // Ürün: yalnız yayındaki; taslak, gizli, arşiv, zamanı gelmemiş, örnek ve silinmiş yok.
    expect(adresleri(await parca("urunler"))).toEqual([`${kok}/urun/yayindaki`]);
    // Zamanlanmış ürün zamanı gelince girer.
    expect(
      adresleri(
        await siteHaritasiParcasi(vt, site, "urunler", 1, {
          kok,
          an: new Date("2099-01-02T00:00:00Z"),
        }),
      ).sort(),
    ).toEqual([`${kok}/urun/yayindaki`, `${kok}/urun/zamani-gelmemis`].sort());
    // Son değişiklik anı veritabanındaki değerdir.
    const [degisme] = (
      await vt.execute<{ zaman: Date }>(
        sql`select guncellenme_zamani as zaman from urunler where adres_adi = 'yayindaki'`,
      )
    ).rows;
    expect(await parca("urunler")).toContain(
      `<lastmod>${new Date(degisme?.zaman ?? 0).toISOString()}</lastmod>`,
    );
    // Fiyat kendi satırına yazılır; ürünün anı fiyatın anına ilerler (bağımsız kontrolün bulgusu).
    const [birim] = (
      await vt.execute<{ kimlik: string }>(
        sql`select b.kimlik from urun_birimleri b join urunler u on u.kimlik = b.urun_kimligi where u.adres_adi = 'yayindaki'`,
      )
    ).rows;
    await siteninFiyatServisi(site).fiyatYaz(vt, yonetici(), birim?.kimlik ?? "", {
      satisFiyati: 10_000,
    });
    const [fiyatAni] = (
      await vt.execute<{ zaman: Date }>(
        sql`select guncellenme_zamani as zaman from birim_fiyatlari where birim_kimligi = ${birim?.kimlik}`,
      )
    ).rows;
    expect(new Date(fiyatAni?.zaman ?? 0).getTime()).toBeGreaterThan(
      new Date(degisme?.zaman ?? 0).getTime(),
    );
    expect(await parca("urunler")).toContain(
      `<lastmod>${new Date(fiyatAni?.zaman ?? 0).toISOString()}</lastmod>`,
    );

    // Blog açılınca liste ve yalnız yayındaki yazı.
    await siteninServisi(site).degistir(vt, yonetici(), { blogAcik: true }, { kendiIslevi: true });
    expect(adresleri(await parca("sayfalar"))).toEqual([
      `${kok}/`,
      `${kok}/blog`,
      `${kok}/sayfa/hakkimizda`,
    ]);
    expect(adresleri(await parca("blog"))).toEqual([`${kok}/blog/yayindaki-yazi`]);
    expect(adresleri(await siteHaritasiDizini(vt, site, { kok }))).toContain(
      `${kok}/site-haritasi/blog-1.xml`,
    );
  });

  it("büyük tür sınır kadar parçaya bölünür; dizinde olmayan parça bulunamaz", async () => {
    const deneme = await denemeSitesiAc("site-haritasi-bolme");
    silinecekler.push(deneme.sil);
    const { vt } = deneme;
    for (const ad of ["A", "B", "C", "D", "E"]) await kategoriEkle(vt, yonetici(), { ad });
    const dizin = adresleri(await siteHaritasiDizini(vt, site, { kok, parcaEnCok: 2 }));
    expect(dizin.filter((adres) => adres.includes("/kategoriler-"))).toEqual(
      [1, 2, 3].map((sira) => `${kok}/site-haritasi/kategoriler-${sira}.xml`),
    );
    const parcalar = await Promise.all(
      [1, 2, 3].map((sira) =>
        siteHaritasiParcasi(vt, site, "kategoriler", sira, { kok, parcaEnCok: 2 }),
      ),
    );
    const hepsi = parcalar.flatMap(adresleri);
    expect(parcalar.map((p) => adresleri(p).length)).toEqual([2, 2, 1]);
    expect(new Set(hepsi).size).toBe(5);
    expect(
      await siteHaritasiParcasi(vt, site, "kategoriler", 4, { kok, parcaEnCok: 2 }),
    ).toBeNull();
    expect(await siteHaritasiParcasi(vt, site, "urunler", 1, { kok })).toBeNull();
  });
});
