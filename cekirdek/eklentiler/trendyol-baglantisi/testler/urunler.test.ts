// Ürünlerin Trendyol'a gönderilmesi gerçek veritabanı ve sahte Trendyol'la (kart 0387, karar 0232): çeviri (basit ve
// varyantlı ürün, fiyat farkı, gizli stok, desi, görseller), gönderim ve onay, nedenli ret ve yeniden gönderim, eksik
// alan, toplu isteğin bölünmesi, aynı ürünün iki kez gönderilmemesi, Trendyol kapalıyken bekleme, ürün kancasıyla
// güncelleme ve satıştan kaldırma, tarama (kaçan değişiklik, yeni ürünlerin kendiliğinden gönderilmesi), panelin
// süzgeci ve sayıları, değişiklik kaydı ve panel bildirimi, kapalı eklenti, iki site.
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { calistiriciKur } from "../../../arka-plan-isleri/calistirici.ts";
import { isEkle } from "../../../arka-plan-isleri/kuyruk.ts";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { calisanSite } from "../../../ayar-semasi/calisan-site.ts";
import type { Site } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { trendyolUrunDurumlari, trendyolUrunIslemleri } from "../../../kayitlar/eklentiler.ts";
import { degisiklikKayitlari } from "../../../moduller/degisiklik-kaydi/model.ts";
import { dosyalar } from "../../../moduller/dosya/model.ts";
import { tamYetkiliYoneticiAc } from "../../../moduller/ekip/servis.ts";
import { birimFiyatlari } from "../../../moduller/fiyat/model.ts";
import { kategoriler, urunKategorileri } from "../../../moduller/kategori/model.ts";
import { siteninMagazaAyarlari, siteninServisi } from "../../../moduller/magaza-ayarlari/servis.ts";
import { markalar, urunMarkalari } from "../../../moduller/marka/model.ts";
import { birimStoklari } from "../../../moduller/stok/model.ts";
import { urunBirimleri, urunGalerisi, urunler } from "../../../moduller/urun/model.ts";
import { siteninUrunServisi } from "../../../moduller/urun/servis.ts";
import { vergiBaslangicSemasi } from "../../../moduller/vergi/semalar.ts";
import { siteninVergiServisi } from "../../../moduller/vergi/servis.ts";
import { panelBildirimleri } from "../../../moduller/yonetici-bildirimi/model.ts";
import { baglan, type Veritabani } from "../../../veritabani/baglanti.ts";
import { yoneticiAdresi } from "../../../veritabani/testler/adresler.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { trendyolEsitlemesi } from "../esitleme.ts";
import { trendyolEslestirmeServisi } from "../eslestirme.ts";
import {
  kategoriTazelemeIlani,
  markaTazelemeIlani,
  ozellikAlmaIlani,
  stokFiyatEsitlemeIlani,
  urunEsitlemeIlani,
} from "../ilanlar.ts";
import {
  trendyolKategoriTazelemeIsi,
  trendyolMarkaTazelemeIsi,
  trendyolOzellikAlmaIsi,
  trendyolStokFiyatEsitlemeIsi,
  trendyolUrunEsitlemeIsi,
} from "../isler.ts";
import { trendyolStokFiyatlari, trendyolUrunDegisiklikleri, trendyolUrunleri } from "../model.ts";
import { trendyolIstemcisi, trendyolSureciniSifirla } from "../trendyol.ts";
import { trendyolUrunServisi } from "../urunler.ts";
import { type SahteTrendyol, sahteTrendyolAc } from "./sahte-trendyol.ts";

vi.setConfig({ testTimeout: 120_000 });

const hesap = {
  saticiNumarasi: "4821",
  anahtar: `anahtar-${randomBytes(6).toString("hex")}`,
  gizli: `gizli-${randomBytes(6).toString("hex")}`,
};
const siteAdresi = "https://magaza.ornek.test";

let sahte: SahteTrendyol;
let a: Awaited<ReturnType<typeof denemeSitesiAc>>;
let b: Awaited<ReturnType<typeof denemeSitesiAc>>;
const calisanAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as { [calisanAnahtari]?: Site };
let oncekiSite: Site | undefined;
let temelSite: Site;

const siteKur = (eklentiAcik: boolean): Site => ({
  ...temelSite,
  ayarlar: {
    ...temelSite.ayarlar,
    eklentiler: eklentiAcik ? ["trendyol-baglantisi"] : [],
    trendyolOrtami: "deneme",
  },
});
const siteyiCalistir = (site: Site) => {
  ortak[calisanAnahtari] = site;
};
const kim = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });
const site = () => calisanSite();

beforeAll(async () => {
  [sahte, a, b] = await Promise.all([
    sahteTrendyolAc(hesap),
    denemeSitesiAc("trendyol-urunleri"),
    denemeSitesiAc("trendyol-urunleri-b"),
  ]);
  oncekiSite = ortak[calisanAnahtari];
  vi.stubEnv("SITE_KLASORU", "cekirdek/ayar-semasi/testler/ornek-siteler/gecerli");
  delete ortak[calisanAnahtari];
  temelSite = calisanSite();
});

afterAll(async () => {
  if (oncekiSite === undefined) delete ortak[calisanAnahtari];
  else ortak[calisanAnahtari] = oncekiSite;
  vi.unstubAllEnvs();
  await Promise.all([sahte.kapat(), a.sil(), b.sil()]);
});

beforeEach(async () => {
  sahte.sifirla();
  trendyolSureciniSifirla();
  vi.stubEnv("TRENDYOL_DENEME_ADRESI", sahte.adres);
  vi.stubEnv("TRENDYOL_SATICI_NUMARASI", hesap.saticiNumarasi);
  vi.stubEnv("TRENDYOL_API_ANAHTARI", hesap.anahtar);
  vi.stubEnv("TRENDYOL_API_GIZLI_ANAHTARI", hesap.gizli);
  vi.stubEnv("SITE_ADRESI", siteAdresi);
  siteyiCalistir(siteKur(true));
  for (const vt of [a.vt, b.vt]) {
    await vt.execute(sql`truncate trendyol_urunleri, trendyol_urun_degisiklikleri, trendyol_stok_fiyatlari, trendyol_stok_istekleri,
      trendyol_kategori_eslesmeleri, trendyol_urun_kategorileri, trendyol_ozellik_eslesmeleri,
      trendyol_deger_eslesmeleri, trendyol_marka_eslesmeleri, trendyol_ozellik_degerleri,
      trendyol_ozellikleri, trendyol_kategoriler, trendyol_markalar, arka_plan_isleri cascade`);
    for (const tablo of ["kategoriler", "urunler", "markalar", "ozellikler"]) {
      await vt.execute(
        sql`update ${sql.identifier(tablo)} set silinme_zamani = now() where silinme_zamani is null`,
      );
    }
    await siteninServisi(site()).degistir(vt, kim(), {
      trendyolGizliStok: 1,
      trendyolFiyatFarki: 0,
      trendyolYeniUrunler: false,
    });
  }
});

