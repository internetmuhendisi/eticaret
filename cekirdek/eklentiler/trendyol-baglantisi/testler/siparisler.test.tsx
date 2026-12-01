// Trendyol siparişlerinin panele düşmesi gerçek veritabanı ve sahte Trendyol'la (kart 0389, karar 0234): paketin
// çekirdeğin siparişi olarak kurulup stoğu düşürmesi, vergisi ve teslimatı; aynı paketin iki çekmede ve aynı anda iki
// işte bir kez işlenmesi (sıra kurularak); son ürüne aynı anda gelen site ve Trendyol siparişinde stoğun eksiye
// inmemesi ve "stok yetmedi" (sıra kurularak); süresi dolmamış ayırmaya saygı; Trendyol'da iptal ve yalnız siparişin
// düşürdüğü stoğun dönmesi; Awaiting'in işlenmemesi; eşleşmeyen barkod; yönetici bildirimi; kişisel veri (e-posta ve
// kimlik numarası saklanmaz, temizlik siler); Trendyol kapalıyken işin beklemesi ve sitenin siparişinin sürmesi; kapalı
// eklenti; iki site; panelin işlemlerinin kapalılığı; listenin kaynak süzgeci ve aranması; veritabanı denetimleri.
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { calistiriciKur } from "../../../arka-plan-isleri/calistirici.ts";
import { isEkle } from "../../../arka-plan-isleri/kuyruk.ts";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { calisanSite } from "../../../ayar-semasi/calisan-site.ts";
import type { Site } from "../../../ayar-semasi/site-klasoru.ts";
import { ilinIlceleri, ulkeninIlleri } from "../../../bolgeler/bolgeler.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { trendyolSiparisHatalari } from "../../../kayitlar/eklentiler.ts";
import { siparisKaynaklari } from "../../../kayitlar/siparis.ts";
import { MetinSaglayici } from "../../../metinler/istemci-metni.tsx";
import { tamYetkiliYoneticiAc } from "../../../moduller/ekip/servis.ts";
import { birimFiyatlari } from "../../../moduller/fiyat/model.ts";
import { kategoriler } from "../../../moduller/kategori/model.ts";
import { siteninMagazaAyarlari } from "../../../moduller/magaza-ayarlari/servis.ts";
import { odemeOturumlari } from "../../../moduller/odeme/model.ts";
import { siparisAyarlari } from "../../../moduller/siparis/ayarlar.ts";
import { siparisFaturaServisi } from "../../../moduller/siparis/fatura.ts";
import { iadeServisi } from "../../../moduller/siparis/iade.ts";
import { kanalSiparisi as kanalSiparisi_ } from "../../../moduller/siparis/kanal.ts";
import {
  siparisGecmisi,
  siparisIadeleri,
  siparisKalemleri,
  siparisler,
} from "../../../moduller/siparis/model.ts";
import { kisiselVeriTemizligi } from "../../../moduller/siparis/temizlik.ts";
import { siparisYonetimi } from "../../../moduller/siparis/yonetim.ts";
import { birimStoklari } from "../../../moduller/stok/model.ts";
import { stokServisi } from "../../../moduller/stok/servis.ts";
import { urunBirimleri } from "../../../moduller/urun/model.ts";
import { siteninUrunServisi } from "../../../moduller/urun/servis.ts";
import { panelBildirimleri } from "../../../moduller/yonetici-bildirimi/model.ts";
import { gizliGeciyor } from "../../../testler/gizli-deger.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { baglantiyiKapat } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { siparisAyrintisiVerisi } from "../../../yonetim-paneli/siparisler/veri.ts";
import { siparisAyrintisiEkBolumleri } from "../../siparis-ayrintisi-bolumleri.tsx";
import { siparisCekmeIlani } from "../ilanlar.ts";
import { trendyolSiparisCekmeIsi } from "../isler.ts";
import { trendyolBaglantiDurumu, trendyolSiparisleri, trendyolStokFiyatlari } from "../model.ts";
import { trendyolDurumVerisi } from "../panel/veri.ts";
import { trendyolSiparisKartiVerisi } from "../siparis-karti-verisi.ts";
import { teslimatiCevir } from "../siparisler.ts";
import { trendyolSureciniSifirla } from "../trendyol.ts";
import { type SahtePaket, type SahteTrendyol, sahteTrendyolAc } from "./sahte-trendyol.ts";

vi.setConfig({ testTimeout: 120_000 });

const hesap = {
  saticiNumarasi: "4821",
  anahtar: `anahtar-${randomBytes(6).toString("hex")}`,
  gizli: `gizli-${randomBytes(6).toString("hex")}`,
};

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
const stok = () => stokServisi();

