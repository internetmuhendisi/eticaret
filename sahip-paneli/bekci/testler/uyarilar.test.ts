// Bekçilerin çalışması gerçek veritabanıyla (kart 0400, karar 0241): raporlar, uyarının art arda iki "sorun"la açılıp
// bir e-postayla bildirilmesi, ölçülemeyenin dokunmaması, düzelince kapanıp "düzeldi" e-postası, gidemeyen e-postanın
// sonraki çalışmada gitmesi, sunucudan kalkan sitenin uyarısının kapanması, temizlik ve tek çalışma kilidi.
// Siteler, ölçümler ve e-posta sahtedir; zaman verilir. Yerel veritabanı kutusu açık olmalı.

import { randomBytes, randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { EpostaIletisi } from "../../../cekirdek/moduller/eposta/gonderici";
import { baglan, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { denetimRaporlari } from "../../denetim/model";
import { raporuKaydet } from "../../denetim/servis";
import { sahipEpostalari } from "../../eposta-teslimi/model";
import { epostayiKaydet, olayiIsle } from "../../eposta-teslimi/servis";
import { sahipHesabiAc } from "../../hesap";
import { olaylar, olayUyarilari } from "../../olaylar/model";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import type { SunucudakiSite } from "../../yoklama/kaynaklar";
import type { SaglikSonucu } from "../../yoklama/sor";
import { bekciCalistir, type CalismaGirdisi } from "../calistir";
import { bekciAyari, sunucuYeri } from "../kontroller";
import { bekciRaporlari, bekciUyarilari, hataSayimlari } from "../model";

const ad = `sahip_bekci_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const hesap = `sahip-${randomBytes(3).toString("hex")}@ornek.test`;
let vt: Veritabani;

const bas = new Date("2026-12-03T10:00:00Z");
const dakika = (n: number) => new Date(bas.getTime() + n * 60_000);

const site: SunucudakiSite = {
  anahtar: "deneme/ornek",
  ortam: "deneme",
  kodAdi: "ornek",
  etkin: 3,
  etkinSurum: "0.89.0",
  kimlik: {
    gorunenAd: "Örnek Mağaza",
    tur: "demo",
    cekirdekSurumu: "0.89.0",
    adresler: { deneme: "https://ornek.deneme.test", canli: null },
    teslimDurumu: null,
    teslimTarihi: null,
  },
  yayinlar: [],
  okunamayan: [],
};
const saglikli: SaglikSonucu = {
  durum: 200,
  govde: JSON.stringify({
    basarili: true,
    veri: { cekirdekSurumu: "0.89.0", veritabani: "ayakta" },
  }),
  sertifikaBitis: "2027-03-01T00:00:00.000Z",
};

// Sağlıklı sunucu: beklenen kutular, zamanlayıcı, sahip panelinin yayını; disk satırı testten.
const kutular = [
  "on-kapi",
  "on-kapi-yoklama",
  "hata-izleme-deneme",
  "veritabani-deneme",
  "site-deneme-ornek-3",
  "site-deneme-ornek-3-arka-plan",
  "altyapi--sahip-4",
].map((k) => `kutu ${k} running healthy`);
const olcum = (an: Date, disk: string, hata: string[] = []) =>
  [
    ...hata,
    `an ${Math.floor(an.getTime() / 1000) - 30}`,
    disk,
    "bellek 8000000 4000000",
    "yuk 1 1 1 4",
    "sahip 4",
    "zamanlayici altyapi-yedek.timer enabled active",
    ...kutular,
  ].join("\n");

// Sağlıklı yedek kaydı: iki yerin gece yedeği, dosya yedeği (site), ikinci kopyası ve provası.
const yedekler = (an: Date) =>
  [
    ["ornek", "gece"],
    ["ornek", "dosya"],
    ["ornek", "ikinci"],
    ["ornek", "prova"],
    ["altyapi--sahip", "gece"],
    ["altyapi--sahip", "ikinci"],
  ].map(([kod, tur]) => ({
    zaman: new Date(an.getTime() - 3_600_000).toISOString(),
    ortam: "deneme",
    site: kod as string,
    tur: tur as string,
    sonuc: "basarili",
    sebep: "",
    dosya: "",
    boyut: 0,
  }));

const giden: EpostaIletisi[] = [];
const calistir = (
  an: Date,
  ek: Partial<CalismaGirdisi> & { disk?: string; hata?: string[] } = {},
) =>
  bekciCalistir(vt, {
    sorular: [{ site, soru: { sonuc: "tamam", ayrinti: null, cevap: null, sureMs: 1 } }],
    saglikSor: async () => saglikli,
    epostaAyarlari: () => null,
    olcumMetni: olcum(an, ek.disk ?? "disk 40", ek.hata),
    yedekKayitlari: yedekler(an),
    gonder: async (ileti) => {
      giden.push(ileti);
    },
    gonderen: "bekci@posta.ornek.test",
    panelAdresi: "https://sahip.ornek.test",
    simdi: () => an,
    ...ek,
  });

const diskUyarilari = () =>
  vt
    .select()
    .from(bekciUyarilari)
    .then((satirlar) => satirlar.filter((u) => u.kontrol === "disk"));

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  vt = baglan(adres(ad, vtSifresi, ad));
  await sahipVeritabaniniGuncelle(vt);
  await sahipHesabiAc(vt, { eposta: hesap, sifre: randomBytes(12).toString("hex") });
});
beforeEach(async () => {
  await vt.delete(denetimRaporlari);
  await vt.delete(bekciRaporlari);
  await vt.delete(bekciUyarilari);
  await vt.delete(sahipEpostalari);
  await vt.delete(hataSayimlari);
  giden.length = 0;
});
afterAll(async () => {
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

describe("uyarının ömrü", () => {
  it("art arda iki sorunla açılır, bir e-posta gider; düzelince kapanır, düzeldi e-postası gider", async () => {
    await calistir(dakika(0), { disk: "disk 90" });
    expect(await diskUyarilari()).toEqual([]);
    const raporlar = await vt.select().from(bekciRaporlari);
    expect(raporlar.find((r) => r.kontrol === "disk")).toMatchObject({
      yer: sunucuYeri,
      sonuc: "sorun",
      neden: "disk yüzde 90 dolu",
    });

    const ikinci = await calistir(dakika(5), { disk: "disk 91" });
    expect(ikinci).toMatchObject({ durum: "bitti", acilan: 1, gonderilen: 1 });
    const [acik] = await diskUyarilari();
    expect(acik).toMatchObject({
      ilk_neden: "disk yüzde 91 dolu",
      acilis_bildirimi: "gonderildi",
      kapanma: null,
    });
    expect(giden).toHaveLength(1);
    expect(giden[0]?.kime).toBe(hesap);
    expect(giden[0]?.konu).toBe("Bekçi: Sunucu · Disk kırmızı");
    expect(giden[0]?.metin).toContain("Neden: disk yüzde 91 dolu");
    expect(giden[0]?.metin).toContain("https://sahip.ornek.test/uyarilar");

    // Sürdükçe yeni e-posta yok, son neden güncellenir; ölçülemeyen çalışma dokunmaz.
    await calistir(dakika(10), { disk: "disk 92" });
    await calistir(dakika(15), { disk: "eksik disk" });
    expect(giden).toHaveLength(1);
    expect((await diskUyarilari())[0]).toMatchObject({
      son_neden: "disk yüzde 92 dolu",
      kapanma: null,
    });

    const kapanis = await calistir(dakika(20));
    expect(kapanis).toMatchObject({ kapanan: 1, gonderilen: 1 });
    expect((await diskUyarilari())[0]).toMatchObject({
      kapanma: dakika(20),
      kapanma_nedeni: "duzeldi",
      kapanis_bildirimi: "gonderildi",
    });
    expect(giden[1]?.konu).toBe("Bekçi: Sunucu · Disk düzeldi");
    expect(giden[1]?.metin).toContain("Son görülen neden: disk yüzde 92 dolu");

    // Yeni sorun yeni uyarıdır.
    await calistir(dakika(25), { disk: "disk 90" });
    await calistir(dakika(30), { disk: "disk 90" });
    expect(await diskUyarilari()).toHaveLength(2);
  });

  it("açılan uyarı aynı işlemde olay açar; uyarı kapanınca olay açık kalır (kart 0441)", async () => {
    const olay = () =>
      vt.select().from(olaylar).where(eq(olaylar.anahtar, "sunucu-kaynagi sunucu"));
    const once = (await olay()).filter((o) => o.kapanma === null);
    await calistir(dakika(0), { disk: "disk 90" });
    await calistir(dakika(5), { disk: "disk 91" });
    const [acik] = (await olay()).filter((o) => o.kapanma === null);
    expect(acik).toMatchObject({
      baslik: "Sunucu: Disk",
      tur: "sunucu-kaynagi",
      onem: "dusuk",
      siteler: ["sunucu"],
      acan: "bekci",
    });
    if (once.length === 0) expect(acik?.fark).toEqual(dakika(5));
    const [uyari] = await diskUyarilari();
    const baglar = await vt
      .select()
      .from(olayUyarilari)
      .where(eq(olayUyarilari.olay, acik?.kimlik ?? ""));
    expect(baglar.map((b) => b.uyari)).toContain(uyari?.kimlik);
    await calistir(dakika(10));
    expect((await diskUyarilari())[0]?.kapanma).toEqual(dakika(10));
    expect((await olay()).filter((o) => o.kapanma === null)).toHaveLength(1);
  });

  it("haftalık denetimin raporu gelmeyince uyarı açılır, gelince kapanır (kart 0425)", async () => {
    const denetimUyarilari = async () =>
      (await vt.select().from(bekciUyarilari)).filter((u) => u.kontrol === "denetim");
    const raporla = (bitis: string) =>
      raporuKaydet(vt, {
        surum: 1,
        hafta: "2026-48",
        baslangic: bitis,
        bitis,
        kayit: "c".repeat(40),
        sonuc: "tamam",
        yapilmayanlar: [],
        calisamamaNedenleri: [],
        gunlukTemiz: true,
        bulgular: [],
        bozmalar: [],
        olcumler: {
          bozma: { toplam: 0, kirmizi: 0, kayip: 0, bayat: 0, olculemedi: 0, yapilmadi: 0 },
          hat: { okunan: 0, okunamayan: 0 },
          mekanikDenetim: 0,
          okunanKurallar: [],
        },
        maliyet: { sureSn: 1 },
      });
    // Hiç rapor yokken ölçülemedi: uyarı açılmaz.
    await calistir(dakika(0));
    await calistir(dakika(5));
    expect(await denetimUyarilari()).toEqual([]);
    // Son rapor 22 Kasım'da; çalışma 3 Aralık, beklenen 29 Kasım'ın raporu yok.
    await raporla("2026-11-22T00:40:00.000Z");
    await calistir(dakika(10));
    await calistir(dakika(15));
    const [acik] = await denetimUyarilari();
    expect(acik).toMatchObject({
      yer: sunucuYeri,
      son_neden: "2026-11-29 tarihli denetimin raporu gelmedi",
      kapanma: null,
    });
    expect(giden.some((e) => e.konu === "Bekçi: Sunucu · Haftalık denetim kırmızı")).toBe(true);
    await raporla("2026-11-29T06:30:00.000Z");
    await calistir(dakika(20));
    expect((await denetimUyarilari())[0]).toMatchObject({
      kapanma: dakika(20),
      kapanma_nedeni: "duzeldi",
    });
  });

  it("geri dönen e-posta uyarı açar, uyarı e-postayla gönderilmez; sonraki teslimle kapanır (kart 0430)", async () => {
    const teslimUyarilari = async () =>
      (await vt.select().from(bekciUyarilari)).filter((u) => u.kontrol === "eposta-teslimi");
    const kimlik = randomUUID();
    await epostayiKaydet(vt, {
      tur: "denetim",
      kaynak: randomUUID(),
      alici: hesap,
      hizmetKimligi: kimlik,
    });
    const olay = (tur: string, k: string, o: string) =>
      olayiIsle(
        vt,
        o,
        JSON.stringify({ type: tur, created_at: dakika(0).toISOString(), data: { email_id: k } }),
      );
    await olay("email.bounced", kimlik, "b1");
    await calistir(dakika(0));
    const ikinci = await calistir(dakika(5));
    expect(ikinci).toMatchObject({ durum: "bitti", acilan: 1, gonderilen: 0 });
    const [acik] = await teslimUyarilari();
    expect(acik).toMatchObject({ acilis_bildirimi: "gonderilmez", kapanma: null });
    expect(acik?.ilk_neden).toContain("Denetim raporu e-postası");
    expect(acik?.ilk_neden).toContain("geri döndü");
    expect(acik?.ilk_neden).not.toContain(hesap);
    expect(giden.some((e) => e.konu.includes("E-posta teslimi"))).toBe(false);

    // Sonraki gönderilen ve teslim edilen e-posta uyarıyı kapatır; kapanış da gönderilmez.
    const yeni = randomUUID();
    await vt.update(sahipEpostalari).set({ gonderim: dakika(-1) });
    await epostayiKaydet(vt, {
      tur: "uyari-acilis",
      kaynak: randomUUID(),
      alici: hesap,
      hizmetKimligi: yeni,
    });
    await olay("email.delivered", yeni, "b2");
    await calistir(dakika(10));
    expect((await teslimUyarilari())[0]).toMatchObject({
      kapanma: dakika(10),
      kapanma_nedeni: "duzeldi",
      kapanis_bildirimi: "gonderilmez",
    });
    await calistir(dakika(15));
    expect(giden.some((e) => e.konu.includes("E-posta teslimi"))).toBe(false);
  });

  it("gönderilen uyarı e-postası hizmetin kimliğiyle kaydedilir, geri dönen bildirim yeniden gönderilmez (kart 0430)", async () => {
    const kimlikler: string[] = [];
    const ek = {
      disk: "disk 90",
      gonder: async (ileti: EpostaIletisi) => {
        giden.push(ileti);
        const k = randomUUID();
        kimlikler.push(k);
        return { hizmetKimligi: k };
      },
    };
    await calistir(dakika(0), ek);
    await calistir(dakika(5), ek);
    const satirlar = await vt.select().from(sahipEpostalari);
    const [uyari] = await diskUyarilari();
    expect(satirlar).toEqual([
      expect.objectContaining({
        tur: "uyari-acilis",
        kaynak: uyari?.kimlik,
        hizmet_kimligi: kimlikler[0],
        alici: `s***@ornek.test`,
        durum: null,
      }),
    ]);
    await olayiIsle(
      vt,
      "g1",
      JSON.stringify({
        type: "email.bounced",
        created_at: dakika(5).toISOString(),
        data: { email_id: kimlikler[0] },
      }),
    );
    await calistir(dakika(10), ek);
    expect(giden).toHaveLength(1);
    expect((await diskUyarilari())[0]?.acilis_bildirimi).toBe("gonderildi");
  });

  it("e-postaların durumu okunamazsa kontrol ölçülemedi olur, çalışma düşmez (kart 0430)", async () => {
    await vt.execute(sql`alter table sahip_epostalari rename to sahip_epostalari_gizli`);
    try {
      expect(await calistir(dakika(0))).toMatchObject({ durum: "bitti" });
    } finally {
      await vt.execute(sql`alter table sahip_epostalari_gizli rename to sahip_epostalari`);
    }
    const raporlar = await vt.select().from(bekciRaporlari);
    expect(raporlar.find((r) => r.kontrol === "eposta-teslimi")).toMatchObject({
      sonuc: "olculemedi",
    });
    expect(raporlar.some((r) => r.kontrol === "disk")).toBe(true);
  });

  it("araya giren tamam ya da ölçülemedi zinciri keser", async () => {
    await calistir(dakika(0), { disk: "disk 90" });
    await calistir(dakika(5));
    await calistir(dakika(10), { disk: "disk 90" });
    expect(await diskUyarilari()).toEqual([]);
    await calistir(dakika(15), { disk: "eksik disk" });
    await calistir(dakika(20), { disk: "disk 90" });
    expect(await diskUyarilari()).toEqual([]);
    await calistir(dakika(25), { disk: "disk 90" });
    expect(await diskUyarilari()).toHaveLength(1);
  });

  it("gidemeyen e-posta nedeniyle yazılır, sonraki çalışmada gider; açılış gitmeden kapanış denenmez", async () => {
    const hatali = { gonder: async () => Promise.reject(new Error("bağlantı reddedildi")) };
    await calistir(dakika(0), { disk: "disk 90", ...hatali });
    await calistir(dakika(5), { disk: "disk 90", ...hatali });
    expect((await diskUyarilari())[0]).toMatchObject({
      acilis_bildirimi: "gidemedi",
      bildirim_hatasi: "bağlantı reddedildi",
      bildirim_denemesi: 1,
    });
    await calistir(dakika(10), { ...hatali });
    expect((await diskUyarilari())[0]).toMatchObject({
      acilis_bildirimi: "gidemedi",
      kapanis_bildirimi: "bekliyor",
      bildirim_denemesi: 2,
    });
    await calistir(dakika(15), { gonder: undefined });
    expect((await diskUyarilari())[0]).toMatchObject({ bildirim_hatasi: "gönderici yok" });
    await calistir(dakika(20));
    expect((await diskUyarilari())[0]).toMatchObject({
      acilis_bildirimi: "gonderildi",
      kapanis_bildirimi: "gonderildi",
      bildirim_hatasi: null,
    });
    expect(giden.map((e) => e.konu)).toEqual([
      "Bekçi: Sunucu · Disk kırmızı",
      "Bekçi: Sunucu · Disk düzeldi",
    ]);
  });

  it("deneme sınırını dolduran bildirim yeniden denenmez", async () => {
    await calistir(dakika(0), { disk: "disk 90", gonder: undefined });
    await calistir(dakika(5), { disk: "disk 90", gonder: undefined });
    await vt.update(bekciUyarilari).set({ bildirim_denemesi: bekciAyari.bildirimEnCokDeneme });
    await calistir(dakika(10), { disk: "disk 90" });
    expect(giden).toEqual([]);
  });

  it("sunucudan kalkan sitenin açık uyarısı site-yok ile kapanır", async () => {
    const kapali = { saglikSor: async (): Promise<SaglikSonucu> => ({ hata: "ECONNREFUSED" }) };
    await calistir(dakika(0), kapali);
    await calistir(dakika(5), kapali);
    const acik = (await vt.select().from(bekciUyarilari)).find((u) => u.kontrol === "site-acik");
    expect(acik).toMatchObject({ yer: "deneme/ornek", ilk_neden: "deneme adresi: ECONNREFUSED" });
    expect(giden[0]?.konu).toBe("Bekçi: Örnek Mağaza · Site açık kırmızı");
    await calistir(dakika(10), { sorular: [] });
    const kapanan = (await vt.select().from(bekciUyarilari)).find((u) => u.kontrol === "site-acik");
    expect(kapanan).toMatchObject({ kapanma_nedeni: "site-yok", kapanis_bildirimi: "gonderildi" });
    expect(giden.at(-1)?.konu).toBe("Bekçi: deneme/ornek artık sunucuda değil");
  });

  it("e-posta yalnız yeri, kontrolü, nedeni ve anları taşır; HTML kaçırılır", async () => {
    const hata = { saglikSor: async (): Promise<SaglikSonucu> => ({ hata: "<b>kesildi</b>" }) };
    await calistir(dakika(0), hata);
    await calistir(dakika(5), hata);
    const ileti = giden.find((e) => e.konu.includes("Site açık"));
    expect(ileti?.html).toContain("&lt;b&gt;kesildi&lt;/b&gt;");
    expect(ileti?.html).not.toContain("<b>kesildi");
    expect(ileti?.metin).toContain("3.12.2026 13:05");
    expect(ileti?.kimden).toEqual({ ad: "eticaret bekçileri", adres: "bekci@posta.ornek.test" });
  });
});

describe("hata artışı (kart 0440)", () => {
  const sorun = "0b6f7a2e-4c1d-4e8a-9f3b-1a2b3c4d5e6f";
  // Toplayıcının an satırı çalışmadan 30 saniye öncedir; sayım o anla yazılır.
  const olcumAni = (an: Date) => new Date(Math.floor(an.getTime() / 1000) * 1000 - 30_000);
  const hataSatirlari = (toplam: number, sorunSayisi = 0) => [
    `hata deneme ornek ${toplam}`,
    ...(sorunSayisi > 0 ? [`hata-sorun deneme ornek ${sorun} ${sorunSayisi}`] : []),
  ];
  const hataUyarilari = async () =>
    (await vt.select().from(bekciUyarilari)).filter((u) => u.kontrol === "hata-artisi");

  it("hata yağmuru iki turda uyarı açar, e-postası sorunun araçtaki adresini söyler; durunca kapanır", async () => {
    // Yedi gün saatte bir olay; son bir saatte beş dakikada bir sayım, artış yok.
    const gecmis = [];
    for (let s = 7 * 24; s >= 2; s--)
      gecmis.push({ yer: "deneme/ornek", an: dakika(-60 * s), toplam: 1000 - s, sorunlar: [] });
    for (let d = 70; d >= 5; d -= 5)
      gecmis.push({ yer: "deneme/ornek", an: dakika(-d), toplam: 1000, sorunlar: [] });
    await vt.insert(hataSayimlari).values(gecmis);

    await calistir(dakika(0), { hata: hataSatirlari(1300, 280) });
    expect(await hataUyarilari()).toEqual([]);
    await calistir(dakika(5), { hata: hataSatirlari(1500, 450) });
    const [acik] = await hataUyarilari();
    expect(acik).toMatchObject({
      yer: "deneme/ornek",
      acilis_bildirimi: "gonderildi",
      kapanma: null,
    });
    expect(acik?.ilk_neden).toContain("son bir saatte 500 olay (önceki 7 günde saatte ortalama 1)");
    expect(acik?.ilk_neden).toContain(`araçta /issues/issue/${sorun}/events/`);
    const eposta = giden.find((g) => g.konu.includes("Hata artışı"));
    expect(eposta?.metin).toContain(`/issues/issue/${sorun}/events/`);
    const yazilan = await vt
      .select()
      .from(hataSayimlari)
      .where(sql`an = ${olcumAni(dakika(5))}`);
    expect(yazilan).toEqual([
      {
        yer: "deneme/ornek",
        an: olcumAni(dakika(5)),
        toplam: 1500,
        sorunlar: [{ kimlik: sorun, sayi: 450 }],
      },
    ]);

    // Araç okunamazken ya da çıktısı kısmen bozukken sayım yazılmaz, uyarıya dokunulmaz.
    await calistir(dakika(10), {
      hata: ["hata deneme ornek 1600", "hata-sorun deneme ornek bozuk 3"],
    });
    expect(
      await vt
        .select()
        .from(hataSayimlari)
        .where(sql`an = ${olcumAni(dakika(10))}`),
    ).toEqual([]);
    expect((await hataUyarilari())[0]?.kapanma).toBeNull();

    // Bir saattir yeni olay yok: kapanır.
    await calistir(dakika(65), { hata: hataSatirlari(1500, 450) });
    expect((await hataUyarilari())[0]).toMatchObject({
      kapanma: dakika(65),
      kapanma_nedeni: "duzeldi",
    });
  });

  it("temizlik sekiz günden eski sayımı siler", async () => {
    await vt.insert(hataSayimlari).values([
      { yer: "deneme/ornek", an: dakika(-9 * 24 * 60), toplam: 1, sorunlar: [] },
      { yer: "deneme/ornek", an: dakika(-7 * 24 * 60), toplam: 2, sorunlar: [] },
    ]);
    await calistir(dakika(0), { hata: hataSatirlari(3) });
    expect((await vt.select().from(hataSayimlari)).map((r) => r.toplam).sort()).toEqual([2, 3]);
  });
});

describe("çalışma", () => {
  it("temizlik süresi geçen raporu ve kapanmış uyarıyı siler, açık uyarıyı bırakır", async () => {
    const eski = new Date(bas.getTime() - (bekciAyari.raporSaklamaGun + 1) * 86_400_000);
    const cokEski = new Date(bas.getTime() - (bekciAyari.uyariSaklamaGun + 1) * 86_400_000);
    await vt
      .insert(bekciRaporlari)
      .values({ kontrol: "disk", yer: "x", sonuc: "tamam", an: eski, sure_ms: 1 });
    await vt.insert(bekciUyarilari).values([
      {
        kontrol: "disk",
        yer: "kapanan",
        ilk_neden: "a",
        son_neden: "a",
        acilma: cokEski,
        kapanma: cokEski,
        kapanma_nedeni: "duzeldi",
        acilis_bildirimi: "gonderildi",
        kapanis_bildirimi: "gonderildi",
      },
      {
        kontrol: "bellek",
        yer: "sunucu",
        ilk_neden: "a",
        son_neden: "a",
        acilma: cokEski,
        acilis_bildirimi: "gonderildi",
      },
    ]);
    await calistir(dakika(0));
    expect((await vt.select().from(bekciRaporlari)).some((r) => r.yer === "x")).toBe(false);
    expect((await vt.select().from(bekciUyarilari)).map((u) => u.yer)).toEqual(["sunucu"]);
  });

  it("aralığı dolmamış kontrol bir sonraki çalışmada yeniden raporlanmaz", async () => {
    await calistir(dakika(0));
    await calistir(dakika(5));
    const sayi = (kontrol: string) =>
      vt
        .select()
        .from(bekciRaporlari)
        .then((r) => r.filter((s) => s.kontrol === kontrol).length);
    expect(await sayi("prova")).toBe(1);
    expect(await sayi("disk")).toBe(2);
  });

  it("aynı anda iki çalışmadan biri çalışır, öteki sürüyor döner", async () => {
    let birak: () => void = () => {};
    const bekle = new Promise<void>((coz) => {
      birak = coz;
    });
    let basladi: () => void = () => {};
    const basladiSozu = new Promise<void>((coz) => {
      basladi = coz;
    });
    const ilk = calistir(dakika(0), {
      saglikSor: async () => {
        basladi();
        await bekle;
        return saglikli;
      },
    });
    await basladiSozu;
    const ikinci = await calistir(dakika(0));
    birak();
    expect(ikinci).toEqual({ durum: "suruyor" });
    expect(await ilk).toMatchObject({ durum: "bitti" });
  });
});
