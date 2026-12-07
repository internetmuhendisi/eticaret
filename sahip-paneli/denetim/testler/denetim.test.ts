// Haftalık denetimin raporları gerçek veritabanıyla (kart 0425): uç yalnız anahtarla ve şemadan önce anahtarı sorarak
// kaydeder, aynı rapor bir kez yazılır; e-posta her rapor için bir kez gider, gidemeyen yeniden denenir; "rapor
// gelmedi" kuralı, liste ve temizlik. Yerel veritabanı kutusu açık olmalı (pnpm veritabani-baslat).
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { EpostaIletisi } from "../../../cekirdek/moduller/eposta/gonderici";
import { baglan, baglantiyiKapat, type Veritabani } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { raporuGonder } from "../../../komutlar/denetim-raporu-gonder.mts";
import { denetimKarari } from "../../bekci/kurallar";
import { sahipEpostalari } from "../../eposta-teslimi/model";
import { olayiIsle } from "../../eposta-teslimi/servis";
import { sahipHesabiAc } from "../../hesap";
import {
  denetimAnahtariTutuyorMu,
  denetimRaporuIndirUcu,
  denetimRaporuUcu,
} from "../../kapi/denetim";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";
import { denetimEpostasi } from "../eposta";
import { beklenenCalisma, gelmeyenCalismalar, raporGeldiMi } from "../kural";
import { denetimRaporlari } from "../model";
import type { Rapor, RaporBulgusu } from "../rapor-bicimi";
import {
  denetimAyari,
  raporEpostalariniGonder,
  raporlariTemizle,
  raporSatirlari,
  raporuKaydet,
  sonRaporAni,
} from "../servis";
import { denetimEkraniVerisi, raporEpostasi } from "../veri";

const ad = `sahip_denetim_${randomBytes(4).toString("hex")}`;
const vtSifresi = randomBytes(24).toString("base64url");
const hesap = `sahip-${randomBytes(3).toString("hex")}@ornek.test`;
const anahtar = randomBytes(32).toString("base64url");
let vt: Veritabani;
const eskiAdres = process.env["VERITABANI_ADRESI"];
const eskiAnahtar = process.env["DENETIM_RAPOR_ANAHTARI"];

const bulgu = (ek: Partial<RaporBulgusu> = {}): RaporBulgusu => ({
  anahtar: `bozma:${randomBytes(3).toString("hex")}`,
  onem: "orta",
  bakis: "kural-uyumu",
  parca: "belge-denetimi",
  baslik: "Bayat belge",
  kanit: ["kurallar dosyası eski adı anıyor"],
  guvenlik: false,
  okuyarakBulundu: false,
  durum: "yeni",
  kart: { tur: "var", no: "0429" },
  ...ek,
});

let sira = 0;
const rapor = (ek: Partial<Rapor> = {}): Rapor => {
  sira++;
  return {
    surum: 1,
    hafta: "2026-49",
    baslangic: "2026-12-06T00:00:00.000Z",
    bitis: new Date(Date.UTC(2026, 11, 6, 0, 41, sira)).toISOString(),
    kayit: "a".repeat(40),
    sonuc: "tamam",
    yapilmayanlar: [],
    calisamamaNedenleri: [],
    gunlukTemiz: true,
    bulgular: [],
    bozmalar: [],
    olcumler: {
      bozma: { toplam: 20, kirmizi: 20, kayip: 0, bayat: 0, olculemedi: 0, yapilmadi: 0 },
      hat: { okunan: 18, okunamayan: 0 },
      mekanikDenetim: 24,
      okunanKurallar: [],
    },
    maliyet: { sureSn: 2460 },
    ...ek,
  };
};

