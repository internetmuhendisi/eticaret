// Ürünlerin Trendyol uçları gerçek istek ve veritabanıyla (kart 0387): mağaza sahibi önizler (gönderilemeyenin nedeni
// yazısıyla), gönderir (satır ve eşitleme işi), satıştan kaldıramaz (hiç gönderilmemiş), ürüne özel kategori seçer
// ve kaldırır, ayarları kaydeder (okunamayan alanın koduyla 400); görevli, rolsüz yönetici, müşteri ve girişsiz
// ziyaretçi dört uçta reddedilir, hiçbir şey yazılmaz; eklenti kapalıyken uçlar bulunamadı verir. Trendyol'a istek
// gitmez. Her rolün erişimini ayrıca rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { arkaPlanIsleri } from "../../arka-plan-isleri/model.ts";
import { type Site, siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import {
  trendyolKategoriEslesmeleri,
  trendyolKategorileri,
  trendyolMarkaEslesmeleri,
  trendyolMarkalari,
  trendyolUrunKategorileri,
  trendyolUrunleri,
} from "../../eklentiler/trendyol-baglantisi/model.ts";
import { dosyalar } from "../../moduller/dosya/model.ts";
import { roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { birimFiyatlari } from "../../moduller/fiyat/model.ts";
import { kategoriler, urunKategorileri } from "../../moduller/kategori/model.ts";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis.ts";
import { markalar, urunMarkalari } from "../../moduller/marka/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { birimStoklari } from "../../moduller/stok/model.ts";
import { urunBirimleri, urunGalerisi, urunler } from "../../moduller/urun/model.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import {
  trendyolAyarlariUcu,
  trendyolGonderimOnizlemesiUcu,
  trendyolSatistanKaldirUcu,
  trendyolUrunGonderUcu,
  trendyolUrunKategorisiUcu,
} from "../yonetici/trendyol.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));

let vt: Veritabani;
let sil: () => Promise<void>;
let sayac = 0;
let hazir: string;
let eksik: string;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("trendyol-urun-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  vi.stubEnv("SITE_ADRESI", "https://magaza.ornek.test");
  await baglantiyiKapat();
  // Trendyol'un verisi: özelliksiz en alt kategori ve bir marka; mağazanın eşleştirmesi.
  await vt.insert(trendyolKategorileri).values({
    kimlik: 382,
    ad: "Atkı",
    ust_kimligi: null,
    yaprak: true,
    yol: "Aksesuar › Atkı",
    arama_anahtari: "aksesuar › atki",
    ozellik_alinma_zamani: new Date(),
  });
  await vt
    .insert(trendyolMarkalari)
    .values({ kimlik: 10, ad: "Deneme Ses", arama_anahtari: "deneme ses" });
  const [k] = await vt
    .insert(kategoriler)
    .values({ ad: "Aksesuar", adres_adi: `aks-${randomBytes(3).toString("hex")}` })
    .returning({ kimlik: kategoriler.kimlik });
  const [m] = await vt
    .insert(markalar)
    .values({ ad: "Deneme Ses", adres_adi: `ses-${randomBytes(3).toString("hex")}` })
    .returning({ kimlik: markalar.kimlik });
  await vt
    .insert(trendyolKategoriEslesmeleri)
    .values({ kategori_kimligi: k?.kimlik as string, trendyol_kategori: 382 });
  await vt
    .insert(trendyolMarkaEslesmeleri)
    .values({ marka_kimligi: m?.kimlik as string, trendyol_marka: 10 });
  const urunAc = async (barkod: string | null) => {
    const [u] = await vt
      .insert(urunler)
      .values({
        ad: "Deneme Atkı",
        adres_adi: `u-${randomBytes(4).toString("hex")}`,
        durum: "yayinda",
      })
      .returning({ kimlik: urunler.kimlik });
    const urun = u?.kimlik as string;
    await vt
      .insert(urunKategorileri)
      .values({ urun_kimligi: urun, kategori_kimligi: k?.kimlik as string });
    await vt
      .insert(urunMarkalari)
      .values({ urun_kimligi: urun, grup_kimligi: m?.kimlik as string });
    const [b] = await vt
      .insert(urunBirimleri)
      .values({ urun_kimligi: urun, barkod, agirlik_gram: 300 })
      .returning({ kimlik: urunBirimleri.kimlik });
    await vt.insert(birimFiyatlari).values({
      birim_kimligi: b?.kimlik as string,
      satis_fiyati: 10_000,
      para_birimi: site.ayarlar.paraBirimi,
    });
    await vt.insert(birimStoklari).values({ birim_kimligi: b?.kimlik as string, miktar: 3 });
    const [d] = await vt
      .insert(dosyalar)
      .values({ tur: "image/webp", boyut: 1, genislik: 900, yukseklik: 900, icerik_ozeti: "x" })
      .returning({ kimlik: dosyalar.kimlik });
    await vt.insert(urunGalerisi).values({
      urun_kimligi: urun,
      tur: "gorsel",
      dosya_kimligi: d?.kimlik as string,
      alternatif_metin: "görsel",
    });
    return urun;
  };
  hazir = await urunAc("8690000000017");
  eksik = await urunAc(null);
}, 60_000);

