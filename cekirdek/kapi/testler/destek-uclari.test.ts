// Destek erişiminin uçları gerçek istek ve veritabanıyla (kart 0461, karar 0261):
// - Sahip ucu yalnız sitenin sahip anahtarıyla giriş adresi verir; anahtarsız, yanlış ve kısaltılmış anahtar `oturum-yok`
//   alır ve hiçbir şey yazılmaz. Erişim kapalıyken `destek-kapali`.
// - Giriş sayfasının ucu anahtarla iki oturum çerezi yazar; çerezle mağaza panelinin ucu açılır. İkinci kullanım ve
//   uydurma anahtar ayrıntısız `is-kurali`.
// - Mağaza sahibi erişimi kapatır: destek oturumu bir sonraki istekte `oturum-yok` alır. Görevli (ekibi göremez),
//   rolsüz yönetici ve girişsiz ziyaretçi ne görür ne kapatır.
// Her kişinin her uçtaki erişimini ayrıca rol-uc-erisimi.test.ts dener.
import { randomBytes } from "node:crypto";
import { join, resolve } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../ayar-semasi/site-klasoru.ts";
import { destekGirisleri, roller, yoneticiRolleri } from "../../moduller/ekip/model.ts";
import { hesapAc } from "../../moduller/oturum/servis.ts";
import { baglantiyiKapat, type Veritabani } from "../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../veritabani/testler/deneme-sitesi.ts";
import { destekGirisiUcu } from "../herkese-acik/destek-girisi.ts";
import { destekGirisiIstegiUcu } from "../sahip/destek-girisi.ts";
import { destekErisimiDurumuUcu, destekErisimiUcu } from "../yonetici/destek-erisimi.ts";
import { ekipHesapKapatUcu } from "../yonetici/ekip.ts";
import { oturumCerezi } from "./erisim-denemesi.ts";

const ornekler = resolve(import.meta.dirname, "../../ayar-semasi/testler/ornek-siteler");
const ortak = globalThis as Record<symbol, unknown>;
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const site = siteKlasorunuOku(join(ornekler, "gecerli"));
const sahipAnahtari = randomBytes(32).toString("hex");
const altyapi = "altyapi@ornek.test";
let vt: Veritabani;
let sil: () => Promise<void>;
let sayac = 0;

beforeAll(async () => {
  const deneme = await denemeSitesiAc("destek-uclari");
  vt = deneme.vt;
  sil = deneme.sil;
  vi.stubEnv("VERITABANI_ADRESI", deneme.baglantiAdresi);
  vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
  await baglantiyiKapat();
}, 60_000);
beforeEach(() => {
  ortak[siteAnahtari] = site;
  vi.stubEnv("SAHIP_DURUM_ANAHTARI", sahipAnahtari);
});
afterAll(async () => {
  delete ortak[siteAnahtari];
  await baglantiyiKapat();
  vi.unstubAllEnvs();
  await sil();
});

const ip = () => `2001:db8:${randomBytes(2).toString("hex")}::1`;
const cevap = async (yanit: Response) => {
  const govde = (await yanit.json()) as {
    veri?: Record<string, unknown>;
    hata?: { kod: string; ayrinti?: unknown };
  };
  return {
    durum: yanit.status,
    kod: govde.hata?.kod,
    ayrinti: govde.hata?.ayrinti,
    veri: govde.veri,
  };
};

type Kisi = "magaza-sahibi" | "gorevli" | "rolsuz";
const yonetici = async (kisi: Kisi) => {
  sayac += 1;
  const eposta = `destek-ucu${sayac}-${randomBytes(3).toString("hex")}@ornek.test`;
  const { hesapKimligi } = await hesapAc(vt, "yonetici", {
    eposta,
    sifre: "uzun-bir-deneme-sifresi",
  });
  if (kisi !== "rolsuz") {
    const [rol] = await vt
      .select({ kimlik: roller.kimlik })
      .from(roller)
      .where(eq(roller.kod, kisi));
    if (rol === undefined) throw new Error(`${kisi} rolü yok.`);
    await vt
      .insert(yoneticiRolleri)
      .values({ yonetici_kimligi: hesapKimligi, rol_kimligi: rol.kimlik });
  }
  return { kimlik: hesapKimligi, oturum: await oturumCerezi(vt, "yonetici", hesapKimligi) };
};

const sahipIstegi = (basliklar: Record<string, string>, girdi: unknown) =>
  destekGirisiIstegiUcu(
    new Request("http://magaza.ornek.test/kapi/sahip/destek-girisi", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...basliklar },
      body: JSON.stringify(girdi),
    }),
  );
const anahtarli = { authorization: `Bearer ${sahipAnahtari}` };
const girisAdresi = async (neden = "Kargo ücreti") => {
  const c = await cevap(await sahipIstegi(anahtarli, { neden, eposta: altyapi }));
  expect(c.durum).toBe(200);
  const adres = String(c.veri?.["adres"]);
  return new URLSearchParams(new URL(adres).hash.slice(1)).get("anahtar") ?? "";
};
const gir = (anahtar: string) =>
  destekGirisiUcu(
    new Request("http://magaza.ornek.test/kapi/herkese-acik/destek-girisi", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": ip(),
      },
      body: JSON.stringify({ anahtar }),
    }),
  );
