// Sağlık ucu gerçek veritabanıyla (kart 0013). Yerel veritabanı kutusu açık olmalı.
import { randomBytes, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import { saglikHatasi } from "../../../sahip-paneli/bekci/sunucu-kurallari.ts";
import { kimlikSemasi } from "../../ayar-semasi/kimlik.ts";
import { saglikUcu } from "../../kapi/herkese-acik/saglik.ts";
import { yoneticiIkiAsama, yoneticiler } from "../../moduller/ekip/model.ts";
import { gizliyiSifrele } from "../../moduller/oturum/iki-asama.ts";
import { cekirdekSurumu } from "../../surum.ts";
import { baglan, baglantiyiKapat, siteninVeritabani } from "../../veritabani/baglanti.ts";
import { hataIzlemeAraciniBagla, type IzlenenHata } from "../hata-katmani.ts";
import { saglikDurumu } from "../saglik.ts";

// Hiçbir şeyin dinlemediği bir port: veritabanına ulaşılamaz.
const ulasilamayanAdres = "postgres://yok@127.0.0.1:1/yok";

const saglikIstegi = () => new Request("http://yerel/kapi/herkese-acik/saglik");

// O anki anahtarla kurulu bir iki aşamalı giriş yazar (en yeni satır): ortak veritabanında öteki testlerin satırları
// başka anahtarlarla yazılmış olabilir. Hesaplar test bitince silinir: hatta tarayıcı testleri aynı veritabanını kullanır,
// kalan hesaplar panelin ekip listesinde görünür (hat 47941555370'te 375 px'te taşıyordu).
const yazilanlar: string[] = [];
const kuruluGirisYaz = async (): Promise<string> => {
  const vt = siteninVeritabani();
  const [hesap] = await vt
    .insert(yoneticiler)
    .values({ eposta: `sg-${randomUUID().slice(0, 8)}@ornek.test`, sifre_ozeti: "x" })
    .returning({ kimlik: yoneticiler.kimlik });
  if (!hesap) throw new Error("yönetici yazılamadı");
  yazilanlar.push(hesap.kimlik);
  await vt.insert(yoneticiIkiAsama).values({
    yonetici_kimligi: hesap.kimlik,
    sifreli_gizli: gizliyiSifrele("JBSWY3DPEHPK3PXP", hesap.kimlik),
    son_kod_adimi: 0,
    onay_zamani: new Date(),
  });
  return hesap.kimlik;
};

describe("sağlık ucu", () => {
  afterEach(() => vi.restoreAllMocks());
  afterAll(async () => {
    if (yazilanlar.length > 0) {
      const vt = siteninVeritabani();
      await vt
        .delete(yoneticiIkiAsama)
        .where(inArray(yoneticiIkiAsama.yonetici_kimligi, yazilanlar));
      await vt.delete(yoneticiler).where(inArray(yoneticiler.kimlik, yazilanlar));
    }
    await baglantiyiKapat();
  });

  it("veritabanı ayaktayken zarfla, durumu ve sürümüyle cevap verir", async () => {
    await kuruluGirisYaz();
    const yanit = await saglikUcu(saglikIstegi());
    expect(yanit.status).toBe(200);
    expect(await yanit.json()).toEqual({
      basarili: true,
      veri: {
        uygulama: "ayakta",
        veritabani: "ayakta",
        ikiAsamaAnahtari: "ayakta",
        cekirdekSurumu,
      },
    });
  });

  // Kart 0054: anahtar kaybolup yeniden üretilince kurulu yöneticiler giremez; sağlık bunu söyler, yayın ve denetim durur.
  describe("iki aşamalı giriş anahtarı", () => {
    it("kurulu girişi açan anahtar ayakta; başka anahtarla kapalı, cevap 200, hata kaydedilir", async () => {
      vi.spyOn(process.stderr, "write").mockImplementation(() => true);
      await kuruluGirisYaz();
      expect((await saglikDurumu()).ikiAsamaAnahtari).toBe("ayakta");
      const kayitlar: IzlenenHata[] = [];
      hataIzlemeAraciniBagla((kayit) => kayitlar.push(kayit));
      vi.stubEnv("IKI_ASAMA_ANAHTARI", randomBytes(32).toString("hex"));
      try {
        const yanit = await saglikUcu(saglikIstegi());
        // Vitrin çalışır: ön kapı siteyi bakıma almasın.
        expect(yanit.status).toBe(200);
        const govde = (await yanit.json()) as { veri: Parameters<typeof saglikHatasi>[0] };
        expect(govde.veri).toMatchObject({ veritabani: "ayakta", ikiAsamaAnahtari: "kapali" });
        expect(saglikHatasi(govde.veri, cekirdekSurumu)).toContain("iki aşamalı giriş anahtarı");
        expect(kayitlar.map((k) => k.baglam)).toContainEqual({ kaynak: "saglik-iki-asama" });
      } finally {
        hataIzlemeAraciniBagla(undefined);
        vi.unstubAllEnvs();
      }
    });

    it("anahtar hiç yoksa kapalı", async () => {
      vi.spyOn(process.stderr, "write").mockImplementation(() => true);
      await kuruluGirisYaz();
      vi.stubEnv("IKI_ASAMA_ANAHTARI", "");
      try {
        expect((await saglikDurumu()).ikiAsamaAnahtari).toBe("kapali");
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("silinmiş yöneticinin satırı ölçülmez", async () => {
      vi.spyOn(process.stderr, "write").mockImplementation(() => true);
      const anahtar = randomBytes(32).toString("hex");
      vi.stubEnv("IKI_ASAMA_ANAHTARI", anahtar);
      try {
        // Bu anahtarla yazılan tek giriş silinmiş yöneticinindir: ölçülseydi ayakta görünürdü.
        const kimlik = await kuruluGirisYaz();
        await siteninVeritabani()
          .update(yoneticiler)
          .set({ silinme_zamani: new Date() })
          .where(eq(yoneticiler.kimlik, kimlik));
        expect((await saglikDurumu()).ikiAsamaAnahtari).toBe("kapali");
      } finally {
        vi.unstubAllEnvs();
      }
    });

    it("eski çekirdeğin alanı söylemeyen cevabı yayını durdurmaz", () => {
      expect(
        saglikHatasi({ veritabani: "ayakta", cekirdekSurumu }, cekirdekSurumu),
      ).toBeUndefined();
      expect(
        saglikHatasi(
          { veritabani: "ayakta", ikiAsamaAnahtari: "ayakta", cekirdekSurumu },
          cekirdekSurumu,
        ),
      ).toBeUndefined();
    });
  });

  it("veritabanına ulaşılamazsa hizmet kullanılamıyor koduyla cevap verir", async () => {
    // Ulaşılamayan veritabanı hatası günlüğe yazılır; test çıktısını kirletmesin.
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const { VERITABANI_ADRESI: asil } = process.env;
    await baglantiyiKapat();
    Object.assign(process.env, { VERITABANI_ADRESI: ulasilamayanAdres });
    try {
      const yanit = await saglikUcu(saglikIstegi());
      expect(yanit.status).toBe(503);
      expect(await yanit.json()).toEqual({
        basarili: false,
        hata: {
          kod: "hizmet-kullanilamiyor",
          ayrinti: { uygulama: "ayakta", veritabani: "kapali", cekirdekSurumu },
        },
      });
    } finally {
      await baglantiyiKapat();
      Object.assign(process.env, { VERITABANI_ADRESI: asil });
    }
  });

  it("servis ulaşılamayan veritabanında bilinen hatayı verir", async () => {
    // Ulaşılamayan veritabanı hatası günlüğe yazılır; test çıktısını kirletmesin.
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const veritabani = baglan(ulasilamayanAdres);
    try {
      await expect(saglikDurumu(() => veritabani)).rejects.toMatchObject({
        kod: "hizmet-kullanilamiyor",
      });
    } finally {
      await veritabani.$client.end();
    }
  });

  // Kart 0050, karar 0255: ön kapı 5 saniyede bir yoklar; kesinti boyunca araca yalnız ilki gider.
  it("ulaşılamayan veritabanında art arda yoklamaların yalnız ilki hata izleme aracına gider", async () => {
    vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    const kayitlar: IzlenenHata[] = [];
    hataIzlemeAraciniBagla((kayit) => kayitlar.push(kayit));
    const veritabani = baglan(ulasilamayanAdres);
    try {
      for (let i = 0; i < 5; i++)
        await expect(saglikDurumu(() => veritabani)).rejects.toMatchObject({
          kod: "hizmet-kullanilamiyor",
        });
      expect(kayitlar).toHaveLength(1);
      expect(kayitlar[0]?.baglam).toEqual({ kaynak: "saglik" });
    } finally {
      hataIzlemeAraciniBagla(undefined);
      await veritabani.$client.end();
    }
  });

  it("çekirdek sürümü büyük.orta.küçük biçiminde", () => {
    expect(kimlikSemasi.shape.cekirdekSurumu.safeParse(cekirdekSurumu).success).toBe(true);
  });
});