// --- Yardımcılar ---

const ekle = async <T>(sorgu: Promise<T[]>): Promise<T> => {
  const [satir] = await sorgu;
  if (satir === undefined) throw new Error("satır yazılmadı");
  return satir;
};
// Geçerli EAN-13 (kontrol hanesiyle).
let barkodSayaci = Math.floor(Math.random() * 1_000_000);
const yeniBarkod = (): string => {
  barkodSayaci += 1;
  const govde = `869${String(barkodSayaci).padStart(9, "0")}`;
  const toplam = [...govde].reduce((t, r, i) => t + Number(r) * (i % 2 === 0 ? 1 : 3), 0);
  return `${govde}${(10 - (toplam % 10)) % 10}`;
};

const isleriCalistir = async (vt: Veritabani) => {
  const calistirici = calistiriciKur({
    vt,
    isler: [
      trendyolKategoriTazelemeIsi,
      trendyolOzellikAlmaIsi,
      trendyolMarkaTazelemeIsi,
      trendyolUrunEsitlemeIsi,
    ],
  });
  for (let i = 0; i < 50 && (await calistirici.birIsCalistir()); i += 1) {}
};
// Eşitlemeyi kuyruğa koyup çalıştırır (ilanın tekilliği olmadan: testler art arda eşitler).
const esitle = async (vt: Veritabani, tarama = false) => {
  await isEkle(vt, urunEsitlemeIlani.tanim, { tarama });
  await isleriCalistir(vt);
};
// Gönderimden onaya kadar: istek, sonuç (sahte Trendyol ilk soruluşta IN_PROGRESS der), sonuç.
const gonderVeSonuclandir = async (vt: Veritabani) => {
  await esitle(vt);
  await esitle(vt);
};

const hazirla = async (vt: Veritabani) => {
  await isEkle(vt, kategoriTazelemeIlani.tanim, {});
  await isEkle(vt, markaTazelemeIlani.tanim, {});
  await isleriCalistir(vt);
  const s = trendyolEslestirmeServisi(site());
  const aksesuar = await ekle(
    vt
      .insert(kategoriler)
      .values({
        ad: `Aksesuar ${randomBytes(2).toString("hex")}`,
        adres_adi: `aks-${randomBytes(3).toString("hex")}`,
      })
      .returning({ kimlik: kategoriler.kimlik }),
  );
  const giyim = await ekle(
    vt
      .insert(kategoriler)
      .values({
        ad: `Giyim ${randomBytes(2).toString("hex")}`,
        adres_adi: `giy-${randomBytes(3).toString("hex")}`,
      })
      .returning({ kimlik: kategoriler.kimlik }),
  );
  const marka = await ekle(
    vt
      .insert(markalar)
      .values({
        ad: `Deneme ${randomBytes(2).toString("hex")}`,
        adres_adi: `m-${randomBytes(3).toString("hex")}`,
      })
      .returning({ kimlik: markalar.kimlik }),
  );
  await s.kategoriEslestir(vt, kim(), { kategori: aksesuar.kimlik, trendyolKategori: 382 });
  await s.kategoriEslestir(vt, kim(), { kategori: giyim.kimlik, trendyolKategori: 600 });
  await s.markaEslestir(vt, kim(), { marka: marka.kimlik, trendyolMarka: 10 });
  for (const k of [382, 600]) {
    await isEkle(vt, ozellikAlmaIlani.tanim, { kategori: k });
  }
  await isleriCalistir(vt);
  await s.ozellikleriEslestir(vt, kim(), {
    kategori: 600,
    ozellikler: [
      { ozellik: 47, kaynak: "secenek", secenekAdi: "Renk" },
      { ozellik: 338, kaynak: "secenek", secenekAdi: "Beden" },
      { ozellik: 14, kaynak: "sabit", sabitMetin: "Pamuklu" },
      { ozellik: 22, kaynak: "sabit", sabitDeger: 4001 },
    ],
    degerler: [],
  });
  return { aksesuar: aksesuar.kimlik, giyim: giyim.kimlik, marka: marka.kimlik };
};

const birimleri = async (vt: Veritabani, urun: string) =>
  vt
    .select({ kimlik: urunBirimleri.kimlik, barkod: urunBirimleri.barkod })
    .from(urunBirimleri)
    .where(and(eq(urunBirimleri.urun_kimligi, urun), sql`${urunBirimleri.silinme_zamani} is null`))
    .orderBy(urunBirimleri.sira, urunBirimleri.olusturma_zamani);

const fiyatVeStok = async (vt: Veritabani, birim: string, fiyat: number, stok: number) => {
  await vt
    .insert(birimFiyatlari)
    .values({ birim_kimligi: birim, satis_fiyati: fiyat, para_birimi: site().ayarlar.paraBirimi })
    .onConflictDoUpdate({ target: birimFiyatlari.birim_kimligi, set: { satis_fiyati: fiyat } });
  await vt
    .insert(birimStoklari)
    .values({ birim_kimligi: birim, miktar: stok })
    .onConflictDoUpdate({ target: birimStoklari.birim_kimligi, set: { miktar: stok } });
};
const gorselEkle = async (vt: Veritabani, urun: string) => {
  const dosya = await ekle(
    vt
      .insert(dosyalar)
      .values({ tur: "image/webp", boyut: 10, genislik: 1000, yukseklik: 1000, icerik_ozeti: "x" })
      .returning({ kimlik: dosyalar.kimlik }),
  );
  return (
    await ekle(
      vt
        .insert(urunGalerisi)
        .values({
          urun_kimligi: urun,
          tur: "gorsel",
          dosya_kimligi: dosya.kimlik,
          alternatif_metin: "görsel",
        })
        .returning({ kimlik: urunGalerisi.kimlik }),
    )
  ).kimlik;
};

// Basit ürün: yayında, barkodlu, 400 gram, fiyatı 100,00 ve stoğu 5.
const basitUrun = async (
  vt: Veritabani,
  g: {
    kategori: string;
    marka?: string;
    barkod?: string | null;
    gorsel?: boolean;
    durum?: "yayinda" | "taslak";
    fiyat?: number;
    stok?: number;
  },
) => {
  const barkod = g.barkod === undefined ? yeniBarkod() : g.barkod;
  const urun = await siteninUrunServisi(site()).urunEkle(vt, kim(), {
    ad: `Deneme Atkı ${randomBytes(2).toString("hex")}`,
    durum: g.durum ?? "yayinda",
    vergiSinifi: null,
    kategoriler: [g.kategori],
    ...(g.marka === undefined ? {} : { marka: g.marka }),
    ...(barkod === null ? {} : { barkod }),
    stokKodu: `SK-${randomBytes(3).toString("hex")}`,
    agirlikGram: 400,
  });
  const [birim] = await birimleri(vt, urun);
  await fiyatVeStok(vt, birim?.kimlik as string, g.fiyat ?? 10_000, g.stok ?? 5);
  if (g.gorsel !== false) await gorselEkle(vt, urun);
  return { urun, birim: birim?.kimlik as string, barkod: barkod as string };
};

