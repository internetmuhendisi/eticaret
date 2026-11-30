// Demo içe aktarma gerçek veritabanı ve klasörle (kart 0347, karar 0204, 0208). Paketler testin geçici klasöründedir
// (kok/cekirdek/demolar/<kod>), site şemanın deneme sitesinin (vergi-dolu) ayarlarıyla ve başlangıç içeriği olmadan
// kurulur; mağazanın kendi kayıtları servislerle açılır. Çekirdekte site adı ve sitenin vergi değeri geçmez.
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import sharp from "sharp";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import { sistemIslemi } from "../../../kayitlar/degisiklik-islemleri.ts";
import { demoIceAktarmaAsamalari, demoIceAktarmaDurumlari } from "../../../kayitlar/demo.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { urunSayfasiVerisi } from "../../../vitrin/urun-sayfasi/veri.ts";
import { demolarEkraniVerisi } from "../../../yonetim-paneli/demolar/veri.ts";
import { degisiklikKayitlari } from "../../degisiklik-kaydi/model.ts";
import { dosyalar } from "../../dosya/model.ts";
import { duzenServisi } from "../../duzen/servis.ts";
import { yoneticiler } from "../../ekip/model.ts";
import { rolVer, tamYetkiliYoneticiAc } from "../../ekip/servis.ts";
import { favoriler } from "../../favori/model.ts";
import { fiyatGirisiServisi } from "../../fiyat/giris-degisikligi.ts";
import { blogKategorileri, blogYazilari, sabitSayfalar } from "../../icerik/model.ts";
import { sabitSayfaServisi } from "../../icerik/sayfa.ts";
import { icerikServisi } from "../../icerik/servis.ts";
import { kuponlar } from "../../kampanya/model.ts";
import { kuponServisi } from "../../kampanya/servis.ts";
import { kategoriler, urunKategorileri } from "../../kategori/model.ts";
import { kategoriEkle, kategoriKilidiAl, kategorileriSirala } from "../../kategori/servis.ts";
import { magazaninAdi } from "../../magaza-ayarlari/servis.ts";
import { markalar } from "../../marka/model.ts";
import { menuler } from "../../menu/model.ts";
import { menuEkle, ogeEkle } from "../../menu/servis.ts";
import { musteriler } from "../../musteri/model.ts";
import { odemeOturumlari } from "../../odeme/model.ts";
import { hesapAc } from "../../oturum/servis.ts";
import { ozellikler, urunOzellikDegerleri } from "../../ozellik/model.ts";
import { ozellikServisi } from "../../ozellik/servis.ts";
import { siparisKalemleri, siparisler } from "../../siparis/model.ts";
import { temaServisi } from "../../tema/servis.ts";
import { bosKatalog } from "../../urun/baslangic-semasi.ts";
import { urunBirimleri, urunler } from "../../urun/model.ts";
import { siteninUrunServisi } from "../../urun/servis.ts";
import { siteninVergiServisi } from "../../vergi/servis.ts";
import { panelBildirimleri } from "../../yonetici-bildirimi/model.ts";
import { yorumlar } from "../../yorum/model.ts";
import { demoIceAktarmalari } from "../model.ts";
import { demoServisi } from "../servis.ts";

vi.setConfig({ testTimeout: 120_000 });

const proje = join(import.meta.dirname, "..", "..", "..", "..");
const ornekKlasor = siteKlasorunuOku(
  join(proje, "cekirdek", "ayar-semasi", "testler", "ornek-siteler", "vergi-dolu"),
);
// Fiyat girişinin değişmesi vergi bölgesini mağaza adresinden bulur (karar 0201).
// Satışa açılmamış gerçek mağaza (kart 0373): örnek veri alır.
const ornek: Site = {
  ...ornekKlasor,
  ayarlar: { ...ornekKlasor.ayarlar, satisaAcilis: { durum: "kapali" } },
  baslangic: {
    ...ornekKlasor.baslangic,
    magazaAdresi: {
      ulke: "TR",
      il: "TR-06",
      ilce: "TR-06-007",
      adres: "Deneme Sokak No: 1",
      postaKodu: "06420",
    },
  },
};
const vergiSinifi = ornek.vergiBaslangici.siniflar[0]?.ad ?? "";
const baslangicTemasi = ornek.temalar.find((t) => t.kod === ornek.temaBaslangici.tema);
if (baslangicTemasi === undefined) throw new Error("Deneme sitesinin başlangıç teması yok.");
// Başlangıç içeriği olmayan site: düzen temanınki (kayda başvurmaz).
const siteOlustur = (ayarlar: Partial<Site["ayarlar"]> = {}): Site => ({
  ...ornek,
  ayarlar: { ...ornek.ayarlar, ...ayarlar },
  katalogBaslangici: bosKatalog(),
  katalogGorselleri: {},
  duzenBaslangici: baslangicTemasi.tanim.baslangicDuzeni,
  menuBaslangici: [],
  blogBaslangici: { kategoriler: [], yazilar: [] },
  sayfaBaslangici: [],
  kuponBaslangici: [],
});
const onerilenTema = ornek.temalar.find((t) => t.kod !== ornek.temaBaslangici.tema)?.kod ?? "";

// --- Paketler ---

const kok = mkdtempSync(join(tmpdir(), "demo-ice-aktarma-"));
const siteKlasoru = join(kok, "siteler", "deneme");
const dosyaKlasoru = join(kok, "dosyalar");

const gorselYaz = async (klasor: string, ad: string, kirmizi: number) => {
  const veri = await sharp({
    create: { width: 64, height: 64, channels: 3, background: { r: kirmizi, g: 120, b: 80 } },
  })
    .jpeg()
    .toBuffer();
  writeFileSync(join(klasor, ad), veri);
};

const paketYaz = async (kod: string, parcalar: Record<string, unknown>, gorseller: string[]) => {
  const klasor = join(kok, "cekirdek", "demolar", kod);
  const baslangic = join(klasor, "baslangic");
  mkdirSync(join(baslangic, "gorseller"), { recursive: true });
  writeFileSync(
    join(klasor, "paket.json"),
    JSON.stringify({
      kod,
      ad: `Deneme ${kod}`,
      sektor: "Deneme",
      aciklama: "Deneme paketi.",
      onizleme: gorseller[0],
      // Her görsel ayrı dosya (kart 0348: uç doğru dosyayı verir); tek görselli pakette hepsi aynı.
      gezinti: {
        anaSayfa: gorseller[1] ?? gorseller[0],
        kategori: gorseller[2] ?? gorseller[0],
        urun: gorseller[0],
      },
      onerilenTema,
      dil: ornek.ayarlar.dil,
      paraBirimi: ornek.ayarlar.paraBirimi,
      saatDilimi: ornek.ayarlar.saatDilimi,
      vergiSiniflari: [vergiSinifi],
    }),
  );
  for (const [ad, deger] of Object.entries(parcalar)) {
    writeFileSync(join(baslangic, `${ad}.json`), JSON.stringify(deger));
  }
  for (const [sira, ad] of gorseller.entries()) {
    await gorselYaz(join(baslangic, "gorseller"), ad, 40 * sira);
  }
};

// Paket A: mağazanın kayıtlarıyla adı (Giyim, Rehber) ve adres adı (kupalar, tisort, hakkimizda, ana-menu,
// HOSGELDIN10) çakışan kayıtlar.
const paketA = {
  katalog: {
    kategoriler: [
      { ad: "Giyim", adresAdi: "giyim", gorsel: "kat.jpg" },
      { ad: "Kupalar", adresAdi: "kupalar" },
    ],
    markalar: [{ ad: "Deneme Ses", adresAdi: "deneme-ses" }],
    etiketler: [{ ad: "yeni", adresAdi: "yeni" }],
    ozellikler: [{ ad: "Kumaş", tur: "liste", secenekler: ["Pamuk", "Keten"] }],
    urunler: [
      {
        ad: "Tişört",
        adresAdi: "tisort",
        durum: "yayinda",
        vergiSinifi,
        stokKodu: "DA-1",
        kategoriler: ["giyim"],
        marka: "deneme-ses",
        etiketler: ["yeni"],
        ozellikler: [{ ozellik: "Kumaş", deger: "Pamuk" }],
        fiyat: { satisFiyati: 10000 },
        stok: 5,
        galeri: [{ gorsel: "tisort.jpg", alternatifMetin: "Beyaz tişört" }],
        yorumlar: [{ ad: "Ayşe Yılmaz", puan: 5, metin: "Çok güzel bir tişört." }],
      },
      {
        ad: "Kupa",
        adresAdi: "kupa",
        durum: "yayinda",
        vergiSinifi,
        stokKodu: "DA-2",
        kategoriler: ["kupalar"],
        fiyat: { satisFiyati: 5000 },
        stok: 3,
      },
    ],
  },
  sayfalar: [
    {
      baslik: "Hakkımızda",
      adresAdi: "hakkimizda",
      icerik: "<p>{magazaAdi} hakkında.</p>",
      durum: "yayinda",
    },
  ],
  blog: {
    kategoriler: [{ ad: "Rehber", adresAdi: "rehber" }],
    yazilar: [
      {
        baslik: "İlk yazı",
        adresAdi: "ilk-yazi",
        icerik: "<p>Merhaba.</p>",
        kapak: { gorsel: "kapak.jpg", metin: "Masa" },
        kategori: "rehber",
        durum: "yayinda",
        yayinZamani: "2026-11-10T10:00",
      },
    ],
  },
  kuponlar: [{ kod: "HOSGELDIN10", ad: "Hoş geldin", tur: "yuzde", deger: 10 }],
  menuler: [
    {
      kod: "ana-menu",
      ad: "Ana menü",
      tur: "elle",
      ogeler: [
        { hedef: { tur: "kategori", adresAdi: "giyim" } },
        { hedef: { tur: "urun", adresAdi: "tisort" } },
        { hedef: { tur: "sayfa", adresAdi: "hakkimizda" } },
      ],
    },
  ],
  duzen: {
    "ust-kisim": [{ tur: "menu-satiri", gorunum: "sola-yasli", degerler: { anaMenu: "ana-menu" } }],
    "ana-sayfa": [
      {
        tur: "kategori-kutulari",
        gorunum: "izgara",
        degerler: {
          baslik: "Kategoriler",
          kategoriler: [
            { kategori: "giyim", zemin: "kutu-1" },
            { kategori: "kupalar", zemin: "kutu-2" },
          ],
        },
      },
      {
        tur: "urun-vitrini",
        gorunum: "izgara",
        degerler: { baslik: "Öne çıkanlar", urunler: { tur: "elle", urunler: ["tisort", "kupa"] } },
      },
      { tur: "blog-yazilari", degerler: { baslik: "Blogdan", kategori: "rehber" } },
    ],
    "alt-kisim": [],
  },
};