const acikSite: Site = {
  ...site,
  ayarlar: { ...site.ayarlar, eklentiler: ["trendyol-baglantisi"] },
};
const kapaliSite: Site = { ...site, ayarlar: { ...site.ayarlar, eklentiler: [] } };
beforeEach(async () => {
  ortak[siteAnahtari] = acikSite;
  await vt.execute(sql`truncate trendyol_urunleri, trendyol_urun_kategorileri, arka_plan_isleri`);
});
afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

const hesap = async (kisi: "magaza-sahibi" | "gorevli" | "rolsuz" | "musteri") => {
  sayac += 1;
  const tur = kisi === "musteri" ? "musteri" : "yonetici";
  const eposta = `trendyol-urun${sayac}-${randomBytes(3).toString("hex")}@ornek.test`;
  const { hesapKimligi } = await hesapAc(vt, tur, { eposta, sifre: "uzun-bir-deneme-sifresi" });
  if (kisi === "magaza-sahibi" || kisi === "gorevli") {
    const [rol] = await vt
      .select({ kimlik: roller.kimlik })
      .from(roller)
      .where(eq(roller.kod, kisi));
    if (rol === undefined) throw new Error(`${kisi} rolü yok.`);
    await vt
      .insert(yoneticiRolleri)
      .values({ yonetici_kimligi: hesapKimligi, rol_kimligi: rol.kimlik });
  }
  return { oturum: await oturumCerezi(vt, tur, hesapKimligi) };
};

const istek = (yol: string, oturum: string | undefined, govde: unknown) =>
  new Request(`http://magaza.ornek.test/kapi/yonetici/${yol}`, {
    method: "POST",
    headers: {
      "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}::1`,
      ...(oturum === undefined ? {} : { cookie: oturum }),
    },
    body: JSON.stringify(govde),
  });
const json = async (yanit: Response) => ({ durum: yanit.status, govde: await yanit.json() });

const istekler = (oturum: string | undefined) => [
  trendyolGonderimOnizlemesiUcu(
    istek("trendyol-gonderim-onizlemesi", oturum, { urunler: [hazir, eksik] }),
  ),
  trendyolUrunGonderUcu(istek("trendyol-urun-gonder", oturum, { urunler: [hazir] })),
  trendyolSatistanKaldirUcu(istek("trendyol-satistan-kaldir", oturum, { urunler: [hazir] })),
  trendyolUrunKategorisiUcu(
    istek("trendyol-urun-kategorisi", oturum, { urun: hazir, trendyolKategori: 382 }),
  ),
];
const yazilanlar = async () => ({
  urunler: await vt.select().from(trendyolUrunleri),
  kategoriler: await vt.select().from(trendyolUrunKategorileri),
  isler: await vt.select().from(arkaPlanIsleri),
});

