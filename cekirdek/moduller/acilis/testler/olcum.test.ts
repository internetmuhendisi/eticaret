// Açılış kontrolünün veritabanı ölçümü (kart 0374), gerçek veritabanıyla ve kontrolün kendi salt okunur bağlantısıyla.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { yasalMetinKodlari } from "../../../kayitlar/yasal-metinler.ts";
import { baglan, type Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { yasalAdresi } from "../../../vitrin/adresler.ts";
import { degisikligiKaydet } from "../../degisiklik-kaydi/servis.ts";
import { duzenServisi } from "../../duzen/servis.ts";
import { yoneticiIkiAsama } from "../../ekip/model.ts";
import { tamYetkiliYoneticiAc } from "../../ekip/servis.ts";
import { epostaKayitlari } from "../../eposta/model.ts";
import { magazaBilgileriniDegistir } from "../../magaza-ayarlari/bilgiler.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { menuEkle, ogeEkle } from "../../menu/servis.ts";
import { siparisAyarlari } from "../../siparis/ayarlar.ts";
import { yasalMetinSurumleri } from "../../yasal-metinler/model.ts";
import { yasalMetinDurumu } from "../../yasal-metinler/servis.ts";
import { acilisOlcumu, bildirimAlicilariOzeti, saltOkunurAdres } from "../olcum.ts";

const site = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);
const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

const bilgiler = {
  magazaAdi: "Deneme Dükkânı",
  iletisimEpostasi: "iletisim@deneme.test",
  iletisimTelefonu: "0312 000 00 00",
  magazaAdresi: {
    ulke: "TR",
    il: "TR-06",
    ilce: "TR-06-007",
    adres: "Deneme Sokak No: 1",
    postaKodu: "06420",
  },
  sosyalHesaplar: [],
  saticiBilgileri: {
    ulke: "TR",
    isletmeTuru: "sirket" as const,
    unvan: "Deneme Ticaret A.Ş.",
    vergiDairesi: "Kavaklıdere",
    vergiNumarasi: "1111111114",
    mersisNumarasi: "",
    ticaretSicilNumarasi: "",
    kepAdresi: "",
  },
};

let bos: { vt: Veritabani; okuma: Veritabani };
let dolu: { vt: Veritabani; okuma: Veritabani };
const silinecekler: (() => Promise<void>)[] = [];

// Sitenin yazılabilir bağlantısı ve kontrolün salt okunur bağlantısı. Mağaza ayarları ve düzen sitenin ilk
// açılışındaki gibi bir kez okunarak yazılır (canlı sitede açılış bunu çoktan yapmıştır).
const siteAc = async (ad: string) => {
  const acilan = await denemeSitesiAc(ad);
  const okuma = baglan(saltOkunurAdres(acilan.baglantiAdresi));
  silinecekler.push(async () => {
    await okuma.$client.end();
    await acilan.sil();
  });
  await siteninServisi(site).oku(acilan.vt);
  await duzenServisi(() => site).cizilecekBolumler(acilan.vt, "alt-kisim");
  return { vt: acilan.vt, okuma };
};