// Varyantlı ürün: Renk (Siyah, Gri) × Beden (M); birleşimlerin barkodu ve fiyatı ayrı.
const varyantliUrun = async (vt: Veritabani, g: { kategori: string; marka: string }) => {
  const s = siteninUrunServisi(site());
  const ilkBarkod = yeniBarkod();
  const urun = await s.urunEkle(vt, kim(), {
    ad: `Deneme Tişört ${randomBytes(2).toString("hex")}`,
    durum: "yayinda",
    vergiSinifi: null,
    kategoriler: [g.kategori],
    marka: g.marka,
    barkod: ilkBarkod,
    agirlikGram: 200,
  });
  await gorselEkle(vt, urun);
  await s.secenekEkle(vt, kim(), urun, { ad: "Renk", degerler: ["Siyah", "Gri"] });
  await s.secenekEkle(vt, kim(), urun, { ad: "Beden", degerler: ["M"] });
  const secenekler = await vt.execute<{ secenek: string; deger: string; kimlik: string }>(sql`
    select s.ad as secenek, d.ad as deger, d.kimlik from urun_secenekleri s
    join urun_secenek_degerleri d on d.secenek_kimligi = s.kimlik
    where s.urun_kimligi = ${urun}`);
  const deger = (ad: string) => secenekler.rows.find((r) => r.deger === ad)?.kimlik as string;
  const ikinciBarkod = yeniBarkod();
  await s.birlesimEkle(vt, kim(), urun, {
    degerler: [deger("Gri"), deger("M")],
    barkod: ikinciBarkod,
    agirlikGram: 200,
  });
  const liste = await birimleri(vt, urun);
  for (const [i, birim] of liste.entries())
    await fiyatVeStok(vt, birim.kimlik, 20_000 + i * 1000, 3);
  return { urun, barkodlar: [ilkBarkod, ikinciBarkod] };
};

const satiri = async (vt: Veritabani, urun: string) =>
  (await vt.select().from(trendyolUrunleri).where(eq(trendyolUrunleri.urun_kimligi, urun)))[0];
const istekler = (yol: string) => sahte.istekler.filter((i) => i.yol.includes(yol));
const olusturmaKalemleri = () =>
  istekler("/v2/products").flatMap((i) => (i.govde as { items: Record<string, unknown>[] }).items);
const servis = () => trendyolUrunServisi(site());

// --- Testler ---

describe("gönderim ve onay", () => {
  it("basit ürün çevrilip gönderilir, onay bekler, onaylanınca satışta olur", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    await siteninServisi(site()).degistir(vt, kim(), { trendyolFiyatFarki: 10 });
    const u = await basitUrun(vt, { kategori: aksesuar, marka, fiyat: 24_990, stok: 5 });
    expect(await servis().gonder(vt, kim(), [u.urun])).toEqual({
      islenen: [u.urun],
      islenemeyen: [],
    });
    expect((await satiri(vt, u.urun))?.durum).toBe("gonderiliyor");
    await esitle(vt);
    const [kalem] = olusturmaKalemleri();
    expect(kalem).toMatchObject({
      barcode: u.barkod,
      productMainId: u.urun,
      brandId: 10,
      categoryId: 382,
      // Gösterilmeyecek son ürün (1) düşülür.
      quantity: 4,
      // Yüzde 10 fark, kuruşa yuvarlanır.
      listPrice: 274.89,
      salePrice: 274.89,
      vatRate: 0,
      dimensionalWeight: 1,
      attributes: [],
    });
    expect(
      (kalem?.["images"] as { url: string }[] | undefined)?.[0]?.url.startsWith(`${siteAdresi}/`),
    ).toBe(true);
    // Panelin gönderimi kendi işini kuyruğa koyar: iki eşitleme çalıştı, sonuç ikincide tamam (sahte Trendyol ilk
    // soruluşta işleniyor der).
    const satir = await satiri(vt, u.urun);
    expect(satir).toMatchObject({ durum: "onay-bekliyor", olusturuldu: true, toplu_istek: null });
    // Oluşturmayla giden stok ve fiyat son gönderilen değerdir (kart 0388): stok ve fiyat eşitlemesi aynısını
    // yeniden göndermez.
    expect(
      (
        await vt
          .select()
          .from(trendyolStokFiyatlari)
          .where(eq(trendyolStokFiyatlari.barkod, u.barkod))
      )[0],
    ).toMatchObject({
      urun_kimligi: u.urun,
      miktar: 4,
      liste_fiyati: 27_489,
      satis_fiyati: 27_489,
    });
    await isEkle(vt, stokFiyatEsitlemeIlani.tanim, { tarama: true });
    await calistiriciKur({ vt, isler: [trendyolStokFiyatEsitlemeIsi] }).birIsCalistir();
    expect(istekler("/price-and-inventory").filter((i) => i.yontem === "POST")).toEqual([]);
    sahte.onayla(u.barkod);
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satista" });
    expect((await satiri(vt, u.urun))?.adres).toContain("trendyol.com");
    const kayitlar = await vt
      .select({ islem: degisiklikKayitlari.islem })
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.kayit_turu, "trendyol-urunu"),
          eq(degisiklikKayitlari.kayit_kimligi, u.urun),
        ),
      )
      .orderBy(degisiklikKayitlari.zaman);
    expect(kayitlar.map((k) => k.islem)).toEqual([
      "trendyol.urun-gonderimi-istendi",
      "trendyol.urun-durumu-degisti",
      "trendyol.urun-durumu-degisti",
    ]);
  });

  it("varyantlı ürünün her birleşimi bir kalemdir: ortak ana kod, birleşimin rengi ve bedeni", async () => {
    const vt = a.vt;
    const { giyim, marka } = await hazirla(vt);
    const u = await varyantliUrun(vt, { kategori: giyim, marka });
    expect((await servis().gonder(vt, kim(), [u.urun])).islenen).toEqual([u.urun]);
    await esitle(vt);
    const kalemler = olusturmaKalemleri();
    expect(kalemler.map((k) => k["barcode"]).toSorted()).toEqual(u.barkodlar.toSorted());
    expect(new Set(kalemler.map((k) => k["productMainId"]))).toEqual(new Set([u.urun]));
    const ozellikleri = (barkod: string) =>
      kalemler.find((k) => k["barcode"] === barkod)?.["attributes"];
    expect(ozellikleri(u.barkodlar[0] as string)).toEqual(
      expect.arrayContaining([
        { attributeId: 47, attributeValueId: 1001 },
        { attributeId: 14, customAttributeValue: "Pamuklu" },
        { attributeId: 22, attributeValueId: 4001 },
      ]),
    );
    expect(ozellikleri(u.barkodlar[1] as string)).toEqual(
      expect.arrayContaining([{ attributeId: 47, attributeValueId: 1003 }]),
    );
    expect(kalemler.map((k) => k["listPrice"]).toSorted()).toEqual([200, 210]);
    await esitle(vt);
    for (const barkod of u.barkodlar) sahte.onayla(barkod);
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satista" });
  });
});

