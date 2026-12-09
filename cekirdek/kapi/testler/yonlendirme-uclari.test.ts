// Yönlendirme uçları gerçek istek ve veritabanıyla (kart 0472, karar 0269): mağaza sahibi ve içerik editörü ekler,
// değiştirir ve kaldırır; hata alanın yolu ve koduyla döner (bugün açılan kaydın adresi kaydın adıyla, 409); görevli,
// rolsüz yönetici, müşteri ve girişsiz ziyaretçi reddedilir ve hiçbir şey yazılmaz. Panelin listesi elle eklenenleri
// ve ad değişince oluşanları tek listede, arama ve sekmeyle verir; kaynağı açılan kayda ait yönlendirme ve hedefi
// kaldırılmış yönlendirme işaretlidir.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { kategoriDegistir, kategoriEkle, kategoriSil } from "../../moduller/kategori/servis.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { urunServisi } from "../../moduller/urun/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { yonlendirmeListesiVerisi } from "../../yonetim-paneli/yonlendirmeler/veri.ts";
import { yonlendirmeUclari } from "../yonetici/yonlendirme.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const yapan = { tur: "sistem" as const, ad: "test" };

let vt: Veritabani;
let sil: () => Promise<void>;
let sayac = 0;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("yonlendirme-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  await baglantiyiKapat();
}, 60_000);
beforeEach(() => {
  ortak[siteAnahtari] = site;
});
afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

type Kisi = "magaza-sahibi" | "icerik-editoru" | "gorevli" | "rolsuz" | "musteri";
const hesap = async (kisi: Kisi) => {
  sayac += 1;
  const tur = kisi === "musteri" ? "musteri" : "yonetici";
  const eposta = `yonlendirme${sayac}-${randomBytes(3).toString("hex")}@ornek.test`;
  const { hesapKimligi } = await hesapAc(vt, tur, { eposta, sifre: "uzun-bir-deneme-sifresi" });
  if (kisi !== "musteri" && kisi !== "rolsuz") {
    const [rol] = await vt
      .select({ kimlik: roller.kimlik })
      .from(roller)
      .where(eq(roller.kod, kisi));
    if (rol === undefined) throw new Error(`${kisi} rolü yok.`);
    await vt
      .insert(yoneticiRolleri)
      .values({ yonetici_kimligi: hesapKimligi, rol_kimligi: rol.kimlik });
  }
  return oturumCerezi(vt, tur, hesapKimligi);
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
const govdesi = async (yanit: Response) => (await yanit.json()) as Record<string, unknown>;
const sayi = async () =>
  (await vt.execute<{ sayi: number }>(sql`select count(*)::int as sayi from yonlendirmeler`))
    .rows[0]?.sayi;

describe("yönlendirme uçları", () => {
  it("mağaza sahibi ve içerik editörü ekler, değiştirir, kaldırır; hata alanın koduyla", async () => {
    for (const kisi of ["magaza-sahibi", "icerik-editoru"] as const) {
      const oturum = await hesap(kisi);
      const kaynak = `/eski-${kisi}`;
      const eklenen = await yonlendirmeUclari.ekle(
        istek("yonlendirme-ekle", oturum, {
          yonlendirme: { kaynak, hedef: { tur: "yol", yol: "/arama?ara=x" } },
        }),
      );
      expect(eklenen.status, kisi).toBe(200);
      const { kimlik } = (await govdesi(eklenen))["veri"] as { kimlik: string };
      const degisen = await yonlendirmeUclari.degistir(
        istek("yonlendirme-degistir", oturum, {
          kimlik,
          yonlendirme: { kaynak, hedef: { tur: "yol", yol: "/sepet" } },
        }),
      );
      expect(degisen.status).toBe(200);
      const silinen = await yonlendirmeUclari.sil(istek("yonlendirme-sil", oturum, { kimlik }));
      expect(silinen.status).toBe(200);
    }
    expect(await sayi()).toBe(0);
    const urunSrv = urunServisi(() => "Europe/Istanbul");
    await urunSrv.urunEkle(vt, yapan, {
      ad: "Lamba",
      adresAdi: "lamba",
      vergiSinifi: null,
      durum: "yayinda",
    });
    const ret = await yonlendirmeUclari.ekle(
      istek("yonlendirme-ekle", await hesap("magaza-sahibi"), {
        yonlendirme: { kaynak: "/urun/lamba", hedef: { tur: "yol", yol: "/" } },
      }),
    );
    expect(ret.status).toBe(409);
    expect((await govdesi(ret))["hata"]).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "kaynak", kod: "kaynak-kayit", kayitTuru: "urun", ad: "Lamba" }],
    });
    const bozuk = await yonlendirmeUclari.ekle(
      istek("yonlendirme-ekle", await hesap("magaza-sahibi"), {
        yonlendirme: { kaynak: "/x", hedef: { tur: "yol" } },
      }),
    );
    expect(bozuk.status).toBe(400);
    expect(await sayi()).toBe(0);
  });

  it("görevli, rolsüz yönetici, müşteri ve girişsiz ziyaretçi reddedilir, hiçbir şey yazılmaz", async () => {
    const govde = { yonlendirme: { kaynak: "/yetkisiz", hedef: { tur: "yol", yol: "/" } } };
    for (const kisi of ["gorevli", "rolsuz", "musteri", undefined] as const) {
      const oturum = kisi === undefined ? undefined : await hesap(kisi);
      const yanit = await yonlendirmeUclari.ekle(istek("yonlendirme-ekle", oturum, govde));
      expect(yanit.status, String(kisi)).toBe(kisi === "gorevli" || kisi === "rolsuz" ? 403 : 401);
    }
    expect(await sayi()).toBe(0);
  });
});