const istek = (uc: (i: Request) => Promise<Response>, govde: unknown, yetki?: string) =>
  uc(
    new Request("https://sahip.test/kapi/herkese-acik/denetim-raporu", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.98.0.${++sira % 250}`,
        ...(yetki === undefined ? {} : { authorization: yetki }),
      },
      body: JSON.stringify(govde),
    }),
  );
const zarf = async (y: Response) =>
  (await y.json()) as {
    basarili: boolean;
    veri?: { durum: string; kimlik: string };
    hata?: { kod: string };
  };

beforeAll(async () => {
  await denemeVeritabaniAc(ad, vtSifresi);
  const sahipAdresi = adres(ad, vtSifresi, ad);
  vt = baglan(sahipAdresi);
  await sahipVeritabaniniGuncelle(vt);
  await sahipHesabiAc(vt, { eposta: hesap, sifre: "deneme-sifresi-0425-uzun" });
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = sahipAdresi;
  process.env["DENETIM_RAPOR_ANAHTARI"] = anahtar;
});

afterAll(async () => {
  await baglantiyiKapat();
  process.env["VERITABANI_ADRESI"] = eskiAdres;
  if (eskiAnahtar === undefined) delete process.env["DENETIM_RAPOR_ANAHTARI"];
  else process.env["DENETIM_RAPOR_ANAHTARI"] = eskiAnahtar;
  await vt?.$client.end();
  await denemeVeritabaniniKaldir(ad);
});

beforeEach(async () => {
  await vt.delete(denetimRaporlari);
  await vt.delete(sahipEpostalari);
});

describe("rapor ucu", () => {
  it("anahtarsız, yanlış anahtarla ve biçimsiz başlıkla oturum-yok; hiçbir şey yazılmaz", async () => {
    for (const yetki of [undefined, `Bearer ${anahtar}x`, anahtar, `Basic ${anahtar}`, "Bearer "]) {
      const y = await istek(denetimRaporuUcu, rapor(), yetki);
      expect((await zarf(y)).hata?.kod).toBe("oturum-yok");
    }
    expect(await vt.select().from(denetimRaporlari)).toHaveLength(0);
  });

  it("anahtar şemadan önce sorulur: anahtarsız bozuk gövde doğrulama hatası almaz", async () => {
    const y = await istek(denetimRaporuUcu, { bozuk: true });
    expect((await zarf(y)).hata?.kod).toBe("oturum-yok");
  });

  it("sunucuda anahtar yoksa doğru görünen anahtar da geçmez", async () => {
    delete process.env["DENETIM_RAPOR_ANAHTARI"];
    try {
      const y = await istek(denetimRaporuUcu, rapor(), "Bearer ");
      expect((await zarf(y)).hata?.kod).toBe("oturum-yok");
      expect(denetimAnahtariTutuyorMu(`Bearer ${anahtar}`, undefined)).toBe(false);
    } finally {
      process.env["DENETIM_RAPOR_ANAHTARI"] = anahtar;
    }
  });

  it("anahtarla bozuk rapor doğrulama hatası alır, yazılmaz", async () => {
    const y = await istek(denetimRaporuUcu, { ...rapor(), surum: 2 }, `Bearer ${anahtar}`);
    expect((await zarf(y)).hata?.kod).toBe("dogrulama");
    expect(await vt.select().from(denetimRaporlari)).toHaveLength(0);
  });

  it("geçerli rapor kaydedilir; aynısı ikinci kez yeni satır yazmaz", async () => {
    const r = rapor({ bulgular: [bulgu({ onem: "kritik" }), bulgu({ durum: "duzelen" })] });
    const ilk = await zarf(await istek(denetimRaporuUcu, r, `Bearer ${anahtar}`));
    expect(ilk.veri?.durum).toBe("kaydedildi");
    const ikinci = await zarf(await istek(denetimRaporuUcu, r, `Bearer ${anahtar}`));
    expect(ikinci.veri).toEqual({ durum: "vardi", kimlik: ilk.veri?.kimlik });
    const satirlar = await raporSatirlari(vt);
    expect(satirlar).toHaveLength(1);
    expect(satirlar[0]?.sayilar).toMatchObject({
      kritik: 1,
      orta: 0,
      duzelen: 1,
      yeni: 1,
      bozma: 20,
    });
    expect(satirlar[0]?.eposta).toBe("bekliyor");
  });

  it("sınırı aşan gövde okunmaz, yazılmaz", async () => {
    const r = rapor({
      bulgular: Array.from({ length: 200 }, () =>
        bulgu({ kart: { tur: "yeni", no: "0500", ad: "x", metin: "a".repeat(19_000) } }),
      ),
    });
    const y = await istek(denetimRaporuUcu, r, `Bearer ${anahtar}`);
    expect(y.status).toBe(413);
    expect(await vt.select().from(denetimRaporlari)).toHaveLength(0);
  });

  it("indirme ucu oturumsuz isteği reddeder", async () => {
    const { kimlik } = await raporuKaydet(vt, rapor());
    const y = await denetimRaporuIndirUcu(
      new Request(`https://sahip.test/kapi/herkese-acik/denetim-raporu-indir?kimlik=${kimlik}`),
    );
    expect((await zarf(y)).hata?.kod).toBe("oturum-yok");
  });
});