// Paket B: başka bir demo (geçiş).
const paketB = {
  katalog: {
    kategoriler: [{ ad: "Ev", adresAdi: "ev" }],
    markalar: [],
    etiketler: [],
    ozellikler: [],
    urunler: [
      {
        ad: "Mum",
        adresAdi: "mum",
        durum: "yayinda",
        vergiSinifi,
        kategoriler: ["ev"],
        fiyat: { satisFiyati: 3000 },
        stok: 2,
      },
    ],
  },
  sayfalar: [],
  blog: { kategoriler: [], yazilar: [] },
  kuponlar: [],
  menuler: [
    {
      kod: "ust-menu",
      ad: "Üst menü",
      tur: "elle",
      ogeler: [{ hedef: { tur: "kategori", adresAdi: "ev" } }],
    },
  ],
  duzen: {
    "ust-kisim": [{ tur: "menu-satiri", gorunum: "sola-yasli", degerler: { anaMenu: "ust-menu" } }],
    "ana-sayfa": [
      {
        tur: "kategori-kutulari",
        gorunum: "izgara",
        degerler: { baslik: "Kategoriler", kategoriler: [{ kategori: "ev", zemin: "kutu-1" }] },
      },
    ],
    "alt-kisim": [],
  },
};

// Paket C (kart 0348): stok kodu paketin kendi içinde de çakışır (SK-1 mağazada varsa adayı SK-1-2 paketin öteki
// ürünüdür); blog yazısı sayısı kategori sayısından farklıdır (kartın içerik sayıları).
const paketC = {
  katalog: {
    kategoriler: [{ ad: "Ofis", adresAdi: "ofis" }],
    markalar: [],
    etiketler: [],
    ozellikler: [],
    urunler: [
      {
        ad: "Defter",
        adresAdi: "defter",
        durum: "yayinda",
        vergiSinifi,
        stokKodu: "SK-1",
        kategoriler: ["ofis"],
      },
      {
        ad: "Kalem",
        adresAdi: "kalem",
        durum: "yayinda",
        vergiSinifi,
        stokKodu: "SK-1-2",
        kategoriler: ["ofis"],
      },
    ],
  },
  sayfalar: [],
  blog: {
    kategoriler: [],
    yazilar: [
      { baslik: "Ofis bir", adresAdi: "ofis-bir", icerik: "<p>Bir.</p>", durum: "taslak" },
      { baslik: "Ofis iki", adresAdi: "ofis-iki", icerik: "<p>İki.</p>", durum: "taslak" },
    ],
  },
  kuponlar: [],
  menuler: [],
  duzen: { "ust-kisim": [], "ana-sayfa": [], "alt-kisim": [] },
};

beforeAll(async () => {
  mkdirSync(siteKlasoru, { recursive: true });
  mkdirSync(dosyaKlasoru, { recursive: true });
  await paketYaz("deneme-a", paketA, ["kat.jpg", "tisort.jpg", "kapak.jpg"]);
  await paketYaz("deneme-b", paketB, ["mum.jpg"]);
  await paketYaz("deneme-c", paketC, ["ofis.jpg"]);
});
afterAll(() => rmSync(kok, { recursive: true, force: true }));

// --- Mağaza ---

const yonetici = { tur: "yonetici" as const, kimlik: randomUUID() };
const silinecekler: (() => Promise<void>)[] = [];
afterEach(async () => {
  await Promise.all(silinecekler.splice(0).map((sil) => sil()));
});

const servisKur = (site: Site, secenekler: Parameters<typeof demoServisi>[2] = {}) =>
  demoServisi(
    () => site,
    () => siteKlasoru,
    { klasor: () => dosyaKlasoru, ...secenekler },
  );

// Açık mağaza: kendi kategorisi (adı "GİYİM", demonun "Giyim"iyle aynı ad), adres adı demonun kupalar'ıyla aynı
// kategorisi, adres adı demonun tisort'uyla aynı ürünü, "ana-menu" menüsü, "Rehber" blog kategorisi, "hakkimizda"
// sayfası ve "HOSGELDIN10" kuponu.
const magazaAc = async (site: Site = siteOlustur()) => {
  const deneme = await denemeSitesiAc("demo");
  silinecekler.push(deneme.sil);
  const { vt } = deneme;
  await temaServisi(() => site).temaDurumu(vt);
  await duzenServisi(() => site).duzenOku(vt);
  await magazaninAdi(vt, site);
  await vt.transaction((islem) => siteninVergiServisi(site).tabloyuOku(islem));
  await vt
    .insert(yoneticiler)
    .values({ eposta: `y-${randomUUID().slice(0, 6)}@ornek.test`, sifre_ozeti: "x" });
  const giyim = await kategoriEkle(vt, yonetici, { ad: "GİYİM", adresAdi: "giyim" });
  const ayakkabi = await kategoriEkle(vt, yonetici, { ad: "Ayakkabı", adresAdi: "kupalar" });
  // Demonun "Kumaş"ıyla aynı ad ve tür, demonun bütün seçenekleri var (harf büyüklüğü farklı).
  const kumas = await ozellikServisi.ekle(vt, yonetici, {
    ad: "KUMAŞ",
    tur: "liste",
    secenekler: ["pamuk", "keten", "İpek"],
  });
  const urun = await siteninUrunServisi(site).urunEkle(vt, yonetici, {
    ad: "Mağazanın ürünü",
    adresAdi: "tisort",
    durum: "yayinda",
    vergiSinifi: null,
    kategoriler: [giyim],
  });
  const menu = await menuEkle(vt, yonetici, {
    kod: "ana-menu",
    ad: "Mağazanın menüsü",
    tur: "elle",
  });
  const icerik = icerikServisi(() => site.ayarlar.saatDilimi);
  const rehber = await icerik.kategoriEkle(vt, yonetici, {
    ad: "Rehber",
    adresAdi: "rehber-magaza",
  });
  const sayfa = await sabitSayfaServisi.sayfaEkle(vt, yonetici, {
    baslik: "Biz kimiz",
    adresAdi: "hakkimizda",
    icerik: "<p>Mağaza.</p>",
    durum: "yayinda",
  });
  const kupon = await vt.transaction((islem) =>
    kuponServisi(site).ekle(islem, yonetici, {
      kod: "HOSGELDIN10",
      tur: "tutar",
      deger: 1000,
      kapsam: "hepsi",
    }),
  );
  return {
    vt,
    site,
    magaza: {
      giyim,
      ayakkabi,
      kumas,
      urun,
      menu,
      rehber: rehber.kimlik,
      sayfa: sayfa.kimlik,
      kupon,
    },
  };
};

// Mağaza sahibinin korunan ayarları ve kendi kayıtları (karar 0204'ün listesi).
const korunanlar = async (vt: Veritabani) => {
  const tablolar = [
    "magaza_ayarlari",
    "vergi_siniflari",
    "vergi_oranlari",
    "eposta_metinleri",
    "yoneticiler",
    "yonetici_rolleri",
    "roller",
  ];
  const sonuc: Record<string, unknown> = {};
  for (const tablo of tablolar) {
    sonuc[tablo] = (await vt.execute(sql`select * from ${sql.identifier(tablo)} order by 1`)).rows;
  }
  for (const tablo of [
    "urunler",
    "kategoriler",
    "markalar",
    "etiketler",
    "ozellikler",
    "menuler",
    "menu_ogeleri",
    "blog_kategorileri",
    "blog_yazilari",
    "sabit_sayfalar",
    "kuponlar",
    "urun_kategorileri",
    "urun_birimleri",
    "birim_fiyatlari",
    "birim_stoklari",
    "urun_galerisi",
    "urun_ozellik_degerleri",
    "ozellik_secenekleri",
    "kupon_kapsami",
  ]) {
    const magazaUrunu = sql`urun_kimligi in (select kimlik from urunler where ice_aktarma_kimligi is null)`;
    const magazaBirimi = sql`birim_kimligi in (select b.kimlik from urun_birimleri b join urunler u on u.kimlik = b.urun_kimligi where u.ice_aktarma_kimligi is null)`;
    const kosul =
      tablo === "menu_ogeleri"
        ? sql`menu_kimligi in (select kimlik from menuler where ice_aktarma_kimligi is null)`
        : tablo === "birim_fiyatlari" || tablo === "birim_stoklari"
          ? magazaBirimi
          : tablo === "ozellik_secenekleri"
            ? sql`ozellik_kimligi in (select kimlik from ozellikler where ice_aktarma_kimligi is null)`
            : tablo === "kupon_kapsami"
              ? sql`kupon_kimligi in (select kimlik from kuponlar where ice_aktarma_kimligi is null)`
              : [
                    "urun_kategorileri",
                    "urun_birimleri",
                    "urun_galerisi",
                    "urun_ozellik_degerleri",
                  ].includes(tablo)
                ? magazaUrunu
                : sql`ice_aktarma_kimligi is null`;
    sonuc[tablo] = (
      await vt.execute(sql`select * from ${sql.identifier(tablo)} where ${kosul} order by 1`)
    ).rows;
  }
  return sonuc;
};