beforeAll(async () => {
  vi.stubEnv("SITE_ADRESI", "");
  bos = await siteAc("acilis-bos");
  dolu = await siteAc("acilis-dolu");
  const { vt } = dolu;
  await magazaBilgileriniDegistir(vt, site, yonetici(), bilgiler);
  // Yasal metinlerin sürüm 1'i ilk okumada yazılır.
  await yasalMetinDurumu(vt, site);
  await siteninServisi(site).degistir(vt, yonetici(), {
    kargoUcreti: 4_990,
    kargoyaVermeSuresi: 2,
  });
  // Alt kısımda yasal bağlantılar: biri sitenin tam adresiyle.
  const menu = await menuEkle(vt, yonetici(), { kod: "yasal", ad: "Yasal", tur: "elle" });
  const ust = await ogeEkle(vt, yonetici(), menu, { metin: "Yasal", hedef: { tur: "baslik" } });
  for (const [sira, kod] of yasalMetinKodlari.entries()) {
    const adres =
      sira === 0
        ? `${site.kimlik.adresler.canli ?? site.kimlik.adresler.deneme}${yasalAdresi(kod)}`
        : yasalAdresi(kod);
    await ogeEkle(vt, yonetici(), menu, { metin: kod, ust, hedef: { tur: "adres", adres } });
  }
  await duzenServisi(() => site).bolumEkle(vt, yonetici(), "alt-kisim", {
    tur: "baglanti-sutunlari",
    degerler: { menu: "yasal" },
  });
  await vt.insert(epostaKayitlari).values({
    alici: "deneme@deneme.test",
    // Panelin deneme e-postası seçilen e-postanın şablonuyla gider.
    sablon: "siparis-alindi",
    durum: "gonderildi",
    gonderilme_zamani: new Date("2026-11-30T09:00:00Z"),
  });
  // Davetle açılmış, iki aşamalı girişi kurulu mağaza sahibi ve davetsiz, kurulumsuz altyapı sahibi.
  const sahip = await tamYetkiliYoneticiAc(
    vt,
    { eposta: "sahip@deneme.test", sifre: "x".repeat(24), acilisYolu: "davet" },
    yonetici(),
  );
  await tamYetkiliYoneticiAc(
    vt,
    { eposta: "altyapi@deneme.test", sifre: "x".repeat(24) },
    yonetici(),
  );
  await vt.transaction((islem) =>
    degisikligiKaydet(islem, {
      kim: { tur: "yonetici", kimlik: sahip.hesapKimligi },
      islem: "yonetici-daveti.kabul-edildi",
      kayit: { tur: "yonetici-daveti", kimlik: randomUUID() },
      eski: null,
      yeni: null,
    }),
  );
  await vt.insert(yoneticiIkiAsama).values({
    yonetici_kimligi: sahip.hesapKimligi,
    sifreli_gizli: "x",
    son_kod_adimi: 0,
    onay_zamani: new Date(),
  });
}, 120_000);
afterAll(async () => {
  for (const sil of silinecekler) await sil();
});

