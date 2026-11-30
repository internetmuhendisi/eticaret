// Yasal metinler uçları gerçek istek ve veritabanıyla (kart 0368, karar 0217): mağaza sahibi yeni sürümü yayınlar,
// vitrinin metni değişir; eski ekranın yayını 409 alır; hatalı metin alanın koduyla 400 alır; şablona döner; eski sürümü
// okur. Görevli, rolsüz yönetici, müşteri ve girişsiz ziyaretçi ne yayınlar ne okur; hiçbir şey yazılmaz. Her rolün her
// uçtaki erişimini ayrıca rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { yasalMetinSurumleri } from "../../moduller/yasal-metinler/model.ts";
import { gecerliYasalSurum, yasalMetniOku } from "../../moduller/yasal-metinler/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import {
  yasalMetinSablonaDonusUcu,
  yasalMetinYayinUcu,
  yasalSurumOkumaUcu,
} from "../yonetici/yasal-metinler.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const kod = "iade-kosullari";

let vt: Veritabani;
let sil: () => Promise<void>;
let sayac = 0;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("yasal-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  vi.stubEnv("SITE_ADRESI", "");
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

const cerez = async (kisi: "magaza-sahibi" | "gorevli" | "rolsuz" | "musteri") => {
  sayac += 1;
  const tur = kisi === "musteri" ? "musteri" : "yonetici";
  const { hesapKimligi } = await hesapAc(vt, tur, {
    eposta: `yasal${sayac}-${randomBytes(3).toString("hex")}@ornek.test`,
    sifre: "uzun-bir-deneme-sifresi",
  });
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
  return oturumCerezi(vt, tur, hesapKimligi);
};

const istek = (yol: string, oturum: string | undefined, govde?: unknown) =>
  new Request(`http://magaza.ornek.test/kapi/yonetici/${yol}`, {
    method: govde === undefined ? "GET" : "POST",
    headers: {
      "x-forwarded-for": `2001:db8:${randomBytes(2).toString("hex")}::1`,
      ...(oturum === undefined ? {} : { cookie: oturum }),
    },
    ...(govde === undefined ? {} : { body: JSON.stringify(govde) }),
  });

const cevap = async (yanit: Response) => ({
  durum: yanit.status,
  govde: (await yanit.json()) as {
    basarili: boolean;
    veri?: unknown;
    hata?: { kod: string; ayrinti?: unknown };
  },
});

const surumSayisi = async () =>
  (await vt.select().from(yasalMetinSurumleri).where(eq(yasalMetinSurumleri.metin, kod))).length;

describe("mağaza sahibi", () => {
  it("yeni sürümü yayınlar, vitrinin metni değişir; eski ekran 409 alır, hiçbir şey yazılmaz", async () => {
    const oturum = await cerez("magaza-sahibi");
    const ilk = await gecerliYasalSurum(vt, site, kod);
    const yayin = await cevap(
      await yasalMetinYayinUcu(
        istek("yasal-metin-yayinla", oturum, {
          kod,
          gorulen: ilk?.kimlik.toUpperCase(),
          sablon: "<h3>İade</h3><p>Yeni iade metni, {eposta}.</p>",
          not: "Deneme",
        }),
      ),
    );
    expect(yayin).toMatchObject({ durum: 200, govde: { basarili: true, veri: { sira: 2 } } });
    expect((await yasalMetniOku(vt, site, kod))?.html).toContain("Yeni iade metni");
    const eski = await cevap(
      await yasalMetinYayinUcu(
        istek("yasal-metin-yayinla", oturum, {
          kod,
          gorulen: ilk?.kimlik,
          sablon: "<p>Eski ekran</p>",
        }),
      ),
    );
    expect(eski).toMatchObject({ durum: 409, govde: { hata: { kod: "cakisma" } } });
    expect(await surumSayisi()).toBe(2);
  });

  it("hatalı metin alanın koduyla 400 alır; bilinmeyen metin kodu 400", async () => {
    const oturum = await cerez("magaza-sahibi");
    const son = await gecerliYasalSurum(vt, site, kod);
    const hatali = await cevap(
      await yasalMetinYayinUcu(
        istek("yasal-metin-yayinla", oturum, {
          kod,
          gorulen: son?.kimlik,
          sablon: "<p>{olmayan}</p>",
        }),
      ),
    );
    expect(hatali).toMatchObject({
      durum: 400,
      govde: {
        hata: {
          kod: "dogrulama",
          ayrinti: [{ alan: "sablon", kod: "bilgi-bilinmiyor", bilgi: "olmayan" }],
        },
      },
    });
    const bilinmeyen = await cevap(
      await yasalMetinYayinUcu(
        istek("yasal-metin-yayinla", oturum, {
          kod: "baska",
          gorulen: son?.kimlik,
          sablon: "<p>x</p>",
        }),
      ),
    );
    expect(bilinmeyen.durum).toBe(400);
    expect(await surumSayisi()).toBe(2);
  });

  it("şablona döner ve eski sürümü okur; başka metnin sürümü 404", async () => {
    const oturum = await cerez("magaza-sahibi");
    const son = await gecerliYasalSurum(vt, site, kod);
    const donus = await cevap(
      await yasalMetinSablonaDonusUcu(
        istek("yasal-metin-sablona-don", oturum, { kod, gorulen: son?.kimlik }),
      ),
    );
    expect(donus).toMatchObject({ durum: 200, govde: { veri: { sira: 3 } } });
    const oku = await cevap(
      await yasalSurumOkumaUcu(
        istek(`yasal-metin-surumu?kod=${kod}&kimlik=${son?.kimlik}`, oturum),
      ),
    );
    expect(oku).toMatchObject({ durum: 200, govde: { veri: { sira: 2 } } });
    expect(JSON.stringify(oku.govde)).toContain("Yeni iade metni");
    const baska = await cevap(
      await yasalSurumOkumaUcu(
        istek(`yasal-metin-surumu?kod=kvkk-aydinlatma&kimlik=${son?.kimlik}`, oturum),
      ),
    );
    expect(baska).toMatchObject({ durum: 404, govde: { hata: { kod: "bulunamadi" } } });
  });
});

describe("izni olmayanlar", () => {
  it.each(["gorevli", "rolsuz", "musteri", "girissiz"] as const)(
    "%s yayınlayamaz, şablona dönemez, okuyamaz; hiçbir şey yazılmaz",
    async (kisi) => {
      const oturum = kisi === "girissiz" ? undefined : await cerez(kisi);
      const son = await gecerliYasalSurum(vt, site, kod);
      const once = await surumSayisi();
      const beklenen = kisi === "girissiz" || kisi === "musteri" ? 401 : 403;
      for (const yanit of [
        await yasalMetinYayinUcu(
          istek("yasal-metin-yayinla", oturum, {
            kod,
            gorulen: son?.kimlik,
            sablon: "<p>İzinsiz</p>",
          }),
        ),
        await yasalMetinSablonaDonusUcu(
          istek("yasal-metin-sablona-don", oturum, { kod, gorulen: son?.kimlik }),
        ),
        await yasalSurumOkumaUcu(
          istek(`yasal-metin-surumu?kod=${kod}&kimlik=${son?.kimlik}`, oturum),
        ),
      ]) {
        expect(yanit.status).toBe(beklenen);
      }
      expect(await surumSayisi()).toBe(once);
    },
  );
});