const cerezler = (yanit: Response) =>
  yanit.headers
    .getSetCookie()
    .map((satir) => satir.split(";")[0])
    .join("; ");
const panelIstegi = (oturum: string | undefined, govde?: unknown) =>
  new Request("http://magaza.ornek.test/kapi/yonetici/destek-erisimi", {
    method: govde === undefined ? "GET" : "POST",
    headers: {
      "x-forwarded-for": ip(),
      ...(oturum === undefined ? {} : { cookie: oturum }),
    },
    ...(govde === undefined ? {} : { body: JSON.stringify(govde) }),
  });
const durumuOku = async (oturum: string | undefined) =>
  cevap(await destekErisimiDurumuUcu(panelIstegi(oturum)));
const degistir = async (oturum: string | undefined, acik: boolean) =>
  cevap(await destekErisimiUcu(panelIstegi(oturum, { acik })));

describe("sahip ucu", () => {
  it("yalnız sitenin anahtarıyla giriş adresi verir; yanlış anahtarda hiçbir şey yazılmaz", async () => {
    const once = (await vt.select().from(destekGirisleri)).length;
    for (const basliklar of [
      {},
      { authorization: "Bearer yanlis" },
      { authorization: `Bearer ${sahipAnahtari.slice(0, -1)}` },
      { authorization: sahipAnahtari },
    ]) {
      const c = await cevap(await sahipIstegi(basliklar, { neden: "x", eposta: altyapi }));
      expect([c.durum, c.kod]).toEqual([401, "oturum-yok"]);
    }
    expect((await vt.select().from(destekGirisleri)).length).toBe(once);
    const bos = await cevap(await sahipIstegi(anahtarli, { neden: "  ", eposta: altyapi }));
    expect(bos.kod).toBe("dogrulama");
    expect(await girisAdresi()).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });
});

describe("giriş ve erişim", () => {
  it("anahtarla oturum açılır ve panel ucu çalışır; ikinci kullanım ve uydurma anahtar geçmez", async () => {
    await yonetici("magaza-sahibi");
    const anahtar = await girisAdresi();
    const yanit = await gir(anahtar);
    expect(yanit.status).toBe(200);
    const oturum = cerezler(yanit);
    expect(oturum).not.toBe("");
    const durum = await durumuOku(oturum);
    expect(durum).toMatchObject({ durum: 200, veri: { acik: true, oturumAcik: true } });
    for (const ikinci of [anahtar, "b".repeat(43)]) {
      const c = await cevap(await gir(ikinci));
      expect([c.durum, c.kod, c.ayrinti]).toEqual([422, "is-kurali", undefined]);
    }
  });

  it("mağaza sahibi kapatır: destek oturumu düşer, yeni istek ve kullanım reddedilir; görevli görmez ve kapatamaz", async () => {
    const sahip = await yonetici("magaza-sahibi");
    const gorevli = await yonetici("gorevli");
    const rolsuz = await yonetici("rolsuz");
    const destek = cerezler(await gir(await girisAdresi()));
    const bekleyen = await girisAdresi("Kullanılmayacak");

    expect((await durumuOku(gorevli.oturum)).kod).toBe("yetki");
    expect((await degistir(gorevli.oturum, false)).kod).toBe("yetki");
    expect((await durumuOku(rolsuz.oturum)).kod).toBe("yetki");
    expect((await durumuOku(undefined)).kod).toBe("oturum-yok");

    expect(await degistir(sahip.oturum, false)).toMatchObject({
      durum: 200,
      veri: { acik: false, oturumAcik: false },
    });
    expect((await durumuOku(destek)).kod).toBe("oturum-yok");
    const kapali = await cevap(await sahipIstegi(anahtarli, { neden: "x", eposta: altyapi }));
    expect([kapali.durum, kapali.ayrinti]).toEqual([
      422,
      [{ alan: "destek", kod: "destek-kapali" }],
    ]);
    const kullanim = await cevap(await gir(bekleyen));
    expect(kullanim.ayrinti).toEqual([{ alan: "destek", kod: "destek-kapali" }]);

    expect((await degistir(sahip.oturum, true)).veri).toMatchObject({ acik: true });
  });

  it("destek hesabı panelden kapatılamaz", async () => {
    const sahip = await yonetici("magaza-sahibi");
    await girisAdresi();
    const [destek] = await vt.select().from(destekGirisleri).limit(1);
    if (destek === undefined) throw new Error("Destek girişi yok.");
    const c = await cevap(
      await ekipHesapKapatUcu(
        new Request("http://magaza.ornek.test/kapi/yonetici/ekip-hesap-kapat", {
          method: "POST",
          headers: { "x-forwarded-for": ip(), cookie: sahip.oturum },
          body: JSON.stringify({ kimlik: destek.yonetici_kimligi }),
        }),
      ),
    );
    expect([c.durum, c.ayrinti]).toEqual([422, [{ alan: "yonetici", kod: "destek-hesabi" }]]);
  });
});