describe("ret ve eşitleme hatası", () => {
  it("reddedilen ürün nedeniyle saklanır, mağaza sahibine bildirilir, yeniden gönderilince onaya döner", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: `sahip-${randomUUID().slice(0, 8)}@ornek.test`, sifre: "uzun-bir-sifre-123" },
      kim(),
    );
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    sahte.reddet(u.barkod, "Görsel", "Ana görselin arka planı beyaz olmalıdır.");
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({
      durum: "reddedildi",
      nedenler: ["Görsel: Ana görselin arka planı beyaz olmalıdır."],
    });
    const bildirimler = await vt
      .select()
      .from(panelBildirimleri)
      .where(eq(panelBildirimleri.yonetici_kimligi, sahip));
    expect(bildirimler.map((b_) => [b_.bildirim, b_.kayit_kimligi])).toEqual([
      ["trendyol-ret", u.urun],
    ]);
    expect(JSON.stringify(bildirimler[0]?.ozet)).not.toContain("@");
    // Yeniden gönderim: onaysız ürünün güncellemesi (oluşturma değil), fiyat ve stok olmadan.
    sahte.istekler.length = 0;
    expect((await servis().gonder(vt, kim(), [u.urun])).islenen).toEqual([u.urun]);
    await gonderVeSonuclandir(vt);
    expect(istekler("/v2/products")).toEqual([]);
    const [guncelleme] = istekler("unapproved-bulk-update");
    const kalem = (guncelleme?.govde as { items: Record<string, unknown>[] } | undefined)?.items[0];
    expect(kalem?.["barcode"]).toBe(u.barkod);
    expect(kalem).not.toHaveProperty("quantity");
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "onay-bekliyor", nedenler: [] });
  });

  it("Trendyol'un kabul etmediği kalem eşitleme hatasıdır, nedeni Trendyol'un metniyle", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    sahte.reddedilecek.set(u.barkod, "Kategori özellikleri eksik.");
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({
      durum: "esitleme-hatasi",
      nedenler: ["Kategori özellikleri eksik."],
      olusturuldu: false,
    });
  });
});

describe("bağımsız kontrolün bulguları", () => {
  it("Trendyol'un reddettiği istek yalnız kendi ürünlerini eşitleme hatası yapar, takılı bırakmaz", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    sahte.ariza.istekReddi = true;
    await esitle(vt);
    const satir = await satiri(vt, u.urun);
    expect(satir).toMatchObject({ durum: "esitleme-hatasi", islem: null, toplu_istek: null });
    expect(satir?.nedenler[0]).toContain("Ürün bilgileri geçersiz.");
    // Hatalı işlere düşmez; yeniden gönderilebilir.
    expect((await vt.select().from(arkaPlanIsleri)).filter((i) => i.durum === "hatali")).toEqual(
      [],
    );
    sahte.ariza.istekReddi = false;
    expect((await servis().gonder(vt, kim(), [u.urun])).islenen).toEqual([u.urun]);
    await gonderVeSonuclandir(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "onay-bekliyor" });
  });

  it("4 saatte sonuçlanmayan toplu istek eşitleme hatasıdır", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    sahte.ariza.tamamlanmasin = true;
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    expect((await satiri(vt, u.urun))?.toplu_istek).toMatch(/^olustur:/);
    await vt
      .update(trendyolUrunleri)
      .set({ toplu_istek_zamani: sql`now() - interval '5 hours'` })
      .where(eq(trendyolUrunleri.urun_kimligi, u.urun));
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "esitleme-hatasi", toplu_istek: null });
  });

  it("kısmen oluşturulan varyantlı ürün kalan barkodu yeniden oluşturur", async () => {
    const vt = a.vt;
    const { giyim, marka } = await hazirla(vt);
    const u = await varyantliUrun(vt, { kategori: giyim, marka });
    sahte.reddedilecek.set(u.barkodlar[1] as string, "Görsel eksik.");
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({
      durum: "esitleme-hatasi",
      olusturuldu: true,
      nedenler: ["Görsel eksik."],
    });
    sahte.reddedilecek.clear();
    sahte.istekler.length = 0;
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    expect(olusturmaKalemleri().map((k) => k["barcode"])).toEqual([u.barkodlar[1]]);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "onay-bekliyor" });
  });

  it("aynı anda iki onay sorusu reddi bir kez bildirir ve bir kez kaydeder", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: `sahip-${randomUUID().slice(0, 8)}@ornek.test`, sifre: "uzun-bir-sifre-123" },
      kim(),
    );
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    sahte.reddet(u.barkod, "Görsel");
    const istemci = trendyolIstemcisi("deneme", hesap);
    await Promise.all([
      trendyolEsitlemesi(site()).onaylariSor(vt, istemci),
      trendyolEsitlemesi(site()).onaylariSor(vt, istemci),
    ]);
    expect(
      (await vt.select().from(panelBildirimleri)).filter(
        (b_) => b_.kayit_kimligi === u.urun && b_.yonetici_kimligi === sahip,
      ),
    ).toHaveLength(1);
    const kayitlar = await vt
      .select()
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.kayit_turu, "trendyol-urunu"),
          eq(degisiklikKayitlari.kayit_kimligi, u.urun),
          sql`${degisiklikKayitlari.yeni_deger}->>'durum' = 'reddedildi'`,
        ),
      );
    expect(kayitlar).toHaveLength(1);
  });

  it("önizleme sonucu beklenen ürünü gönderilecek saymaz; yinelenen barkod gönderilemez", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    sahte.ariza.tamamlanmasin = true;
    await servis().gonder(vt, kim(), [u.urun]);
    await esitle(vt);
    expect((await servis().onizle(vt, [u.urun])).bekleyen.map((x) => x.kimlik)).toEqual([u.urun]);
    const ikiz = await basitUrun(vt, { kategori: aksesuar, marka, barkod: u.barkod });
    expect(
      (await servis().onizle(vt, [ikiz.urun])).gonderilemez[0]?.eksikler.map((e) => e.kod),
    ).toEqual(["barkod-tekrar"]);
  });

  it("stok: gösterilmeyecek son ürün stoğu aşarsa 0, takibi kapalı birim 20.000; desi ölçülerden", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const az = await basitUrun(vt, { kategori: aksesuar, marka, stok: 1 });
    await siteninServisi(site()).degistir(vt, kim(), { trendyolGizliStok: 3 });
    const takipsiz = await basitUrun(vt, { kategori: aksesuar, marka });
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), takipsiz.urun, {
      stokTakibi: false,
      enMm: 600,
      boyMm: 400,
      yukseklikMm: 300,
    });
    const ceviriler = await servis().ceviri.cevir(vt, [az.urun, takipsiz.urun]);
    expect(ceviriler.get(az.urun)?.kalemler[0]?.kalem.quantity).toBe(0);
    const kalem = ceviriler.get(takipsiz.urun)?.kalemler[0]?.kalem;
    expect(kalem?.quantity).toBe(20_000);
    // 60 × 40 × 30 cm = 72.000 cm³ / 3000 = 24 desi (ağırlık 0,4 kg).
    expect(kalem?.dimensionalWeight).toBe(24);
  });

  it("vergili üründe fiyat vergi dahil, oran sınıfın oranı", async () => {
    const vt = a.vt;
    siteyiCalistir({
      ...siteKur(true),
      vergiBaslangici: vergiBaslangicSemasi.parse({
        siniflar: [{ ad: "Deneme Sınıfı", oranlar: [{ ulke: "TR", oran: "20" }] }],
      }),
    });
    const { aksesuar, marka } = await hazirla(vt);
    const sinif = (await siteninVergiServisi(site()).tabloyuOku(vt)).find((s_) =>
      s_.oranlar.some((o) => o.oran === 200_000),
    )?.kimlik as string;
    const u = await basitUrun(vt, { kategori: aksesuar, marka, fiyat: 12_000 });
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { vergiSinifi: sinif });
    const kalem = (await servis().ceviri.cevir(vt, [u.urun])).get(u.urun)?.kalemler[0]?.kalem;
    expect(kalem?.vatRate).toBe(20);
    const ayarlar = await siteninMagazaAyarlari(vt, site());
    expect(kalem?.listPrice).toBe(ayarlar.fiyatGirisi === "vergi-dahil" ? 120 : 144);
  });
});

