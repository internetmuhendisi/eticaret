// Stok ve fiyatın Trendyol'la eşitlenmesi gerçek veritabanı ve sahte Trendyol'la (kart 0388, karar 0233): son ürün
// satılınca 0, iptal ve iadede geri, gizli stok (tampon), sepette ayrılan ve fiyatsız birim, art arda değişikliklerde
// son değer (aynı anda iki iş sıra kurularak), geri alınan işlemde iz ve iş olmaması, fiyat ve zamanlı indirim,
// taramanın kaçan değişikliği bulması ve uyuşmazlık, oluşturmayla giden değerin yeniden gönderilmemesi, 15 dakika
// kuralı, kalemin hatası, Trendyol kapalı ve yavaşken siparişin süresi, hatalı işe düşme ve bildirim, kapalı eklenti,
// iki site; veritabanı denetimi kayıtla aynı.
import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { calistiriciKur } from "../../../arka-plan-isleri/calistirici.ts";
import { isEkle } from "../../../arka-plan-isleri/kuyruk.ts";
import { arkaPlanIsleri } from "../../../arka-plan-isleri/model.ts";
import { calisanSite } from "../../../ayar-semasi/calisan-site.ts";
import type { Site } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { trendyolAyari, trendyolStokFiyatTurleri } from "../../../kayitlar/eklentiler.ts";
import { tamYetkiliYoneticiAc } from "../../../moduller/ekip/servis.ts";
import { birimFiyatlari } from "../../../moduller/fiyat/model.ts";
import { siteninFiyatServisi } from "../../../moduller/fiyat/servis.ts";
import { kategoriler } from "../../../moduller/kategori/model.ts";
import { siteninServisi } from "../../../moduller/magaza-ayarlari/servis.ts";
import { odemeOturumlari } from "../../../moduller/odeme/model.ts";
import { birimStoklari } from "../../../moduller/stok/model.ts";
import { stokServisi } from "../../../moduller/stok/servis.ts";
import { urunBirimleri } from "../../../moduller/urun/model.ts";
import { siteninUrunServisi } from "../../../moduller/urun/servis.ts";
import { panelBildirimleri } from "../../../moduller/yonetici-bildirimi/model.ts";
import { hataliIsBildirimiYaz } from "../../../moduller/yonetici-bildirimi/servis.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { stokFiyatEsitlemeIlani } from "../ilanlar.ts";
import { trendyolStokFiyatEsitlemeIsi } from "../isler.ts";
import {
  trendyolBaglantiDurumu,
  trendyolStokFiyatDegisiklikleri,
  trendyolStokFiyatlari,
  trendyolStokIstekleri,
  trendyolUrunleri,
} from "../model.ts";
import { trendyolDurumVerisi } from "../panel/veri.ts";
import { trendyolSureciniSifirla } from "../trendyol.ts";
import { trendyolUrunListesiVerisi } from "../urun-listesi-verisi.ts";
import { type SahteTrendyol, sahteTrendyolAc } from "./sahte-trendyol.ts";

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
    denemeSitesiAc("trendyol-stok-fiyat"),
    denemeSitesiAc("trendyol-stok-fiyat-b"),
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
      trendyol_stok_fiyatlari, trendyol_stok_istekleri, trendyol_baglanti_durumu, arka_plan_isleri,
      stok_ayirmalari, panel_bildirimleri cascade`);
    await vt.execute(sql`update urunler set silinme_zamani = now() where silinme_zamani is null`);
    await siteninServisi(site()).degistir(vt, kim(), {
      trendyolGizliStok: 0,
      trendyolFiyatFarki: 0,
    });
  }
});

// --- Yardımcılar ---

let barkodSayaci = Math.floor(Math.random() * 1_000_000);
const yeniBarkod = (): string => {
  barkodSayaci += 1;
  const govde = `869${String(barkodSayaci).padStart(9, "0")}`;
  const toplam = [...govde].reduce((t, r, i) => t + Number(r) * (i % 2 === 0 ? 1 : 3), 0);
  return `${govde}${(10 - (toplam % 10)) % 10}`;
};

// Trendyol'un aldığı, satıştaki basit ürün: fiyatı ve stoğu kancasız yazılır (başlangıç).
const satistakiUrun = async (vt: Veritabani, g: { fiyat?: number; stok?: number } = {}) => {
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
    agirlikGram: 400,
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
  await vt.insert(trendyolUrunleri).values({
    urun_kimligi: urun,
    durum: "satista",
    olusturuldu: true,
    kalemler: JSON.stringify([{ birim: birimKimligi, barkod, alindi: true }]),
  });
  return { urun, birim: birimKimligi, barkod };
};

const isleriCalistir = async (vt: Veritabani) => {
  const calistirici = calistiriciKur({ vt, isler: [trendyolStokFiyatEsitlemeIsi] });
  for (let i = 0; i < 20 && (await calistirici.birIsCalistir()); i += 1) {}
};
// Eşitlemeyi hemen çalıştırır (kancanın gecikmeli işini beklemeden).
const esitle = async (vt: Veritabani, tarama = false) => {
  await isEkle(vt, stokFiyatEsitlemeIlani.tanim, { tarama });
  await isleriCalistir(vt);
};
const stokIstekleri = () =>
  sahte.istekler.filter((i) => i.yol.includes("/price-and-inventory") && i.yontem === "POST");
const kalemleri = () =>
  stokIstekleri().flatMap(
    (i) => (i.govde as { items: { barcode: string; quantity?: number }[] }).items,
  );
const izler = (vt: Veritabani) => vt.select().from(trendyolStokFiyatDegisiklikleri);
const sonGonderilen = async (vt: Veritabani, barkod: string) =>
  (
    await vt.select().from(trendyolStokFiyatlari).where(eq(trendyolStokFiyatlari.barkod, barkod))
  )[0];
// Sahte Trendyol'un bildiği stok (Trendyol'daki son değer).
const trendyoldaki = (barkod: string) => sahte.stoklar.get(barkod);

const sat = (vt: Veritabani, birim: string, adet: number) =>
  vt.transaction((islem) => stok().stokDus(islem, kim(), [{ birim, adet }], { sebep: "siparis" }));

const oturumlaAyir = (vt: Veritabani, birim: string, adet: number, bitis: Date) =>
  vt.transaction(async (islem) => {
    const [oturum] = await islem
      .insert(odemeOturumlari)
      .values({
        eposta: "ayirma@ornek.test",
        teslimat: {} as never,
        fatura: {} as never,
        kalemler: [{ birim, adet }],
        toplam: 0,
        para_birimi: site().ayarlar.paraBirimi,
        onaylar: [],
        bitis_zamani: bitis,
      })
      .returning({ kimlik: odemeOturumlari.kimlik });
    await stok().stokAyir(islem, oturum?.kimlik as string, [{ birim, adet }], bitis);
    return oturum?.kimlik as string;
  });

// --- Testler ---

describe("stok", () => {
  it("sitede son ürün satılınca Trendyol'a 0 gider; iptalde stok geri gider", async () => {
    const u = await satistakiUrun(a.vt, { stok: 1 });
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(1);
    await sat(a.vt, u.birim, 1);
    // Kanca iz bıraktı ve gecikmeli işi kuyruğa koydu.
    expect((await izler(a.vt)).map((i) => [i.birim_kimligi, i.tur])).toEqual([[u.birim, "stok"]]);
    const kuyruk = await a.vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur));
    expect(kuyruk.some((i) => i.calisma_zamani.getTime() > Date.now())).toBe(true);
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(0);
    expect(await izler(a.vt)).toEqual([]);
    // İptal ve iade stoğu artırır, Trendyol'a da gider.
    await a.vt.transaction((islem) =>
      stok().stokArtir(islem, kim(), [{ birim: u.birim, adet: 1 }], { sebep: "siparis-iptali" }),
    );
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(1);
    await sat(a.vt, u.birim, 1);
    await a.vt.transaction((islem) =>
      stok().stokArtir(islem, kim(), [{ birim: u.birim, adet: 1 }], { sebep: "siparis-iadesi" }),
    );
    // Aynı değere dönen birim: gidecek bir şey yok (son gönderilen 1).
    const once = stokIstekleri().length;
    await esitle(a.vt);
    expect(stokIstekleri().length).toBe(once);
    expect(await izler(a.vt)).toEqual([]);
  });

  it("gizli stok (tampon) düşülür; elle düzeltme gider", async () => {
    await siteninServisi(site()).degistir(a.vt, kim(), { trendyolGizliStok: 2 });
    const u = await satistakiUrun(a.vt, { stok: 5 });
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(3);
    await stok().stokDuzelt(a.vt, kim(), u.birim, {
      gorulenMiktar: 5,
      yeniMiktar: 2,
      sebep: "sayim",
    });
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(0);
  });

  it("sepette ayrılan stok düşülür, ayırma bırakılınca geri gelir; süresi dolan ayırmayı tarama bulur", async () => {
    const u = await satistakiUrun(a.vt, { stok: 4 });
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
    const oturum = await oturumlaAyir(a.vt, u.birim, 3, new Date(Date.now() + 15 * 60_000));
    expect((await izler(a.vt)).map((i) => i.tur)).toEqual(["stok"]);
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(1);
    await a.vt.transaction((islem) => stok().ayirmayiBirak(islem, oturum));
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
    // Süresi dolan ayırma hiçbir yazımla bildirilmez: tarama farkı bulur.
    await oturumlaAyir(a.vt, u.birim, 2, new Date(Date.now() + 15 * 60_000));
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(2);
    // Ayırmanın süresi (15 dakika) geçti: istekler de o kadar eski.
    await a.vt.execute(sql`update stok_ayirmalari set bitis_zamani = now() - interval '1 second'`);
    await a.vt.execute(
      sql`update trendyol_stok_istekleri set zaman = now() - interval '16 minutes'`,
    );
    sahte.sifirla();
    await esitle(a.vt);
    expect(stokIstekleri()).toEqual([]);
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
  });

  it("fiyatsız ve silinmiş birim satılamaz: 0 gider, fiyat gitmez", async () => {
    const u = await satistakiUrun(a.vt, { stok: 3 });
    await esitle(a.vt, true);
    await a.vt.delete(birimFiyatlari).where(eq(birimFiyatlari.birim_kimligi, u.birim));
    await esitle(a.vt, true);
    const son = stokIstekleri().at(-1)?.govde as { items: Record<string, unknown>[] };
    expect(son.items).toEqual([{ barcode: u.barkod, quantity: 0 }]);
    const ikinci = await satistakiUrun(a.vt, { stok: 3 });
    await esitle(a.vt, true);
    expect(trendyoldaki(ikinci.barkod)?.quantity).toBe(3);
    await a.vt.execute(
      sql`update urun_birimleri set silinme_zamani = now() where kimlik = ${ikinci.birim}`,
    );
    await esitle(a.vt, true);
    expect(trendyoldaki(ikinci.barkod)?.quantity).toBe(0);
  });

  it("geri alınan işlem ne iz ne iş bırakır", async () => {
    const u = await satistakiUrun(a.vt, { stok: 3 });
    await expect(
      a.vt.transaction(async (islem) => {
        await stok().stokDus(islem, kim(), [{ birim: u.birim, adet: 1 }], { sebep: "siparis" });
        throw new Error("geri al");
      }),
    ).rejects.toThrow("geri al");
    expect(await izler(a.vt)).toEqual([]);
    expect(
      await a.vt
        .select()
        .from(arkaPlanIsleri)
        .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur)),
    ).toEqual([]);
  });

  it("Trendyol'un almadığı ürünün birimi iz bırakmaz", async () => {
    const u = await satistakiUrun(a.vt, { stok: 3 });
    await a.vt
      .update(trendyolUrunleri)
      .set({ olusturuldu: false })
      .where(eq(trendyolUrunleri.urun_kimligi, u.urun));
    await sat(a.vt, u.birim, 1);
    expect(await izler(a.vt)).toEqual([]);
  });
});

describe("son değer kazanır", () => {
  it("art arda değişiklikler tek istekte, son değerle gider", async () => {
    const u = await satistakiUrun(a.vt, { stok: 10 });
    await esitle(a.vt, true);
    const once = stokIstekleri().length;
    await sat(a.vt, u.birim, 1);
    await sat(a.vt, u.birim, 2);
    await stok().stokDuzelt(a.vt, kim(), u.birim, {
      gorulenMiktar: 7,
      yeniMiktar: 6,
      sebep: "sayim",
    });
    await esitle(a.vt);
    expect(stokIstekleri().length).toBe(once + 1);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(6);
  });

  it("aynı anda iki iş: sonra okunan değer sonra gider, eski değer yenisinin üstüne yazılmaz (sıra kurularak)", async () => {
    const u = await satistakiUrun(a.vt, { stok: 10 });
    await esitle(a.vt, true);
    await sat(a.vt, u.birim, 1);
    // İlk iş 9'u okuyup gönderir; isteği Trendyol'da bekler.
    sahte.ariza.gecikmeMs = 2000;
    const once = stokIstekleri().length;
    const ilk = esitle(a.vt);
    while (stokIstekleri().length === once) await new Promise((c) => setTimeout(c, 20));
    // İstek Trendyol'a ulaştı (değeri yazılmadı): sonraki istekler beklemez.
    sahte.ariza.gecikmeMs = 0;
    await sat(a.vt, u.birim, 1);
    const ikinci = esitle(a.vt);
    await Promise.all([ilk, ikinci]);
    // Kilit olmasaydı ikinci iş 8'i hemen gönderir, ilk işin 9'u sonra yazılırdı.
    expect(trendyoldaki(u.barkod)?.quantity).toBe(8);
    expect(kalemleri().map((k) => k.quantity)).toEqual([10, 9, 8]);
  });
});

describe("fiyat", () => {
  it("fiyat değişikliği kancayla gider (fiyat farkıyla); zamanlı indirimin başlaması ve bitmesi taramayla", async () => {
    await siteninServisi(site()).degistir(a.vt, kim(), { trendyolFiyatFarki: 10 });
    const u = await satistakiUrun(a.vt, { fiyat: 10_000, stok: 3 });
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)).toEqual({ quantity: 3, listPrice: 110, salePrice: 110 });
    await siteninFiyatServisi(site()).fiyatYaz(a.vt, kim(), u.birim, { satisFiyati: 20_000 });
    expect((await izler(a.vt)).map((i) => i.tur)).toEqual(["fiyat"]);
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)).toEqual({ quantity: 3, listPrice: 220, salePrice: 220 });
    // İndirim ileride başlar: kancanın yazımında gidecek bir fark yok.
    await a.vt
      .update(birimFiyatlari)
      .set({
        indirimli_fiyat: 15_000,
        indirim_baslangici: new Date(Date.now() + 3_600_000),
      })
      .where(eq(birimFiyatlari.birim_kimligi, u.birim));
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.salePrice).toBe(220);
    // İndirim başladı (an geçti): tarama gönderir.
    await a.vt
      .update(birimFiyatlari)
      .set({ indirim_baslangici: new Date(Date.now() - 1000) })
      .where(eq(birimFiyatlari.birim_kimligi, u.birim));
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)).toEqual({ quantity: 3, listPrice: 220, salePrice: 165 });
    // İndirim bitti.
    await a.vt
      .update(birimFiyatlari)
      .set({ indirim_bitisi: new Date(Date.now() - 500) })
      .where(eq(birimFiyatlari.birim_kimligi, u.birim));
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.salePrice).toBe(220);
    const [durum] = await a.vt.select().from(trendyolBaglantiDurumu);
    expect(durum?.son_fiyat_zamani).not.toBeNull();
    expect(durum?.son_stok_zamani).not.toBeNull();
  });

  it("fiyat girişinin çevrilmesi de kancadan geçer", async () => {
    const u = await satistakiUrun(a.vt, { fiyat: 10_000, stok: 3 });
    await a.vt.transaction((islem) =>
      siteninFiyatServisi(site()).cevrilmisFiyatlariYaz(islem, kim(), [
        { birim: u.birim, satisFiyati: 12_000, indirimliFiyat: null },
      ]),
    );
    expect((await izler(a.vt)).map((i) => [i.birim_kimligi, i.tur])).toEqual([[u.birim, "fiyat"]]);
  });
});

describe("tarama", () => {
  it("kancanın kaçırdığı değişikliği bulur ve uyuşmazlık sayar; en uzun süredir bakılmayan önce", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5 });
    const v = await satistakiUrun(a.vt, { stok: 2 });
    await esitle(a.vt, true);
    let [durum] = await a.vt.select().from(trendyolBaglantiDurumu);
    // Hiç gönderilmemiş barkod uyuşmazlık sayılmaz.
    expect(durum?.son_stok_taramasi_uyusmazlik).toBe(0);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(5);
    // Kancasız yazı (veritabanına doğrudan).
    await a.vt
      .update(birimStoklari)
      .set({ miktar: 1 })
      .where(eq(birimStoklari.birim_kimligi, u.birim));
    await esitle(a.vt, true);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(1);
    expect(trendyoldaki(v.barkod)?.quantity).toBe(2);
    [durum] = await a.vt.select().from(trendyolBaglantiDurumu);
    expect(durum?.son_stok_taramasi_uyusmazlik).toBe(1);
    expect((await sonGonderilen(a.vt, v.barkod))?.kontrol_zamani).not.toBeNull();
  });
});

describe("tarama sınırı", () => {
  it("sınıra sığmayan birimin indirimi başlayınca tarama onu da alır", async () => {
    const ayar = trendyolAyari as { stokTaramaSiniri: number };
    const sinir = ayar.stokTaramaSiniri;
    try {
      const u = await satistakiUrun(a.vt, { fiyat: 10_000, stok: 3 });
      const v = await satistakiUrun(a.vt, { fiyat: 10_000, stok: 3 });
      await esitle(a.vt, true);
      ayar.stokTaramaSiniri = 1;
      // u en son bakılan olsun: sınır (1) v'yi seçer.
      await a.vt.execute(
        sql`update trendyol_stok_fiyatlari set kontrol_zamani = now() + interval '1 hour' where barkod = ${u.barkod}`,
      );
      await a.vt
        .update(birimFiyatlari)
        .set({ indirimli_fiyat: 8_000, indirim_baslangici: new Date(Date.now() - 60_000) })
        .where(eq(birimFiyatlari.birim_kimligi, u.birim));
      // Son tarama indirimin başlangıcından önceydi.
      await a.vt.execute(
        sql`update trendyol_baglanti_durumu set son_stok_taramasi_zamani = now() - interval '5 minutes'`,
      );
      await esitle(a.vt, true);
      expect(trendyoldaki(u.barkod)?.salePrice).toBe(80);
      expect(trendyoldaki(v.barkod)?.salePrice).toBe(100);
    } finally {
      ayar.stokTaramaSiniri = sinir;
    }
  });
});

describe("Trendyol'un kuralları", () => {
  it("aynı istek 15 dakika içinde gönderilmez: önce stok ve fiyat ayrı gider, o da gittiyse iş ertelenir", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5 });
    await esitle(a.vt, true);
    const duzelt = async (gorulen: number, yeni: number) => {
      await stok().stokDuzelt(a.vt, kim(), u.birim, {
        gorulenMiktar: gorulen,
        yeniMiktar: yeni,
        sebep: "sayim",
      });
      await esitle(a.vt);
    };
    await duzelt(5, 4);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
    // 5'e dönüş: tam gövde ilk istekle aynı; yalnız değişen stok ayrı istekle gider.
    const once = stokIstekleri().length;
    await duzelt(4, 5);
    expect(
      stokIstekleri()
        .slice(once)
        .map((i) => (i.govde as { items: unknown[] }).items),
    ).toEqual([[{ barcode: u.barkod, quantity: 5 }]]);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(5);
    await duzelt(5, 4);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
    // Yine 5: tam gövde de yalnız stoklu gövde de 15 dakika içinde gitti: ertelenir, iz kalır.
    const sonra = stokIstekleri().length;
    await duzelt(4, 5);
    expect(stokIstekleri().length).toBe(sonra);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
    expect((await izler(a.vt)).map((i) => i.birim_kimligi)).toEqual([u.birim]);
    const ertelenen = (
      await a.vt
        .select()
        .from(arkaPlanIsleri)
        .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur))
    ).filter((i) => i.calisma_zamani.getTime() > Date.now() + 14 * 60_000);
    expect(ertelenen.length).toBeGreaterThan(0);
    // Ertelenmiş iş yeni değişikliği bekletmez: yeni satış yakında çalışacak işi koyar.
    await a.vt
      .delete(arkaPlanIsleri)
      .where(sql`${arkaPlanIsleri.calisma_zamani} < now() + interval '1 minute'`);
    await sat(a.vt, u.birim, 1);
    const yakin = (
      await a.vt
        .select()
        .from(arkaPlanIsleri)
        .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur))
    ).filter((i) => i.durum === "bekliyor" && i.calisma_zamani.getTime() < Date.now() + 60_000);
    expect(yakin).toHaveLength(1);
    await stok().stokDuzelt(a.vt, kim(), u.birim, {
      gorulenMiktar: 4,
      yeniMiktar: 5,
      sebep: "sayim",
    });
    // Süre geçince gider; iki numaralı sonucun ikisi de sorulur.
    await a.vt.execute(
      sql`update trendyol_stok_istekleri set zaman = now() - interval '16 minutes'`,
    );
    sahte.sifirla();
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(5);
    expect(await izler(a.vt)).toEqual([]);
  });

  it("stok ve fiyat birlikte eski değerine dönünce iki ayrı istek gider, ikisinin sonucu sorulur", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5, fiyat: 10_000 });
    await esitle(a.vt, true);
    await stok().stokDuzelt(a.vt, kim(), u.birim, {
      gorulenMiktar: 5,
      yeniMiktar: 4,
      sebep: "sayim",
    });
    await siteninFiyatServisi(site()).fiyatYaz(a.vt, kim(), u.birim, { satisFiyati: 20_000 });
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)).toEqual({ quantity: 4, listPrice: 200, salePrice: 200 });
    await stok().stokDuzelt(a.vt, kim(), u.birim, {
      gorulenMiktar: 4,
      yeniMiktar: 5,
      sebep: "sayim",
    });
    await siteninFiyatServisi(site()).fiyatYaz(a.vt, kim(), u.birim, { satisFiyati: 10_000 });
    const once = stokIstekleri().length;
    await esitle(a.vt);
    expect(
      stokIstekleri()
        .slice(once)
        .map((i) => (i.govde as { items: unknown[] }).items),
    ).toEqual([
      [{ barcode: u.barkod, quantity: 5 }],
      [{ barcode: u.barkod, listPrice: 100, salePrice: 100 }],
    ]);
    expect(trendyoldaki(u.barkod)).toEqual({ quantity: 5, listPrice: 100, salePrice: 100 });
    expect((await sonGonderilen(a.vt, u.barkod))?.toplu_istek?.split(",")).toHaveLength(2);
    // İki sonuç da sorulur (ilk soruluşta sürer).
    await esitle(a.vt);
    await esitle(a.vt);
    expect((await sonGonderilen(a.vt, u.barkod))?.toplu_istek).toBeNull();
  });

  it("yalnız fiyat eski değerine dönünce yalnız fiyat ayrı gider (değişmeyen stok gönderilmez)", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5, fiyat: 10_000 });
    await esitle(a.vt, true);
    await siteninFiyatServisi(site()).fiyatYaz(a.vt, kim(), u.birim, { satisFiyati: 20_000 });
    await esitle(a.vt);
    await siteninFiyatServisi(site()).fiyatYaz(a.vt, kim(), u.birim, { satisFiyati: 10_000 });
    const once = stokIstekleri().length;
    await esitle(a.vt);
    expect(
      stokIstekleri()
        .slice(once)
        .map((i) => (i.govde as { items: unknown[] }).items),
    ).toEqual([[{ barcode: u.barkod, listPrice: 100, salePrice: 100 }]]);
  });

  it("Trendyol'un tekrar reddi (önce gönderilmiş gövde) hatalı işe düşürmez, ertelenir", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5 });
    await esitle(a.vt, true);
    // Bizim kaydımız 15 dakikadan eski, Trendyol'un saati hâlâ tekrar sayıyor.
    await a.vt.execute(
      sql`update trendyol_stok_istekleri set zaman = now() - interval '16 minutes'`,
    );
    await a.vt.delete(trendyolStokFiyatlari);
    const once = stokIstekleri().length;
    await esitle(a.vt, true);
    // İstek gitti, Trendyol tekrar dedi: barkodun hatası yazılmaz, iş hatalı olmaz, ertelenir.
    expect(stokIstekleri().length).toBe(once + 1);
    const kuyruk = await a.vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur));
    expect(kuyruk.some((i) => i.durum === "hata")).toBe(false);
    expect(await sonGonderilen(a.vt, u.barkod)).toBeUndefined();
  });

  it("kalıcı ret sonsuza ertelenmez: Trendyol'un almadığı ya da eski gövdenin reddi barkodun hatasıdır", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5 });
    await esitle(a.vt, true);
    // Gövde 40 dakika önce alınmıştı; şimdi aynı gövde kalıcı olarak reddediliyor.
    await a.vt.execute(
      sql`update trendyol_stok_istekleri set zaman = now() - interval '40 minutes'`,
    );
    await a.vt.delete(trendyolStokFiyatlari);
    sahte.sifirla();
    sahte.ariza.stokReddi = true;
    await esitle(a.vt, true);
    expect((await sonGonderilen(a.vt, u.barkod))?.nedenler).toEqual([
      "Trendyol stok-fiyat: 400 (Stok isteği geçersiz.)",
    ]);
    // Hiç alınmamış gövdenin reddi de tekrar sayılmaz (yeni değer).
    await sat(a.vt, u.birim, 1);
    await esitle(a.vt);
    expect(await sonGonderilen(a.vt, u.barkod)).toMatchObject({
      miktar: 4,
      nedenler: ["Trendyol stok-fiyat: 400 (Stok isteği geçersiz.)"],
    });
    expect(await izler(a.vt)).toEqual([]);
  });

  it("ağa hiç çıkmayan istek gönderilmiş sayılmaz (ertelenmez)", async () => {
    await satistakiUrun(a.vt, { stok: 5 });
    sahte.ariza.ulasilamaz = true;
    // İlk iş Trendyol'a ulaşamaz: kesinti başlar, gövde (ulaşmış olabilir) yazılır.
    await isEkle(a.vt, stokFiyatEsitlemeIlani.tanim, { tarama: true });
    await calistiriciKur({ vt: a.vt, isler: [trendyolStokFiyatEsitlemeIsi] }).birIsCalistir();
    expect(await a.vt.select().from(trendyolStokIstekleri)).toHaveLength(1);
    await a.vt.delete(trendyolStokIstekleri);
    await a.vt.delete(arkaPlanIsleri);
    // Kesinti sürerken başka iş: istek ağa çıkmaz, gövde kaydı kalmaz.
    const once = stokIstekleri().length;
    await isEkle(a.vt, stokFiyatEsitlemeIlani.tanim, { tarama: true });
    await calistiriciKur({ vt: a.vt, isler: [trendyolStokFiyatEsitlemeIsi] }).birIsCalistir();
    expect(stokIstekleri().length).toBe(once);
    expect(await a.vt.select().from(trendyolStokIstekleri)).toEqual([]);
  });

  it("Trendyol'un reddettiği kalem barkodun hatası olur; yeni değer yeniden gider", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5 });
    sahte.stokReddedilecek.set(u.barkod, "Ürün kilitli");
    await esitle(a.vt, true);
    expect((await sonGonderilen(a.vt, u.barkod))?.toplu_istek).not.toBeNull();
    // Sonuç ilk soruluşta sürüyor, sonra gelir.
    await esitle(a.vt);
    await esitle(a.vt);
    const son = await sonGonderilen(a.vt, u.barkod);
    expect(son?.nedenler).toEqual(["Ürün kilitli"]);
    expect(son?.toplu_istek).toBeNull();
    sahte.stokReddedilecek.clear();
    await sat(a.vt, u.birim, 1);
    await esitle(a.vt);
    await esitle(a.vt);
    await esitle(a.vt);
    expect((await sonGonderilen(a.vt, u.barkod))?.nedenler).toEqual([]);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
  });

  it("1001 birim 1000 ve 1 kalemlik iki isteğe bölünür; 20.000'den büyük stok 20.000 gider", async () => {
    const u = await satistakiUrun(a.vt, { stok: 25_000 });
    // Aynı ürünün 1000 ek barkodu (Trendyol'un aldığı birleşimler gibi): değeri olmayan birim 0 gider.
    const ekler = Array.from({ length: 1000 }, () => ({
      birim: randomUUID(),
      barkod: yeniBarkod(),
      alindi: true,
    }));
    await a.vt
      .update(trendyolUrunleri)
      .set({
        kalemler: JSON.stringify([{ birim: u.birim, barkod: u.barkod, alindi: true }, ...ekler]),
      })
      .where(eq(trendyolUrunleri.urun_kimligi, u.urun));
    await esitle(a.vt, true);
    expect(stokIstekleri().map((i) => (i.govde as { items: unknown[] }).items.length)).toEqual([
      1000, 1,
    ]);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(20_000);
  });
});

describe("mağaza durmasın", () => {
  it("kanca öteki işlemi beklemez: açık duran panel işlemi varken sipariş biter, kilitlenme yok (sıra kurularak)", async () => {
    const u = await satistakiUrun(a.vt, { stok: 10 });
    const v = await satistakiUrun(a.vt, { stok: 10 });
    await esitle(a.vt, true);
    await a.vt.delete(arkaPlanIsleri);
    // Panel işlemi A: u'nun fiyatını yazar (kanca iz ve iş yazar), sonra v'nin stoğunu düzeltecek; açık durur.
    let devam: () => void = () => undefined;
    const bekle = new Promise<void>((c) => {
      devam = c;
    });
    let yazildi: () => void = () => undefined;
    const yazdi = new Promise<void>((c) => {
      yazildi = c;
    });
    const panel = a.vt.transaction(async (islem) => {
      await siteninFiyatServisi(site()).fiyatYaz(islem, kim(), u.birim, { satisFiyati: 12_000 });
      yazildi();
      await bekle;
      await stok().stokDuzelt(islem, kim(), v.birim, {
        gorulenMiktar: 9,
        yeniMiktar: 5,
        sebep: "sayim",
      });
    });
    await Promise.race([yazdi, panel]);
    // Sipariş işlemi B: v'nin stok satırını kilitler, kancası iz ve iş yazar; A'yı beklemeden biter.
    const siparis = a.vt.transaction(async (islem) => {
      await stok().stokDus(islem, kim(), [{ birim: v.birim, adet: 1 }], { sebep: "siparis" });
      devam();
      // A şimdi v'nin satırını bekliyor; B'nin kancası A'yı beklerse ikisi kilitlenir.
      await new Promise((c) => setTimeout(c, 300));
    });
    await expect(siparis).resolves.toBeUndefined();
    await expect(panel).resolves.toBeUndefined();
    expect((await izler(a.vt)).map((i) => i.tur).toSorted()).toEqual(["fiyat", "stok", "stok"]);
  });

  it("iş izleri okuduktan sonra kaydedilen siparişin izi kalırsa iş yenisini koyar (sıra kurularak)", async () => {
    const u = await satistakiUrun(a.vt, { stok: 10 });
    await esitle(a.vt, true);
    await a.vt.delete(arkaPlanIsleri);
    const kuyruk = () =>
      a.vt.select().from(arkaPlanIsleri).where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur));
    // Yakında başlayacak bir iş var: sipariş kendi işini koymaz, o iş izi okuyacak.
    await isEkle(a.vt, stokFiyatEsitlemeIlani.tanim, {}, { gecikmeSaniye: 8 });
    await sat(a.vt, u.birim, 1);
    // İkinci sipariş kancasını çalıştırır (iş yine konmaz) ama henüz kaydedilmez.
    let kaydet: () => void = () => undefined;
    const kayit = new Promise<void>((c) => {
      kaydet = c;
    });
    let kancaCalisti: () => void = () => undefined;
    const calisti = new Promise<void>((c) => {
      kancaCalisti = c;
    });
    const siparis = a.vt.transaction(async (islem) => {
      await stok().stokDus(islem, kim(), [{ birim: u.birim, adet: 1 }], { sebep: "siparis" });
      kancaCalisti();
      await kayit;
    });
    await Promise.race([calisti, siparis]);
    expect(await kuyruk()).toHaveLength(1);
    // İş başlar, izleri okur (ikinci siparişin izi görünmez) ve Trendyol'u bekler; o sırada sipariş kaydedilir.
    await a.vt.execute(sql`update arka_plan_isleri set calisma_zamani = now()`);
    sahte.ariza.gecikmeMs = 1500;
    const once = stokIstekleri().length;
    const suren = isleriCalistir(a.vt);
    while (stokIstekleri().length === once) await new Promise((c) => setTimeout(c, 20));
    sahte.ariza.gecikmeMs = 0;
    kaydet();
    await siparis;
    await suren;
    expect(trendyoldaki(u.barkod)?.quantity).toBe(9);
    // Kalan iz için yeni iş kondu (kancanın koymadığı).
    const yeni = (await kuyruk()).filter((i) => i.durum === "bekliyor");
    expect(yeni).toHaveLength(1);
    expect((await izler(a.vt)).map((i) => i.birim_kimligi)).toEqual([u.birim]);
  });

  it("Trendyol yavaşken ve kapalıyken sipariş beklemez; iz kalır", async () => {
    const u = await satistakiUrun(a.vt, { stok: 50 });
    await esitle(a.vt, true);
    await sat(a.vt, u.birim, 1);
    // Eşitleme Trendyol'u bekliyor (kilidi tutuyor).
    sahte.ariza.gecikmeMs = 8000;
    const suren = esitle(a.vt);
    while (stokIstekleri().length < 2) await new Promise((c) => setTimeout(c, 20));
    const bas = performance.now();
    for (let i = 0; i < 5; i += 1) await sat(a.vt, u.birim, 1);
    expect(performance.now() - bas).toBeLessThan(2000);
    await suren;
    sahte.ariza.gecikmeMs = 0;
    sahte.ariza.ulasilamaz = true;
    trendyolSureciniSifirla();
    const bas2 = performance.now();
    await sat(a.vt, u.birim, 1);
    expect(performance.now() - bas2).toBeLessThan(2000);
    await esitle(a.vt);
    expect((await izler(a.vt)).map((i) => i.birim_kimligi)).toEqual([u.birim]);
  });

  it("aynı işin yeniden denemesi kendi gönderdiği gövdeyle bitmez, hata verir (deneme hakkı sayılır)", async () => {
    await satistakiUrun(a.vt, { stok: 5 });
    sahte.ariza.ulasilamaz = true;
    await isEkle(a.vt, stokFiyatEsitlemeIlani.tanim, { tarama: true });
    const calistirici = calistiriciKur({ vt: a.vt, isler: [trendyolStokFiyatEsitlemeIsi] });
    await calistirici.birIsCalistir();
    const once = stokIstekleri().length;
    // Kuyruğun beklemesi geçti, Trendyol'un tekrar süresi geçmedi; kesinti beklemesi de sıfır.
    trendyolSureciniSifirla();
    await a.vt.execute(
      sql`update arka_plan_isleri set calisma_zamani = now() where durum = 'bekliyor'`,
    );
    await calistirici.birIsCalistir();
    expect(stokIstekleri().length).toBe(once);
    const [is] = await a.vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur));
    expect(is).toMatchObject({ durum: "bekliyor", deneme_sayisi: 2 });
  });

  it("hakkı biten iş hatalı işlere düşer ve mağaza sahibine bildirilir", async () => {
    const { hesapKimligi: sahip } = await tamYetkiliYoneticiAc(
      a.vt,
      { eposta: `sahip-${randomBytes(3).toString("hex")}@ornek.test`, sifre: "uzun-bir-sifre-123" },
      kim(),
    );
    await satistakiUrun(a.vt, { stok: 5 });
    sahte.ariza.ulasilamaz = true;
    await isEkle(a.vt, stokFiyatEsitlemeIlani.tanim, { tarama: true });
    const calistirici = calistiriciKur({
      vt: a.vt,
      isler: [trendyolStokFiyatEsitlemeIsi],
      hataBildir: hataliIsBildirimiYaz,
    });
    // Kuyruğun beklemesi (60 saniyeden bir saate) geçmiş sayılır: her deneme Trendyol'a gerçekten gider.
    for (let i = 0; i < 12; i += 1) {
      trendyolSureciniSifirla();
      await a.vt.execute(
        sql`update trendyol_stok_istekleri set zaman = now() - interval '16 minutes'`,
      );
      await calistirici.birIsCalistir();
      await a.vt.execute(
        sql`update arka_plan_isleri set calisma_zamani = now() where durum = 'bekliyor'`,
      );
    }
    expect(stokIstekleri().length).toBe(9);
    const [is] = await a.vt
      .select()
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.tur, stokFiyatEsitlemeIlani.tur));
    expect(is?.durum).toBe("hata");
    expect(is?.deneme_sayisi).toBe(9);
    const bildirimler = await a.vt
      .select()
      .from(panelBildirimleri)
      .where(eq(panelBildirimleri.yonetici_kimligi, sahip));
    expect(bildirimler.map((x) => x.bildirim)).toContain("hatali-is");
  });
});

describe("panelin verisi", () => {
  it("Durum sekmesi bekleyen değişiklikleri, son gönderimi, taramayı ve Trendyol'un hatalı işlerini sayar; listede Trendyol stoğu ve kalem hatası", async () => {
    const u = await satistakiUrun(a.vt, { stok: 1205 });
    await esitle(a.vt, true);
    await sat(a.vt, u.birim, 5);
    await siteninFiyatServisi(site()).fiyatYaz(a.vt, kim(), u.birim, { satisFiyati: 12_000 });
    await a.vt.insert(arkaPlanIsleri).values({
      tur: stokFiyatEsitlemeIlani.tur,
      girdi: {},
      durum: "hata",
      en_cok_deneme: 9,
      calisma_zamani: new Date(),
    });
    let v = await trendyolDurumVerisi(a.vt);
    expect(v.esitleme.stok.bekleyen).toBe(1);
    expect(v.esitleme.fiyat.bekleyen).toBe(1);
    expect(v.esitleme.stok.son).not.toBeNull();
    expect(v.esitleme.tarama?.uyusmazlik).toBe("0");
    expect(v.esitleme.hataliIs).toBe(1);
    expect(v.esitleme.bekleyenToplamYazi).toBe("2");
    let satir = (await trendyolUrunListesiVerisi.satirlar(a.vt, site(), [u.urun])).get(u.urun);
    expect(satir).toEqual({ durum: "satista", stok: "1.205" });
    sahte.stokReddedilecek.set(u.barkod, "Ürün kilitli");
    await esitle(a.vt);
    await esitle(a.vt);
    await esitle(a.vt);
    v = await trendyolDurumVerisi(a.vt);
    expect(v.esitleme.stok.bekleyen).toBe(0);
    satir = (await trendyolUrunListesiVerisi.satirlar(a.vt, site(), [u.urun])).get(u.urun);
    expect(satir).toEqual({ durum: "satista", stok: "1.200", neden: "Ürün kilitli" });
  });
});

describe("kapalı eklenti ve iki site", () => {
  it("kapalı eklentide istek gitmez; iz kalır, açılınca gider", async () => {
    const u = await satistakiUrun(a.vt, { stok: 5 });
    siteyiCalistir(siteKur(false));
    await sat(a.vt, u.birim, 1);
    await esitle(a.vt, true);
    expect(sahte.istekler).toEqual([]);
    expect((await izler(a.vt)).length).toBe(1);
    siteyiCalistir(siteKur(true));
    await esitle(a.vt);
    expect(trendyoldaki(u.barkod)?.quantity).toBe(4);
  });

  it("iki site ayrı: B'nin stok değişikliği A'nın izini ve isteğini doğurmaz", async () => {
    const ua = await satistakiUrun(a.vt, { stok: 5 });
    await esitle(a.vt, true);
    const ub = await satistakiUrun(b.vt, { stok: 7 });
    await sat(b.vt, ub.birim, 1);
    expect(await izler(a.vt)).toEqual([]);
    expect((await izler(b.vt)).map((i) => i.birim_kimligi)).toEqual([ub.birim]);
    const once = stokIstekleri().length;
    await esitle(a.vt);
    expect(stokIstekleri().length).toBe(once);
    expect(trendyoldaki(ua.barkod)?.quantity).toBe(5);
    expect(await sonGonderilen(a.vt, ub.barkod)).toBeUndefined();
  });

  it("veritabanının tür denetimi kayıtla aynı", async () => {
    const u = await satistakiUrun(a.vt);
    for (const tur of trendyolStokFiyatTurleri) {
      await a.vt.insert(trendyolStokFiyatDegisiklikleri).values({ birim_kimligi: u.birim, tur });
    }
    await expect(
      a.vt.insert(trendyolStokFiyatDegisiklikleri).values({ birim_kimligi: u.birim, tur: "baska" }),
    ).rejects.toThrow();
  });
});
