// Mağaza sahibine olay haberi gerçek veritabanıyla (kart 0442, karar 0253, 0258): panel satırı yalnız mağaza
// ayarlarını görene, e-posta tam yetkili yöneticilere ayara bakmadan; aynı haber ikinci kez yazılmaz (sırayla ve aynı
// anda); site kapalıyken e-postayı sahip paneli gönderdiyse yalnız panel satırı; gönderici yoksa "gidemez"; demo
// sitede red; alıcısız sitede "alici-yok"; zilde konu başlık, paragraflar madde.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { eq, like, sql } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { baglantiyiKapat, type Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { panelBildiriminiKur } from "../../../yonetim-paneli/bildirimler/veri.ts";
import { rolVer, tamYetkiliYoneticiAc, yoneticininYetkileri } from "../../ekip/servis.ts";
import { epostaKayitlari } from "../../eposta/model.ts";
import { hesapAc } from "../../oturum/servis.ts";
import { panelBildirimleri } from "../model.ts";
import {
  type OlayHaberiSonucu,
  olayHaberiAlicilari,
  olayHaberiAnahtari,
  olayHaberiYaz,
} from "../olay-haberi.ts";
import { panelBildirimiYaz, panelBildirimleriniOku } from "../panel.ts";

vi.setConfig({ testTimeout: 60_000 });

const klasor = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);
const site: Site = {
  ...klasor,
  ayarlar: { ...klasor.ayarlar, epostaGonderenAdresi: "bildirim@ornek.test" },
};
const sistem = () => ({ tur: "yonetici" as const, kimlik: randomUUID() });

