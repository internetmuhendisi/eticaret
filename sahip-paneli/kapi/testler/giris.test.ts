// Sahip panelinin girişi gerçek veritabanıyla (kart 0398, karar 0237): altyapı sahibi şifre ve kodla girer; yalnız
// şifreyle, mağaza yöneticisinin hesabıyla ya da oturumuyla ve girişsiz istekle panel açılmaz. Yerel veritabanı kutusu
// açık olmalı (pnpm veritabani-baslat). Her test dosyası kendi sürecinde çalışır: adres değişkeni yalnız burada değişir.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { oturumCerezAdlari, sahipOturumu } from "../../../cekirdek/kayitlar/oturum";
import { kodAdimi, zamanliKod } from "../../../cekirdek/moduller/oturum/iki-asama";
import {
  girisAdiminiOku,
  kurulumuHazirla,
} from "../../../cekirdek/moduller/oturum/iki-asamali-giris";
import { hesapAc, oturumAc } from "../../../cekirdek/moduller/oturum/servis";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeSitesiAc,
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { sahipHesabiAc } from "../../hesap";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { yoneticiler } from "../../veritabani/tablolar";
import { cikisUcu, girisUcu, kodUcu, kurulumOnayUcu, saglikUcu } from "../giris";
import { sahipYoklamasi } from "../korumasi";

const kok = "https://sahip.test";
const ad = `sahip_deneme_${randomBytes(4).toString("hex")}`;
const sifre = randomBytes(24).toString("base64url");
const eposta = `altyapi-${randomBytes(3).toString("hex")}@sahip.test`;
const hesapSifresi = "uzun-bir-deneme-sifresi";
let vt: Veritabani;
let site: Awaited<ReturnType<typeof denemeSitesiAc>>;
const eskiAdres = process.env["VERITABANI_ADRESI"];

// Yanıttaki Set-Cookie'lerden ad=değer çiftleri; boş değer silinmiş çerezdir.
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

// Her istek ayrı istemci adresinden: testler arasında istek sınırı dolmasın.
let istemci = 0;
const yeniIstemci = (): string => `10.98.${Math.floor(++istemci / 250)}.${istemci % 250}`;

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

const yokla = (yol: string, cerez: Record<string, string> = {}) =>
  sahipYoklamasi(new Request(`${kok}${yol}`, { headers: { cookie: cerezBasligi(cerez) } }));

const adimCerezi = sahipOturumu.girisAdimiCerezi;
const { kisa, yenileme } = sahipOturumu.cerezAdlari;

// Kurulumu baştan sona yapar, oturum çerezlerini döner.
const kurulumlaGir = async (): Promise<Record<string, string>> => {
  const giris = await gonder(girisUcu, { eposta, sifre: hesapSifresi });
  expect(giris.status).toBe(200);
  expect((await giris.json()).veri).toEqual({ sonraki: "kurulum" });
  const adimAnahtari = cerezler(giris)[adimCerezi] ?? "";
  const adim = await girisAdiminiOku(vt, adimAnahtari);
  if (adim === null) throw new Error("ara adım yok");
  const kurulum = await kurulumuHazirla(vt, adimAnahtari, adim, "Sahip paneli");
  if (kurulum === null) throw new Error("kurulum yok");
  const onay = await gonder(
    kurulumOnayUcu,
    { kod: zamanliKod(kurulum.gizli, kodAdimi()) },
    { [adimCerezi]: adimAnahtari },
  );
  expect(onay.status).toBe(200);
  return cerezler(onay);
};