describe("gönderen ve uç birlikte", () => {
  it("denetimin gönderme betiği raporu gerçek HTTP ile kaydettirir; tekrarı ve yanlış anahtarı ayrı sonuç alır", async () => {
    const sunucu = createServer(async (gelen, giden) => {
      const parcalar: Buffer[] = [];
      for await (const p of gelen) parcalar.push(p as Buffer);
      const yanit = await denetimRaporuUcu(
        new Request(`http://127.0.0.1${gelen.url}`, {
          method: gelen.method ?? "POST",
          headers: gelen.headers as Record<string, string>,
          body: Buffer.concat(parcalar),
        }),
      );
      giden.writeHead(yanit.status, { "content-type": "application/json" });
      giden.end(Buffer.from(await yanit.arrayBuffer()));
    });
    await new Promise<void>((t) => sunucu.listen(0, "127.0.0.1", t));
    const kok = `http://127.0.0.1:${(sunucu.address() as AddressInfo).port}`;
    try {
      const govde = JSON.stringify(rapor({ bulgular: [bulgu()] }));
      expect(await raporuGonder(govde, kok, anahtar)).toBe("gonderildi");
      expect(await raporuGonder(govde, kok, anahtar)).toBe("gonderildi");
      expect(await raporuGonder(govde, kok, `${anahtar}x`)).toMatch(/^reddedildi 4\d\d$/);
      expect(await raporSatirlari(vt)).toHaveLength(1);
    } finally {
      sunucu.close();
    }
  });
});

