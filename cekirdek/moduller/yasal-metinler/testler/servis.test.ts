// Yasal metinlerin sitenin bilgileriyle dolması ve eksik bilgi denetimi, gerçek veritabanıyla (kart 0063, karar 0216).
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import trSablonlari from "../../../bolgeler/yasal/tr.json" with { type: "json" };
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { yasalMetinKodlari } from "../../../kayitlar/yasal-metinler.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { magazaBilgileriniDegistir } from "../../magaza-ayarlari/bilgiler.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import {
  adresAdindanYasalMetin,
  onayinMetni,
  onayMetniniKaydet,
  sablonYokSurumu,
  yasalBilgileriOku,
  yasalMetinDurumu,
  yasalMetniOku,
} from "../servis.ts";

const site = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);
const demo: Site = { ...site, kimlik: { ...site.kimlik, tur: "demo" } };
const sablonsuz: Site = { ...site, ayarlar: { ...site.ayarlar, satisUlkeleri: ["DE"] } };
const videosuz: Site = { ...site, ayarlar: { ...site.ayarlar, videoSiteleri: [] } };
const epostali: Site = { ...site, ayarlar: { ...site.ayarlar, epostaHizmeti: "resend" } };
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
    unvan: "Deneme <b>Ticaret</b> A.Ş.",
    vergiDairesi: "Kavaklıdere",
    vergiNumarasi: "1111111114",
    mersisNumarasi: "0111111111400015",
    ticaretSicilNumarasi: "",
    kepAdresi: "",
  },
};

let bos: Veritabani;
let dolu: Veritabani;
let sablonsuzVt: Veritabani;
const silinecekler: (() => Promise<void>)[] = [];
beforeAll(async () => {
  vi.stubEnv("SITE_ADRESI", "");
  const a = await denemeSitesiAc("yasal-bos");
  const b = await denemeSitesiAc("yasal-dolu");
  const c = await denemeSitesiAc("yasal-sablonsuz");
  bos = a.vt;
  dolu = b.vt;
  sablonsuzVt = c.vt;
  silinecekler.push(a.sil, b.sil, c.sil);
  await magazaBilgileriniDegistir(dolu, site, yonetici(), bilgiler);
}, 60_000);
afterAll(async () => {
  vi.unstubAllEnvs();
  for (const sil of silinecekler) await sil();
});

describe("eksik bilgi denetimi", () => {
  it("bilgileri girilmemiş gerçek mağazada kırmızı; eksikler kayıt sırasıyla, mağaza adı kimlikten", async () => {
    const durum = await yasalMetinDurumu(bos, site);
    expect(durum.kirmizi).toBe(true);
    expect(durum.eksikBilgiler).toEqual([
      "saticiUnvani",
      "saticiAdresi",
      "telefon",
      "eposta",
      "vergiDairesi",
      "vergiNumarasi",
    ]);
    expect(durum.metinler.map((m) => m.kod)).toEqual(yasalMetinKodlari);
    const mesafeli = durum.metinler.find((m) => m.kod === "mesafeli-satis");
    expect(mesafeli?.eksikler).toContain("saticiUnvani");
    expect(mesafeli?.sablonYok).toBe(false);
  });

  it("aynı eksiklerle demo sitede kırmızı değil", async () => {
    const durum = await yasalMetinDurumu(bos, demo);
    expect(durum.kirmizi).toBe(false);
    expect(durum.eksikBilgiler.length).toBeGreaterThan(0);
  });

  it("bilgileri girilmiş mağazada eksik yok, kırmızı değil", async () => {
    const durum = await yasalMetinDurumu(dolu, site);
    expect(durum.eksikBilgiler).toEqual([]);
    expect(durum.kirmizi).toBe(false);
  });

  it("şablonu olmayan ülkede metin yok, gerçek mağazada kırmızı, onayın sürümü şablonsuz olduğunu söyler", async () => {
    const durum = await yasalMetinDurumu(sablonsuzVt, sablonsuz);
    expect(durum.metinler.every((m) => m.sablonYok)).toBe(true);
    expect(durum.kirmizi).toBe(true);
    expect(await yasalMetniOku(sablonsuzVt, sablonsuz, "kvkk-aydinlatma")).toBeNull();
    expect(
      await sablonsuzVt.transaction((islem) =>
        onayMetniniKaydet(islem, sablonsuz, "uyelik-sozlesmesi"),
      ),
    ).toEqual({ metinSurumu: sablonYokSurumu, metinKopyasi: null });
  });
});