const isteVeCalistir = async (
  vt: Veritabani,
  servis: ReturnType<typeof servisKur>,
  girdi: { demo: string; ornekVeri: boolean; temaDegissin?: boolean },
) => {
  const { kimlik } = await servis.iste(
    vt,
    yonetici,
    { temaDegissin: false, ...girdi },
    async () => undefined,
  );
  expect(await servis.calistir(vt, kimlik)).toBe("tamamlandi");
  return kimlik;
};

const isaretliSayisi = async (vt: Veritabani, iceAktarma: string) => {
  const sonuc: Record<string, number> = {};
  for (const [ad, tablo] of Object.entries({
    urunler,
    kategoriler,
    markalar,
    ozellikler,
    menuler,
    blogYazilari,
    blogKategorileri,
    sabitSayfalar,
    kuponlar,
  })) {
    const [satir] = await vt
      .select({ adet: count() })
      .from(tablo)
      .where(and(eq(tablo.ice_aktarma_kimligi, iceAktarma), isNull(tablo.silinme_zamani)));
    sonuc[ad] = satir?.adet ?? 0;
  }
  return sonuc;
};

const sonDuzen = async (vt: Veritabani, site: Site) =>
  (await duzenServisi(() => site).duzenOku(vt)).duzen;

describe("kayıt", () => {
  it("veritabanının durum denetimi kayıttaki durumlarla aynı", async () => {
    const { vt } = await magazaAc();
    const [satir] = (
      await vt.execute<{ tanim: string }>(
        sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'demo_ice_aktarmalari_durum'`,
      )
    ).rows;
    const veritabanindakiler = [...(satir?.tanim ?? "").matchAll(/'([a-z-]+)'/g)].map((e) => e[1]);
    expect(veritabanindakiler.sort()).toEqual([...demoIceAktarmaDurumlari].sort());
  });
});

describe("örnek verili içe aktarma", () => {
  it("katalogu, sayfaları, blogu, kuponları, menüleri ve düzeni yazar; mağazanın kayıtları ve ayarları değişmez", async () => {
    const { vt, site, magaza } = await magazaAc();
    const servis = servisKur(site);
    const once = await korunanlar(vt);
    const [kayitOnce] = await vt.select({ adet: count() }).from(degisiklikKayitlari);
    const kimlik = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });

    expect(await korunanlar(vt)).toEqual(once);
    // Aynı adlı kategori ve blog kategorisi mağazanınkine bağlandı: demonunki yazılmadı.
    expect(await isaretliSayisi(vt, kimlik)).toEqual({
      urunler: 2,
      kategoriler: 1,
      markalar: 1,
      ozellikler: 0,
      menuler: 1,
      blogYazilari: 1,
      blogKategorileri: 0,
      sabitSayfalar: 1,
      kuponlar: 1,
    });
    const demoUrunleri = await vt
      .select({ kimlik: urunler.kimlik, ad: urunler.ad, adresAdi: urunler.adres_adi })
      .from(urunler)
      .where(eq(urunler.ice_aktarma_kimligi, kimlik))
      .orderBy(urunler.adres_adi);
    // Ad metin dosyasındaki ekle; mağazanın kullandığı adres adı sayı aldı.
    expect(demoUrunleri.map((u) => [u.ad, u.adresAdi])).toEqual([
      ["Kupa (örnek)", "kupa"],
      ["Tişört (örnek)", "tisort-2"],
    ]);
    const tisort = demoUrunleri.find((u) => u.adresAdi === "tisort-2")?.kimlik ?? "";
    const tisortKategorileri = await vt
      .select({ kategori: urunKategorileri.kategori_kimligi })
      .from(urunKategorileri)
      .where(eq(urunKategorileri.urun_kimligi, tisort));
    expect(tisortKategorileri).toEqual([{ kategori: magaza.giyim }]);
    // Özellik değeri mağazanın aynı adlı özelliğine ve seçeneğine bağlandı.
    const tisortOzellikleri = await vt
      .select({ ozellik: urunOzellikDegerleri.ozellik_kimligi })
      .from(urunOzellikDegerleri)
      .where(eq(urunOzellikDegerleri.urun_kimligi, tisort));
    expect(tisortOzellikleri).toEqual([{ ozellik: magaza.kumas }]);
    const [kupalar] = await vt
      .select({ kimlik: kategoriler.kimlik, adresAdi: kategoriler.adres_adi })
      .from(kategoriler)
      .where(eq(kategoriler.ice_aktarma_kimligi, kimlik));
    expect(kupalar?.adresAdi).toBe("kupalar-2");
    // Örnek yorumlar aktarılmaz.
    expect((await vt.select({ adet: count() }).from(yorumlar))[0]?.adet).toBe(0);
    const [sayfa] = await vt
      .select({ adresAdi: sabitSayfalar.adres_adi, icerik: sabitSayfalar.icerik })
      .from(sabitSayfalar)
      .where(eq(sabitSayfalar.ice_aktarma_kimligi, kimlik));
    expect(sayfa?.adresAdi).toBe("hakkimizda-2");
    expect(sayfa?.icerik).toContain(await magazaninAdi(vt, site));
    const [yazi] = await vt
      .select({ kategori: blogYazilari.kategori_kimligi })
      .from(blogYazilari)
      .where(eq(blogYazilari.ice_aktarma_kimligi, kimlik));
    expect(yazi?.kategori).toBe(magaza.rehber);
    const [kupon] = await vt
      .select({ kod: kuponlar.kod })
      .from(kuponlar)
      .where(eq(kuponlar.ice_aktarma_kimligi, kimlik));
    expect(kupon?.kod).toBe("HOSGELDIN102");
    const [menu] = await vt
      .select({ kod: menuler.kod })
      .from(menuler)
      .where(eq(menuler.ice_aktarma_kimligi, kimlik));
    expect(menu?.kod).toBe("ana-menu-2");

    // Düzen: menü yeni koduna, kategoriler kimliklere, blog bölümü mağazanın kategorisinin adres adına bağlı.
    const duzen = await sonDuzen(vt, site);
    expect(duzen["ust-kisim"][0]?.degerler).toEqual({ anaMenu: "ana-menu-2" });
    expect(duzen["ana-sayfa"].map((b) => b.tur)).toEqual([
      "kategori-kutulari",
      "urun-vitrini",
      "blog-yazilari",
    ]);
    expect(duzen["ana-sayfa"][0]?.degerler["kategoriler"]).toEqual([
      { kategori: magaza.giyim, zemin: "kutu-1" },
      { kategori: kupalar?.kimlik, zemin: "kutu-2" },
    ]);
    expect(duzen["ana-sayfa"][2]?.degerler["kategori"]).toBe("rehber-magaza");

    // Değişiklik kaydı: tek özet satırı, sayılarla.
    const kayitlar = await vt
      .select()
      .from(degisiklikKayitlari)
      .orderBy(degisiklikKayitlari.zaman)
      .offset(kayitOnce?.adet ?? 0);
    expect(kayitlar.map((k) => k.islem)).toEqual(["demo.ice-aktarildi"]);
    expect(kayitlar[0]?.yeni_deger).toMatchObject({
      demo: "deneme-a",
      yazilan: { urun: 2, kategori: 1, menu: 1, kupon: 1 },
    });
    const [satir] = await vt
      .select()
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(satir?.durum).toBe("tamamlandi");
  });
});

describe("stok kodu çakışması (kart 0348)", () => {
  it("mağazada kullanılan stok kodu sayı alır (harf ayrımsız, sonraki boş sayı); çakışmayan kod ve mağazanınki değişmez", async () => {
    const { vt, site } = await magazaAc();
    const urunServisi = siteninUrunServisi(site);
    for (const [ad, stokKodu] of [
      ["Mağazanın tişörtü", "da-1"],
      ["Mağazanın ikinci kodu", "DA-1-2"],
    ] as const) {
      await urunServisi.urunEkle(vt, yonetici, {
        ad,
        durum: "yayinda",
        vergiSinifi: null,
        stokKodu,
      });
    }
    const servis = servisKur(site);
    const kimlik = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const kodlar = await vt
      .select({
        ad: urunler.ad,
        stokKodu: urunBirimleri.stok_kodu,
        isaret: urunler.ice_aktarma_kimligi,
      })
      .from(urunBirimleri)
      .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
      .where(and(isNull(urunBirimleri.silinme_zamani), isNotNull(urunBirimleri.stok_kodu)));
    const kodu = (ad: string) => kodlar.find((k) => k.ad.startsWith(ad))?.stokKodu;
    expect(kodu("Tişört")).toBe("DA-1-3");
    expect(kodu("Kupa")).toBe("DA-2");
    expect(kodu("Mağazanın tişörtü")).toBe("da-1");
    expect(kodu("Mağazanın ikinci kodu")).toBe("DA-1-2");
    expect(
      kodlar
        .filter((k) => k.isaret === kimlik)
        .map((k) => k.stokKodu)
        .sort(),
    ).toEqual(["DA-1-3", "DA-2"]);
  });
});

describe("stok kodu çakışması: paketin içinde (kart 0348)", () => {
  it("adayı paketin öteki ürününün kodu olan stok kodu bir sonraki sayıyı alır; paketin ürünü kendi kodunu korur", async () => {
    const { vt, site } = await magazaAc();
    await siteninUrunServisi(site).urunEkle(vt, yonetici, {
      ad: "Mağazanın defteri",
      durum: "yayinda",
      vergiSinifi: null,
      stokKodu: "sk-1",
    });
    const kimlik = await isteVeCalistir(vt, servisKur(site), { demo: "deneme-c", ornekVeri: true });
    const kodlar = await vt
      .select({ ad: urunler.ad, stokKodu: urunBirimleri.stok_kodu })
      .from(urunBirimleri)
      .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
      .where(and(isNull(urunBirimleri.silinme_zamani), eq(urunler.ice_aktarma_kimligi, kimlik)));
    expect(Object.fromEntries(kodlar.map((k) => [k.ad.split(" ")[0], k.stokKodu]))).toEqual({
      Defter: "SK-1-3",
      Kalem: "SK-1-2",
    });
  });
});

describe("örnek verisiz içe aktarma", () => {
  it("yalnız menüleri ve düzeni yazar; düzen mağazanın aynı adlı kayıtlarına bağlanır, karşılığı olmayan bağ düşer", async () => {
    const { vt, site, magaza } = await magazaAc();
    const once = await korunanlar(vt);
    const kimlik = await isteVeCalistir(vt, servisKur(site), {
      demo: "deneme-a",
      ornekVeri: false,
    });
    expect(await korunanlar(vt)).toEqual(once);
    expect(await isaretliSayisi(vt, kimlik)).toEqual({
      urunler: 0,
      kategoriler: 0,
      markalar: 0,
      ozellikler: 0,
      menuler: 1,
      blogYazilari: 0,
      blogKategorileri: 0,
      sabitSayfalar: 0,
      kuponlar: 0,
    });
    const duzen = await sonDuzen(vt, site);
    // Kategori kutularında yalnız mağazanın Giyim'i kaldı; elle seçilen ürünleri olmayan ürün vitrini düştü.
    expect(duzen["ana-sayfa"].map((b) => b.tur)).toEqual(["kategori-kutulari", "blog-yazilari"]);
    expect(duzen["ana-sayfa"][0]?.degerler["kategoriler"]).toEqual([
      { kategori: magaza.giyim, zemin: "kutu-1" },
    ]);
    expect(duzen["ana-sayfa"][1]?.degerler["kategori"]).toBe("rehber-magaza");
    // Menünün mağazada karşılığı olmayan öğeleri (ürün, sayfa) yazılmadı.
    const ogeler = await vt.execute<{ hedef_turu: string }>(
      sql`select hedef_turu from menu_ogeleri where menu_kimligi in (select kimlik from menuler where ice_aktarma_kimligi = ${kimlik}) order by sira`,
    );
    expect(ogeler.rows.map((o) => o.hedef_turu)).toEqual(["kategori"]);
  });
});

describe("geçiş ve geri dönüş", () => {
  it("başka demoya geçişte yalnız dokunulmamış örnekler kalkar", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const urunleri = await vt
      .select({ kimlik: urunler.kimlik, adresAdi: urunler.adres_adi })
      .from(urunler)
      .where(eq(urunler.ice_aktarma_kimligi, a));
    const kupa = urunleri.find((u) => u.adresAdi === "kupa")?.kimlik ?? "";
    const tisort = urunleri.find((u) => u.adresAdi === "tisort-2")?.kimlik ?? "";
    // Ürün sayfası örnek ürünü işaretler (uyarı ve arama motorlarına kapalılık, karar 0204).
    expect((await urunSayfasiVerisi(vt, site, kupa))?.ornek).toBe(true);
    // Mağaza sahibi kupayı değiştirdi: işaret kalkar, kupa mağazanın olur.
    await siteninUrunServisi(site).urunDegistir(vt, yonetici, kupa, { ad: "Benim kupam" });
    expect((await urunSayfasiVerisi(vt, site, kupa))?.ornek).toBe(false);
    const [kupaSatiri] = await vt
      .select({ isaret: urunler.ice_aktarma_kimligi })
      .from(urunler)
      .where(eq(urunler.kimlik, kupa));
    expect(kupaSatiri?.isaret).toBeNull();
    // Tişörtü bir müşteri favoriledi: kaldırılmaz, favori bozulmaz.
    const [musteri] = await vt
      .insert(musteriler)
      .values({ eposta: `d-${randomUUID().slice(0, 6)}@ornek.test`, sifre_ozeti: "x" })
      .returning({ kimlik: musteriler.kimlik });
    await vt
      .insert(favoriler)
      .values({ musteri_kimligi: musteri?.kimlik ?? "", urun_kimligi: tisort });

    const b = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    const kalanlar = await vt
      .select({ adresAdi: urunler.adres_adi, isaret: urunler.ice_aktarma_kimligi })
      .from(urunler)
      .where(isNull(urunler.silinme_zamani))
      .orderBy(urunler.adres_adi);
    expect(kalanlar).toEqual([
      { adresAdi: "kupa", isaret: null },
      { adresAdi: "mum", isaret: b },
      { adresAdi: "tisort", isaret: null },
      { adresAdi: "tisort-2", isaret: a },
    ]);
    expect((await vt.select({ adet: count() }).from(favoriler))[0]?.adet).toBe(1);
    // A'nın menüsü, sayfası, blog yazısı ve kuponu kalktı; kalan tişörtün markası kaldı.
    const aKalan = await isaretliSayisi(vt, a);
    expect(aKalan).toMatchObject({
      menuler: 0,
      sabitSayfalar: 0,
      blogYazilari: 0,
      kuponlar: 0,
      markalar: 1,
    });
    // Kupalar kategorisine mağazanın kupası bağlı: kalır.
    expect(aKalan["kategoriler"]).toBe(1);
  });

  it("sipariş ve yorum almış örnek ürün geçişte kalır; sipariş kalemi ve yorum bozulmaz", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const urunleri = await vt
      .select({ kimlik: urunler.kimlik, adresAdi: urunler.adres_adi })
      .from(urunler)
      .where(eq(urunler.ice_aktarma_kimligi, a));
    const kupa = urunleri.find((u) => u.adresAdi === "kupa")?.kimlik ?? "";
    const tisort = urunleri.find((u) => u.adresAdi === "tisort-2")?.kimlik ?? "";
    const [birim] = await vt
      .select({ kimlik: urunBirimleri.kimlik })
      .from(urunBirimleri)
      .where(eq(urunBirimleri.urun_kimligi, kupa));
    const [oturum] = await vt
      .insert(odemeOturumlari)
      .values({
        eposta: "kisi@ornek.test",
        teslimat: {} as never,
        fatura: {} as never,
        kalemler: [],
        toplam: 0,
        para_birimi: site.ayarlar.paraBirimi,
        onaylar: [],
        bitis_zamani: new Date(Date.now() + 60_000),
      })
      .returning({ kimlik: odemeOturumlari.kimlik });
    const [siparis] = await vt
      .insert(siparisler)
      .values({
        numara: `D-${randomUUID().slice(0, 8)}`,
        oturum_kimligi: oturum?.kimlik ?? "",
        eposta: "kisi@ornek.test",
        teslimat: {} as never,
        fatura: {} as never,
        onaylar: [],
        odeme_yontemi: "havale",
        odeme_son_zamani: new Date(Date.now() + 86_400_000),
        durum: "odeme-bekleniyor",
        para_birimi: site.ayarlar.paraBirimi,
        gosterim: "vergi-dahil",
        ara_toplam: 5000,
        kargo_turu: "yok",
        kargo_tutari: 0,
        vergi_toplami: 0,
        toplam: 5000,
        vergi_dokumu: [] as never,
        erisim_ozeti: "deneme",
      })
      .returning({ kimlik: siparisler.kimlik });
    await vt.insert(siparisKalemleri).values({
      siparis_kimligi: siparis?.kimlik ?? "",
      sira: 1,
      birim_kimligi: birim?.kimlik ?? "",
      urun_kimligi: kupa,
      urun_adi: "Kupa (örnek)",
      secim: [],
      adet: 1,
      birim_tutari: 5000,
      tutar: 5000,
      vergisiz: 4167,
      vergi: 833,
      vergi_oranlari: [],
    });
    await vt.insert(yorumlar).values({
      urun_kimligi: tisort,
      puan: 5,
      metin: "Güzel.",
      ad: "Ayşe Y.",
      durum: "yayinda",
    });
    const kalemOnce = await vt.select().from(siparisKalemleri);
    const yorumOnce = await vt.select().from(yorumlar);
    await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    const kalanlar = await vt
      .select({ kimlik: urunler.kimlik })
      .from(urunler)
      .where(and(eq(urunler.ice_aktarma_kimligi, a), isNull(urunler.silinme_zamani)));
    expect(kalanlar.map((u) => u.kimlik).sort()).toEqual([kupa, tisort].sort());
    expect(await vt.select().from(siparisKalemleri)).toEqual(kalemOnce);
    expect(await vt.select().from(yorumlar)).toEqual(yorumOnce);
  });

  it("geri dönüş içe aktarmadan önceki düzeni ve temayı getirir, örnekleri kaldırır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const tema = temaServisi(() => site);
    const duzenOnce = await sonDuzen(vt, site);
    const temaOnce = await tema.temaDurumu(vt);
    const once = await korunanlar(vt);
    const kimlik = await isteVeCalistir(vt, servis, {
      demo: "deneme-a",
      ornekVeri: true,
      temaDegissin: true,
    });
    expect((await tema.temaDurumu(vt)).tema).toBe(onerilenTema);
    await servis.geriAl(vt, yonetici, kimlik);
    expect((await tema.temaDurumu(vt)).tema).toBe(temaOnce.tema);
    expect((await tema.temaDurumu(vt)).ayarlar).toEqual(temaOnce.ayarlar);
    const duzenSonra = await sonDuzen(vt, site);
    expect(JSON.parse(JSON.stringify(duzenSonra))).toEqual(JSON.parse(JSON.stringify(duzenOnce)));
    expect(await isaretliSayisi(vt, kimlik)).toEqual({
      urunler: 0,
      kategoriler: 0,
      markalar: 0,
      ozellikler: 0,
      menuler: 0,
      blogYazilari: 0,
      blogKategorileri: 0,
      sabitSayfalar: 0,
      kuponlar: 0,
    });
    // Örneklerin silinmesi silme işaretidir: mağazanın tabloları (yalnız işaretsiz satırlar) aynı.
    expect(await korunanlar(vt)).toEqual(once);
    const [satir] = await vt
      .select({ durum: demoIceAktarmalari.durum })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(satir?.durum).toBe("geri-alindi");
  });

  it("geçişten sonra geri dönüş önceki demoyu getirir; ondan sonra önceki demo da geri alınabilir", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const duzenOnce = await sonDuzen(vt, site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const aSonrasi = await isaretliSayisi(vt, a);
    const aDuzeni = await sonDuzen(vt, site);
    const b = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    expect((await isaretliSayisi(vt, a))["urunler"]).toBe(0);
    await servis.geriAl(vt, yonetici, b);
    expect(await isaretliSayisi(vt, a)).toEqual(aSonrasi);
    expect((await isaretliSayisi(vt, b))["urunler"]).toBe(0);
    const duzen = await sonDuzen(vt, site);
    expect(JSON.parse(JSON.stringify(duzen))).toEqual(JSON.parse(JSON.stringify(aDuzeni)));
    // Düzenin menüsü ve kategorileri canlı.
    const menuKodu = duzen["ust-kisim"][0]?.degerler["anaMenu"];
    const [menu] = await vt
      .select({ kimlik: menuler.kimlik })
      .from(menuler)
      .where(and(eq(menuler.kod, String(menuKodu)), isNull(menuler.silinme_zamani)));
    expect(menu).toBeDefined();
    const ogeler = await vt.execute<{ adet: number }>(
      sql`select count(*)::int as adet from menu_ogeleri where menu_kimligi = ${menu?.kimlik} and silinme_zamani is null`,
    );
    expect(ogeler.rows[0]?.adet).toBe(3);
    const kutular = duzen["ana-sayfa"][0]?.degerler["kategoriler"] as { kategori: string }[];
    for (const { kategori } of kutular) {
      const [satir] = await vt
        .select({ silinme: kategoriler.silinme_zamani })
        .from(kategoriler)
        .where(eq(kategoriler.kimlik, kategori));
      expect(satir?.silinme).toBeNull();
    }
    const tisortBirimleri = await vt.execute<{ adet: number }>(
      sql`select count(*)::int as adet from urun_birimleri b join urunler u on u.kimlik = b.urun_kimligi
        where u.ice_aktarma_kimligi = ${a} and b.silinme_zamani is null`,
    );
    expect(tisortBirimleri.rows[0]?.adet).toBe(2);
    // Şimdi son içe aktarma A'dır: o da geri alınır.
    await servis.geriAl(vt, yonetici, a);
    expect((await isaretliSayisi(vt, a))["urunler"]).toBe(0);
    expect(JSON.parse(JSON.stringify(await sonDuzen(vt, site)))).toEqual(
      JSON.parse(JSON.stringify(duzenOnce)),
    );
  });

  it("geçişte kaldırılan örneğin adresi arada başkasına verildiyse yalnız o örnek geri gelmez, geri dönüş yapılır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const aSonrasi = await isaretliSayisi(vt, a);
    const b = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    // A'nın kupalar-2 kategorisinin adresi geçişte serbest kaldı, mağaza sahibi aldı.
    await kategoriEkle(vt, yonetici, { ad: "Bardaklar", adresAdi: "kupalar-2" });
    const [kayitOnce] = await vt.select({ adet: count() }).from(degisiklikKayitlari);
    await servis.geriAl(vt, yonetici, b);
    expect(await isaretliSayisi(vt, a)).toEqual({
      ...aSonrasi,
      kategoriler: (aSonrasi["kategoriler"] ?? 0) - 1,
    });
    expect((await isaretliSayisi(vt, b))["urunler"]).toBe(0);
    const [ozet] = await vt
      .select({ yeni: degisiklikKayitlari.yeni_deger })
      .from(degisiklikKayitlari)
      .orderBy(degisiklikKayitlari.zaman)
      .offset(kayitOnce?.adet ?? 0);
    expect(ozet?.yeni).toMatchObject({ atlanan: { kategori: 1 } });
  });

  it("içe aktarma sürerken istek ve geri dönüş beklemeden reddedilir", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: false });
    // Süren içe aktarma: demo kilidini tutan işlem.
    let birak: () => void = () => {};
    const tutulan = new Promise<void>((cozul) => {
      birak = cozul;
    });
    let alindi: () => void = () => {};
    const alindiSozu = new Promise<void>((cozul) => {
      alindi = cozul;
    });
    const suren = vt.transaction(async (islem) => {
      await islem.execute(sql`select pg_advisory_xact_lock(hashtext('demo-ice-aktarma'))`);
      alindi();
      await tutulan;
    });
    await Promise.race([alindiSozu, suren]);
    const sureli = <T>(soz: Promise<T>) =>
      Promise.race([
        soz,
        new Promise<never>((_, red) => setTimeout(() => red(new Error("bekledi")), 5000)),
      ]);
    await expect(
      sureli(
        servis.iste(
          vt,
          yonetici,
          { demo: "deneme-b", ornekVeri: false, temaDegissin: false },
          async () => undefined,
        ),
      ),
    ).rejects.toMatchObject({ kod: "cakisma" });
    await expect(sureli(servis.geriAl(vt, yonetici, a))).rejects.toMatchObject({ kod: "cakisma" });
    birak();
    await suren;
  });

  it("tema istek ile iş arasında zaten önerilen temaya geçtiyse geri dönüş temaya dokunmadan çalışır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const tema = temaServisi(() => site);
    const { kimlik } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-a", ornekVeri: false, temaDegissin: true },
      async () => undefined,
    );
    const suanki = await tema.temaDurumu(vt);
    await tema.temayiYayinla(vt, yonetici, {
      tema: onerilenTema,
      ayarlar: suanki.ayarlar,
      duzen: "koru",
    });
    expect(await servis.calistir(vt, kimlik)).toBe("tamamlandi");
    await servis.geriAl(vt, yonetici, kimlik);
    expect((await tema.temaDurumu(vt)).tema).toBe(onerilenTema);
  });

  it("mağaza sahibinin ayar değişikliği ve sıralaması örneği sahiplenmez; menüsünün gösterdiği örnek geçişte kalır", async () => {
    const { vt, site, magaza } = await magazaAc();
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const once = await isaretliSayisi(vt, a);
    // Fiyat girişinin değişmesi bütün fiyatları ve tutar kuponlarını çevirir.
    const giris = fiyatGirisiServisi(site);
    const plan = await giris.onizle(vt, "vergi-haric");
    await giris.uygula(vt, yonetici, { yeni: "vergi-haric", surum: plan.surum });
    // Üst düzey kategorilerin sıralanması örnek kategoriyi de taşır.
    const ust = await vt
      .select({ kimlik: kategoriler.kimlik })
      .from(kategoriler)
      .where(and(isNull(kategoriler.ust_kimligi), isNull(kategoriler.silinme_zamani)))
      .orderBy(kategoriler.sira);
    await kategorileriSirala(vt, yonetici, null, ust.map((k) => k.kimlik).reverse());
    expect(await isaretliSayisi(vt, a)).toEqual(once);
    // Mağazanın menüsü örnek kupayı gösteriyor: geçişte kalır.
    const [kupa] = await vt
      .select({ kimlik: urunler.kimlik })
      .from(urunler)
      .where(and(eq(urunler.ice_aktarma_kimligi, a), eq(urunler.adres_adi, "kupa")));
    await ogeEkle(vt, yonetici, magaza.menu, {
      metin: null,
      hedef: { tur: "urun", kimlik: kupa?.kimlik ?? "" },
      ust: null,
    });
    await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    const [kupaSonra] = await vt
      .select({ silinme: urunler.silinme_zamani, isaret: urunler.ice_aktarma_kimligi })
      .from(urunler)
      .where(eq(urunler.kimlik, kupa?.kimlik ?? ""));
    expect(kupaSonra).toEqual({ silinme: null, isaret: a });
  });

  it("içe aktarmadan sonra düzen değiştiyse ya da başka içe aktarma geldiyse geri dönüş hiçbir şey yazmaz", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const duzen = duzenServisi(() => site);
    const bolum = (await duzen.duzenOku(vt)).duzen["ana-sayfa"][0];
    await duzen.bolumGorunurlugu(vt, yonetici, bolum?.kimlik ?? "", true);
    const once = await isaretliSayisi(vt, a);
    await expect(servis.geriAl(vt, yonetici, a)).rejects.toMatchObject({ kod: "cakisma" });
    expect(await isaretliSayisi(vt, a)).toEqual(once);
    const b = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    await expect(servis.geriAl(vt, yonetici, a)).rejects.toMatchObject({ kod: "cakisma" });
    await servis.geriAl(vt, yonetici, b);
  });
});

describe("tek işlem ve yarış", () => {
  it("bir parça yazılamazsa hiçbir şey kalmaz, görseller silinmiş işaretlenir, satır başarısız", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const once = await korunanlar(vt);
    const duzenOnce = await sonDuzen(vt, site);
    // Son adım (kupon) yazılamaz.
    await vt.execute(
      sql`create function deneme_kupon_reddi() returns trigger language plpgsql as $$
        begin raise exception 'deneme kupon reddi'; end $$;
        create trigger deneme_kupon_reddi before insert on kuponlar for each row execute function deneme_kupon_reddi();`,
    );
    const { kimlik } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-a", ornekVeri: true, temaDegissin: true },
      async () => undefined,
    );
    await expect(servis.calistir(vt, kimlik)).rejects.toThrow();
    expect(await korunanlar(vt)).toEqual(once);
    expect(await isaretliSayisi(vt, kimlik)).toMatchObject({
      urunler: 0,
      menuler: 0,
      sabitSayfalar: 0,
    });
    expect(JSON.parse(JSON.stringify(await sonDuzen(vt, site)))).toEqual(
      JSON.parse(JSON.stringify(duzenOnce)),
    );
    expect((await temaServisi(() => site).temaDurumu(vt)).tema).toBe(ornek.temaBaslangici.tema);
    const [canli] = await vt
      .select({ adet: count() })
      .from(dosyalar)
      .where(isNull(dosyalar.silinme_zamani));
    expect(canli?.adet).toBe(0);
    const [silinen] = await vt
      .select({ adet: count() })
      .from(dosyalar)
      .where(isNotNull(dosyalar.silinme_zamani));
    expect(silinen?.adet).toBeGreaterThan(0);
    const [satir] = await vt
      .select({ durum: demoIceAktarmalari.durum, hata: demoIceAktarmalari.hata })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(satir).toEqual({ durum: "basarisiz", hata: "beklenmeyen" });
  });

  it("kuyruğun iş süresi dolduysa işlem kaydedilmez, satır başarısız", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const { kimlik } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-b", ornekVeri: true, temaDegissin: false },
      async () => undefined,
    );
    const durdur = new AbortController();
    durdur.abort();
    await expect(servis.calistir(vt, kimlik, durdur.signal)).rejects.toThrow();
    expect(await isaretliSayisi(vt, kimlik)).toMatchObject({ urunler: 0, menuler: 0 });
    const [satir] = await vt
      .select({ durum: demoIceAktarmalari.durum })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(satir?.durum).toBe("basarisiz");
  });

  it("süren iş varken ikinci istek reddedilir, aynı anda iki istekten biri yazılır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const iste = () =>
      servis.iste(
        vt,
        yonetici,
        { demo: "deneme-a", ornekVeri: true, temaDegissin: false },
        async () => undefined,
      );
    const sonuclar = await Promise.allSettled([iste(), iste()]);
    expect(sonuclar.filter((s) => s.status === "fulfilled")).toHaveLength(1);
    const red = sonuclar.find((s) => s.status === "rejected");
    expect(red?.status === "rejected" && red.reason).toBeInstanceOf(BilinenHata);
    await expect(iste()).rejects.toMatchObject({ kod: "cakisma" });
  });

  it("içe aktarma açık duran panel yazmasını bekler ve onun kaydını görür (sıra kurularak)", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const { kimlik } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-a", ornekVeri: true, temaDegissin: false },
      async () => undefined,
    );
    // Panel kategori kilidini tutarak "Kupalar" adlı kategori açıyor; içe aktarma kilitte bekler.
    let birak: () => void = () => {};
    const tutulan = new Promise<void>((cozul) => {
      birak = cozul;
    });
    let kilitAlindi: () => void = () => {};
    const alindi = new Promise<void>((cozul) => {
      kilitAlindi = cozul;
    });
    const panel = vt.transaction(async (islem) => {
      await kategoriKilidiAl(islem);
      await kategoriEkle(islem, yonetici, { ad: "KUPALAR", adresAdi: "kupa-kategorisi" });
      kilitAlindi();
      await tutulan;
    });
    await alindi;
    const ice = servis.calistir(vt, kimlik);
    await kilitBekleyeniGor(vt);
    // Görseller kaydedildi, paket tek işlemde yazılıyor: ilerleme işlemin dışında görünür (kart 0348).
    const [beklerken] = await vt
      .select({
        asama: demoIceAktarmalari.asama,
        kaydedilen: demoIceAktarmalari.gorsel_kaydedilen,
        toplam: demoIceAktarmalari.gorsel_toplam,
      })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(beklerken).toEqual({ asama: "yaziliyor", kaydedilen: 3, toplam: 3 });
    birak();
    await panel;
    expect(await ice).toBe("tamamlandi");
    // Panelin kategorisi aynı ad: demo ona bağlandı, ikinci "Kupalar" açılmadı.
    expect(await isaretliSayisi(vt, kimlik)).toMatchObject({ kategoriler: 0 });
    const [kupalar] = await vt
      .select({ adet: count() })
      .from(kategoriler)
      .where(and(eq(kategoriler.ad, "KUPALAR"), isNull(kategoriler.silinme_zamani)));
    expect(kupalar?.adet).toBe(1);
  });
});

describe("yarıda kalan iş", () => {
  it("süresi geçmiş bekleyen ve çalışan iş başarısız yazılır; yeni olan kalır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const [eski] = await vt
      .insert(demoIceAktarmalari)
      .values({
        demo: "deneme-a",
        ornek_veri: true,
        durum: "calisiyor",
        isteyen: yonetici.kimlik,
        istek_zamani: new Date(Date.now() - 31 * 60_000),
      })
      .returning({ kimlik: demoIceAktarmalari.kimlik });
    const [yeni] = await vt
      .insert(demoIceAktarmalari)
      .values({ demo: "deneme-a", ornek_veri: true, durum: "bekliyor", isteyen: yonetici.kimlik })
      .returning({ kimlik: demoIceAktarmalari.kimlik });
    expect(await servis.yarimKalanlariKapat(vt, 30)).toBe(1);
    const satirlar = await vt
      .select({ kimlik: demoIceAktarmalari.kimlik, durum: demoIceAktarmalari.durum })
      .from(demoIceAktarmalari);
    expect(satirlar.find((s) => s.kimlik === eski?.kimlik)?.durum).toBe("basarisiz");
    expect(satirlar.find((s) => s.kimlik === yeni?.kimlik)?.durum).toBe("bekliyor");
  });

  it("çalışan satır yeniden alınmaz; işin son hatası satırı başarısız yazar", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    const { kimlik } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-b", ornekVeri: true, temaDegissin: false },
      async () => undefined,
    );
    await vt
      .update(demoIceAktarmalari)
      .set({ durum: "calisiyor" })
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(await servis.calistir(vt, kimlik)).toBe("yok");
    await servis.isiBasarisizYaz(vt, kimlik, "beklenmeyen");
    const [satir] = await vt
      .select({ durum: demoIceAktarmalari.durum })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(satir?.durum).toBe("basarisiz");
    // Tamamlanmış iş son hatayla değişmez.
    const tamam = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: false });
    await servis.isiBasarisizYaz(vt, tamam, "beklenmeyen");
    const [tamamSatiri] = await vt
      .select({ durum: demoIceAktarmalari.durum })
      .from(demoIceAktarmalari)
      .where(eq(demoIceAktarmalari.kimlik, tamam));
    expect(tamamSatiri?.durum).toBe("tamamlandi");
  });
});

// --- İlerleme, özet ve bitiş bildirimi (kart 0348) ---

// İçe aktarma izni olan (mağaza sahibi) ve olmayan (görevli: yalnız demo.gor) iki yönetici.
const yoneticilerAc = async (vt: Veritabani) => {
  const sistem = sistemIslemi("deneme");
  const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
    vt,
    { eposta: `sahip-${randomUUID().slice(0, 8)}@ornek.test`, sifre: "uzun-bir-sifre-123" },
    sistem,
  );
  const { hesapKimligi: gorevli } = await hesapAc(vt, "yonetici", {
    eposta: `gorevli-${randomUUID().slice(0, 8)}@ornek.test`,
    sifre: "uzun-bir-sifre-123",
  });
  await rolVer(vt, { yoneticiKimligi: gorevli, rolKodu: "gorevli" }, sistem);
  return { sahip, gorevli };
};
const bildirimleri = (vt: Veritabani, yonetici: string) =>
  vt
    .select({
      bildirim: panelBildirimleri.bildirim,
      kayit: panelBildirimleri.kayit_kimligi,
      ozet: panelBildirimleri.ozet,
    })
    .from(panelBildirimleri)
    .where(eq(panelBildirimleri.yonetici_kimligi, yonetici));
const satiriOku = async (vt: Veritabani, kimlik: string) => {
  const [satir] = await vt
    .select()
    .from(demoIceAktarmalari)
    .where(eq(demoIceAktarmalari.kimlik, kimlik));
  return satir;
};

describe("ilerleme, özet ve bitiş bildirimi", () => {
  it("veritabanının aşama denetimi kayıttaki aşamalarla aynı", async () => {
    const { vt } = await magazaAc();
    const {
      rows: [satir],
    } = await vt.execute<{ tanim: string }>(
      sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'demo_ice_aktarmalari_asama'`,
    );
    const listede = [...(satir?.tanim ?? "").matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    expect([...listede].sort()).toEqual([...demoIceAktarmaAsamalari].sort());
  });

  it("tamamlanan içe aktarma özetini kayıtla aynı yazar, ilerleme biter; bildirim yalnız içe aktarma iznine gider", async () => {
    const { vt, site } = await magazaAc();
    const { sahip, gorevli } = await yoneticilerAc(vt);
    const servis = servisKur(site);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const satir = await satiriOku(vt, a);
    const [kayit] = await vt
      .select({ yeni: degisiklikKayitlari.yeni_deger })
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.islem, "demo.ice-aktarildi"),
          eq(degisiklikKayitlari.kayit_kimligi, a),
        ),
      );
    const yeni = kayit?.yeni as { yazilan: unknown; kaldirilan: unknown };
    expect(satir?.ozet).toEqual({ yazilan: yeni.yazilan, kaldirilan: yeni.kaldirilan });
    expect(satir?.ozet?.yazilan).toMatchObject({
      urun: 2,
      menu: 1,
      kupon: 1,
      sayfa: 1,
      blogYazisi: 1,
    });
    expect(satir?.ozet?.kaldirilan).toEqual({});
    expect(satir).toMatchObject({ asama: null, gorsel_kaydedilen: 3, gorsel_toplam: 3 });
    expect(await bildirimleri(vt, sahip)).toEqual([
      { bildirim: "demo", kayit: a, ozet: { ad: "Deneme deneme-a", durum: "tamamlandi" } },
    ]);
    expect(await bildirimleri(vt, gorevli)).toEqual([]);
    // Geçiş: özet önceki demonun kaldırılan örneklerini sayar; her içe aktarmanın kendi bildirimi.
    const b = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    expect((await satiriOku(vt, b))?.ozet).toMatchObject({
      yazilan: { urun: 1 },
      kaldirilan: { urun: 2 },
    });
    expect((await bildirimleri(vt, sahip)).map((x) => x.kayit).sort()).toEqual([a, b].sort());
  });

  it("görsel kaydı yarıda kesilirse ilerleme kaydedilende kalır, satır başarısız ve bildirimi bir kez", async () => {
    const { vt, site } = await magazaAc();
    const { sahip } = await yoneticilerAc(vt);
    // İkinci görselin klasörü yazılamaz.
    let cagri = 0;
    const servis = servisKur(site, {
      klasor: () => {
        cagri += 1;
        return cagri === 2 ? join(kok, "olmayan", "klasor") : dosyaKlasoru;
      },
    });
    const { kimlik } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-a", ornekVeri: true, temaDegissin: false },
      async () => undefined,
    );
    await expect(servis.calistir(vt, kimlik)).rejects.toThrow();
    expect(await satiriOku(vt, kimlik)).toMatchObject({
      durum: "basarisiz",
      asama: null,
      gorsel_kaydedilen: 1,
      gorsel_toplam: 3,
      ozet: null,
    });
    // Kuyruğun son hatası aynı satırı yeniden kapatmaz, ikinci bildirim yazılmaz.
    await servis.isiBasarisizYaz(vt, kimlik, "beklenmeyen");
    expect(await bildirimleri(vt, sahip)).toEqual([
      { bildirim: "demo", kayit: kimlik, ozet: { ad: "Deneme deneme-a", durum: "basarisiz" } },
    ]);
  });

  it("son hatanın ve yarıda kalan işin kapattığı satır da bildirilir; paketi okunamayan demonun adı kodudur", async () => {
    const { vt, site } = await magazaAc();
    const { sahip } = await yoneticilerAc(vt);
    const servis = servisKur(site);
    const [olen] = await vt
      .insert(demoIceAktarmalari)
      .values({ demo: "deneme-b", ornek_veri: true, durum: "calisiyor", isteyen: sahip })
      .returning({ kimlik: demoIceAktarmalari.kimlik });
    const [yarim] = await vt
      .insert(demoIceAktarmalari)
      .values({
        demo: "silinmis-paket",
        ornek_veri: false,
        durum: "bekliyor",
        isteyen: sahip,
        istek_zamani: new Date(Date.now() - 31 * 60_000),
      })
      .returning({ kimlik: demoIceAktarmalari.kimlik });
    await servis.isiBasarisizYaz(vt, olen?.kimlik ?? "", "beklenmeyen");
    expect(await servis.yarimKalanlariKapat(vt, 30)).toBe(1);
    const gelen = await bildirimleri(vt, sahip);
    expect(gelen).toHaveLength(2);
    expect(gelen).toEqual(
      expect.arrayContaining([
        {
          bildirim: "demo",
          kayit: olen?.kimlik,
          ozet: { ad: "Deneme deneme-b", durum: "basarisiz" },
        },
        {
          bildirim: "demo",
          kayit: yarim?.kimlik,
          ozet: { ad: "silinmis-paket", durum: "basarisiz" },
        },
      ]),
    );
  });
});