describe("e-posta", () => {
  const gonderilenler: EpostaIletisi[] = [];
  const gonder = (dusur = false) =>
    raporEpostalariniGonder(vt, {
      gonder: async (ileti) => {
        if (dusur) throw new Error("kapalı");
        gonderilenler.push(ileti);
      },
      gonderen: "bekci@posta.ornek.test",
      gonderenAdi: "denetim",
      yaz: (r, k) => denetimEpostasi(r, k, "https://sahip.ornek.test"),
    });

  beforeEach(() => {
    gonderilenler.length = 0;
  });

  it("her rapor için bir kez, hesabın adresine gider; gidemeyen sonraki çalışmada yeniden denenir", async () => {
    await raporuKaydet(vt, rapor());
    expect(await gonder(true)).toEqual({ gonderilen: 0, gidemeyen: 1 });
    const [satir] = await vt.select().from(denetimRaporlari);
    expect(satir?.eposta).toBe("gidemedi");
    expect(satir?.eposta_denemesi).toBe(1);
    expect(await gonder()).toEqual({ gonderilen: 1, gidemeyen: 0 });
    expect(await gonder()).toEqual({ gonderilen: 0, gidemeyen: 0 });
    expect(gonderilenler).toHaveLength(1);
    expect(gonderilenler[0]?.kime).toBe(hesap);
  });

  it("gönderilen e-posta hizmetin kimliğiyle kaydedilir; ekran teslim durumunu gösterir (kart 0430)", async () => {
    const { kimlik } = await raporuKaydet(vt, rapor());
    const hizmetKimligi = randomUUID();
    await raporEpostalariniGonder(vt, {
      gonder: async () => ({ hizmetKimligi }),
      gonderen: "bekci@posta.ornek.test",
      gonderenAdi: "denetim",
      yaz: (r, k) => denetimEpostasi(r, k, "https://sahip.ornek.test"),
    });
    const [kayit] = await vt.select().from(sahipEpostalari);
    expect(kayit).toMatchObject({ tur: "denetim", kaynak: kimlik, hizmet_kimligi: hizmetKimligi });
    const ekran = async () =>
      (await denetimEkraniVerisi(vt, { sayfa: 1 } as never, new Date())).liste.satirlar.find(
        (s) => s.kimlik === kimlik,
      );
    expect(await ekran()).toMatchObject({ eposta: "gonderildi" });
    await olayiIsle(
      vt,
      "d1",
      JSON.stringify({
        type: "email.bounced",
        created_at: new Date().toISOString(),
        data: { email_id: hizmetKimligi },
      }),
    );
    expect(await ekran()).toMatchObject({ eposta: "geri-dondu" });
  });

  it("e-posta satırının durumu: gidemeyen ve bekleyen gönderim, teslimi bilinmeyen ve bilinen", () => {
    expect(raporEpostasi("bekliyor", undefined)).toBe("bekliyor");
    expect(raporEpostasi("gidemedi", "teslim-edildi")).toBe("gidemedi");
    expect(raporEpostasi("gonderildi", undefined)).toBe("gonderildi");
    expect(raporEpostasi("gonderildi", null)).toBe("gonderildi");
    expect(raporEpostasi("gonderildi", "teslim-edildi")).toBe("teslim-edildi");
  });

  it("deneme sınırına ulaşan rapor yeniden denenmez", async () => {
    const { kimlik } = await raporuKaydet(vt, rapor());
    await vt
      .update(denetimRaporlari)
      .set({ eposta: "gidemedi", eposta_denemesi: denetimAyari.epostaEnCokDeneme })
      .where(eq(denetimRaporlari.kimlik, kimlik));
    expect(await gonder()).toEqual({ gonderilen: 0, gidemeyen: 0 });
  });

  it("temiz hafta da e-posta alır ve 'temiz' yazar", () => {
    const e = denetimEpostasi(rapor(), "k", null);
    expect(e.konu).toBe("Denetim: hafta 49 temiz");
    expect(e.metin).toContain("temiz: 20 koruma bozuldu");
  });

  it("kritik ve yüksek bulgu satırla, ötekiler sayıyla; güvenlik bulgusunun başlığı ve kartı yazılmaz", () => {
    const r = rapor({
      bulgular: [
        bulgu({ onem: "kritik", guvenlik: true, baslik: "Görevli fiyatı değiştirebiliyor" }),
        bulgu({
          onem: "yuksek",
          baslik: "Sebepsiz düşen test",
          kart: { tur: "var", no: "0067" },
          durum: "suren",
        }),
        bulgu({ onem: "dusuk", baslik: "Bayat belge <b>" }),
        bulgu({ durum: "duzelen" }),
      ],
    });
    const e = denetimEpostasi(r, "abc", "https://sahip.ornek.test");
    expect(e.konu).toBe("Denetim: hafta 49 · 1 kritik bulgu");
    expect(e.metin).not.toContain("Görevli fiyatı");
    expect(e.metin).toContain("Bir güvenlik ya da yetki bulgusu");
    expect(e.metin).toContain("Yüksek · Sebepsiz düşen test (kart 0067) · Süren");
    expect(e.metin).not.toContain("Bayat belge");
    expect(e.metin).toContain("Orta ve düşük: 1 bulgu; geçen haftadan düzelen: 1.");
    expect(e.metin).toContain("https://sahip.ornek.test/denetim/abc");
    expect(e.html).not.toContain("<b>");
  });

  it("bozuk örnek: kanıtta ve kartın metninde gizli değer ve kişisel veri taşıyan rapor e-postaya bunları taşımaz", () => {
    const gizli = "sk-ant-api03-GIZLIDEGER0425";
    const kisi = "musteri.adi@ornek.test";
    const r = rapor({
      bulgular: [
        bulgu({
          onem: "kritik",
          kanit: [`günlükte ${gizli}`, `siparişte ${kisi}`],
          kart: { tur: "yeni", no: "0500", ad: "a", metin: `${gizli} ${kisi}` },
        }),
        bulgu({ onem: "dusuk", kanit: [kisi] }),
      ],
    });
    const e = denetimEpostasi(r, "k", "https://sahip.ornek.test");
    for (const parca of [e.konu, e.metin, e.html]) {
      expect(parca).not.toContain(gizli);
      expect(parca).not.toContain(kisi);
    }
  });

  it("çalışamayan denetim başlıkta söylenir", () => {
    const e = denetimEpostasi(
      rapor({ sonuc: "calisamadi", calisamamaNedenleri: ["okuma:sure"] }),
      "k",
      null,
    );
    expect(e.konu).toBe("Denetim: hafta 49 çalışamadı");
    expect(e.metin).toContain("okuma:sure");
    expect(e.metin).not.toContain("temiz");
  });
});

