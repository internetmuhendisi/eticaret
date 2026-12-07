// Sahip panelinde şifre değiştirme ve sunucudan yeniden şifre gerçek veritabanıyla (kart 0408): eski şifre geçmez,
// yenisi geçer, eski oturumlar düşer; yanlış şifre, yanlış ya da yeniden kullanılan kod ve oturumsuz istek hiçbir şey
// değiştirmez. Yerel veritabanı kutusu açık olmalı (pnpm veritabani-baslat). Kurulum giris.test.ts'inkiyle aynıdır.

import { spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { sahipOturumu } from "../../../cekirdek/kayitlar/oturum";
import { kodAdimi, zamanliKod } from "../../../cekirdek/moduller/oturum/iki-asama";
import {
  girisAdiminiOku,
  kurulumuHazirla,
} from "../../../cekirdek/moduller/oturum/iki-asamali-giris";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { sahipHesabiAc, sahipSifresiniYenile } from "../../hesap";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import {
  haberAlicilari,
  olayHaberleri,
  yoneticiIkiAsama,
  yoneticiler,
  yoneticiYedekKodlari,
} from "../../veritabani/tablolar";
import { girisUcu, kodUcu, kurulumOnayUcu } from "../giris";
import { sifreDegistirUcu } from "../hesap";
import { sahipYoklamasi } from "../korumasi";
import { olayHaberiAlicilariUcu, olayHaberiUcu } from "../olaylar";

const kok = "https://sahip.test";
const ad = `sahip_hesap_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const eposta = `altyapi-${randomBytes(3).toString("hex")}@sahip.test`;
let sifre = "ilk-deneme-sifresi-0408";
let gizli = "";
let vt: Veritabani;
const eskiAdres = process.env["VERITABANI_ADRESI"];

const cerezler = (yanit: Response): Record<string, string> =>
  Object.fromEntries(
    yanit.headers.getSetCookie().map((satir) => {
      const [cift = ""] = satir.split(";");
      const esit = cift.indexOf("=");
      return [cift.slice(0, esit), cift.slice(esit + 1)];
    }),
  );
const cerezBasligi = (degerler: Record<string, string>): string =>
  Object.entries(degerler)
    .map(([ad, deger]) => `${ad}=${deger}`)
    .join("; ");

// Her istek ayrı istemci adresinden: bağlantının deneme sınırı testler arasında dolmasın.
let istemci = 0;
const yeniIstemci = (): string => `10.97.${Math.floor(++istemci / 250)}.${istemci % 250}`;

const gonder = (uc: (istek: Request) => Promise<Response>, govde: unknown, cerez = {}) =>
  uc(
    new Request(`${kok}/kapi/herkese-acik/x`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: cerezBasligi(cerez),
        "x-forwarded-for": yeniIstemci(),
      },
      body: JSON.stringify(govde),
    }),
  );

const yokla = (cerez: Record<string, string>) =>
  sahipYoklamasi(new Request(`${kok}/`, { headers: { cookie: cerezBasligi(cerez) } }));

const adimCerezi = sahipOturumu.girisAdimiCerezi;
const oturumCerezleri = (yanit: Response) => {
  const hepsi = cerezler(yanit);
  const { kisa, yenileme } = sahipOturumu.cerezAdlari;
  return { [kisa]: hepsi[kisa] ?? "", [yenileme]: hepsi[yenileme] ?? "" };
};

// Bir kod adımı yalnız bir kez geçer: her başarılı denemeden önce son adım geriye alınır, güncel kod yeniden geçer.
const guncelKod = async (): Promise<string> => {
  await vt.update(yoneticiIkiAsama).set({ son_kod_adimi: kodAdimi() - 5 });
  return zamanliKod(gizli, kodAdimi());
};

// Şifre ve kodla girer, oturum çerezlerini döner.
const gir = async (hangiSifre = sifre): Promise<Record<string, string>> => {
  const giris = await gonder(girisUcu, { eposta, sifre: hangiSifre });
  expect(giris.status).toBe(200);
  const adimAnahtari = cerezler(giris)[adimCerezi] ?? "";
  const kod = await gonder(kodUcu, { kod: await guncelKod() }, { [adimCerezi]: adimAnahtari });
  expect(kod.status).toBe(200);
  return oturumCerezleri(kod);
};

const hataAyrintisi = async (yanit: Response) => (await yanit.json()).hata;

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  const sahipAdresi = adres(ad, vtSifresi, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await sahipHesabiAc(vt, { eposta, sifre });
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = sahipAdresi;
});

afterAll(async () => {
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

// Her test kurulu hesapla başlar: kurulum yoksa (sunucudan sıfırlandıysa) yeniden kurulur.
beforeEach(async () => {
  const [kurulu] = await vt.select().from(yoneticiIkiAsama);
  if (kurulu !== undefined) return;
  const giris = await gonder(girisUcu, { eposta, sifre });
  const adimAnahtari = cerezler(giris)[adimCerezi] ?? "";
  const adim = await girisAdiminiOku(vt, adimAnahtari);
  if (adim === null) throw new Error("ara adım yok");
  const kurulum = await kurulumuHazirla(vt, adimAnahtari, adim, "Sahip paneli");
  if (kurulum === null) throw new Error("kurulum yok");
  gizli = kurulum.gizli;
  const onay = await gonder(
    kurulumOnayUcu,
    { kod: zamanliKod(gizli, kodAdimi()) },
    { [adimCerezi]: adimAnahtari },
  );
  expect(onay.status).toBe(200);
});

describe("panelde şifre değiştirme", () => {
  it("şifre değişir: eski şifre ve iki cihazın eski oturumları geçmez, yeni oturum ve yeni şifre geçer", async () => {
    const birinci = await gir();
    const ikinci = await gir();
    const yeniSifre = `yeni-sifre-${randomBytes(4).toString("hex")}`;
    const yanit = await gonder(
      sifreDegistirUcu,
      { mevcutSifre: sifre, yeniSifre, kod: await guncelKod() },
      birinci,
    );
    expect(yanit.status).toBe(200);
    const yeniOturum = oturumCerezleri(yanit);
    expect(Object.values(yeniOturum).every((deger) => deger !== "")).toBe(true);
    // Bu cihazın yeni oturumu açık; iki cihazın eski oturumları kapandı.
    expect((await yokla(yeniOturum)).yonlendir).toBeNull();
    expect((await yokla(birinci)).yonlendir).toBe("/giris");
    expect((await yokla(ikinci)).yonlendir).toBe("/giris");
    // Eski şifre geçmez, yenisi geçer.
    const eski = await gonder(girisUcu, { eposta, sifre });
    expect(eski.status).toBe(401);
    sifre = yeniSifre;
    await gir();
  });

  it("yanlış şifre alanın hatasıdır, hiçbir şey değişmez", async () => {
    const oturum = await gir();
    const yanit = await gonder(
      sifreDegistirUcu,
      {
        mevcutSifre: "yanlis-sifre-yazildi",
        yeniSifre: "baska-bir-uzun-sifre",
        kod: await guncelKod(),
      },
      oturum,
    );
    expect(yanit.status).toBe(400);
    expect(await hataAyrintisi(yanit)).toMatchObject({
      kod: "dogrulama",
      ayrinti: [{ alan: "mevcutSifre", kod: "sifre-yanlis" }],
    });
    expect((await yokla(oturum)).yonlendir).toBeNull();
    await gir();
  });

  it("yanlış kod ve ikinci kez kullanılan kod alanın hatasıdır, hiçbir şey değişmez", async () => {
    const oturum = await gir();
    const yanlis = await gonder(
      sifreDegistirUcu,
      { mevcutSifre: sifre, yeniSifre: "baska-bir-uzun-sifre", kod: "000000" },
      oturum,
    );
    expect(yanlis.status).toBe(400);
    expect(await hataAyrintisi(yanlis)).toMatchObject({
      ayrinti: [{ alan: "kod", kod: "kod-yanlis" }],
    });
    // Girişte az önce kullanılan kod (son adım) yeniden geçmez.
    const kullanilmis = await gonder(
      sifreDegistirUcu,
      { mevcutSifre: sifre, yeniSifre: "baska-bir-uzun-sifre", kod: zamanliKod(gizli, kodAdimi()) },
      oturum,
    );
    expect(await hataAyrintisi(kullanilmis)).toMatchObject({
      ayrinti: [{ alan: "kod", kod: "kod-yanlis" }],
    });
    expect((await yokla(oturum)).yonlendir).toBeNull();
    await gir();
  });

  it("oturumsuz istek ve kısa yeni şifre reddedilir", async () => {
    const oturumsuz = await gonder(sifreDegistirUcu, {
      mevcutSifre: sifre,
      yeniSifre: "baska-bir-uzun-sifre",
      kod: await guncelKod(),
    });
    expect(oturumsuz.status).toBe(401);
    expect(await hataAyrintisi(oturumsuz)).toMatchObject({ kod: "oturum-yok" });
    const oturum = await gir();
    const kisa = await gonder(
      sifreDegistirUcu,
      { mevcutSifre: sifre, yeniSifre: "kisa", kod: await guncelKod() },
      oturum,
    );
    expect(kisa.status).toBe(400);
    await gir();
  });

  it("aynı anda iki değişiklikte biri geçer, öteki şu anki şifreyi yanlış bulur", async () => {
    const oturum = await gir();
    const kod = await guncelKod();
    const [a, b] = await Promise.all(
      ["ilk-yarisan-sifre-1", "ikinci-yarisan-sifre-2"].map((yeniSifre) =>
        gonder(sifreDegistirUcu, { mevcutSifre: sifre, yeniSifre, kod }, oturum),
      ),
    );
    const durumlar = [a?.status, b?.status].sort();
    expect(durumlar).toEqual([200, 400]);
    const kaybeden = a?.status === 400 ? a : b;
    expect(await hataAyrintisi(kaybeden as Response)).toMatchObject({
      ayrinti: [{ alan: "mevcutSifre", kod: "sifre-yanlis" }],
    });
    sifre = a?.status === 200 ? "ilk-yarisan-sifre-1" : "ikinci-yarisan-sifre-2";
    await gir();
  });
});

describe("sunucudan yeniden şifre", () => {
  it("eski şifre ve oturumlar geçmez; iki aşamalı giriş kalır", async () => {
    const oturum = await gir();
    const yeniSifre = `sunucu-${randomBytes(6).toString("hex")}`;
    expect(await sahipSifresiniYenile(vt, { sifre: yeniSifre, ikiAsamaSifirla: false })).toEqual({
      eposta,
    });
    expect((await yokla(oturum)).yonlendir).toBe("/giris");
    expect((await gonder(girisUcu, { eposta, sifre })).status).toBe(401);
    sifre = yeniSifre;
    const giris = await gonder(girisUcu, { eposta, sifre });
    expect((await giris.json()).veri).toEqual({ sonraki: "kod" });
  });

  it("iki aşamalı girişi de sıfırlayınca kurulum ve yedek kodlar silinir, ilk giriş kuruluma gider", async () => {
    await gir();
    const yeniSifre = `sunucu-${randomBytes(6).toString("hex")}`;
    await sahipSifresiniYenile(vt, { sifre: yeniSifre, ikiAsamaSifirla: true });
    sifre = yeniSifre;
    expect(await vt.select().from(yoneticiIkiAsama)).toHaveLength(0);
    expect(await vt.select().from(yoneticiYedekKodlari)).toHaveLength(0);
    const giris = await gonder(girisUcu, { eposta, sifre });
    expect((await giris.json()).veri).toEqual({ sonraki: "kurulum" });
  });

  it("hesap yoksa bulunamadi", async () => {
    const [hesap] = await vt.select({ kimlik: yoneticiler.kimlik }).from(yoneticiler);
    if (hesap === undefined) throw new Error("hesap yok");
    await vt
      .update(yoneticiler)
      .set({ silinme_zamani: new Date() })
      .where(eq(yoneticiler.kimlik, hesap.kimlik));
    try {
      await expect(
        sahipSifresiniYenile(vt, { sifre: "bir-baska-uzun-sifre", ikiAsamaSifirla: false }),
      ).rejects.toMatchObject({ kod: "bulunamadi" });
    } finally {
      await vt
        .update(yoneticiler)
        .set({ silinme_zamani: null })
        .where(eq(yoneticiler.kimlik, hesap.kimlik));
    }
  });

  it("sunucu aracı tanınmayan girdide ve başka veritabanında hiçbir şey yapmaz (gerçek süreç)", async () => {
    const calistir = (...argumanlar: string[]) =>
      spawnSync(process.execPath, ["sahip-paneli/sunucuda.ts", ...argumanlar], {
        env: { ...process.env, VERITABANI_ADRESI: adres(ad, vtSifresi, ad) },
        encoding: "utf8",
      });
    const [once] = await vt.select({ ozet: yoneticiler.sifre_ozeti }).from(yoneticiler);
    // Araç yalnız sahip panelinin veritabanına (sahip_paneli) bağlanır: bu deneme veritabanını reddeder.
    const baska = calistir("sifre-yenile");
    expect(baska.status).toBe(1);
    expect(baska.stderr).toContain("sahip panelinin değil");
    expect(baska.stdout).toBe("");
    const [sonra] = await vt.select({ ozet: yoneticiler.sifre_ozeti }).from(yoneticiler);
    expect(sonra?.ozet).toBe(once?.ozet);
  });
});

// Olay haberinin iki ucu (kart 0442): oturumsuz istek hiçbir şey yazmaz ve okumaz; oturumla sunucuda olmayan site ve
// olmayan olay bulunamadı alır. Haberin kuralları olaylar/testler/haber.test.ts'te.
describe("olay haberinin uçları", () => {
  it("oturumsuz istek oturum-yok, oturumla olmayan site ve olay bulunamadı; hiçbir şey yazılmaz", async () => {
    const eskiKok = process.env["SUNUCU_KAYITLARI"];
    process.env["SUNUCU_KAYITLARI"] = mkdtempSync(join(tmpdir(), "sahip-haber-"));
    try {
      const haber = {
        olay: randomUUID(),
        surum: 1,
        yer: "deneme/yok",
        tur: "acilis",
        konu: "Sitenizde bir sorun var",
        metin: "Ödeme adımında bir sorun var.",
      };
      for (const [uc, govde] of [
        [olayHaberiUcu, haber],
        [olayHaberiAlicilariUcu, { yer: "deneme/yok" }],
      ] as const) {
        const yanit = await gonder(uc, govde);
        expect(yanit.status).toBe(401);
        expect((await hataAyrintisi(yanit)).kod).toBe("oturum-yok");
      }
      const oturum = await gir();
      const yok = await gonder(olayHaberiUcu, haber, oturum);
      expect(yok.status).toBe(404);
      const alicisiz = await gonder(olayHaberiAlicilariUcu, { yer: "deneme/yok" }, oturum);
      expect(alicisiz.status).toBe(404);
      expect(await vt.select().from(olayHaberleri)).toEqual([]);
      expect(await vt.select().from(haberAlicilari)).toEqual([]);
    } finally {
      if (eskiKok === undefined) delete process.env["SUNUCU_KAYITLARI"];
      else process.env["SUNUCU_KAYITLARI"] = eskiKok;
    }
  });
});