describe("eksik alan", () => {
  it("eksiği olan ürün gönderilmez, satır açılmaz, önizleme nedenini söyler", async () => {
    const vt = a.vt;
    const { aksesuar, marka, giyim } = await hazirla(vt);
    const barkodsuz = await basitUrun(vt, { kategori: aksesuar, marka, barkod: null });
    const gorselsiz = await basitUrun(vt, { kategori: aksesuar, marka, gorsel: false });
    const taslak = await basitUrun(vt, { kategori: aksesuar, marka, durum: "taslak" });
    const markasiz = await basitUrun(vt, { kategori: aksesuar });
    // Giyimin zorunlu Renk ve Beden özelliği seçeneksiz üründe yok.
    const ozelliksiz = await basitUrun(vt, { kategori: giyim, marka });
    const hepsi = [barkodsuz, gorselsiz, taslak, markasiz, ozelliksiz].map((u) => u.urun);
    const onizleme = await servis().onizle(vt, hepsi);
    expect(onizleme.gonderilecek).toEqual([]);
    const kodlari = (urun: string) =>
      onizleme.gonderilemez.find((u) => u.kimlik === urun)?.eksikler.map((e) => e.kod);
    expect(kodlari(barkodsuz.urun)).toEqual(["barkod-yok"]);
    expect(kodlari(gorselsiz.urun)).toEqual(["gorsel-yok"]);
    expect(kodlari(taslak.urun)).toEqual(["yayinda-degil"]);
    expect(kodlari(markasiz.urun)).toEqual(["marka-yok"]);
    expect(kodlari(ozelliksiz.urun)).toEqual(expect.arrayContaining(["ozellik-degeri-yok"]));
    const sonuc = await servis().gonder(vt, kim(), hepsi);
    expect(sonuc.islenen).toEqual([]);
    expect(new Set(sonuc.islenemeyen.map((i) => i.kod))).toEqual(new Set(["gonderilemez"]));
    expect(await vt.select().from(trendyolUrunleri)).toEqual([]);
    await esitle(vt);
    expect(olusturmaKalemleri()).toEqual([]);
  });

  it("gönderildikten sonra eksiği çıkan hiç alınmamış ürün satırını kaybeder, istek gitmez", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { durum: "taslak" });
    await esitle(vt);
    expect(olusturmaKalemleri()).toEqual([]);
    expect(await satiri(vt, u.urun)).toBeUndefined();
  });
});