const temizlenecekler: (() => Promise<void>)[] = [];
afterEach(async () => {
  vi.unstubAllEnvs();
  await baglantiyiKapat();
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const hazirla = async (g: { sahipler?: number } = {}) => {
  vi.stubEnv("SITE_ADRESI", "");
  vi.stubEnv("EPOSTA_SUNUCUSU", "smtp://localhost:51025");
  const deneme = await denemeSitesiAc("olay-haberi");
  temizlenecekler.push(deneme.sil);
  const vt = deneme.vt;
  const sahipler: { kimlik: string; eposta: string }[] = [];
  for (let i = 0; i < (g.sahipler ?? 2); i++) {
    const eposta = `sahip-${i}-${randomUUID().slice(0, 8)}@ornek.test`;
    const { hesapKimligi } = await tamYetkiliYoneticiAc(
      vt,
      { eposta, sifre: "uzun-bir-sifre-123" },
      sistem(),
    );
    sahipler.push({ kimlik: hesapKimligi, eposta });
  }
  const gorevliEpostasi = `gorevli-${randomUUID().slice(0, 8)}@ornek.test`;
  const { hesapKimligi: gorevli } = await hesapAc(vt, "yonetici", {
    eposta: gorevliEpostasi,
    sifre: "uzun-bir-sifre-123",
  });
  await rolVer(vt, { yoneticiKimligi: gorevli, rolKodu: "gorevli" }, sistem());
  return { vt, sahipler, gorevli, gorevliEpostasi };
};

const haber = (kimlik = randomUUID()) => ({
  kimlik,
  tur: "acilis" as const,
  konu: "Ödeme adımındaki sorun: düzeltiliyor",
  metin:
    "Müşterileriniz ödemeyi tamamlayamıyor.\n\nSitenizi bir önceki sürüme döndürüyoruz. Sizin yapmanız gereken bir şey yok.",
  eposta: true,
});

const panelSatirlari = (vt: Veritabani, kimlik: string) =>
  vt
    .select()
    .from(panelBildirimleri)
    .where(eq(panelBildirimleri.anahtar, olayHaberiAnahtari(kimlik)));
const epostalar = (vt: Veritabani, kimlik: string) =>
  vt
    .select({ alici: epostaKayitlari.alici, sablon: epostaKayitlari.sablon })
    .from(epostaKayitlari)
    .where(like(epostaKayitlari.olay_anahtari, `${olayHaberiAnahtari(kimlik)}:%`));

describe("mağaza sahibine olay haberi", () => {
  it("panelde yalnız mağaza sahiplerine, e-postayla tam yetkililere; alıcılar döner", async () => {
    const h = await hazirla();
    const g = haber();
    const sonuc = await olayHaberiYaz(h.vt, site, g);
    expect(sonuc.panel).toBe("yazildi");
    expect(sonuc.eposta).toBe("kuyrukta");
    expect([...sonuc.alicilar].sort()).toEqual(h.sahipler.map((s) => s.eposta).sort());
    const satirlar = await panelSatirlari(h.vt, g.kimlik);
    expect(satirlar.map((s) => s.yonetici_kimligi).sort()).toEqual(
      h.sahipler.map((s) => s.kimlik).sort(),
    );
    expect(satirlar[0]?.ozet).toEqual({ tur: g.tur, konu: g.konu, metin: g.metin });
    const giden = await epostalar(h.vt, g.kimlik);
    expect(giden.map((e) => e.alici).sort()).toEqual(h.sahipler.map((s) => s.eposta).sort());
    expect(new Set(giden.map((e) => e.sablon))).toEqual(new Set(["yonetici-olay-haberi"]));
    expect(giden.some((e) => e.alici === h.gorevliEpostasi)).toBe(false);
    expect(await olayHaberiAlicilari(h.vt, site)).toEqual(sonuc.alicilar);
  });

  it("aynı haber ikinci kez yazılmaz; sahip panelinin gönderdiği haberde yalnız panel", async () => {
    const h = await hazirla();
    const g = haber();
    await olayHaberiYaz(h.vt, site, g);
    const ikinci = await olayHaberiYaz(h.vt, site, g);
    expect(ikinci.panel).toBe("zaten-yazildi");
    expect(await panelSatirlari(h.vt, g.kimlik)).toHaveLength(2);
    expect(await epostalar(h.vt, g.kimlik)).toHaveLength(2);

    // Site kapalıyken e-postayı sahip paneli gönderdi: açılınca aynı kimlikle eposta: false gelir.
    const kapali = { ...haber(), eposta: false };
    const sonuc = await olayHaberiYaz(h.vt, site, kapali);
    expect(sonuc).toMatchObject({ panel: "yazildi", eposta: "istenmedi" });
    expect(await panelSatirlari(h.vt, kapali.kimlik)).toHaveLength(2);
    expect(await epostalar(h.vt, kapali.kimlik)).toHaveLength(0);
  });

  it("aynı anda iki istekte tek satır ve tek e-posta", async () => {
    const h = await hazirla({ sahipler: 1 });
    const g = haber();
    const sonuclar = await Promise.all([
      olayHaberiYaz(h.vt, site, g),
      olayHaberiYaz(h.vt, site, g),
    ]);
    expect(sonuclar.map((s) => s.panel).sort()).toEqual(["yazildi", "zaten-yazildi"]);
    expect(await panelSatirlari(h.vt, g.kimlik)).toHaveLength(1);
    expect(await epostalar(h.vt, g.kimlik)).toHaveLength(1);
  });

  it("açık duran yazmanın arkasındaki istek kilitte bekler ve zaten yazıldı der (sıra kurularak)", async () => {
    const h = await hazirla({ sahipler: 1 });
    const g = haber();
    const anahtar = olayHaberiAnahtari(g.kimlik);
    let ikinci: Promise<OlayHaberiSonucu> | undefined;
    await h.vt.transaction(async (islem) => {
      // Birinci istek kilidi aldı ve satırı yazdı, henüz kaydetmedi; ikinci istek ancak şimdi başlar.
      await islem.execute(sql`select pg_advisory_xact_lock(hashtext(${anahtar}))`);
      await panelBildirimiYaz(islem, {
        bildirim: "olay-haberi",
        anahtar,
        kayit: null,
        ozet: { tur: g.tur, konu: g.konu, metin: g.metin },
      });
      ikinci = olayHaberiYaz(h.vt, site, { ...g, eposta: false });
      await kilitBekleyeniGor(h.vt);
    });
    expect((await ikinci)?.panel).toBe("zaten-yazildi");
    expect(await panelSatirlari(h.vt, g.kimlik)).toHaveLength(1);
  });

  it("gönderen adresi ya da gönderici yoksa e-posta yazılmaz, sonuç gidemez", async () => {
    const h = await hazirla({ sahipler: 1 });
    const adressiz: Site = {
      ...site,
      ayarlar: { ...site.ayarlar, epostaGonderenAdresi: undefined },
    };
    const g = haber();
    expect((await olayHaberiYaz(h.vt, adressiz, g)).eposta).toBe("gidemez");
    vi.stubEnv("EPOSTA_SUNUCUSU", "");
    const g2 = haber();
    const sonuc = await olayHaberiYaz(h.vt, site, g2);
    expect(sonuc).toMatchObject({ panel: "yazildi", eposta: "gidemez" });
    expect(await epostalar(h.vt, g.kimlik)).toHaveLength(0);
    expect(await epostalar(h.vt, g2.kimlik)).toHaveLength(0);
    expect(sonuc.alicilar).toEqual([h.sahipler[0]?.eposta]);
  });

  it("demo sitede haber yazılmaz, alıcılar okunmaz", async () => {
    const h = await hazirla({ sahipler: 1 });
    const demo: Site = { ...site, kimlik: { ...site.kimlik, tur: "demo" } as Site["kimlik"] };
    const g = haber();
    await expect(olayHaberiYaz(h.vt, demo, g)).rejects.toMatchObject({
      kod: "is-kurali",
      ayrinti: "demo-site",
    });
    await expect(olayHaberiAlicilari(h.vt, demo)).rejects.toMatchObject({ kod: "is-kurali" });
    expect(await panelSatirlari(h.vt, g.kimlik)).toHaveLength(0);
    expect(await epostalar(h.vt, g.kimlik)).toHaveLength(0);
  });

  it("satışa açılmamış ve açılış anı gelmemiş gerçek mağazada haber yazılmaz, alıcılar okunur", async () => {
    const h = await hazirla({ sahipler: 1 });
    for (const satisaAcilis of [
      { durum: "kapali" as const },
      { durum: "zamanli" as const, an: new Date(Date.now() + 3_600_000).toISOString() },
    ]) {
      const kapali = { ...site, ayarlar: { ...site.ayarlar, satisaAcilis } } as Site;
      const g = haber();
      await expect(olayHaberiYaz(h.vt, kapali, g)).rejects.toMatchObject({
        kod: "is-kurali",
        ayrinti: "satista-degil",
      });
      expect(await panelSatirlari(h.vt, g.kimlik)).toHaveLength(0);
      expect(await epostalar(h.vt, g.kimlik)).toHaveLength(0);
      expect(await olayHaberiAlicilari(h.vt, kapali)).toEqual([h.sahipler[0]?.eposta]);
    }
  });

  it("tam yetkili yönetici yoksa alici-yok", async () => {
    const h = await hazirla({ sahipler: 0 });
    const sonuc = await olayHaberiYaz(h.vt, site, haber());
    expect(sonuc).toMatchObject({ panel: "alici-yok", alicilar: [] });
  });

  it("zilde konu başlık, paragraflar madde, panelin adresine gider", async () => {
    const h = await hazirla({ sahipler: 1 });
    const g = haber();
    await olayHaberiYaz(h.vt, site, g);
    const sahip = h.sahipler[0]?.kimlik ?? "";
    const liste = await panelBildirimleriniOku(
      h.vt,
      sahip,
      await yoneticininYetkileri(h.vt, sahip),
    );
    const satir = liste.satirlar.find((s) => s.bildirim === "olay-haberi");
    if (satir === undefined) throw new Error("satır yok");
    const kurulan = panelBildiriminiKur(satir, new Date(), site);
    expect(kurulan.baslik).toBe(g.konu);
    expect(kurulan.maddeler).toEqual([
      "Müşterileriniz ödemeyi tamamlayamıyor.",
      "Sitenizi bir önceki sürüme döndürüyoruz. Sizin yapmanız gereken bir şey yok.",
    ]);
    expect(kurulan.adres).toBe("/yonetim");
    // Görevli (mağaza ayarlarını görmez) görmez.
    const gorevli = await panelBildirimleriniOku(
      h.vt,
      h.gorevli,
      await yoneticininYetkileri(h.vt, h.gorevli),
    );
    expect(gorevli.satirlar.some((s) => s.bildirim === "olay-haberi")).toBe(false);
  });
});