beforeAll(async () => {
  await denemeVeritabaniAc(ad, sifre);
  const sahipAdresi = adres(ad, sifre, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await sahipHesabiAc(vt, { eposta, sifre: hesapSifresi });
  // Uçlar ve kapı sahip panelinin havuzunu kullanır: havuz bu veritabanıyla yeniden açılır.
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = sahipAdresi;
  site = await denemeSitesiAc("sahip-girisi");
});

afterAll(async () => {
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  await site?.sil();
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

describe("sahip panelinin girişi", () => {
  it("altyapı sahibi şifre ve kurulumla girer; çerezler sahip panelinin adlarıyla yazılır", async () => {
    const oturum = await kurulumlaGir();
    expect(Object.keys(oturum).sort()).toEqual([adimCerezi, kisa, yenileme].sort());
    expect(oturum[adimCerezi]).toBe("");
    expect(Object.keys(oturum)).not.toContain(oturumCerezAdlari.yonetici.kisa);
    expect(await yokla("/", oturum)).toEqual({ yonlendir: null, cerezler: [] });
    // Girişli kişi giriş sayfasından panele döner.
    expect((await yokla("/giris", oturum)).yonlendir).toBe("/");

    const cikis = await gonder(cikisUcu, {}, oturum);
    expect(cikis.status).toBe(200);
    expect((await yokla("/", oturum)).yonlendir).toBe("/giris");

    // Kurulu hesap ikinci girişte kodla girer.
    const giris = await gonder(girisUcu, { eposta, sifre: hesapSifresi });
    expect((await giris.json()).veri).toEqual({ sonraki: "kod" });
    const adimAnahtari = cerezler(giris)[adimCerezi] ?? "";
    expect((await yokla("/", { [adimCerezi]: adimAnahtari })).yonlendir).toBe("/giris/kod");
    // Yanlış kod geçmez.
    const yanlis = await gonder(kodUcu, { kod: "000000" }, { [adimCerezi]: adimAnahtari });
    expect(yanlis.status).toBe(401);
  });

  it("yalnız şifreyle panel açılmaz: ara adım panele girmez", async () => {
    const giris = await gonder(girisUcu, { eposta, sifre: hesapSifresi });
    const adimAnahtari = cerezler(giris)[adimCerezi] ?? "";
    expect(adimAnahtari).not.toBe("");
    const sonuc = await yokla("/", { [adimCerezi]: adimAnahtari });
    expect(sonuc.yonlendir).not.toBeNull();
    expect(sonuc.yonlendir?.startsWith("/giris/")).toBe(true);
  });

  it("mağaza yöneticisinin hesabıyla ve oturumuyla girilmez", async () => {
    // Aynı e-posta ve şifreyle bir sitede yönetici: sahip panelinin veritabanında hesabı yoktur.
    const yonetici = `magaza-${randomBytes(3).toString("hex")}@sahip.test`;
    const { hesapKimligi } = await hesapAc(site.vt, "yonetici", {
      eposta: yonetici,
      sifre: hesapSifresi,
    });
    const giris = await gonder(girisUcu, { eposta: yonetici, sifre: hesapSifresi });
    expect(giris.status).toBe(401);
    expect((await giris.json()).hata).toMatchObject({ kod: "giris-hatasi" });

    // Sitenin geçerli yönetici oturumu, sitenin ve sahip panelinin çerez adlarıyla da panel açmaz.
    const anahtarlar = await oturumAc(site.vt, "yonetici", hesapKimligi, 3600);
    const siteninAdlariyla = {
      [oturumCerezAdlari.yonetici.kisa]: anahtarlar.kisaAnahtar,
      [oturumCerezAdlari.yonetici.yenileme]: anahtarlar.yenilemeAnahtari,
    };
    expect((await yokla("/", siteninAdlariyla)).yonlendir).toBe("/giris");
    const sahipAdlariyla = {
      [kisa]: anahtarlar.kisaAnahtar,
      [yenileme]: anahtarlar.yenilemeAnahtari,
    };
    expect((await yokla("/", sahipAdlariyla)).yonlendir).toBe("/giris");
  });

  it("girişsiz istek giriş sayfasına, gitmek istediği adresle yönlenir", async () => {
    expect((await yokla("/")).yonlendir).toBe("/giris");
    expect((await yokla("/siteler?ad=a")).yonlendir).toBe(
      `/giris?donus=${encodeURIComponent("/siteler?ad=a")}`,
    );
    expect((await yokla("/giris")).yonlendir).toBeNull();
    // Başka adrese dönüş kabul edilmez.
    expect((await yokla("/giris/kod?donus=https://kotu.test")).yonlendir).toBe("/giris");
  });

  it("ikinci hesap açılmaz, aynı anda iki çağrıda da tek hesap kalır", async () => {
    await expect(
      sahipHesabiAc(vt, { eposta: "ikinci@sahip.test", sifre: hesapSifresi }),
    ).rejects.toMatchObject({ kod: "cakisma" });
    // Boş bir veritabanında aynı anda iki açma: biri geçer.
    const bosAd = `${ad}_bos`;
    await denemeVeritabaniAc(bosAd, sifre);
    const bos = baglan(adres(bosAd, sifre, bosAd));
    try {
      await sahipVeritabaniniGuncelle(bos);
      const sonuclar = await Promise.allSettled(
        ["a@sahip.test", "b@sahip.test"].map((e) =>
          sahipHesabiAc(bos, { eposta: e, sifre: hesapSifresi }),
        ),
      );
      expect(sonuclar.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
      expect(await bos.select({ kimlik: yoneticiler.kimlik }).from(yoneticiler)).toHaveLength(1);
    } finally {
      await bos.$client.end();
      await denemeVeritabaniniKaldir(bosAd);
    }
  });

  it("sağlık ucu veritabanının durumunu söyler", async () => {
    const yanit = await saglikUcu(new Request(`${kok}/kapi/herkese-acik/saglik`));
    expect(yanit.status).toBe(200);
    const veri = (await yanit.json()).veri;
    expect(veri).toMatchObject({ uygulama: "ayakta", veritabani: "ayakta" });
    // Sahip panelinin veritabanında yönetici tabloları yok: iki aşamalı giriş anahtarı ölçülmez (kart 0054).
    expect(veri).not.toHaveProperty("ikiAsamaAnahtari");
  });
});