describe("toplu istek ve tekrar", () => {
  it("1000 kalemden fazlası ayrı isteklere bölünür", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const sayi = 1001;
    const yeni = await vt
      .insert(urunler)
      .values(
        Array.from({ length: sayi }, (_, i) => ({
          ad: `Toplu ${i}`,
          adres_adi: `toplu-${i}-${randomBytes(3).toString("hex")}`,
          durum: "yayinda",
        })),
      )
      .returning({ kimlik: urunler.kimlik });
    const kimlikler = yeni.map((u) => u.kimlik);
    await vt
      .insert(urunKategorileri)
      .values(kimlikler.map((k) => ({ urun_kimligi: k, kategori_kimligi: aksesuar })));
    await vt
      .insert(urunMarkalari)
      .values(kimlikler.map((k) => ({ urun_kimligi: k, grup_kimligi: marka })));
    const birimSatirlari = await vt
      .insert(urunBirimleri)
      .values(kimlikler.map((k) => ({ urun_kimligi: k, barkod: yeniBarkod(), agirlik_gram: 100 })))
      .returning({ kimlik: urunBirimleri.kimlik });
    await vt.insert(birimFiyatlari).values(
      birimSatirlari.map((b_) => ({
        birim_kimligi: b_.kimlik,
        satis_fiyati: 1000,
        para_birimi: site().ayarlar.paraBirimi,
      })),
    );
    const dosya = await ekle(
      vt
        .insert(dosyalar)
        .values({
          tur: "image/webp",
          boyut: 10,
          genislik: 1000,
          yukseklik: 1000,
          icerik_ozeti: "x",
        })
        .returning({ kimlik: dosyalar.kimlik }),
    );
    await vt.insert(urunGalerisi).values(
      kimlikler.map((k) => ({
        urun_kimligi: k,
        tur: "gorsel",
        dosya_kimligi: dosya.kimlik,
        alternatif_metin: "görsel",
      })),
    );
    for (let i = 0; i < kimlikler.length; i += 100) {
      const sonuc = await servis().gonder(vt, kim(), kimlikler.slice(i, i + 100));
      expect(sonuc.islenemeyen).toEqual([]);
    }
    await esitle(vt);
    const parcalar = istekler("/v2/products").map(
      (i) => (i.govde as { items: unknown[] }).items.length,
    );
    expect(parcalar.toSorted((x, y) => y - x)).toEqual([1000, 1]);
  });

  it("sonucu beklenen ürüne yeni istek eklenmez, ikinci eşitleme yeniden göndermez", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    expect(await servis().gonder(vt, kim(), [u.urun])).toEqual({
      islenen: [],
      islenemeyen: [{ anahtar: u.urun, kod: "bekliyor" }],
    });
    await esitle(vt);
    await esitle(vt);
    await esitle(vt);
    expect(olusturmaKalemleri()).toHaveLength(1);
    // Satıştaki ürün içeriği değişmeden yeniden gönderilince istek gitmez.
    sahte.onayla(u.barkod);
    await esitle(vt);
    sahte.istekler.length = 0;
    await servis().gonder(vt, kim(), [u.urun]);
    await esitle(vt);
    expect(sahte.istekler.filter((i) => i.yontem !== "GET")).toEqual([]);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satista", islem: null });
  });

  it("alınmış satırı yalnız alan iş yeniden gönderir; başka iş 10 dakika dolmadan almaz", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    const istemci = trendyolIstemcisi("deneme", hesap);
    const esitleme = trendyolEsitlemesi(site());
    sahte.ariza.sunucuHatasi = true;
    await expect(esitleme.bekleyenleriGonder(vt, istemci, "is-bir")).rejects.toThrow();
    sahte.ariza.sunucuHatasi = false;
    sahte.istekler.length = 0;
    expect((await satiri(vt, u.urun))?.toplu_istek).toBe("alindi:is-bir");
    await esitleme.bekleyenleriGonder(vt, istemci, "is-iki");
    expect(olusturmaKalemleri()).toHaveLength(0);
    await esitleme.bekleyenleriGonder(vt, istemci, "is-bir");
    expect(olusturmaKalemleri()).toHaveLength(1);
    expect((await satiri(vt, u.urun))?.toplu_istek).toMatch(/^olustur:/);
  });

  it("Trendyol'a ulaşılamazken iş hata verir, ürün beklemede kalır, mağaza etkilenmez; açılınca gönderilir", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    sahte.ariza.ulasilamaz = true;
    await esitle(vt);
    // Satırları alan iş yeniden denenmek üzere bekler (öteki iş gönderecek satır bulmadan biter).
    const isler = await vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, "trendyol-urun-esitleme"));
    expect(isler.some((i) => i.durum === "bekliyor" && i.deneme_sayisi > 0)).toBe(true);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "gonderiliyor", islem: "gonder" });
    // Mağaza: ürün değişikliği yazılır.
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { ad: "Yeni Ad" });
    sahte.ariza.ulasilamaz = false;
    trendyolSureciniSifirla();
    // Sahte Trendyol bağlantıyı kesmeden önce isteği kaydeder: kurtarmadan sonrası sayılır.
    sahte.istekler.length = 0;
    // Kuyruğun yeniden denemesi: aynı iş.
    await vt
      .update(arkaPlanIsleri)
      .set({ calisma_zamani: sql`now()` })
      .where(eq(arkaPlanIsleri.tur, "trendyol-urun-esitleme"));
    await isleriCalistir(vt);
    expect(olusturmaKalemleri()).toHaveLength(1);
    expect(olusturmaKalemleri()[0]?.["title"]).toBe("Yeni Ad");
  });
});

describe("ürün kancası: güncelleme ve satıştan kaldırma", () => {
  let sonAksesuar = "";
  const satistaUrun = async (vt: Veritabani) => {
    const { aksesuar, marka } = await hazirla(vt);
    sonAksesuar = aksesuar;
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    sahte.onayla(u.barkod);
    await esitle(vt);
    sahte.istekler.length = 0;
    return u;
  };

  it("eşleştirmesi olmayan sitede kanca iz ve iş bırakmaz; varsa değişiklikle aynı işlemde bırakır", async () => {
    const vt = a.vt;
    const kat = await ekle(
      vt
        .insert(kategoriler)
        .values({
          ad: `K ${randomBytes(2).toString("hex")}`,
          adres_adi: `k-${randomBytes(3).toString("hex")}`,
        })
        .returning({ kimlik: kategoriler.kimlik }),
    );
    const u = await basitUrun(vt, { kategori: kat.kimlik });
    expect(await vt.select().from(trendyolUrunDegisiklikleri)).toEqual([]);
    expect(await vt.select().from(arkaPlanIsleri)).toEqual([]);
    await hazirla(vt);
    await vt.execute(sql`truncate arka_plan_isleri`);
    // Geri alınan işlem iz bırakmaz.
    await vt
      .transaction(async (islem) => {
        await siteninUrunServisi(site()).urunDegistir(islem, kim(), u.urun, {
          ad: "Geri alınacak",
        });
        throw new Error("geri al");
      })
      .catch(() => undefined);
    expect(await vt.select().from(trendyolUrunDegisiklikleri)).toEqual([]);
    expect(await vt.select().from(arkaPlanIsleri)).toEqual([]);
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { ad: "Kalan" });
    expect((await vt.select().from(trendyolUrunDegisiklikleri)).map((i) => i.urun_kimligi)).toEqual(
      [u.urun],
    );
    expect((await vt.select().from(arkaPlanIsleri)).map((i) => i.tur)).toEqual([
      "trendyol-urun-esitleme",
    ]);
  });

  it("satıştaki ürün değişince içeriği güncellenir, durumu değişmez; aynı içerik yeniden gitmez", async () => {
    const vt = a.vt;
    const u = await satistaUrun(vt);
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { ad: "Kırmızı Deneme Atkı" });
    await esitle(vt);
    const [istek] = istekler("content-bulk-update");
    const kalem = (istek?.govde as { items: Record<string, unknown>[] } | undefined)?.items[0];
    expect(kalem).toMatchObject({ title: "Kırmızı Deneme Atkı" });
    expect(typeof kalem?.["contentId"]).toBe("number");
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satista", toplu_istek: null });
    sahte.istekler.length = 0;
    // Stok kodu gibi gönderilmeyen alanın değişmesi içerik değildir.
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { dusukStokEsigi: 3 });
    await esitle(vt);
    expect(sahte.istekler.filter((i) => i.yontem !== "GET")).toEqual([]);
  });

  it("arşive alınan ve silinen ürün Trendyol'da satıştan kalkar; yeniden gönderilince satışa döner", async () => {
    const vt = a.vt;
    const u = await satistaUrun(vt);
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { durum: "arsiv" });
    await esitle(vt);
    const [istek] = istekler("archive-state");
    expect((istek?.govde as { items: unknown[] } | undefined)?.items).toEqual([
      { barcode: u.barkod, archived: true },
    ]);
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satistan-kaldirildi" });
    expect(sahte.urunler.get(u.barkod)?.arsivde).toBe(true);
    // Yeniden yayında ve gönderilince arşivden çıkar.
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { durum: "yayinda" });
    expect((await servis().gonder(vt, kim(), [u.urun])).islenen).toEqual([u.urun]);
    await gonderVeSonuclandir(vt);
    expect(sahte.urunler.get(u.barkod)?.arsivde).toBe(false);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satista" });
    // Silme.
    sahte.istekler.length = 0;
    await siteninUrunServisi(site()).urunSil(vt, kim(), u.urun);
    await gonderVeSonuclandir(vt);
    expect(istekler("archive-state")).toHaveLength(1);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satistan-kaldirildi" });
  });

  it("gönderimi bekleyen ürünün sayfası kancasız kapanırsa (doğrudan yazı) gönderilmez, satıştan kalkar", async () => {
    const vt = a.vt;
    const u = await satistaUrun(vt);
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), u.urun, { ad: "Bekleyen Ad" });
    await trendyolEsitlemesi(site()).degisiklikleriIsle(vt, { tarama: false });
    expect((await satiri(vt, u.urun))?.islem).toBe("gonder");
    await vt.update(urunler).set({ durum: "arsiv" }).where(eq(urunler.kimlik, u.urun));
    await esitle(vt);
    expect(istekler("content-bulk-update")).toEqual([]);
    expect(istekler("archive-state")).toHaveLength(1);
    await esitle(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satistan-kaldirildi" });
  });

  it("panelden satıştan kaldırma: yalnız Trendyol'un aldığı ürün", async () => {
    const vt = a.vt;
    const u = await satistaUrun(vt);
    const gonderilmemis = await basitUrun(vt, { kategori: sonAksesuar });
    expect(await servis().kaldir(vt, kim(), [u.urun, gonderilmemis.urun])).toEqual({
      islenen: [u.urun],
      islenemeyen: [{ anahtar: gonderilmemis.urun, kod: "gonderilmedi" }],
    });
    await gonderVeSonuclandir(vt);
    expect(await satiri(vt, u.urun)).toMatchObject({ durum: "satistan-kaldirildi" });
    expect(await servis().kaldir(vt, kim(), [u.urun])).toEqual({
      islenen: [],
      islenemeyen: [{ anahtar: u.urun, kod: "kaldirildi" }],
    });
  });
});