describe("ürünlerin Trendyol uçları", () => {
  it.each([
    ["görevli", "gorevli", 403, "yetki"],
    ["rolsüz yönetici", "rolsuz", 403, "yetki"],
    ["müşteri", "musteri", 401, "oturum-yok"],
    ["girişsiz ziyaretçi", "girissiz", 401, "oturum-yok"],
  ] as const)("%s dört uçta reddedilir, hiçbir şey yazılmaz", async (_ad, kisi, kod, hata) => {
    const oturum = kisi === "girissiz" ? undefined : (await hesap(kisi)).oturum;
    for (const yanit of await Promise.all(istekler(oturum))) {
      expect(yanit.status).toBe(kod);
      expect(await yanit.json()).toMatchObject({ basarili: false, hata: { kod: hata } });
    }
    expect(await yazilanlar()).toEqual({ urunler: [], kategoriler: [], isler: [] });
  });

  it("eklenti kapalıyken mağaza sahibine de bulunamadı verir", async () => {
    const sahip = await hesap("magaza-sahibi");
    ortak[siteAnahtari] = kapaliSite;
    for (const yanit of await Promise.all(istekler(sahip.oturum))) expect(yanit.status).toBe(404);
    expect(await yazilanlar()).toEqual({ urunler: [], kategoriler: [], isler: [] });
  });

  it("mağaza sahibi önizler, gönderir, kategori seçer; gönderilmemişi kaldıramaz", async () => {
    const { oturum } = await hesap("magaza-sahibi");
    const onizleme = await json(
      await trendyolGonderimOnizlemesiUcu(
        istek("trendyol-gonderim-onizlemesi", oturum, { urunler: [hazir, eksik] }),
      ),
    );
    expect(onizleme.durum).toBe(200);
    expect(onizleme.govde.veri).toEqual({
      gonderilecek: [{ kimlik: hazir, ad: "Deneme Atkı", yeniden: false }],
      gonderilemez: [{ kimlik: eksik, ad: "Deneme Atkı", nedenler: ["1 seçeneğin barkodu yok"] }],
      bekleyen: [],
    });
    expect(
      (
        await json(
          await trendyolSatistanKaldirUcu(
            istek("trendyol-satistan-kaldir", oturum, { urunler: [hazir] }),
          ),
        )
      ).govde.veri,
    ).toEqual({ islenen: [], islenemeyen: [{ anahtar: hazir, kod: "gonderilmedi" }] });
    const gonder = await json(
      await trendyolUrunGonderUcu(
        istek("trendyol-urun-gonder", oturum, { urunler: [hazir, eksik] }),
      ),
    );
    expect(gonder.govde.veri).toEqual({
      islenen: [hazir],
      islenemeyen: [{ anahtar: eksik, kod: "gonderilemez" }],
    });
    expect((await yazilanlar()).urunler.map((u) => [u.urun_kimligi, u.durum, u.islem])).toEqual([
      [hazir, "gonderiliyor", "gonder"],
    ]);
    expect((await yazilanlar()).isler.map((i) => i.tur)).toEqual(["trendyol-urun-esitleme"]);
    const kategori = await json(
      await trendyolUrunKategorisiUcu(
        istek("trendyol-urun-kategorisi", oturum, { urun: hazir, trendyolKategori: 382 }),
      ),
    );
    expect(kategori.durum).toBe(200);
    expect((await yazilanlar()).kategoriler.map((k) => k.trendyol_kategori)).toEqual([382]);
    const olmayan = await json(
      await trendyolUrunKategorisiUcu(
        istek("trendyol-urun-kategorisi", oturum, { urun: hazir, trendyolKategori: 999 }),
      ),
    );
    expect(olmayan.durum).toBe(400);
  });

  it("ayarlar: okunan değerler yazılır, okunamayan alanın koduyla 400 ve hiçbir şey yazılmaz", async () => {
    const { oturum } = await hesap("magaza-sahibi");
    const tamam = await json(
      await trendyolAyarlariUcu(
        istek("trendyol-ayarlari", oturum, {
          varsayilanMarka: null,
          gizliStok: "2",
          fiyatFarki: "10",
          yeniUrunler: true,
        }),
      ),
    );
    expect(tamam.durum).toBe(200);
    expect(await siteninMagazaAyarlari(vt, acikSite)).toMatchObject({
      trendyolGizliStok: 2,
      trendyolFiyatFarki: 10,
      trendyolYeniUrunler: true,
    });
    const hatali = await json(
      await trendyolAyarlariUcu(
        istek("trendyol-ayarlari", oturum, {
          varsayilanMarka: null,
          gizliStok: "-1",
          fiyatFarki: "x",
        }),
      ),
    );
    expect(hatali.durum).toBe(400);
    expect(hatali.govde.hata.ayrinti).toEqual([
      { alan: "gizliStok", kod: "gizli-stok-gecersiz" },
      { alan: "fiyatFarki", kod: "fiyat-farki-gecersiz" },
    ]);
    expect(await siteninMagazaAyarlari(vt, acikSite)).toMatchObject({
      trendyolGizliStok: 2,
      trendyolFiyatFarki: 10,
    });
  });
});
