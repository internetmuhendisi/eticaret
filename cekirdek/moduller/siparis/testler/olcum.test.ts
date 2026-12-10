// Satın almanın ölçüm aracına bir kez gitmesi gerçek veritabanıyla (kart 0474, karar 0272): işaret ilk alışta yazılır,
// ikinci alış (yenileme, başka sekme, kartla ödemeden dönüş) almaz; aynı anda iki alıştan yalnız biri alır. Başka
// siparişin işareti etkilenmez.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { baglantiyiKapat } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { siteninFiyatServisi } from "../../fiyat/servis.ts";
import { odemeBilgileriSemasi } from "../../odeme/semalar.ts";
import { odemeServisi } from "../../odeme/servis.ts";
import { stokServisi } from "../../stok/servis.ts";
import { urunServisi } from "../../urun/servis.ts";
import { siteninVergiServisi } from "../../vergi/servis.ts";
import { siparisler } from "../model.ts";
import { satinAlmaOlcumunuAl } from "../olcum.ts";

vi.setConfig({ testTimeout: 90_000 });

const klasor = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/vergi-dolu"),
);
const site: Site = {
  ...klasor,
  baslangic: {
    ...klasor.baslangic,
    vergiAdi: "Deneme vergisi",
    magazaAdresi: {
      ulke: "TR",
      il: "TR-06",
      ilce: "TR-06-007",
      adres: "Deneme Sokak No: 1",
      postaKodu: "06000",
    },
    odemeYontemleri: [{ kod: "kapida-odeme", acik: true }],
    kapidaOdemeSecenekleri: ["nakit"],
  },
};
const sistem = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

const temizlenecekler: (() => Promise<void>)[] = [];
afterEach(async () => {
  await baglantiyiKapat();
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const siparisAc = async () => {
  const deneme = await denemeSitesiAc("siparis-olcum");
  temizlenecekler.push(deneme.sil);
  const { vt } = deneme;
  const genel = (await siteninVergiServisi(site).tabloyuOku(vt)).find(
    (s) => s.ad === "Genel",
  )?.kimlik;
  if (genel === undefined) throw new Error("Genel sınıf yok.");
  const urunSrv = urunServisi(() => site.ayarlar.saatDilimi);
  const urun = await urunSrv.urunEkle(vt, sistem(), {
    ad: "Ölçülen ürün",
    vergiSinifi: genel,
    durum: "yayinda",
    stokTakibi: true,
  });
  const birim = (await urunSrv.urunuOku(vt, urun))?.birimler[0]?.kimlik ?? "";
  await siteninFiyatServisi(site).fiyatYaz(vt, sistem(), birim, { satisFiyati: 10_000 });
  await stokServisi().stokDuzelt(vt, sistem(), birim, {
    yeniMiktar: 10,
    gorulenMiktar: 0,
    sebep: "sayim",
  });
  const odeme = odemeServisi(site);
  const siparisVer = async (): Promise<string> => {
    const sonuc = await odeme.siparisVer(
      vt,
      {
        kim: { tur: "misafir", eposta: "olcum@ornek.test", hesap: { ac: false } },
        bilgiler: odemeBilgileriSemasi.parse({
          odemeYontemi: { yontem: "kapida-odeme", secenek: "nakit" },
          teslimat: {
            ad: "Deniz",
            soyad: "Yılmaz",
            telefon: "0555 000 00 00",
            adres: {
              ulke: "TR",
              il: "TR-06",
              ilce: "TR-06-007",
              adres: "Atatürk Bulvarı No: 10",
              postaKodu: "06420",
            },
          },
          fatura: { tur: "bireysel", adresAyni: true },
          onBilgilendirmeOnayi: true,
          mesafeliSatisOnayi: true,
          pazarlamaIzni: false,
        }),
        kalemler: [{ birim, adet: 1 }],
      },
      3600,
    );
    const [satir] = await vt
      .select({ kimlik: siparisler.kimlik })
      .from(siparisler)
      .where(eq(siparisler.numara, sonuc.siparis.numara));
    if (satir === undefined) throw new Error("Sipariş yok.");
    return satir.kimlik;
  };
  return { vt, siparisVer };
};

describe("satın almanın ölçümü", () => {
  it("işaret ilk alışta yazılır, ikinci alış almaz; başka sipariş etkilenmez", async () => {
    const { vt, siparisVer } = await siparisAc();
    const [birinci, ikinci] = [await siparisVer(), await siparisVer()];
    expect(await satinAlmaOlcumunuAl(vt, birinci)).toBe(true);
    expect(await satinAlmaOlcumunuAl(vt, birinci)).toBe(false);
    const [satir] = await vt
      .select({ an: siparisler.olcum_bildirim_zamani })
      .from(siparisler)
      .where(eq(siparisler.kimlik, birinci));
    expect(satir?.an).toBeInstanceOf(Date);
    expect(await satinAlmaOlcumunuAl(vt, ikinci)).toBe(true);
  });

  it("aynı anda gelen alışlardan yalnız biri alır", async () => {
    const { vt, siparisVer } = await siparisAc();
    const kimlik = await siparisVer();
    const sonuclar = await Promise.all(
      Array.from({ length: 6 }, () => satinAlmaOlcumunuAl(vt, kimlik)),
    );
    expect(sonuclar.filter(Boolean)).toHaveLength(1);
  });

  it("olmayan sipariş almaz", async () => {
    const { vt } = await siparisAc();
    expect(await satinAlmaOlcumunuAl(vt, randomUUID())).toBe(false);
  });
});