describe("istek kuralları", () => {
  it("Demolar ekranı kapalıyken, sunulmayan ya da olmayan demoda, satıştaki mağazada örnek veriyle reddedilir", async () => {
    const { vt, site } = await magazaAc();
    const iste = (servis: ReturnType<typeof servisKur>, demo: string, ornekVeri = true) =>
      servis.iste(vt, yonetici, { demo, ornekVeri, temaDegissin: false }, async () => undefined);
    await expect(
      iste(servisKur({ ...site, ayarlar: { ...site.ayarlar, demolarEkrani: false } }), "deneme-a"),
    ).rejects.toMatchObject({ kod: "is-kurali" });
    await expect(
      iste(
        servisKur({ ...site, ayarlar: { ...site.ayarlar, kullanilabilirDemolar: ["deneme-b"] } }),
        "deneme-a",
      ),
    ).rejects.toMatchObject({ kod: "bulunamadi" });
    await expect(iste(servisKur(site), "yok")).rejects.toMatchObject({ kod: "bulunamadi" });
    // Satışta olmak sitenin satışa açılış ayarıdır (kart 0373, karar 0223).
    const satista = servisKur({
      ...site,
      ayarlar: { ...site.ayarlar, satisaAcilis: { durum: "acik" } },
    });
    await expect(iste(satista, "deneme-a")).rejects.toMatchObject({ kod: "is-kurali" });
    // Satıştaki mağaza örnek verisiz alabilir.
    await iste(satista, "deneme-a", false);
    const [satir] = await vt.select({ adet: count() }).from(demoIceAktarmalari);
    expect(satir?.adet).toBe(1);
  });

  it("ekranın verisi sunulan paketleri ve son içe aktarmayı verir; tema demosunda ve kapalı ekranda kapalıdır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur({
      ...site,
      ayarlar: { ...site.ayarlar, kullanilabilirDemolar: ["deneme-a"] },
    });
    const bos = await servis.durumOku(vt);
    expect(bos).toMatchObject({ acik: true, suren: null, son: null });
    expect(bos.acik && bos.demolar.map((d) => d.kod)).toEqual(["deneme-a"]);
    const kimlik = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: false });
    expect(await servis.durumOku(vt)).toMatchObject({ son: { kimlik, durum: "tamamlandi" } });
    for (const ayar of [{ temaDemosu: true }, { demolarEkrani: false }]) {
      const kapali = servisKur({ ...site, ayarlar: { ...site.ayarlar, ...ayar } });
      expect(await kapali.durumOku(vt)).toEqual({ acik: false });
      await expect(
        kapali.iste(
          vt,
          yonetici,
          { demo: "deneme-a", ornekVeri: false, temaDegissin: false },
          async () => undefined,
        ),
      ).rejects.toMatchObject({ kod: "is-kurali" });
      await expect(kapali.geriAl(vt, yonetici, kimlik)).rejects.toMatchObject({ kod: "is-kurali" });
    }
  });

  it("ekranın verisinde paketin içerik sayıları, süren işin aşaması ve son içe aktarmanın özeti ile isteyeni", async () => {
    const { vt, site } = await magazaAc();
    const { sahip } = await yoneticilerAc(vt);
    const [hesap] = await vt
      .select({ eposta: yoneticiler.eposta })
      .from(yoneticiler)
      .where(eq(yoneticiler.kimlik, sahip));
    const servis = servisKur(site);
    const bos = await servis.durumOku(vt);
    expect(bos.acik && bos.demolar.find((d) => d.kod === "deneme-a")?.sayilar).toEqual({
      urun: paketA.katalog.urunler.length,
      kategori: paketA.katalog.kategoriler.length,
      blogYazisi: paketA.blog.yazilar.length,
      sayfa: paketA.sayfalar.length,
      kupon: paketA.kuponlar.length,
    });
    expect(bos.acik && bos.demolar.find((d) => d.kod === "deneme-c")?.sayilar).toEqual({
      urun: 2,
      kategori: 1,
      blogYazisi: 2,
      sayfa: 0,
      kupon: 0,
    });
    const { kimlik } = await servis.iste(
      vt,
      { tur: "yonetici", kimlik: sahip },
      { demo: "deneme-a", ornekVeri: true, temaDegissin: false },
      async () => undefined,
    );
    await vt
      .update(demoIceAktarmalari)
      .set({ durum: "calisiyor", asama: "gorseller", gorsel_kaydedilen: 1, gorsel_toplam: 3 })
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(await servis.durumOku(vt)).toMatchObject({
      suren: { kimlik, asama: "gorseller", gorselKaydedilen: 1, gorselToplam: 3 },
    });
    await vt
      .update(demoIceAktarmalari)
      .set({ durum: "bekliyor", asama: null, gorsel_kaydedilen: 0, gorsel_toplam: 0 })
      .where(eq(demoIceAktarmalari.kimlik, kimlik));
    expect(await servis.calistir(vt, kimlik)).toBe("tamamlandi");
    // İsteyenin e-postası yalnız istenince (ekran, ekip.gor; uç hiç almaz).
    expect(
      (await servis.durumOku(vt)).acik && (await servis.durumOku(vt)).son?.isteyen,
    ).toBeFalsy();
    const durum = await servis.durumOku(vt, { isteyenEpostasi: true });
    expect(durum).toMatchObject({
      suren: null,
      son: {
        kimlik,
        isteyen: hesap?.eposta,
        ozet: { yazilan: { urun: 2 }, kaldirilan: {} },
      },
    });
  });

  it("kart 0351: içe aktarma yokken başlangıç demosu kurulu; içe aktarılan demo kurulu; geri dönüşten sonra yine başlangıç demosu", async () => {
    const { vt, site } = await magazaAc();
    const baslangicli = { ...site, ayarlar: { ...site.ayarlar, baslangicDemosu: "deneme-b" } };
    const servis = servisKur(baslangicli);
    const kurulu = async () => {
      const durum = await servis.durumOku(vt);
      if (!durum.acik) throw new Error("açık olmalı");
      return { kurulu: durum.kurulu, son: durum.son?.kimlik ?? null };
    };
    expect(await kurulu()).toEqual({ kurulu: "deneme-b", son: null });
    const kimlik = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    expect(await kurulu()).toEqual({ kurulu: "deneme-a", son: kimlik });
    await servis.geriAl(vt, yonetici, kimlik);
    // Geri dönüşten sonra son tamamlanan içe aktarma yok: başlangıç demosu yeniden kurulu, geri dönüş sunulmaz.
    expect(await kurulu()).toEqual({ kurulu: "deneme-b", son: null });
    // Başlangıç demosu olmayan sitede içe aktarma yokken kurulu demo yoktur.
    const bos = await servisKur(site).durumOku(vt);
    expect(bos.acik && bos.kurulu).toBeNull();
  });

  it("ekranın verisi: adresteki içe aktarmanın sonucu ya da hatası, süren işin aşaması, kurulu demo, görsellerin adresleri", async () => {
    const { vt, site } = await magazaAc();
    // Tema adları çalışan sitenin metninden (temaninAdi): site sürecin ortak alanına konur.
    const ortak = globalThis as Record<symbol, unknown>;
    const anahtar = Symbol.for("cekirdek.calisanSite");
    ortak[anahtar] = site;
    silinecekler.push(async () => {
      delete ortak[anahtar];
    });
    const servis = servisKur(site);
    const veri = (sonuc?: string) =>
      demolarEkraniVerisi({ izinli: true, isteyenGorunur: true, sonuc }, vt, site, servis);
    const a = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: true });
    const b = await isteVeCalistir(vt, servis, { demo: "deneme-b", ornekVeri: true });
    const v = await veri(b.toUpperCase());
    if (!v.acik) throw new Error("açık olmalı");
    expect(v.sonuc).toEqual({
      tur: "tamamlandi",
      ad: "Deneme deneme-b",
      ornekVeri: true,
      yazilan: { urun: "1", kategori: "1" },
      kaldirilanUrun: "2",
    });
    expect(v.demolar.find((d) => d.kod === "deneme-b")?.kurulu).toBe(true);
    expect(v.demolar.find((d) => d.kod === "deneme-a")?.kurulu).toBe(false);
    expect(v.demolar.find((d) => d.kod === "deneme-a")?.gorseller.kategori).toBe(
      "/kapi/yonetici/demo-gorseli?demo=deneme-a&gorsel=kategori",
    );
    expect(v.son).toMatchObject({ kimlik: b, demo: "deneme-b", urun: "1" });
    // Eski (geçilmiş) içe aktarmanın ve olmayan kimliğin sonucu gösterilmez.
    for (const eski of [a, randomUUID(), undefined]) {
      const e = await veri(eski);
      expect(e.acik && e.sonuc).toBeNull();
    }
    // Başarısız iş: hatanın metni; süren iş: aşama ve sayılar.
    const { kimlik: hatali } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-a", ornekVeri: false, temaDegissin: false },
      async () => undefined,
    );
    await servis.isiBasarisizYaz(vt, hatali, "yarim-kaldi");
    const h = await veri(hatali);
    expect(h.acik && h.sonuc).toEqual({
      tur: "basarisiz",
      demo: "deneme-a",
      ad: "Deneme deneme-a",
      hata: "yonetim.demolar.hata.yarimKaldi",
    });
    const { kimlik: suren } = await servis.iste(
      vt,
      yonetici,
      { demo: "deneme-a", ornekVeri: true, temaDegissin: false },
      async () => undefined,
    );
    const bekleyen = await veri(suren);
    expect(bekleyen.acik && bekleyen.suren).toMatchObject({ kimlik: suren, asama: "bekliyor" });
    await vt
      .update(demoIceAktarmalari)
      .set({ durum: "calisiyor", asama: "gorseller", gorsel_kaydedilen: 2, gorsel_toplam: 3 })
      .where(eq(demoIceAktarmalari.kimlik, suren));
    const calisan = await veri(suren);
    expect(calisan.acik && calisan.suren).toMatchObject({
      asama: "gorseller",
      kaydedilenYazisi: "2",
      toplamYazisi: "3",
    });
    expect(calisan.acik && calisan.sonuc).toBeNull();
    // Eski hata: sonradan tamamlanan içe aktarma varken hatanın adresi sonucu göstermez (bağımsız kontrolün bulgusu).
    await vt
      .update(demoIceAktarmalari)
      .set({ durum: "basarisiz" })
      .where(eq(demoIceAktarmalari.kimlik, suren));
    const sonraki = await isteVeCalistir(vt, servis, { demo: "deneme-a", ornekVeri: false });
    for (const eskiHata of [hatali, suren]) {
      const e = await veri(eskiHata);
      expect(e.acik && e.sonuc).toBeNull();
    }
    expect((await veri(sonraki)).acik).toBe(true);
    const kapali = await demolarEkraniVerisi(
      { izinli: true, isteyenGorunur: true, sonuc: undefined },
      vt,
      site,
      servisKur({ ...site, ayarlar: { ...site.ayarlar, demolarEkrani: false } }),
    );
    expect(kapali).toEqual({ acik: false });
  });

  it("okunamayan parçanın sayısı önbelleğe girmez: parça düzelince doğru sayılır", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur(site);
    await paketYaz("deneme-d", paketB, ["mum.jpg"]);
    const katalogYolu = join(kok, "cekirdek", "demolar", "deneme-d", "baslangic", "katalog.json");
    const asil = readFileSync(katalogYolu, "utf8");
    try {
      writeFileSync(katalogYolu, "{ bozuk");
      const bozuk = await servis.durumOku(vt);
      expect(bozuk.acik && bozuk.demolar.find((d) => d.kod === "deneme-d")?.sayilar.urun).toBe(0);
      writeFileSync(katalogYolu, asil);
      const duzgun = await servis.durumOku(vt);
      expect(duzgun.acik && duzgun.demolar.find((d) => d.kod === "deneme-d")?.sayilar.urun).toBe(1);
    } finally {
      rmSync(join(kok, "cekirdek", "demolar", "deneme-d"), { recursive: true, force: true });
    }
  });

  it("paketin görseli yalnız tanımın adlandırdığı dört görseldir; kapalı ekranda, sunulmayan pakette ve görsel olmayan dosyada bulunamadı", async () => {
    const { site } = await magazaAc();
    const servis = servisKur(site);
    const gorselKlasoru = join(
      siteKlasoru,
      "..",
      "..",
      "cekirdek",
      "demolar",
      "deneme-a",
      "baslangic",
      "gorseller",
    );
    const beklenen = {
      onizleme: "kat.jpg",
      anaSayfa: "tisort.jpg",
      kategori: "kapak.jpg",
      urun: "kat.jpg",
    } as const;
    for (const [gorsel, ad] of Object.entries(beklenen)) {
      const dosya = servis.gorselOku("deneme-a", gorsel as keyof typeof beklenen);
      expect(dosya.mime).toBe("image/jpeg");
      expect(Buffer.from(dosya.icerik).equals(readFileSync(join(gorselKlasoru, ad)))).toBe(true);
    }
    expect(servis.gorselOku("deneme-a", "anaSayfa").etiket).not.toBe(
      servis.gorselOku("deneme-a", "kategori").etiket,
    );
    for (const ayar of [
      { temaDemosu: true },
      { demolarEkrani: false },
      { kullanilabilirDemolar: ["deneme-b"] },
    ]) {
      const kapali = servisKur({ ...site, ayarlar: { ...site.ayarlar, ...ayar } });
      expect(() => kapali.gorselOku("deneme-a", "onizleme")).toThrow(
        expect.objectContaining({ kod: "bulunamadi" }),
      );
    }
    expect(() => servis.gorselOku("olmayan", "onizleme")).toThrow(
      expect.objectContaining({ kod: "bulunamadi" }),
    );
    // Görsel olmayan dosya: türü içerikten bulunur.
    const yol = join(gorselKlasoru, "tisort.jpg");
    const asil = readFileSync(yol);
    writeFileSync(yol, "<html>deneme</html>");
    try {
      expect(() => servis.gorselOku("deneme-a", "anaSayfa")).toThrow(
        expect.objectContaining({ kod: "bulunamadi" }),
      );
    } finally {
      writeFileSync(yol, asil);
    }
  });

  it("tema değiştirilemeyen sitede önerilen tema istenirse reddedilir", async () => {
    const { vt, site } = await magazaAc();
    const servis = servisKur({
      ...site,
      ayarlar: { ...site.ayarlar, temaDegistirilebilir: false },
    });
    await expect(
      servis.iste(
        vt,
        yonetici,
        { demo: "deneme-a", ornekVeri: true, temaDegissin: true },
        async () => undefined,
      ),
    ).rejects.toMatchObject({ kod: "is-kurali" });
  });
});