beforeAll(async () => {
  [sahte, a, b] = await Promise.all([
    sahteTrendyolAc(hesap),
    denemeSitesiAc("trendyol-siparisler"),
    denemeSitesiAc("trendyol-siparisler-b"),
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
  vi.stubEnv("SITE_ADRESI", "https://magaza.ornek.test");
  siteyiCalistir(siteKur(true));
  for (const vt of [a.vt, b.vt]) {
    await vt.execute(sql`truncate trendyol_urunleri, trendyol_stok_fiyat_degisiklikleri,
      trendyol_stok_fiyatlari, trendyol_stok_istekleri, trendyol_baglanti_durumu, trendyol_siparisleri,
      arka_plan_isleri, stok_ayirmalari, panel_bildirimleri cascade`);
    await vt.execute(sql`update urunler set silinme_zamani = now() where silinme_zamani is null`);
  }
});

// --- Yardımcılar ---

let sayac = Math.floor(Math.random() * 1_000_000);
const yeniBarkod = (): string => {
  sayac += 1;
  const govde = `869${String(sayac).padStart(9, "0")}`;
  const toplam = [...govde].reduce((t, r, i) => t + Number(r) * (i % 2 === 0 ? 1 : 3), 0);
  return `${govde}${(10 - (toplam % 10)) % 10}`;
};
const yeniPaketNumarasi = () => {
  sayac += 1;
  return 7_000_000 + sayac;
};

// Sitedeki basit ürün (barkodlu), fiyatı ve stoğu kancasız yazılır.
const urunAc = async (vt: Veritabani, g: { fiyat?: number; stok?: number } = {}) => {
  const [kategori] = await vt
    .insert(kategoriler)
    .values({
      ad: `Kategori ${randomBytes(3).toString("hex")}`,
      adres_adi: `k-${randomBytes(4).toString("hex")}`,
    })
    .returning({ kimlik: kategoriler.kimlik });
  const barkod = yeniBarkod();
  const urun = await siteninUrunServisi(site()).urunEkle(vt, kim(), {
    ad: `Deneme Atkı ${randomBytes(2).toString("hex")}`,
    durum: "yayinda",
    vergiSinifi: null,
    kategoriler: [kategori?.kimlik as string],
    barkod,
  });
  const [birim] = await vt
    .select({ kimlik: urunBirimleri.kimlik })
    .from(urunBirimleri)
    .where(eq(urunBirimleri.urun_kimligi, urun));
  const birimKimligi = birim?.kimlik as string;
  await vt.insert(birimFiyatlari).values({
    birim_kimligi: birimKimligi,
    satis_fiyati: g.fiyat ?? 10_000,
    para_birimi: site().ayarlar.paraBirimi,
  });
  await vt.insert(birimStoklari).values({ birim_kimligi: birimKimligi, miktar: g.stok ?? 5 });
  return { urun, birim: birimKimligi, barkod };
};

const [istanbul] = ulkeninIlleri("TR").filter((il) => il.ad === "İstanbul");
const kadikoy = ilinIlceleri(istanbul?.kod as string).find((ilce) => ilce.ad === "Kadıköy");

const paket = (
  satirlar: { barkod: string; adet: number; fiyat: number }[],
  g: Partial<SahtePaket> = {},
): SahtePaket => {
  const id = yeniPaketNumarasi();
  return {
    id,
    orderNumber: `TY${id}`,
    status: "Created",
    orderDate: Date.now() - 60_000,
    totalPrice: satirlar.reduce((t, s) => t + s.fiyat * s.adet, 0),
    lines: satirlar.map((s, sira) => ({
      id: id * 10 + sira,
      barcode: s.barkod,
      quantity: s.adet,
      price: s.fiyat,
    })),
    shipmentAddress: {
      firstName: "Ayşe",
      lastName: "Yılmaz",
      city: "ISTANBUL",
      district: "kadıköy",
      fullAddress: "Moda Cad. No: 5",
      postalCode: "34710",
      countryCode: "TR",
    },
    ...g,
  };
};

const cek = async (vt: Veritabani, genis = false) => {
  await isEkle(vt, siparisCekmeIlani.tanim, genis ? { genis: true } : {});
  const calistirici = calistiriciKur({ vt, isler: [trendyolSiparisCekmeIsi] });
  for (let i = 0; i < 5 && (await calistirici.birIsCalistir()); i += 1) {}
};
const kanalSiparisi = async (vt: Veritabani, id: number) =>
  (
    await vt
      .select()
      .from(siparisler)
      .where(and(eq(siparisler.kaynak, "trendyol"), eq(siparisler.kanal_numarasi, String(id))))
  )[0];
const miktar = async (vt: Veritabani, birim: string) =>
  (await vt.select().from(birimStoklari).where(eq(birimStoklari.birim_kimligi, birim)))[0]?.miktar;
const gecmisNedenleri = async (vt: Veritabani, siparis: string) =>
  (
    await vt
      .select({ neden: siparisGecmisi.neden })
      .from(siparisGecmisi)
      .where(eq(siparisGecmisi.siparis_kimligi, siparis))
      .orderBy(siparisGecmisi.zaman)
  ).map((s) => s.neden);
const kanalKilidi = (islem: { execute: Veritabani["execute"] }, id: number) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext(${`kanal-siparisi:trendyol:${id}`}))`);

// --- Testler ---

describe("siparişin kurulması", () => {
  it("çekirdekte aynı kanal numarası aynı anda iki kez kurulmaz; ikinci çağrı var olanı döner (sıra kurularak)", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const id = yeniPaketNumarasi();
    const girdi = {
      kanal: "trendyol" as const,
      kanalNumarasi: String(id),
      siparisAni: new Date(),
      teslimat: teslimatiCevir(site(), {}),
      fatura: { tur: "bireysel" as const, adresAyni: true },
      kalemler: [{ birim: u.birim, adet: 1, birimTutari: 5000, tutar: 5000 }],
    };
    let birak: () => void = () => {};
    const tutulan = new Promise<void>((coz) => {
      birak = coz;
    });
    let alindi: () => void = () => {};
    const kilitAlindi = new Promise<void>((coz) => {
      alindi = coz;
    });
    const tutan = a.vt.transaction(async (islem) => {
      await kanalKilidi(islem, id);
      alindi();
      await tutulan;
    });
    await Promise.race([kilitAlindi, tutan]);
    const birinci = kanalSiparisi_(site()).kur(a.vt, girdi);
    await kilitBekleyeniGor(a.vt, 1);
    const ikinci = kanalSiparisi_(site()).kur(a.vt, girdi);
    await kilitBekleyeniGor(a.vt, 2);
    birak();
    const sonuclar = await Promise.all([tutan, birinci, ikinci]);
    expect(
      sonuclar
        .slice(1)
        .map((x) => x?.yeni)
        .sort(),
    ).toEqual([false, true]);
    expect(sonuclar[1]?.kimlik).toBe(sonuclar[2]?.kimlik);
    expect(await miktar(a.vt, u.birim)).toBe(4);
  });

  it("paket panele sipariş olarak düşer, stoğu düşürür; tutarlar Trendyol'un, kalemin adı sitenin", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 2, fiyat: 149.9 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    expect(s).toMatchObject({
      kaynak: "trendyol",
      kanal_numarasi: String(p.id),
      durum: "hazirlaniyor",
      odeme_yontemi: "kanal",
      oturum_kimligi: null,
      musteri_kimligi: null,
      eposta: null,
      ara_toplam: 29_980,
      toplam: 29_980,
      kargo_turu: "ucretsiz",
      kargo_tutari: 0,
      stok_yetmedi: false,
      para_birimi: site().ayarlar.paraBirimi,
    });
    expect(s?.odeme_zamani?.getTime()).toBe(p.orderDate);
    expect(s?.numara.startsWith(site().ayarlar.siparisOneki)).toBe(true);
    // Teslimat: il ve ilçe adları kodlarına çevrilir; telefon yoktur.
    expect(s?.teslimat).toEqual({
      ad: "Ayşe",
      soyad: "Yılmaz",
      adres: {
        ulke: "TR",
        il: istanbul?.kod,
        ilce: kadikoy?.kod,
        adres: "Moda Cad. No: 5",
        postaKodu: "34710",
      },
    });
    const kalemler = await a.vt
      .select()
      .from(siparisKalemleri)
      .where(eq(siparisKalemleri.siparis_kimligi, s?.kimlik as string));
    expect(kalemler).toHaveLength(1);
    expect(kalemler[0]).toMatchObject({
      birim_kimligi: u.birim,
      urun_kimligi: u.urun,
      adet: 2,
      birim_tutari: 14_990,
      tutar: 29_980,
    });
    expect(await miktar(a.vt, u.birim)).toBe(3);
    expect(await gecmisNedenleri(a.vt, s?.kimlik as string)).toEqual(["kanaldan-geldi"]);
    // Eklentinin satırı: Trendyol'un numaraları ve durumu.
    const [satir] = await a.vt.select().from(trendyolSiparisleri);
    expect(satir).toMatchObject({
      paket_kimligi: String(p.id),
      trendyol_numarasi: p.orderNumber,
      durum: "Created",
      siparis_kimligi: s?.kimlik,
      hata: null,
    });
    // Ayrıntının Trendyol kartı.
    expect(await trendyolSiparisKartiVerisi(a.vt, site(), s?.kimlik as string)).toMatchObject({
      siparisNumarasi: p.orderNumber,
      paketNumarasi: String(p.id),
      durum: { bilinen: "Created" },
    });
    // Pencerenin sonu yazıldı.
    const [durum] = await a.vt.select().from(trendyolBaglantiDurumu);
    expect(durum?.son_siparis_cekme_zamani).not.toBeNull();
  });

  it("vergi sitenin tablosuyla vergi dahil tutardan ayrılır, toplam değişmez", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    // Ürünün vergi sınıfı: tablonun ilk sınıfı.
    const [sinif] = (
      await a.vt.execute<{ kimlik: string }>(
        sql`select kimlik from vergi_siniflari where silinme_zamani is null order by sira limit 1`,
      )
    ).rows;
    if (sinif === undefined) return;
    await a.vt.execute(
      sql`update urunler set vergi_sinifi_kimligi = ${sinif.kimlik} where kimlik = ${u.urun}`,
    );
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 120 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    expect(s?.toplam).toBe(12_000);
    const [kalem] = await a.vt
      .select()
      .from(siparisKalemleri)
      .where(eq(siparisKalemleri.siparis_kimligi, s?.kimlik as string));
    expect((kalem?.vergisiz ?? 0) + (kalem?.vergi ?? 0)).toBe(12_000);
    expect(s?.vergi_toplami).toBe(kalem?.vergi);
  });

  it("aynı paket ikinci çekmede yeniden kurulmaz, stok bir kez düşer", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    await a.vt.update(trendyolBaglantiDurumu).set({ son_siparis_cekme_zamani: null });
    await cek(a.vt);
    expect(
      await a.vt
        .select()
        .from(siparisler)
        .where(eq(siparisler.kanal_numarasi, String(p.id))),
    ).toHaveLength(1);
    expect(await miktar(a.vt, u.birim)).toBe(4);
  });

  it("aynı anda iki işte aynı paket bir kez kurulur (sıra kurularak)", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    // Paketin kilidini tutan işlem: iki çekme de kilitte bekler, sırayla geçer.
    let birak: () => void = () => {};
    const tutulan = new Promise<void>((coz) => {
      birak = coz;
    });
    let alindi: () => void = () => {};
    const kilitAlindi = new Promise<void>((coz) => {
      alindi = coz;
    });
    const tutan = a.vt.transaction(async (islem) => {
      await kanalKilidi(islem, p.id);
      alindi();
      await tutulan;
    });
    await Promise.race([kilitAlindi, tutan]);
    const birinci = cek(a.vt);
    await kilitBekleyeniGor(a.vt, 1);
    const ikinci = (async () => {
      const calistirici = calistiriciKur({ vt: a.vt, isler: [trendyolSiparisCekmeIsi] });
      await isEkle(a.vt, siparisCekmeIlani.tanim, {}, { tekillikAnahtari: "ikinci" });
      await calistirici.birIsCalistir();
    })();
    await kilitBekleyeniGor(a.vt, 2);
    birak();
    await Promise.all([tutan, birinci, ikinci]);
    expect(
      await a.vt
        .select()
        .from(siparisler)
        .where(eq(siparisler.kanal_numarasi, String(p.id))),
    ).toHaveLength(1);
    expect(await miktar(a.vt, u.birim)).toBe(4);
  });

  it("Awaiting paketi kurulmaz, Created olunca kurulur", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }], { status: "Awaiting" });
    sahte.paketler.push(p);
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
    expect(await miktar(a.vt, u.birim)).toBe(5);
    // Bekleyen paket kurulamayan sayılmaz.
    expect((await trendyolDurumVerisi(a.vt)).esitleme.siparisler.kurulamayan).toBe(0);
    p.status = "Created";
    p.lastModifiedDate = Date.now();
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeDefined();
    expect(await miktar(a.vt, u.birim)).toBe(4);
  });

  it("sitede bulunmayan barkod siparişe çevrilmez, hatası yazılır; barkod eklenince kurulur", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const yabanci = yeniBarkod();
    const p = paket([
      { barkod: u.barkod, adet: 1, fiyat: 50 },
      { barkod: yabanci, adet: 1, fiyat: 20 },
    ]);
    sahte.paketler.push(p);
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
    expect(await miktar(a.vt, u.birim)).toBe(5);
    const [satir] = await a.vt.select().from(trendyolSiparisleri);
    expect(satir).toMatchObject({
      hata: "barkod-yok",
      hata_ayrintisi: yabanci,
      siparis_kimligi: null,
    });
    expect((await trendyolDurumVerisi(a.vt)).esitleme.siparisler.kurulamayan).toBe(1);
    // Ürün sitede açılınca bir sonraki çekmede kurulur; olağan pencere paketin anını çoktan geçmiş olsa da (pencere en
    // eski kurulamayan paketin anından başlar).
    await a.vt
      .update(trendyolBaglantiDurumu)
      .set({ son_siparis_cekme_zamani: new Date(Date.now() + 3 * 60 * 60_000) });
    const ikinci = await urunAc(a.vt, { stok: 3 });
    await a.vt
      .update(urunBirimleri)
      .set({ barkod: yabanci })
      .where(eq(urunBirimleri.kimlik, ikinci.birim));
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeDefined();
    expect((await trendyolDurumVerisi(a.vt)).esitleme.siparisler.kurulamayan).toBe(0);
  });

  it("beklenmeyen hata paketin satırına yazılır, öteki paketler kurulur, pencere ilerler", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const bozuk = paket([{ barkod: u.barkod, adet: 0, fiyat: 50 }]);
    const iyi = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(bozuk, iyi);
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, bozuk.id)).toBeUndefined();
    expect(await kanalSiparisi(a.vt, iyi.id)).toBeDefined();
    const [satir] = await a.vt
      .select()
      .from(trendyolSiparisleri)
      .where(eq(trendyolSiparisleri.paket_kimligi, String(bozuk.id)));
    expect(satir?.hata).toBe("kurulamadi");
    expect(
      (await a.vt.select().from(trendyolBaglantiDurumu))[0]?.son_siparis_cekme_zamani,
    ).not.toBeNull();
    expect((await trendyolDurumVerisi(a.vt)).esitleme.siparisler.kurulamayan).toBe(1);
  });

  it("barkod silinmiş birimi gösterse de aynı barkodlu canlı birim seçilir", async () => {
    const eski = await urunAc(a.vt, { stok: 5 });
    const yeni = await urunAc(a.vt, { stok: 5 });
    // Trendyol'a eski birimle gönderilmişti; eski birim silindi, yenisi aynı barkodu aldı.
    await a.vt.insert(trendyolStokFiyatlari).values({
      barkod: yeni.barkod,
      urun_kimligi: eski.urun,
      birim_kimligi: eski.birim,
      miktar: 5,
    });
    await a.vt
      .update(urunBirimleri)
      .set({ silinme_zamani: new Date() })
      .where(eq(urunBirimleri.kimlik, eski.birim));
    const p = paket([{ barkod: yeni.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    expect(s?.stok_yetmedi).toBe(false);
    const [kalem] = await a.vt
      .select()
      .from(siparisKalemleri)
      .where(eq(siparisKalemleri.siparis_kimligi, s?.kimlik as string));
    expect(kalem?.birim_kimligi).toBe(yeni.birim);
    expect(await miktar(a.vt, yeni.birim)).toBe(4);
  });

  it("başka para birimindeki paket kurulmaz", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }], { currencyCode: "XYZ" });
    sahte.paketler.push(p);
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
    expect((await a.vt.select().from(trendyolSiparisleri))[0]?.hata).toBe("para-birimi");
  });
});

describe("stok", () => {
  it("stok yetmezse sipariş yine kurulur, stok düşmez, işaretlenir ve bakılması gerekenlerdedir", async () => {
    const u = await urunAc(a.vt, { stok: 1 });
    const p = paket([{ barkod: u.barkod, adet: 2, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    expect(s?.stok_yetmedi).toBe(true);
    expect(await miktar(a.vt, u.birim)).toBe(1);
    expect(await gecmisNedenleri(a.vt, s?.kimlik as string)).toEqual([
      "kanaldan-geldi",
      "stok-yetmedi",
    ]);
    const liste = await siparisYonetimi(site()).liste(a.vt, {
      bakilacak: true,
      siralama: "en-yeni",
      sayfa: 1,
      sayfaBoyu: 50,
    });
    expect(liste.satirlar.map((x) => [x.numara, x.stokYetmedi, x.kaynak])).toContainEqual([
      s?.numara,
      true,
      "trendyol",
    ]);
  });

  it("son ürüne aynı anda gelen site ve Trendyol siparişinde stok eksiye inmez (sıra kurularak)", async () => {
    const u = await urunAc(a.vt, { stok: 1 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    // Sitenin siparişi son ürünü düşürmüş, işlemi açık.
    let birak: () => void = () => {};
    const tutulan = new Promise<void>((coz) => {
      birak = coz;
    });
    let dustu: () => void = () => {};
    const dusme = new Promise<void>((coz) => {
      dustu = coz;
    });
    const sitedeki = a.vt.transaction(async (islem) => {
      await stok().stokDus(islem, kim(), [{ birim: u.birim, adet: 1 }], { sebep: "siparis" });
      dustu();
      await tutulan;
    });
    await Promise.race([dusme, sitedeki]);
    const trendyoldaki = cek(a.vt);
    await kilitBekleyeniGor(a.vt, 1);
    birak();
    await Promise.all([sitedeki, trendyoldaki]);
    expect(await miktar(a.vt, u.birim)).toBe(0);
    expect((await kanalSiparisi(a.vt, p.id))?.stok_yetmedi).toBe(true);
  });

  it("süresi dolmamış ödeme ayırması düşülmüş sayılır; süresi dolan sayılmaz", async () => {
    const u = await urunAc(a.vt, { stok: 1 });
    const ayir = (bitis: Date) =>
      a.vt.transaction(async (islem) => {
        const [oturum] = await islem
          .insert(odemeOturumlari)
          .values({
            eposta: "ayirma@ornek.test",
            teslimat: {} as never,
            fatura: {} as never,
            kalemler: [{ birim: u.birim, adet: 1 }],
            toplam: 0,
            para_birimi: site().ayarlar.paraBirimi,
            onaylar: [],
            bitis_zamani: bitis,
          })
          .returning({ kimlik: odemeOturumlari.kimlik });
        await stok().stokAyir(
          islem,
          oturum?.kimlik as string,
          [{ birim: u.birim, adet: 1 }],
          bitis,
        );
      });
    await ayir(new Date(Date.now() + 10 * 60_000));
    const p1 = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p1);
    await cek(a.vt);
    expect((await kanalSiparisi(a.vt, p1.id))?.stok_yetmedi).toBe(true);
    expect(await miktar(a.vt, u.birim)).toBe(1);
    // Ayırmanın süresi dolunca ikinci paket stoğu düşürür.
    await a.vt.execute(sql`update stok_ayirmalari set bitis_zamani = now() - interval '1 minute'`);
    const p2 = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p2);
    await cek(a.vt);
    expect((await kanalSiparisi(a.vt, p2.id))?.stok_yetmedi).toBe(false);
    expect(await miktar(a.vt, u.birim)).toBe(0);
  });
});

describe("iptal", () => {
  it("eklentinin satırı siparişi göstermese de iptal siparişi bulur", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    // Kurulum kaydedildi ama satır yazılamamış gibi.
    await a.vt.update(trendyolSiparisleri).set({ siparis_kimligi: null });
    p.status = "Cancelled";
    p.lastModifiedDate = Date.now();
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    expect(s?.durum).toBe("iptal");
    expect(await miktar(a.vt, u.birim)).toBe(5);
    expect((await a.vt.select().from(trendyolSiparisleri))[0]?.siparis_kimligi).toBe(s?.kimlik);
  });

  it("olağan pencerenin dışındaki eski siparişin iptalini günlük geniş tarama bulur", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const ucGunOnce = Date.now() - 3 * 24 * 60 * 60_000;
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }], {
      orderDate: ucGunOnce,
      lastModifiedDate: ucGunOnce,
    });
    sahte.paketler.push(p);
    // İlk çekme 24 saat geriye bakar: paket görülmez; geniş tarama kurar.
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
    await cek(a.vt, true);
    expect(await kanalSiparisi(a.vt, p.id)).toBeDefined();
    // Trendyol'da iptal; paketin anı (sahte Trendyol'un süzgeci) eski kalır: olağan çekme görmez, geniş tarama iptal eder.
    p.status = "Cancelled";
    await cek(a.vt);
    expect((await kanalSiparisi(a.vt, p.id))?.durum).toBe("hazirlaniyor");
    await cek(a.vt, true);
    expect((await kanalSiparisi(a.vt, p.id))?.durum).toBe("iptal");
    expect(await miktar(a.vt, u.birim)).toBe(5);
  });

  it("Trendyol'da iptal edilen sipariş iptal olur, yalnız düşürdüğü stok geri gelir", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 2, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    expect(await miktar(a.vt, u.birim)).toBe(3);
    // Arada stok elle değişti.
    await stok().stokDuzelt(a.vt, kim(), u.birim, {
      gorulenMiktar: 3,
      yeniMiktar: 10,
      sebep: "sayim",
    });
    p.status = "Cancelled";
    p.lastModifiedDate = Date.now();
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    expect(s?.durum).toBe("iptal");
    expect(await miktar(a.vt, u.birim)).toBe(12);
    expect(await gecmisNedenleri(a.vt, s?.kimlik as string)).toEqual([
      "kanaldan-geldi",
      "kanalda-iptal",
    ]);
    const iadeler = await a.vt
      .select()
      .from(siparisIadeleri)
      .where(eq(siparisIadeleri.siparis_kimligi, s?.kimlik as string));
    expect(iadeler).toHaveLength(1);
    expect(iadeler[0]).toMatchObject({
      tur: "iptal",
      durum: "tamamlandi",
      kaynak: "kanal",
      neden: "kanalda-iptal",
      yontem: "kanal",
      tutar: 10_000,
    });
    expect((await a.vt.select().from(trendyolSiparisleri))[0]?.durum).toBe("Cancelled");
    // Yeniden çekmede ikinci iptal yok.
    await a.vt.update(trendyolBaglantiDurumu).set({ son_siparis_cekme_zamani: null });
    await cek(a.vt);
    expect(await miktar(a.vt, u.birim)).toBe(12);
  });

  it("stoğu yetmemiş siparişin iptali stoğa bir şey koymaz", async () => {
    const u = await urunAc(a.vt, { stok: 1 });
    const p = paket([{ barkod: u.barkod, adet: 3, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    p.status = "UnSupplied";
    p.lastModifiedDate = Date.now();
    await cek(a.vt);
    expect((await kanalSiparisi(a.vt, p.id))?.durum).toBe("iptal");
    expect(await miktar(a.vt, u.birim)).toBe(1);
  });

  it("hiç kurulmamış iptal paketi kurulmaz", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }], { status: "Cancelled" });
    sahte.paketler.push(p);
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
    expect(await miktar(a.vt, u.birim)).toBe(5);
  });
});

describe("panel", () => {
  it("panelin durum işlemi, iadesi ve adres düzeltmesi kanalın siparişinde yoktur", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    const numara = s?.numara as string;
    // Geçerli bir kargo firmasıyla: sitenin siparişinde geçecek işlem kanalın siparişinde geçmez.
    const kayitli = await siparisAyarlari(site()).kargoFirmalariniKaydet(a.vt, kim(), {
      onceki: (await siteninMagazaAyarlari(a.vt, site())).kargoFirmalari.map((f) => f.kimlik),
      firmalar: [{ ad: "Deneme Kargo" }],
    });
    const firma = kayitli.kargoFirmalari[0]?.kimlik as string;
    await expect(
      siparisYonetimi(site()).islemYap(a.vt, kim(), {
        numara,
        islem: "kargoya-ver",
        gorulenDurum: "hazirlaniyor",
        kargo: { firma, takipNumarasi: "1" },
      }),
    ).rejects.toMatchObject({ kod: "is-kurali" });
    await expect(
      iadeServisi(site()).iadeYap(a.vt, kim(), {
        numara,
        tur: "iptal",
        gorulenDurum: "hazirlaniyor",
        kalemler: [],
        kargo: false,
        stogaKoy: true,
        neden: "musteri-vazgecti",
      } as never),
    ).rejects.toBeInstanceOf(BilinenHata);
    // Fatura ve müşteriye not kanalın siparişinde yoktur (iç not yazılır).
    await expect(
      siparisFaturaServisi(site()).yaz(a.vt, kim(), {
        numara,
        gorulen: null,
        fatura: { numara: "ABC2026000000001", tarih: "2026-12-01", dosya: null },
        eposta: false,
      }),
    ).rejects.toMatchObject({ kod: "is-kurali" });
    await expect(
      siparisYonetimi(site()).notEkle(a.vt, kim(), { numara, tur: "musteri", metin: "Merhaba" }),
    ).rejects.toMatchObject({ kod: "is-kurali" });
    await siparisYonetimi(site()).notEkle(a.vt, kim(), { numara, tur: "ic", metin: "İç not" });
    expect((await kanalSiparisi(a.vt, p.id))?.durum).toBe("hazirlaniyor");
  });

  it("liste kaynakla süzülür ve kanaldaki numarayla aranır", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const liste = (girdi: object) =>
      siparisYonetimi(site()).liste(a.vt, {
        siralama: "en-yeni",
        sayfa: 1,
        sayfaBoyu: 50,
        ...girdi,
      });
    const trendyol = await liste({ kaynak: ["trendyol"] });
    expect(trendyol.satirlar.length).toBeGreaterThan(0);
    expect(trendyol.satirlar.every((x) => x.kaynak === "trendyol")).toBe(true);
    expect(
      (await liste({ kaynak: ["vitrin"] })).satirlar.some((x) => x.kaynak === "trendyol"),
    ).toBe(false);
    expect((await liste({ ara: String(p.id) })).satirlar.map((x) => x.kaynak)).toEqual([
      "trendyol",
    ]);
  });
});

describe("panelin ayrıntısı", () => {
  it("ayrıntı kanalı, stok yetmedi uyarısını, ürünün stok bağlantısını ve Trendyol kartını gösterir; işlem yoktur", async () => {
    vi.stubEnv("VERITABANI_ADRESI", a.baglantiAdresi);
    await baglantiyiKapat();
    try {
      const u = await urunAc(a.vt, { stok: 0 });
      const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
      sahte.paketler.push(p);
      await cek(a.vt);
      const s = await kanalSiparisi(a.vt, p.id);
      const veri = await siparisAyrintisiVerisi(s?.numara as string, () => true);
      expect(veri).toMatchObject({
        kanal: { kaynak: "trendyol", numara: String(p.id) },
        stokYetmedi: true,
        islemler: [],
        iade: null,
        adresDuzeltme: null,
        faturaDuzenlenebilir: false,
        musteriyeNotVerilebilir: false,
        musteri: { eposta: null },
      });
      expect(veri?.stokUrunleri).toEqual([
        {
          ad: expect.any(String),
          adet: "1",
          stok: "0",
          adres: expect.stringContaining(`${u.urun}#urun-stok`),
        },
      ]);
      // Ürünü göremeyene bağlantı yok.
      const izinsiz = await siparisAyrintisiVerisi(
        s?.numara as string,
        (izin) => izin !== "urun.gor",
      );
      expect(izinsiz?.stokUrunleri).toEqual([]);
      const bolumler = await siparisAyrintisiEkBolumleri(
        a.vt,
        site(),
        s?.kimlik as string,
        () => true,
      );
      const html = renderToStaticMarkup(<MetinSaglayici dil="tr">{bolumler}</MetinSaglayici>);
      expect(html).toContain(p.orderNumber);
      expect(html).toContain(String(p.id));
      expect(html).toContain("Yeni");
      expect(html).toContain("Trendyol&#x27;un anlaşmalı kargosu");
      // Eklenti kapalıyken ya da izin yokken Trendyol kartı yok.
      expect(
        await siparisAyrintisiEkBolumleri(
          a.vt,
          site(),
          s?.kimlik as string,
          (izin) => izin !== "trendyol.gor",
        ),
      ).toEqual([]);
      siteyiCalistir(siteKur(false));
      expect(
        await siparisAyrintisiEkBolumleri(a.vt, site(), s?.kimlik as string, () => true),
      ).toEqual([]);
      siteyiCalistir(siteKur(true));
      // Gösterilen stok satılabilir stoktur: süresi dolmamış ayırma düşülür.
      await stok().stokDuzelt(a.vt, kim(), u.birim, {
        gorulenMiktar: 0,
        yeniMiktar: 2,
        sebep: "sayim",
      });
      await a.vt.transaction(async (islem) => {
        const [oturum] = await islem
          .insert(odemeOturumlari)
          .values({
            eposta: "ayirma@ornek.test",
            teslimat: {} as never,
            fatura: {} as never,
            kalemler: [{ birim: u.birim, adet: 1 }],
            toplam: 0,
            para_birimi: site().ayarlar.paraBirimi,
            onaylar: [],
            bitis_zamani: new Date(Date.now() + 600_000),
          })
          .returning({ kimlik: odemeOturumlari.kimlik });
        await stok().stokAyir(
          islem,
          oturum?.kimlik as string,
          [{ birim: u.birim, adet: 1 }],
          new Date(Date.now() + 600_000),
        );
      });
      expect(
        (await siparisAyrintisiVerisi(s?.numara as string, () => true))?.stokUrunleri[0]?.stok,
      ).toBe("1");
      // İptal edilince uyarı ve bağlantılar kalkar.
      p.status = "Cancelled";
      p.lastModifiedDate = Date.now();
      await cek(a.vt);
      const iptalden = await siparisAyrintisiVerisi(s?.numara as string, () => true);
      expect(iptalden).toMatchObject({ durum: "iptal", stokYetmedi: false, stokUrunleri: [] });
    } finally {
      await baglantiyiKapat();
    }
  });
});