describe("ürün kancasının kilidi (kart 0393)", () => {
  // Bu veritabanında verilmemiş (beklenen) kilitlerin türü. Site kullanıcısı öteki oturumları göremez (karar 0053):
  // gözlem yönetici bağlantısıyla yapılır.
  const beklenenKilitler = async (vt: Veritabani): Promise<string[]> => {
    const ad = (await vt.execute<{ ad: string }>(sql`select current_database() as ad`)).rows[0]?.ad;
    const yonetici = baglan(yoneticiAdresi("postgres"));
    try {
      return (
        await yonetici.execute<{ tur: string }>(sql`
          select l.locktype as tur from pg_locks l join pg_stat_activity s on s.pid = l.pid
          where s.datname = ${ad} and not l.granted`)
      ).rows.map((r) => r.tur);
    } finally {
      await yonetici.$client.end();
    }
  };

  // Kanca işi 30 saniyelik pencere anahtarıyla (tekil) değişikliği yapan işlemin içinde koyar. Aynı anahtarı koyan
  // ikinci işlem birincinin işlemi bitene kadar beklerdi; bekleyen işlem başka bir satırı tutuyorsa kilitlenme olurdu
  // (kart 0388'deki stok kancası gibi). Ürün yazımları kancadan önce ortak ürün kilidini (urun/kilit.ts) alır ve işlem
  // bitene kadar tutar: anahtarı koymuş açık bir işlem varken öteki ürün yazımı kancaya varmadan ürün kilidinde bekler,
  // anahtar hiçbir işlemi ayrıca bekletmez. Kancayı ürün kilidi olmadan çağıran yol bu testi kırmızı yapar (beklenen
  // kilit "transactionid" olur).
  it("açık duran ürün yazımının yanında öteki ürün yazımı anahtarda değil ürün kilidinde bekler (sıra kurularak)", async () => {
    const vt = a.vt;
    const { aksesuar } = await hazirla(vt);
    const p = await basitUrun(vt, { kategori: aksesuar });
    const q = await basitUrun(vt, { kategori: aksesuar });
    await vt.execute(sql`truncate arka_plan_isleri, trendyol_urun_degisiklikleri`);
    // İki yazım aynı pencereye düşsün (anahtar Date.now ile kurulur): kilitsiz hâlde ikinci yazım her zaman anahtarda
    // bekler, test rastlantıya bağlı kalmaz (bağımsız kontrolün bulgusu).
    const an = Date.now();
    const saat = vi.spyOn(Date, "now").mockReturnValue(an - (an % 30_000) + 1_000);
    const urunServisi = siteninUrunServisi(site());
    let birak: () => void = () => undefined;
    const bekle = new Promise<void>((c) => {
      birak = c;
    });
    let yazildi: () => void = () => undefined;
    const yazdi = new Promise<void>((c) => {
      yazildi = c;
    });
    // Birinci işlem p'yi değiştirir: kanca izi ve işi (tekil anahtarla) yazar, işlem açık durur.
    const birinci = vt.transaction(async (islem) => {
      await urunServisi.urunDegistir(islem, kim(), p.urun, { ad: "Açık duran değişiklik" });
      yazildi();
      await bekle;
    });
    await Promise.race([yazdi, birinci]);
    // İkinci işlem q'yu değiştirir: kancaya varmadan ürün kilidinde bekler.
    const ikinci = urunServisi.urunDegistir(vt, kim(), q.urun, { ad: "Bekleyen değişiklik" });
    await kilitBekleyeniGor(vt);
    expect(await beklenenKilitler(vt)).toEqual(["advisory"]);
    birak();
    await birinci;
    await ikinci;
    saat.mockRestore();
    expect(
      (await vt.select().from(trendyolUrunDegisiklikleri)).map((i) => i.urun_kimligi).toSorted(),
    ).toEqual([p.urun, q.urun].toSorted());
    const isler = await vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, urunEsitlemeIlani.tur));
    // İki yazım aynı pencerede tek iş koyar.
    expect(isler).toHaveLength(1);
  });
});