describe("açılış ölçümü", () => {
  it("kontrolün bağlantısı veritabanında salt okunurdur", async () => {
    // Sitenin kullanıcısının yazabildiği bir tabloya yazma (yazılabilir bağlantı geçer, kontrolünkü geçmez).
    const satir = { alici: "a@deneme.test", sablon: "deneme", durum: "bekliyor" };
    await bos.vt.insert(epostaKayitlari).values(satir);
    const hata = await bos.okuma
      .insert(epostaKayitlari)
      .values(satir)
      .then(
        () => undefined,
        (yakalanan: unknown) => yakalanan,
      );
    expect(String((hata as { cause?: unknown })?.cause)).toMatch(/read-only transaction/);
  });

  it("boş mağazada bilgiler eksik, metinlerin sürümü yok, hiçbir şey girilmemiş; ölçüm bir şey yazmaz", async () => {
    const olcum = await acilisOlcumu(bos.okuma, site);
    expect(olcum.eksikBilgiler).toEqual(
      expect.arrayContaining([
        "saticiUnvani",
        "saticiAdresi",
        "telefon",
        "eposta",
        "vergiDairesi",
        "vergiNumarasi",
      ]),
    );
    expect(olcum.eksikBilgiler).not.toContain("mersisNumarasi");
    expect(olcum.yasalMetinler.every((m) => !m.surumVar && m.sablonYok === null)).toBe(true);
    expect(olcum.altKisimAdresleri).toEqual([]);
    expect(olcum.girilenKargoAyarlari).toEqual([]);
    expect(olcum.sonGonderilenEposta).toBeNull();
    expect(olcum.ornekUrunSayisi).toBe(0);
    expect(olcum.magazaSahipleri).toEqual([]);
    expect(olcum.kullanilabilirYontemSayisi).toBeGreaterThanOrEqual(0);
    // Metinlerin sürümü hâlâ yok (ölçüm okumadı, yazmadı).
    expect((await acilisOlcumu(bos.okuma, site)).yasalMetinler.some((m) => m.surumVar)).toBe(false);
  });

  it("doldurulmuş mağazada her ölçüm tamam", async () => {
    const olcum = await acilisOlcumu(dolu.okuma, site);
    expect(olcum.eksikBilgiler).toEqual([]);
    expect(olcum.caymaSuresiGun).toBe(14);
    expect(olcum.yasalMetinler.every((m) => m.surumVar && m.sablonYok === false)).toBe(true);
    expect(olcum.yasalMetinler.every((m) => m.eksikler?.length === 0)).toBe(true);
    expect(new Set(olcum.altKisimAdresleri)).toEqual(new Set(yasalMetinKodlari.map(yasalAdresi)));
    expect(olcum.girilenKargoAyarlari).toEqual(["kargoUcreti", "kargoyaVermeSuresi"]);
    expect(olcum.sonGonderilenEposta).toBe("2026-11-30T09:00:00.000Z");
    expect(olcum.magazaSahipleri).toHaveLength(2);
    expect(olcum.magazaSahipleri).toContainEqual({
      davetle: true,
      ikiAsama: true,
      acilisYolu: "davet",
    });
    expect(olcum.magazaSahipleri).toContainEqual({
      davetle: false,
      ikiAsama: false,
      acilisYolu: "sunucu",
    });
    // Kart 0383: metinler bugünkü şablondan, alıcılar tam yetkili yöneticiler (ayar boş).
    expect(olcum.yasalMetinler.every((m) => m.sonKaynak === "sablon")).toBe(true);
    expect(olcum.yasalMetinler.every((m) => m.sablonunYeniSurumuVar === false)).toBe(true);
    expect(olcum.bildirimAlicilari).toEqual([
      { kisaltilmis: "a***@deneme.test", alanAdi: "deneme.test" },
      { kisaltilmis: "s***@deneme.test", alanAdi: "deneme.test" },
    ]);
    expect(olcum.bildirimAlicilariOzeti).toBe(
      bildirimAlicilariOzeti(["sahip@deneme.test", "altyapi@deneme.test"]),
    );
    // Ölçümde tam adres yok (kişisel veri).
    expect(JSON.stringify(olcum)).not.toMatch(/sahip@|altyapi@/);
  });

  it("şablonun yeni sürümü metnin son kaynağıyla söylenir (kart 0383)", async () => {
    const ayri = await siteAc("acilis-sablon");
    // Eski şablondan alınmış metin ve eski şablonun üstüne mağaza sahibinin yazdığı metin.
    await ayri.vt.insert(yasalMetinSurumleri).values([
      {
        metin: "kvkk-aydinlatma",
        sira: 1,
        sablon: "<p>Eski</p>",
        kaynak: "sablon",
        sablon_surumu: "tr-0",
      },
      {
        metin: "cerez-politikasi",
        sira: 1,
        sablon: "<p>Eski</p>",
        kaynak: "sablon",
        sablon_surumu: "tr-0",
      },
      {
        metin: "cerez-politikasi",
        sira: 2,
        sablon: "<p>Kendi</p>",
        kaynak: "magaza",
        sablon_surumu: null,
      },
    ]);
    const olcum = await acilisOlcumu(ayri.okuma, site);
    const metin = (kod: string) => olcum.yasalMetinler.find((m) => m.kod === kod);
    expect(metin("kvkk-aydinlatma")).toMatchObject({
      sonKaynak: "sablon",
      sablonunYeniSurumuVar: true,
    });
    expect(metin("cerez-politikasi")).toMatchObject({
      sonKaynak: "magaza",
      sablonunYeniSurumuVar: true,
    });
    // Sürümü olmayan metinde bilinmez.
    expect(metin("mesafeli-satis")).toMatchObject({ sonKaynak: null, sablonunYeniSurumuVar: null });
  }, 60_000);

  it("ayardaki alıcılar tam yetkili yöneticilerin yerine geçer, tekrar ve harf büyüklüğü sayılmaz (kart 0383)", async () => {
    const ayri = await siteAc("acilis-alici");
    await siparisAyarlari(site).yoneticiBildirimleriniKaydet(ayri.vt, yonetici(), {
      alicilar: "Satis@Magaza.com.tr, deniz@posta.ornek.net",
      kapalilar: [],
    });
    await tamYetkiliYoneticiAc(
      ayri.vt,
      { eposta: "sahip@deneme.test", sifre: "x".repeat(24) },
      yonetici(),
    );
    const olcum = await acilisOlcumu(ayri.okuma, site);
    expect(olcum.bildirimAlicilari.map((a) => a.alanAdi)).toEqual([
      "posta.ornek.net",
      "magaza.com.tr",
    ]);
    expect(olcum.bildirimAlicilariOzeti).toBe(
      bildirimAlicilariOzeti(["satis@magaza.com.tr", "deniz@posta.ornek.net"]),
    );
  }, 60_000);
});