describe("metnin dolması", () => {
  it("satıcı ve mağaza bilgileri kaçırılarak, adres il ve ilçe adıyla; boş isteğe bağlı bilgi görünmez", async () => {
    const metin = await yasalMetniOku(dolu, site, "mesafeli-satis");
    expect(metin?.html).toContain("Deneme &lt;b&gt;Ticaret&lt;/b&gt; A.Ş.");
    expect(metin?.html).not.toContain("<b>Ticaret");
    expect(metin?.html).toContain("Deneme Sokak No: 1");
    expect(metin?.html).toContain("Çankaya");
    expect(metin?.html).toContain("Ankara");
    expect(metin?.html).toContain("MERSİS numarası: 0111111111400015");
    expect(metin?.html).not.toContain("Ticaret sicil");
    expect(metin?.html).not.toContain("KEP");
    expect(metin?.html).not.toContain("[");
    expect(metin?.baslik).toBe("Mesafeli satış sözleşmesi");
    expect(metin?.basliklar.length).toBeGreaterThanOrEqual(4);
  });

  it("süreler ve iade kargosu sitenin ayarından; ayar değişince metin değişir", async () => {
    const ilk = await yasalBilgileriOku(dolu, site);
    expect(ilk).toMatchObject({
      kargoyaVermeSuresi: "1 iş günü",
      iadeTalebiSuresi: "14 gün",
      iadeKargosu: "satıcı",
      siteAdresi: "https://deneme.example",
      videoSiteleri: "YouTube ve Vimeo",
    });
    expect(ilk.saklamaSuresi).toMatch(/^\d+ yıl$/);
    await siteninServisi(site).degistir(dolu, yonetici(), { kargoyaVermeSuresi: 3 });
    expect((await yasalMetniOku(dolu, site, "on-bilgilendirme"))?.html).toContain(
      "en geç 3 iş günü içinde",
    );
    await siteninServisi(site).degistir(dolu, yonetici(), { kargoyaVermeSuresi: 0 });
    expect((await yasalBilgileriOku(dolu, site)).kargoyaVermeSuresi).toBe("aynı gün");
  });

  it("video sitesi kapalıysa çerez politikasında video bölümü yok", async () => {
    expect((await yasalMetniOku(dolu, site, "cerez-politikasi"))?.html).toContain(
      "YouTube ve Vimeo",
    );
    const videosuzMetin = await yasalMetniOku(dolu, videosuz, "cerez-politikasi");
    expect(videosuzMetin?.html).not.toContain("YouTube");
    expect(videosuzMetin?.eksikler).toEqual([]);
  });

  // Kart 0060, karar 0225: e-posta hizmeti olan sitede aydınlatma metni hizmetin verileri sakladığı ülkeyi yazar.
  it("e-posta hizmeti olan sitede aydınlatma metni hizmetin ülkesini yazar, olmayanda cümle yok", async () => {
    expect(site.ayarlar.epostaHizmeti).toBeUndefined();
    expect((await yasalBilgileriOku(dolu, site)).epostaHizmetiUlkesi).toBeUndefined();
    const hizmetsiz = await yasalMetniOku(dolu, site, "kvkk-aydinlatma");
    expect(hizmetsiz?.html).not.toContain("e-posta hizmetiyle");
    expect(hizmetsiz?.eksikler).toEqual([]);
    expect((await yasalBilgileriOku(dolu, epostali)).epostaHizmetiUlkesi).toBe(
      "Amerika Birleşik Devletleri",
    );
    const hizmetli = await yasalMetniOku(dolu, epostali, "kvkk-aydinlatma");
    expect(hizmetli?.html).toContain("bir e-posta hizmetiyle gönderilir");
    expect(hizmetli?.html).toContain(
      "Hizmetin verileri sakladığı ülke: Amerika Birleşik Devletleri.",
    );
    expect(hizmetli?.eksikler).toEqual([]);
  });

  it("ilk okumada şablon bir kez sürüm 1 olarak yazılır; onay satırı sürümün kimliğini ve dolu metnin kopyasını alır", async () => {
    const ilk = await yasalMetniOku(dolu, site, "uyelik-sozlesmesi");
    const ikinci = await yasalMetniOku(dolu, site, "uyelik-sozlesmesi");
    const son = trSablonlari["uyelik-sozlesmesi"].surumler.at(-1);
    expect(ilk?.surum).toMatchObject({
      sira: 1,
      kaynak: "sablon",
      sablon_surumu: `tr-${son?.surum}`,
    });
    expect(ikinci?.surum.kimlik).toBe(ilk?.surum.kimlik);
    const onay = await dolu.transaction((islem) =>
      onayMetniniKaydet(islem, site, "uyelik-sozlesmesi"),
    );
    expect(onay.metinSurumu).toBe(ilk?.surum.kimlik);
    expect(await onayinMetni(dolu, onay.metinKopyasi ?? "")).toBe(ilk?.html);
    // Aynı dolu metin ikinci kez yazılmaz.
    const tekrar = await dolu.transaction((islem) =>
      onayMetniniKaydet(islem, site, "uyelik-sozlesmesi"),
    );
    expect(tekrar.metinKopyasi).toBe(onay.metinKopyasi);
    // Pazarlama izni ticari ileti metnine bağlıdır (kart 0371): sürümü ve dolu metni.
    const ticari = await dolu.transaction((islem) => onayMetniniKaydet(islem, site, "pazarlama"));
    const ticariMetni = await yasalMetniOku(dolu, site, "ticari-ileti");
    expect(ticari.metinSurumu).toBe(ticariMetni?.surum.kimlik);
    expect(await onayinMetni(dolu, ticari.metinKopyasi ?? "")).toBe(ticariMetni?.html);
  });

  it("adres adından metin; bilinmeyen ad yok", () => {
    expect(adresAdindanYasalMetin("kvkk-aydinlatma")).toBe("kvkk-aydinlatma");
    expect(adresAdindanYasalMetin("mesafeli-satis-sozlesmesi")).toBe("mesafeli-satis");
    expect(adresAdindanYasalMetin("mesafeli-satis")).toBeUndefined();
    expect(adresAdindanYasalMetin("constructor")).toBeUndefined();
  });
});