describe("tarama", () => {
  it("kancanın kaçırdığı değişikliği içerik özetinden bulur", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    await gonderVeSonuclandir(vt);
    sahte.onayla(u.barkod);
    await esitle(vt);
    sahte.istekler.length = 0;
    await vt.update(urunler).set({ ad: "Kancasız Ad" }).where(eq(urunler.kimlik, u.urun));
    await esitle(vt);
    expect(istekler("content-bulk-update")).toEqual([]);
    await esitle(vt, true);
    expect(istekler("content-bulk-update")).toHaveLength(1);
  });

  it("yeni ürünler ayarı açıkken yayındaki eksiksiz ürün kendiliğinden gönderilir", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    const eksik = await basitUrun(vt, { kategori: aksesuar });
    await esitle(vt, true);
    expect(olusturmaKalemleri()).toEqual([]);
    await siteninServisi(site()).degistir(vt, kim(), { trendyolYeniUrunler: true });
    await esitle(vt, true);
    expect(olusturmaKalemleri().map((k) => k["barcode"])).toEqual([u.barkod]);
    expect(await satiri(vt, eksik.urun)).toBeUndefined();
    const [kayit] = await vt
      .select()
      .from(degisiklikKayitlari)
      .where(
        and(
          eq(degisiklikKayitlari.kayit_turu, "trendyol-urunu"),
          eq(degisiklikKayitlari.kayit_kimligi, u.urun),
        ),
      )
      .orderBy(degisiklikKayitlari.zaman);
    expect(kayit?.islem).toBe("trendyol.urun-gonderimi-istendi");
    expect(kayit?.kim_turu).toBe("sistem");
  });
});

describe("panelin süzgeci ve sayıları", () => {
  it("görünen durum bekleyen işlemi gönderiliyor sayar; gönderilmedi ve gönderilemez ayrılır", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const satista = await basitUrun(vt, { kategori: aksesuar, marka });
    const eksik = await basitUrun(vt, { kategori: aksesuar });
    const hic = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [satista.urun]);
    await gonderVeSonuclandir(vt);
    sahte.onayla(satista.barkod);
    await esitle(vt);
    const urunleri = async (secilen: Parameters<ReturnType<typeof servis>["suzgecKosulu"]>[1]) => {
      const kosul = await servis().suzgecKosulu(vt, secilen);
      return (
        await vt
          .select({ k: urunler.kimlik })
          .from(urunler)
          .where(and(sql`${urunler.silinme_zamani} is null`, kosul))
      ).map((r) => r.k);
    };
    expect(await urunleri(["satista"])).toEqual([satista.urun]);
    expect(await urunleri(["gonderilemez"])).toEqual([eksik.urun]);
    expect(await urunleri(["gonderilmedi"])).toEqual([hic.urun]);
    // Bekleyen işlem: satıştaki ürün gönderiliyor görünür, satışta süzgecinden çıkar.
    await siteninUrunServisi(site()).urunDegistir(vt, kim(), satista.urun, { ad: "Değişti" });
    await trendyolEsitlemesi(site()).degisiklikleriIsle(vt, { tarama: false });
    expect(await urunleri(["satista"])).toEqual([]);
    expect(await urunleri(["gonderiliyor"])).toEqual([satista.urun]);
    expect((await servis().durumSayilari(vt)).gonderiliyor).toBe(1);
    expect((await servis().durumlar(vt, [satista.urun])).get(satista.urun)?.gorunen).toBe(
      "gonderiliyor",
    );
  });
});

describe("ayarlar", () => {
  it("gösterilmeyecek son ürün ve fiyat farkı okunur; okunamayan alanın koduyla reddedilir", async () => {
    const vt = a.vt;
    await hazirla(vt);
    const s = trendyolEslestirmeServisi(site());
    await s.ayarlariKaydet(vt, kim(), {
      varsayilanMarka: null,
      gizliStok: "2",
      fiyatFarki: "%-5",
      yeniUrunler: true,
    });
    expect(await siteninMagazaAyarlari(vt, site())).toMatchObject({
      trendyolGizliStok: 2,
      trendyolFiyatFarki: -5,
      trendyolYeniUrunler: true,
    });
    await expect(
      s.ayarlariKaydet(vt, kim(), {
        varsayilanMarka: null,
        gizliStok: "iki",
        fiyatFarki: "500",
      }),
    ).rejects.toMatchObject({
      kod: "dogrulama",
      ayrinti: [
        { alan: "gizliStok", kod: "gizli-stok-gecersiz" },
        { alan: "fiyatFarki", kod: "fiyat-farki-gecersiz" },
      ],
    });
  });
});

describe("kayıt ve ayrım", () => {
  it("veritabanının durum ve işlem denetimi kayıtla aynıdır", async () => {
    const tanim = async (ad: string) =>
      (
        await a.vt.execute<{ tanim: string }>(
          sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = ${ad}`,
        )
      ).rows[0]?.tanim ?? "";
    const durum = await tanim("trendyol_urunleri_durum");
    for (const d of trendyolUrunDurumlari) expect(durum).toContain(`'${d}'`);
    expect(durum.match(/'[a-z-]+'/g)).toHaveLength(trendyolUrunDurumlari.length);
    const islem = await tanim("trendyol_urunleri_islem");
    expect(islem.match(/'[a-z-]+'/g)).toHaveLength(trendyolUrunIslemleri.length);
  });

  it("kapalı eklentide eşitleme işi istek göndermez", async () => {
    const vt = a.vt;
    const { aksesuar, marka } = await hazirla(vt);
    const u = await basitUrun(vt, { kategori: aksesuar, marka });
    await servis().gonder(vt, kim(), [u.urun]);
    siteyiCalistir(siteKur(false));
    sahte.istekler.length = 0;
    await esitle(vt);
    expect(sahte.istekler).toEqual([]);
    expect(await satiri(vt, u.urun)).toMatchObject({ islem: "gonder" });
  });

  it("iki site birbirinin ürününü görmez", async () => {
    const { aksesuar, marka } = await hazirla(a.vt);
    const u = await basitUrun(a.vt, { kategori: aksesuar, marka });
    await servis().gonder(a.vt, kim(), [u.urun]);
    expect(await b.vt.select().from(trendyolUrunleri)).toEqual([]);
    expect((await servis().durumlar(b.vt, [u.urun])).size).toBe(0);
    await esitle(b.vt);
    expect(olusturmaKalemleri()).toEqual([]);
    expect(
      await a.vt
        .select({ k: trendyolUrunleri.urun_kimligi })
        .from(trendyolUrunleri)
        .where(inArray(trendyolUrunleri.urun_kimligi, [u.urun])),
    ).toHaveLength(1);
  });
});
