// Mağaza sahibine olay haberi (kart 0442, karar 0253, 0258) gerçek sahip veritabanı ve sahte sitelerle: site açıkken
// sitenin ucuna yazılır; sitenin göndericisi yoksa, site kapalıyken ve eski çekirdekte e-posta sahip panelinden gider;
// kapalı sitenin haberi site açılınca aynı kimlikle, e-postasız panele yazılır; alıcılar site açıkken saklanır, kalkan
// sitenin alıcıları silinir; kişisel veri, doldurulmamış şablon yeri, demo site, olayın sitesi olmayan yer, eski sürüm
// ve alıcısız kapalı site reddedilir, hiçbir şey yazılmaz ya da gönderilmez.
import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { EpostaGondericisi } from "../../../cekirdek/moduller/eposta/gonderici";
import { baglan, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { sahipEpostalari } from "../../eposta-teslimi/model";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import type { SiteCevabi } from "../../yoklama/sor";
import {
  alicilariYenile,
  bekleyenHaberleriYaz,
  type HaberBaglami,
  type HaberSitesi,
  haberAlicilariniOku,
  haberAlicilariYolu,
  haberGonder,
  haberYolu,
} from "../haber";
import { haberAlicilari, olayHaberleri } from "../model";
import { olayAc, olayAyrintisi, olayiKapat } from "../servis";

const ad = `sahip_haber_${randomBytes(4).toString("hex")}`;
const sifre = randomBytes(24).toString("base64url");
let vt: Veritabani;
const simdi = new Date("2026-12-07T10:00:00Z");

beforeAll(async () => {
  await denemeVeritabaniAc(ad, sifre);
  vt = baglan(adres(ad, sifre, ad));
  await sahipVeritabaniniGuncelle(vt);
});
afterAll(async () => {
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

// Sahte site: sitenin ucunun davranışı (aynı kimlik ikinci kez yazılmaz).
type SahteSite = {
  durum: "acik" | "kapali" | "eski";
  gidebilir: boolean;
  alicilar: string[];
  panel: Map<string, { eposta: boolean }>;
  istekler: { yol: string; govde: unknown }[];
};
const sahteSite = (g: Partial<SahteSite> = {}): SahteSite => ({
  durum: "acik",
  gidebilir: true,
  alicilar: ["sahip@ornek.test", "ortak@ornek.test"],
  panel: new Map(),
  istekler: [],
  ...g,
});
const zarf = (veri: unknown): SiteCevabi => ({
  durum: 200,
  govde: JSON.stringify({ basarili: true, veri }),
});

const kur = (siteler: Record<string, { site: HaberSitesi; sahte: SahteSite }>) => {
  const gidenler: Parameters<EpostaGondericisi>[0][] = [];
  const baglam: HaberBaglami = {
    siteler: async () => Object.values(siteler).map((s) => s.site),
    iste: async (site, yol, govde) => {
      const sahte = siteler[site.yer]?.sahte;
      if (sahte === undefined) return { hata: "yok" };
      sahte.istekler.push({ yol, govde });
      if (sahte.durum === "kapali") return { hata: "connect ECONNREFUSED" };
      if (sahte.durum === "eski") return { durum: 404, govde: "{}" };
      if (yol === haberAlicilariYolu) return zarf({ alicilar: sahte.alicilar });
      const g = govde as { kimlik: string; eposta: boolean };
      const once = sahte.panel.has(g.kimlik);
      if (!once) sahte.panel.set(g.kimlik, { eposta: g.eposta });
      return zarf({
        panel: once ? "zaten-yazildi" : "yazildi",
        eposta: !g.eposta ? "istenmedi" : sahte.gidebilir ? "kuyrukta" : "gidemez",
        alicilar: sahte.alicilar,
      });
    },
    gonder: async (ileti) => {
      gidenler.push(ileti);
      return { hizmetKimligi: randomUUID() };
    },
    gonderen: "bekci@posta.ornek.test",
  };
  return { baglam, gidenler };
};

const site = (
  yer: string,
  tur = "gercek",
  satista: boolean | null = tur === "gercek",
): HaberSitesi => ({
  yer,
  ad: "Deneme Atölye",
  tur,
  adres: "https://deneme.ornek.test",
  satista,
});
const yeniYer = () => `deneme/site-${randomBytes(3).toString("hex")}`;
const olayAcik = async (yer: string) => {
  const kimlik = await olayAc(
    vt,
    {
      baslik: "Ödeme açılmıyor",
      tur: "site-erisilemez",
      onem: "kritik",
      siteler: [yer],
      baslangic: null,
    },
    simdi,
  );
  return kimlik;
};
const surumu = async (olay: string) => (await olayAyrintisi(vt, olay))?.olay.surum ?? 0;
const haber = {
  tur: "acilis" as const,
  konu: "Deneme Atölye: sitenizde bir sorun var",
  metin: "Ödeme adımında bir sorun var.\n\nBir sonraki bilgi en geç 13.00'te gelecek.",
};
const kayitlar = (olay: string) =>
  vt.select().from(olayHaberleri).where(eq(olayHaberleri.olay, olay));

describe("mağaza sahibine olay haberi", () => {
  it("açık sitede sitenin ucuna yazılır, alıcılar saklanır, haber adımı işaretlenir", async () => {
    const yer = yeniYer();
    const sahte = sahteSite();
    const { baglam, gidenler } = kur({ [yer]: { site: site(yer), sahte } });
    const olay = await olayAcik(yer);
    const sonuc = await haberGonder(
      vt,
      baglam,
      { olay, surum: await surumu(olay), yer, ...haber },
      simdi,
    );
    expect(sonuc).toMatchObject({ panel: "yazildi", eposta: "site", alici: 2 });
    expect(gidenler).toHaveLength(0);
    expect(sahte.istekler[0]).toMatchObject({
      yol: haberYolu,
      govde: { kimlik: sonuc.kimlik, ...haber, eposta: true },
    });
    const [kayit] = await kayitlar(olay);
    expect(kayit).toMatchObject({
      kimlik: sonuc.kimlik,
      yer,
      kanal: "panel-ve-eposta",
      panel: "yazildi",
      eposta: "site",
      ...haber,
    });
    const ayrinti = await olayAyrintisi(vt, olay);
    expect(ayrinti?.olay.adimlar.haber).toBe(simdi.toISOString());
    const [saklanan] = await vt.select().from(haberAlicilari).where(eq(haberAlicilari.yer, yer));
    expect(saklanan?.alicilar).toEqual(sahte.alicilar);
  });

  it("sitenin göndericisi yoksa e-postayı sahip paneli gönderir ve kaydeder", async () => {
    const yer = yeniYer();
    const sahte = sahteSite({ gidebilir: false });
    const { baglam, gidenler } = kur({ [yer]: { site: site(yer), sahte } });
    const olay = await olayAcik(yer);
    const sonuc = await haberGonder(
      vt,
      baglam,
      { olay, surum: await surumu(olay), yer, ...haber },
      simdi,
    );
    expect(sonuc).toMatchObject({ panel: "yazildi", eposta: "sahip-paneli", alici: 2 });
    expect(gidenler.map((e) => e.kime)).toEqual(sahte.alicilar);
    expect(gidenler[0]).toMatchObject({
      kimden: { ad: "Deneme Atölye", adres: "bekci@posta.ornek.test" },
      konu: haber.konu,
    });
    expect(gidenler[0]?.html).toContain("<p>Ödeme adımında bir sorun var.</p>");
    const epostalar = await vt
      .select()
      .from(sahipEpostalari)
      .where(eq(sahipEpostalari.kaynak, sonuc.kimlik));
    expect(epostalar.map((e) => e.tur)).toEqual(["olay-haberi", "olay-haberi"]);
  });

  it("kapalı sitede e-posta son okunan alıcılara gider, site açılınca yalnız panele yazılır", async () => {
    const yer = yeniYer();
    const sahte = sahteSite();
    const siteler = { [yer]: { site: site(yer), sahte } };
    const { baglam, gidenler } = kur(siteler);
    // Site açıkken alıcılar okunur.
    await alicilariYenile(vt, baglam, new Set([yer]), simdi);
    sahte.durum = "kapali";
    const olay = await olayAcik(yer);
    const sonuc = await haberGonder(
      vt,
      baglam,
      { olay, surum: await surumu(olay), yer, ...haber },
      simdi,
    );
    expect(sonuc).toMatchObject({ panel: "bekliyor", eposta: "sahip-paneli", alici: 2 });
    expect(gidenler.map((e) => e.kime)).toEqual(sahte.alicilar);
    expect((await kayitlar(olay))[0]).toMatchObject({ kanal: "eposta", panel: "bekliyor" });

    // Kapalıyken bekleyen kalır.
    expect(await bekleyenHaberleriYaz(vt, baglam)).toMatchObject({ yazilan: 0 });
    sahte.durum = "acik";
    expect(await bekleyenHaberleriYaz(vt, baglam)).toMatchObject({ yazilan: 1 });
    expect(sahte.panel.get(sonuc.kimlik)).toEqual({ eposta: false });
    expect((await kayitlar(olay))[0]).toMatchObject({ panel: "yazildi" });
    // İkinci kez yazılmaz, e-posta ikinci kez gitmez.
    expect(await bekleyenHaberleriYaz(vt, baglam)).toMatchObject({ yazilan: 0 });
    expect(gidenler).toHaveLength(2);
  });

  it("eski çekirdekte (uç yok) yalnız e-posta, panel yazılamaz", async () => {
    const yer = yeniYer();
    const sahte = sahteSite();
    const { baglam, gidenler } = kur({ [yer]: { site: site(yer), sahte } });
    await alicilariYenile(vt, baglam, new Set([yer]), simdi);
    sahte.durum = "eski";
    const olay = await olayAcik(yer);
    const sonuc = await haberGonder(
      vt,
      baglam,
      { olay, surum: await surumu(olay), yer, ...haber },
      simdi,
    );
    expect(sonuc).toMatchObject({ panel: "yok", eposta: "sahip-paneli" });
    expect(gidenler).toHaveLength(2);
  });

  it("alıcısı hiç okunmamış kapalı sitede haber gitmez, hiçbir şey yazılmaz", async () => {
    const yer = yeniYer();
    const sahte = sahteSite({ durum: "kapali" });
    const { baglam, gidenler } = kur({ [yer]: { site: site(yer), sahte } });
    const olay = await olayAcik(yer);
    await expect(
      haberGonder(vt, baglam, { olay, surum: await surumu(olay), yer, ...haber }, simdi),
    ).rejects.toMatchObject({ kod: "is-kurali", ayrinti: [{ kod: "alici-bilinmiyor" }] });
    expect(gidenler).toHaveLength(0);
    expect(await kayitlar(olay)).toHaveLength(0);
    expect(await haberAlicilariniOku(vt, baglam, yer, simdi)).toMatchObject({
      sayi: 0,
      kaynak: "yok",
    });
  });

  it("kişisel veri, şablon yeri, demo site, olayın sitesi olmayan yer ve eski sürüm reddedilir", async () => {
    const yer = yeniYer();
    const demoYer = yeniYer();
    const sahte = sahteSite();
    const { baglam, gidenler } = kur({
      [yer]: { site: site(yer), sahte },
      [demoYer]: { site: site(demoYer, "demo"), sahte: sahteSite() },
    });
    const olay = await olayAcik(yer);
    const surum = await surumu(olay);
    const red = async (girdi: Partial<typeof haber> & { yer?: string; surum?: number }) =>
      haberGonder(vt, baglam, { olay, surum, yer, ...haber, ...girdi }, simdi).then(
        () => null,
        (h: { kod: string; ayrinti: unknown }) => ({ kod: h.kod, ayrinti: h.ayrinti }),
      );
    expect(await red({ metin: "Bize 0555 123 45 67'den ulaşın." })).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "metin", kod: "kisisel-veri" }],
    });
    expect(await red({ konu: "Sorun: musteri@ornek.test" })).toMatchObject({
      ayrinti: [{ alan: "konu", kod: "kisisel-veri" }],
    });
    expect(await red({ metin: "Bir sonraki bilgi en geç [saat]'te gelecek." })).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "metin", kod: "yer-tutucu" }],
    });
    expect(await red({ surum: surum + 1 })).toMatchObject({ kod: "cakisma" });
    expect(await red({ yer: yeniYer() })).toMatchObject({
      kod: "dogrulama",
      ayrinti: [{ alan: "yer", kod: "olayin-sitesi-degil" }],
    });
    const demoOlay = await olayAcik(demoYer);
    await expect(
      haberGonder(
        vt,
        baglam,
        { olay: demoOlay, surum: await surumu(demoOlay), yer: demoYer, ...haber },
        simdi,
      ),
    ).rejects.toMatchObject({ kod: "is-kurali", ayrinti: [{ kod: "demo-site" }] });
    expect(sahte.istekler).toHaveLength(0);
    expect(gidenler).toHaveLength(0);
    expect(await kayitlar(olay)).toHaveLength(0);
  });

  it("satışta olmayan ve satış durumu bilinmeyen gerçek mağazaya haber gitmez; sitenin satış reddi korunur", async () => {
    const kapaliYer = yeniYer();
    const bilinmeyenYer = yeniYer();
    const yer = yeniYer();
    const sahte = sahteSite();
    const { baglam, gidenler } = kur({
      [kapaliYer]: { site: site(kapaliYer, "gercek", false), sahte: sahteSite() },
      [bilinmeyenYer]: { site: site(bilinmeyenYer, "gercek", null), sahte: sahteSite() },
      [yer]: { site: site(yer), sahte },
    });
    for (const y of [kapaliYer, bilinmeyenYer]) {
      const olay = await olayAcik(y);
      await expect(
        haberGonder(vt, baglam, { olay, surum: await surumu(olay), yer: y, ...haber }, simdi),
      ).rejects.toMatchObject({ kod: "is-kurali", ayrinti: [{ kod: "satista-degil" }] });
      expect(await kayitlar(olay)).toHaveLength(0);
    }
    // Sahip panelinin bildiği durum eskiyse site reddeder: ret kendi koduyla döner, e-posta gitmez.
    const iste = baglam.iste;
    baglam.iste = async (s, yol, govde) =>
      yol === haberYolu
        ? {
            durum: 422,
            govde: JSON.stringify({
              basarili: false,
              hata: { kod: "is-kurali", ayrinti: "satista-degil" },
            }),
          }
        : iste(s, yol, govde);
    const olay = await olayAcik(yer);
    await expect(
      haberGonder(vt, baglam, { olay, surum: await surumu(olay), yer, ...haber }, simdi),
    ).rejects.toMatchObject({ ayrinti: [{ kod: "satista-degil" }] });
    expect(gidenler).toHaveLength(0);
    expect(await kayitlar(olay)).toHaveLength(0);
  });

  it("kapanmış olaya kapanış haberi yazılır, olay değişmez", async () => {
    const yer = yeniYer();
    const sahte = sahteSite();
    const { baglam } = kur({ [yer]: { site: site(yer), sahte } });
    const olay = await olayAcik(yer);
    await olayiKapat(
      vt,
      olay,
      await surumu(olay),
      {
        neOldu: "Ödeme açılmadı.",
        neden: "Bulunamadı.",
        yapilanlar: "Geri dönüldü.",
        etkisi: "20 dakika.",
        acilanKartlar: "0442",
      },
      simdi,
      "panel",
    );
    const surum = await surumu(olay);
    await haberGonder(vt, baglam, { olay, surum, yer, ...haber, tur: "kapanis" }, simdi);
    expect((await kayitlar(olay)).map((k) => k.tur)).toEqual(["kapanis"]);
    expect(await surumu(olay)).toBe(surum);
  });

  it("sunucudan kalkan sitenin alıcıları ve bekleyen haberi temizlenir", async () => {
    const yer = yeniYer();
    const sahte = sahteSite();
    const siteler: Record<string, { site: HaberSitesi; sahte: SahteSite }> = {
      [yer]: { site: site(yer), sahte },
    };
    const { baglam } = kur(siteler);
    await alicilariYenile(vt, baglam, new Set([yer]), simdi);
    sahte.durum = "kapali";
    const olay = await olayAcik(yer);
    await haberGonder(vt, baglam, { olay, surum: await surumu(olay), yer, ...haber }, simdi);
    delete siteler[yer];
    // Başka bir site kalır ki liste boş olmasın.
    const oteki = yeniYer();
    siteler[oteki] = { site: site(oteki), sahte: sahteSite() };
    await bekleyenHaberleriYaz(vt, baglam);
    expect(await vt.select().from(haberAlicilari).where(eq(haberAlicilari.yer, yer))).toEqual([]);
    expect((await kayitlar(olay))[0]).toMatchObject({ panel: "yok" });
  });
});