describe("bildirim ve kişisel veri", () => {
  it("yeni sipariş mağaza sahibine bildirilir; stok yetmediyse bildirimde yazar", async () => {
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      a.vt,
      { eposta: `sahip-${randomBytes(3).toString("hex")}@ornek.test`, sifre: "uzun-bir-sifre-123" },
      kim(),
    );
    const u = await urunAc(a.vt, { stok: 0 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    const bildirimler = await a.vt
      .select()
      .from(panelBildirimleri)
      .where(eq(panelBildirimleri.yonetici_kimligi, sahip));
    expect(bildirimler.map((x) => [x.bildirim, x.kayit_kimligi, x.ozet])).toEqual([
      ["yeni-siparis", s?.kimlik, { kanal: "trendyol", stokYetmedi: true }],
    ]);
    // E-postası kuyrukta, kanalı ve stok yetmedi bilgisiyle (müşteriye e-posta yok).
    const isler = await a.vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, "yonetici-bildirimi"));
    expect(isler).toHaveLength(1);
    expect(isler[0]?.girdi).toMatchObject({ veri: { kanal: "trendyol", stokYetmedi: true } });
    const musteriEpostasi = await a.vt.execute(
      sql`select count(*)::int as sayi from eposta_kayitlari`,
    );
    expect(musteriEpostasi.rows[0]).toEqual({ sayi: 0 });
  });

  it("e-posta, kimlik numarası ve telefon saklanmaz; temizlik ad ve adresi siler", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const eposta = `musteri-${randomBytes(3).toString("hex")}@trendyolmail.test`;
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    (p as unknown as Record<string, unknown>)["customerEmail"] = eposta;
    (p as unknown as Record<string, unknown>)["tcIdentityNumber"] = "12345678950";
    (p.shipmentAddress as Record<string, string>)["phone"] = "555 123 45 67";
    sahte.paketler.push(p);
    await cek(a.vt);
    const s = await kanalSiparisi(a.vt, p.id);
    const butun = JSON.stringify({
      siparis: s,
      eklenti: await a.vt.select().from(trendyolSiparisleri),
    });
    // Kuyruk girdileri, panel bildirimleri ve e-posta kayıtları da taşımaz.
    const yanlar = JSON.stringify({
      isler: (await a.vt.execute(sql`select girdi, son_hata from arka_plan_isleri`)).rows,
      bildirimler: (await a.vt.execute(sql`select ozet from panel_bildirimleri`)).rows,
      epostalar: (await a.vt.execute(sql`select * from eposta_kayitlari`)).rows,
    });
    for (const deger of [eposta, "12345678950", "555 123 45 67", "Moda Cad"]) {
      expect(gizliGeciyor(yanlar, deger)).toBe(false);
    }
    expect(gizliGeciyor(butun, eposta)).toBe(false);
    expect(gizliGeciyor(butun, "12345678950")).toBe(false);
    expect(gizliGeciyor(butun, "555 123 45 67")).toBe(false);
    // Saklama süresi dolunca kişisel bilgiler silinir.
    await a.vt.execute(
      sql`update siparisler set olusturma_zamani = now() - interval '20 years' where kimlik = ${s?.kimlik}`,
    );
    await kisiselVeriTemizligi(a.vt, site());
    const temiz = await kanalSiparisi(a.vt, p.id);
    expect(temiz?.kisisel_veri_silinme_zamani).not.toBeNull();
    expect(temiz?.teslimat).toMatchObject({ ad: "", soyad: "", adres: { adres: "" } });
    expect(JSON.stringify(temiz)).not.toContain("Moda");
  });
});

