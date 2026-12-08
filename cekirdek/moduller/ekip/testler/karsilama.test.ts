// Panelin karşılaması gerçek veritabanıyla (kart 0459, karar 0261, 0262):
// - Görmemiş hesaba kendiliğinden gösterilir; ilk gösterim anı bir kez yazılır, ikinci "görüldü" hiçbir şey yazmaz ve
//   karşılama bir daha kendiliğinden gösterilmez. Hesaplar birbirinden ayrıdır.
// - Destek hesabı ve kapatılmış hesap karşılama görmez, işaret yazılmaz.
// - Verisi yöneticinin izniyle kurulur: mağaza sahibi dört madde ve iki eylem, görevli üç madde ve eylemsiz; destek
//   erişimi kapalıyken madde kapalı hâli söyler. Yardım menüsünden açılınca (görmüş hesapta da) veri gelir, ilk
//   gösterim sayılmaz.
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { metin } from "../../../metinler/site-metni.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { karsilamaVerisi } from "../../../yonetim-paneli/pano/karsilama-verisi.ts";
import { hesapAc } from "../../oturum/servis.ts";
import { destekErisiminiDegistir } from "../destek.ts";
import { karsilamaGoruldu, karsilamaGosterilsinMi } from "../karsilama.ts";
import { yoneticiler } from "../model.ts";
import {
  rolVer,
  tamYetkiliYoneticiAc,
  yoneticiHesabiKapat,
  yoneticininYetkileri,
} from "../servis.ts";

const ornekler = resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as Record<symbol, unknown>;
let onceki: unknown;
beforeAll(() => {
  onceki = ortak[siteAnahtari];
  ortak[siteAnahtari] = site;
});
afterAll(() => {
  ortak[siteAnahtari] = onceki;
});

const sistem: DegisikligiYapan = { tur: "sistem", ad: "deneme" };
const sifre = "uzun-bir-deneme-sifresi";
let sayac = 0;
const eposta = () => {
  sayac += 1;
  return `karsilama${sayac}@ornek.test`;
};

const temizlenecekler: (() => Promise<void>)[] = [];
const siteAc = async (): Promise<Veritabani> => {
  const acilan = await denemeSitesiAc("karsilama");
  temizlenecekler.push(acilan.sil);
  return acilan.vt;
};
afterEach(async () => {
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const sahipAc = async (vt: Veritabani) =>
  (await tamYetkiliYoneticiAc(vt, { eposta: eposta(), sifre }, sistem)).hesapKimligi;
const gorevliAc = async (vt: Veritabani) => {
  const { hesapKimligi } = await hesapAc(vt, "yonetici", { eposta: eposta(), sifre });
  await rolVer(vt, { yoneticiKimligi: hesapKimligi, rolKodu: "gorevli" }, sistem);
  return hesapKimligi;
};
const isareti = async (vt: Veritabani, kimlik: string) => {
  const [satir] = await vt
    .select({ an: yoneticiler.karsilama_goruldu })
    .from(yoneticiler)
    .where(eq(yoneticiler.kimlik, kimlik));
  return satir?.an ?? null;
};

describe("karşılamanın gösterimi", () => {
  it("görmemiş hesaba bir kez gösterilir; anı bir kez yazılır, hesaplar ayrıdır", async () => {
    const vt = await siteAc();
    const birinci = await sahipAc(vt);
    const ikinci = await sahipAc(vt);
    expect(await karsilamaGosterilsinMi(vt, birinci)).toBe(true);
    expect(await karsilamaGoruldu(vt, birinci.toUpperCase())).toBe(true);
    const an = await isareti(vt, birinci);
    expect(an).toBeInstanceOf(Date);
    expect(await karsilamaGoruldu(vt, birinci)).toBe(false);
    expect(await isareti(vt, birinci)).toEqual(an);
    expect(await karsilamaGosterilsinMi(vt, birinci)).toBe(false);
    expect(await karsilamaGosterilsinMi(vt, ikinci)).toBe(true);
    expect(await isareti(vt, ikinci)).toBeNull();
  });

  it("destek hesabı ve kapatılmış hesap görmez, işaret yazılmaz", async () => {
    const vt = await siteAc();
    const sahip = await sahipAc(vt);
    const { hesapKimligi: destek } = await tamYetkiliYoneticiAc(
      vt,
      { eposta: eposta(), sifre, acilisYolu: "destek" },
      sistem,
    );
    expect(await karsilamaGosterilsinMi(vt, destek)).toBe(false);
    expect(await karsilamaGoruldu(vt, destek)).toBe(false);
    expect(await isareti(vt, destek)).toBeNull();
    const kapanacak = await gorevliAc(vt);
    await yoneticiHesabiKapat(
      vt,
      { yoneticiKimligi: kapanacak },
      { tur: "yonetici", kimlik: sahip },
    );
    expect(await karsilamaGosterilsinMi(vt, kapanacak)).toBe(false);
    expect(await karsilamaGoruldu(vt, kapanacak)).toBe(false);
  });
});

describe("karşılamanın verisi", () => {
  const veri = async (vt: Veritabani, kimlik: string, yardimdan = false) =>
    karsilamaVerisi(
      vt,
      site,
      { kimlik, yetkili: await yoneticininYetkileri(vt, kimlik) },
      yardimdan,
    );

  it("mağaza sahibi dört madde ve iki eylem, görevli üç madde ve eylemsiz görür", async () => {
    const vt = await siteAc();
    const sahip = await veri(vt, await sahipAc(vt));
    expect(sahip?.ilkKez).toBe(true);
    expect(sahip?.maddeler.map((m) => m.ikon)).toEqual(["magaza", "yenile", "destek", "yardim"]);
    expect(sahip?.maddeler[2]?.metin).toContain(metin("yonetim.karsilama.destekAcikEk"));
    expect(sahip?.eylemler.map((e) => [e.adres, e.asil])).toEqual([
      ["/yonetim/magaza-bilgileri", true],
      ["/yonetim/destek-erisimi", false],
    ]);
    const gorevli = await veri(vt, await gorevliAc(vt));
    expect(gorevli?.maddeler.map((m) => m.ikon)).toEqual(["yenile", "destek", "yardim"]);
    expect(gorevli?.maddeler[1]?.metin).not.toContain(metin("yonetim.karsilama.destekAcikEk"));
    expect(gorevli?.eylemler).toEqual([]);
  });

  it("destek erişimi kapalıyken kapalı hâli söyler", async () => {
    const vt = await siteAc();
    const kimlik = await sahipAc(vt);
    await destekErisiminiDegistir(vt, site, { acik: false }, { tur: "yonetici", kimlik });
    const kapali = await veri(vt, kimlik);
    expect(kapali?.maddeler[2]?.baslik).toBe(metin("yonetim.karsilama.destekKapaliBaslik"));
    expect(kapali?.maddeler[2]?.metin).toContain(metin("yonetim.karsilama.destekKapaliEk"));
  });

  it("görmüş hesaba kendiliğinden yok, Yardım'dan açılınca var ve ilk gösterim sayılmaz", async () => {
    const vt = await siteAc();
    const kimlik = await sahipAc(vt);
    await karsilamaGoruldu(vt, kimlik);
    expect(await veri(vt, kimlik)).toBeNull();
    const yardimdan = await veri(vt, kimlik, true);
    expect(yardimdan?.ilkKez).toBe(false);
    expect(yardimdan?.maddeler).toHaveLength(4);
  });
});