describe("rapor gelmedi", () => {
  // 2026-12-06 pazar.
  it("beklenen çalışma: pazar 00.00 UTC, 12 saatlik pay geçtikten sonra", () => {
    expect(beklenenCalisma(new Date("2026-12-06T11:59:59Z")).toISOString()).toBe(
      "2026-11-29T00:00:00.000Z",
    );
    expect(beklenenCalisma(new Date("2026-12-06T12:00:00Z")).toISOString()).toBe(
      "2026-12-06T00:00:00.000Z",
    );
    expect(beklenenCalisma(new Date("2026-12-12T23:00:00Z")).toISOString()).toBe(
      "2026-12-06T00:00:00.000Z",
    );
  });

  it("son rapor beklenen çalışmadan önceyse gelmedi; hiç rapor yoksa karar yok", () => {
    const simdi = new Date("2026-12-06T13:00:00Z");
    expect(raporGeldiMi(new Date("2026-12-06T00:41:00Z"), simdi)).toBe(true);
    expect(raporGeldiMi(new Date("2026-12-05T23:59:59Z"), simdi)).toBe(false);
    expect(raporGeldiMi(null, simdi)).toBeNull();
  });

  it("bekçinin kararı: gelmedi kırmızı, hiç rapor yoksa ve okunamadıysa ölçülemedi", () => {
    const simdi = new Date("2026-12-06T13:00:00Z");
    const g = { olcumler: null, siteler: [] };
    expect(denetimKarari({ ...g, sonDenetim: new Date("2026-11-29T01:00:00Z") }, simdi)).toEqual({
      sonuc: "sorun",
      neden: "2026-12-06 tarihli denetimin raporu gelmedi",
    });
    expect(denetimKarari({ ...g, sonDenetim: new Date("2026-12-06T01:00:00Z") }, simdi).sonuc).toBe(
      "tamam",
    );
    expect(denetimKarari({ ...g, sonDenetim: null }, simdi).sonuc).toBe("olculemedi");
    expect(denetimKarari(g, simdi).sonuc).toBe("olculemedi");
  });

  it("listede ilk rapordan sonra gelmeyen her hafta bir satır, en yeni önce", async () => {
    const simdi = new Date("2026-12-20T13:00:00Z");
    expect(
      gelmeyenCalismalar(
        [new Date("2026-11-22T00:40:00Z"), new Date("2026-12-06T00:40:00Z")],
        simdi,
      ).map((g) => g.toISOString().slice(0, 10)),
    ).toEqual(["2026-12-20", "2026-12-13", "2026-11-29"]);
    await raporuKaydet(vt, rapor({ bitis: "2026-11-22T00:40:00.000Z" }));
    await raporuKaydet(vt, rapor({ bitis: "2026-12-06T00:40:00.000Z" }));
    expect((await sonRaporAni(vt))?.toISOString()).toBe("2026-12-06T00:40:00.000Z");
    const veri = await denetimEkraniVerisi(vt, { sayfa: 1 } as never, simdi);
    expect(veri.liste.satirlar.map((s) => s.tur)).toEqual([
      "gelmedi",
      "gelmedi",
      "rapor",
      "gelmedi",
      "rapor",
    ]);
    expect(veri.gelmedi).not.toBeNull();
  });
});

describe("temizlik", () => {
  it("52 haftadan eski rapor silinir, yenisi kalır", async () => {
    const simdi = new Date("2026-12-06T13:00:00Z");
    const sinir = simdi.getTime() - denetimAyari.saklamaHafta * 7 * 86_400_000;
    await raporuKaydet(vt, rapor({ bitis: new Date(sinir - 1000).toISOString() }));
    await raporuKaydet(vt, rapor({ bitis: new Date(sinir + 1000).toISOString() }));
    await raporlariTemizle(vt, simdi);
    const kalan = await raporSatirlari(vt);
    expect(kalan.map((s) => s.raporAni.getTime())).toEqual([sinir + 1000]);
  });
});