describe("panelin listesi", () => {
  it("elle ve ad değişince oluşanlar, arama, sekme ve uyarılar", async () => {
    await vt.execute(sql`delete from yonlendirmeler`);
    const kategori = await kategoriEkle(vt, yapan, { ad: "Bahçe", adresAdi: "bahce" });
    await kategoriDegistir(vt, yapan, kategori, { adresAdi: "bahce-ve-balkon" });
    const oturum = await hesap("magaza-sahibi");
    const ekle = (kaynak: string, hedef: unknown) =>
      yonlendirmeUclari.ekle(istek("yonlendirme-ekle", oturum, { yonlendirme: { kaynak, hedef } }));
    await ekle("/eski/bahce", { tur: "kayit", kayitTuru: "kategori", kimlik: kategori });
    // Kaynağı sonradan açılan kayda ait yönlendirme.
    await ekle("/kategori/sonradan", { tur: "yol", yol: "/" });
    await kategoriEkle(vt, yapan, { ad: "Sonradan", adresAdi: "sonradan" });

    const durum = (ek: { ara?: string; nasil?: string } = {}) => ({
      suzgecler: ek.nasil === undefined ? {} : { nasil: [ek.nasil] },
      ara: ek.ara ?? "",
      siralama: "yeni",
      sayfa: 1,
    });
    const hepsi = await yonlendirmeListesiVerisi(durum());
    expect(hepsi.sekmeSayilari).toEqual({ "": 3, elle: 2, "ad-degisince": 1 });
    const otomatik = hepsi.satirlar.find((s) => s.nasil === "ad-degisince");
    expect(otomatik).toMatchObject({
      kaynak: "/kategori/bahce",
      hedefAdresi: "/kategori/bahce-ve-balkon",
      uyari: null,
    });
    expect(hepsi.satirlar.find((s) => s.kaynak === "/kategori/sonradan")?.uyari).toEqual({
      kod: "etkisiz",
      ad: "Sonradan",
    });
    expect((await yonlendirmeListesiVerisi(durum({ ara: "BAHCE" }))).toplam).toBe(2);
    expect((await yonlendirmeListesiVerisi(durum({ nasil: "elle" }))).toplam).toBe(2);
    // Hedef kayıt kaldırılınca elle yönlendirme işaretlenir, ad değişince oluşan kalkar.
    await kategoriSil(vt, yapan, kategori);
    const sonra = await yonlendirmeListesiVerisi(durum());
    expect(sonra.satirlar.find((s) => s.kaynak === "/eski/bahce")).toMatchObject({
      hedefAdresi: null,
      uyari: { kod: "hedef-yok" },
    });
    expect(sonra.sekmeSayilari["ad-degisince"]).toBe(0);
  });

  it("ad değişince oluşan eski adresin gölgelediği elle yönlendirme etkisiz görünür", async () => {
    await vt.execute(sql`delete from yonlendirmeler`);
    await yonlendirmeUclari.ekle(
      istek("yonlendirme-ekle", await hesap("magaza-sahibi"), {
        yonlendirme: { kaynak: "/kategori/golge", hedef: { tur: "yol", yol: "/" } },
      }),
    );
    const kategori = await kategoriEkle(vt, yapan, { ad: "Gölge", adresAdi: "golge" });
    await kategoriDegistir(vt, yapan, kategori, { adresAdi: "golge-yeni" });
    const veri = await yonlendirmeListesiVerisi({
      suzgecler: {},
      ara: "",
      siralama: "yeni",
      sayfa: 1,
    });
    expect(veri.satirlar.find((s) => s.nasil === "elle")?.uyari).toEqual({
      kod: "etkisiz",
      ad: "Gölge",
    });
  });
});