describe("Trendyol'a ulaşılamaz, kapalı eklenti, iki site", () => {
  it("Trendyol kapalıyken çekme işi hata verip bekler; sitenin siparişi etkilenmez, açılınca kurulur", async () => {
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    sahte.ariza.ulasilamaz = true;
    await isEkle(a.vt, siparisCekmeIlani.tanim, {});
    await calistiriciKur({ vt: a.vt, isler: [trendyolSiparisCekmeIsi] }).birIsCalistir();
    const [is] = await a.vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, siparisCekmeIlani.tur));
    expect(is).toMatchObject({ durum: "bekliyor", deneme_sayisi: 1 });
    // Sitenin stok düşürmesi beklemez.
    await a.vt.transaction((islem) =>
      stok().stokDus(islem, kim(), [{ birim: u.birim, adet: 1 }], { sebep: "siparis" }),
    );
    expect(await miktar(a.vt, u.birim)).toBe(4);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
    sahte.ariza.ulasilamaz = false;
    trendyolSureciniSifirla();
    await a.vt.delete(arkaPlanIsleri);
    await cek(a.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeDefined();
    expect(await miktar(a.vt, u.birim)).toBe(3);
  });

  it("eklenti kapalıyken istek gitmez, sipariş kurulmaz", async () => {
    siteyiCalistir(siteKur(false));
    const u = await urunAc(a.vt, { stok: 5 });
    const p = paket([{ barkod: u.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    const once = sahte.istekler.length;
    await cek(a.vt);
    expect(sahte.istekler.length).toBe(once);
    expect(await kanalSiparisi(a.vt, p.id)).toBeUndefined();
  });

  it("iki site birbirinin paketini kurmaz; aynı paket numarası iki sitede ayrı kalır", async () => {
    const ua = await urunAc(a.vt, { stok: 5 });
    const ub = await urunAc(b.vt, { stok: 5 });
    const p = paket([{ barkod: ua.barkod, adet: 1, fiyat: 50 }]);
    sahte.paketler.push(p);
    await cek(a.vt);
    await cek(b.vt);
    expect(await kanalSiparisi(a.vt, p.id)).toBeDefined();
    // B'de barkod yok: sipariş kurulmaz, A'nın siparişi görünmez.
    expect(await kanalSiparisi(b.vt, p.id)).toBeUndefined();
    expect(await miktar(b.vt, ub.birim)).toBe(5);
    expect((await b.vt.select().from(trendyolSiparisleri))[0]?.hata).toBe("barkod-yok");
  });
});

describe("yardımcılar ve veritabanı", () => {
  it("teslimat: bulunamayan il ve ilçe adresin yazısına eklenir", () => {
    const t = teslimatiCevir(site(), {
      firstName: "Ali",
      lastName: "Can",
      city: "Bilinmeyen İl",
      district: "Bir İlçe",
      address1: "Sokak 1",
    });
    expect(t.adres).toEqual({ ulke: "TR", adres: "Sokak 1, Bilinmeyen İl, Bir İlçe" });
  });

  it("siparişin kaynak denetimi kayıtla aynıdır", async () => {
    const tanim = await a.vt.execute<{ tanim: string }>(
      sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'siparisler_kaynak'`,
    );
    const ilk = tanim.rows[0]?.tanim.match(/kaynak = ANY \(ARRAY\[([^\]]*)\]/)?.[1] ?? "";
    expect([...ilk.matchAll(/'([a-z-]+)'/g)].map((m) => m[1])).toEqual([...siparisKaynaklari]);
  });

  it("veritabanının hata ve kaynak denetimleri kayıtla aynıdır", async () => {
    const tanim = await a.vt.execute<{ tanim: string }>(
      sql`select pg_get_constraintdef(oid) as tanim from pg_constraint where conname = 'trendyol_siparisleri_hata'`,
    );
    for (const hata of trendyolSiparisHatalari) expect(tanim.rows[0]?.tanim).toContain(`'${hata}'`);
    expect(tanim.rows[0]?.tanim.match(/'[a-z-]+'/g)).toHaveLength(trendyolSiparisHatalari.length);
    await expect(
      a.vt.execute(
        sql`insert into trendyol_siparisleri (paket_kimligi, trendyol_numarasi, durum, hata) values ('x', 'y', 'Created', 'baska')`,
      ),
    ).rejects.toThrow();
  });
});
