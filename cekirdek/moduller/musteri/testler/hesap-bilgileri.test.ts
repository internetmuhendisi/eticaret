// Müşterinin hesap bilgileri gerçek veritabanıyla (kart 0237):
// - Kampanya izni: bugünkü hâli en yeni onay satırıdır; verilir ve geri alınır, aynı hâle yeni satır yazılmaz,
//   aynı anda gelen iki değişiklik tek satır yazar.
// - Şifre değiştirme: yanlış şu anki şifre alanın hatasıdır ve şifreyi değiştirmez; doğruysa yeni şifre geçer,
//   eskisi geçmez, hesabın bütün eski oturumları kapanır, dönen yeni oturum çalışır, "şifreniz değişti" e-postası
//   yazılır; yanlış denemeler girişin deneme sınırına sayılır.
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { girisDenemeSiniri } from "../../../kayitlar/oturum.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kilitBekleyeniGor } from "../../../veritabani/testler/kilit-bekleyen.ts";
import { epostaKayitlari } from "../../eposta/model.ts";
import { girisYap, oturumAc, oturumuDogrula } from "../../oturum/servis.ts";
import { onayinMetni, sonYasalSurum, yasalMetniOku } from "../../yasal-metinler/servis.ts";
import { musteriler, musteriOnaylari, musteriSifreSifirlamalari } from "../model.ts";
import {
  hesapBilgileri,
  musteriKaydet,
  musteriSifreDegistir,
  pazarlamaIzniniDegistir,
} from "../servis.ts";

// Kayıt onayların sürümünü sitenin yasal metin şablonundan yazar (kart 0063).
const site = siteKlasorunuOku(
  resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler/gecerli"),
);

vi.setConfig({ testTimeout: 60_000 });

const sifre = "uzun-bir-deneme-sifresi";
const yeniSifre = "yepyeni-bir-deneme-sifresi";
const sure = 3600;

let vt: Veritabani;
let sil: () => Promise<void>;
beforeAll(async () => {
  ({ vt, sil } = await denemeSitesiAc("hesap-bilgileri"));
});
afterAll(async () => {
  await sil();
});

const musteriAc = async (pazarlamaIzni = false) => {
  const eposta = `m-${randomUUID().slice(0, 8)}@ornek.test`;
  await musteriKaydet(vt, { eposta, sifre, uyelikOnayi: true, pazarlamaIzni }, sure, site);
  const giris = await girisYap(vt, "musteri", { eposta, sifre }, sure);
  if (giris === null) throw new Error("Giriş olmadı.");
  return { eposta, kimlik: giris.hesapKimligi, anahtar: giris.anahtarlar.kisaAnahtar };
};

const pazarlamaSatirlari = async (musteri: string) =>
  vt
    .select({ verildi: musteriOnaylari.verildi })
    .from(musteriOnaylari)
    .where(and(eq(musteriOnaylari.musteri_kimligi, musteri), eq(musteriOnaylari.tur, "pazarlama")));

const hatasi = (vaat: Promise<unknown>) =>
  vaat.then(
    () => undefined,
    (hata: { kod?: string; ayrinti?: unknown }) => ({ kod: hata.kod, ayrinti: hata.ayrinti }),
  );

describe("kampanya izni", () => {
  it("kayıttaki izin okunur; verilir ve geri alınır, aynı hâle satır yazılmaz", async () => {
    const { kimlik, eposta } = await musteriAc(false);
    // Kayıtta işaretlenmemiş izin geri alınmış sayılmaz (kart 0371: Hesabım "geri aldınız" yazmaz).
    expect(await hesapBilgileri(vt, kimlik)).toEqual({
      eposta,
      pazarlamaIzni: false,
      pazarlamaZamani: expect.any(Date),
      pazarlamaGeriAlindi: false,
    });
    await pazarlamaIzniniDegistir(vt, kimlik, true, site);
    expect(await hesapBilgileri(vt, kimlik)).toMatchObject({
      pazarlamaIzni: true,
      pazarlamaGeriAlindi: false,
    });
    await pazarlamaIzniniDegistir(vt, kimlik, true, site);
    await pazarlamaIzniniDegistir(vt, kimlik, false, site);
    expect(await hesapBilgileri(vt, kimlik)).toMatchObject({
      pazarlamaIzni: false,
      pazarlamaGeriAlindi: true,
    });
    await pazarlamaIzniniDegistir(vt, kimlik, false, site);
    expect((await pazarlamaSatirlari(kimlik)).map(({ verildi }) => verildi)).toEqual(
      expect.arrayContaining([false, true, false]),
    );
    expect(await pazarlamaSatirlari(kimlik)).toHaveLength(3);
    // Hesabım'ın satırları ticari ileti metninin geçerli sürümüyle, kopyasıyla ve yeriyle (kart 0371, karar 0220).
    const ticari = await sonYasalSurum(vt, "ticari-ileti");
    const satirlar = await vt
      .select({
        verildi: musteriOnaylari.verildi,
        surum: musteriOnaylari.metin_surumu,
        kopya: musteriOnaylari.metin_kopyasi,
        kaynak: musteriOnaylari.kaynak,
        oturum: musteriOnaylari.odeme_oturumu,
      })
      .from(musteriOnaylari)
      .where(and(eq(musteriOnaylari.musteri_kimligi, kimlik), eq(musteriOnaylari.tur, "pazarlama")))
      .orderBy(musteriOnaylari.zaman);
    expect(satirlar).toEqual([
      {
        verildi: false,
        surum: ticari?.kimlik,
        kopya: expect.any(String),
        kaynak: "kayit",
        oturum: null,
      },
      {
        verildi: true,
        surum: ticari?.kimlik,
        kopya: expect.any(String),
        kaynak: "hesabim",
        oturum: null,
      },
      {
        verildi: false,
        surum: ticari?.kimlik,
        kopya: expect.any(String),
        kaynak: "hesabim",
        oturum: null,
      },
    ]);
    expect(await onayinMetni(vt, String(satirlar[1]?.kopya))).toBe(
      (await yasalMetniOku(vt, site, "ticari-ileti"))?.html,
    );
  });

  it("açık duran değişikliğin arkasındaki değişiklik kilitte bekler ve aynı hâli ikinci kez yazmaz", async () => {
    const { kimlik } = await musteriAc(false);
    let ikinci: Promise<unknown> | undefined;
    await vt.transaction(async (islem) => {
      // Birinci değişiklik kaydedilmeden durur: ikincinin okuması onu kilitten sonra görmelidir.
      await islem
        .select({ kimlik: musteriler.kimlik })
        .from(musteriler)
        .where(eq(musteriler.kimlik, kimlik))
        .for("update");
      await islem.insert(musteriOnaylari).values({
        musteri_kimligi: kimlik,
        tur: "pazarlama",
        verildi: true,
        metin_surumu: "taslak-1",
      });
      ikinci = pazarlamaIzniniDegistir(vt, kimlik, true, site);
      await kilitBekleyeniGor(vt);
    });
    await ikinci;
    // Kayıttaki "verilmedi" ve açık duran işlemin "verildi" satırı; ikinci değişiklik yazmadı.
    expect(await pazarlamaSatirlari(kimlik)).toHaveLength(2);
  });

  it("olmayan hesap okunmaz", async () => {
    expect(await hesapBilgileri(vt, randomUUID())).toBeNull();
  });
});

describe("şifre değiştirme", () => {
  it("yanlış şu anki şifre alanın hatasıdır, şifre değişmez, oturum açık kalır", async () => {
    const { kimlik, eposta, anahtar } = await musteriAc();
    expect(
      await hatasi(
        musteriSifreDegistir(
          vt,
          kimlik,
          { mevcutSifre: "yanlis-sifre-12", yeniSifre },
          "test-yanlis",
          sure,
        ),
      ),
    ).toEqual({ kod: "dogrulama", ayrinti: [{ alan: "mevcutSifre", kod: "sifre-yanlis" }] });
    expect(await girisYap(vt, "musteri", { eposta, sifre }, sure)).not.toBeNull();
    expect(await oturumuDogrula(vt, "musteri", anahtar)).toEqual({ hesapKimligi: kimlik });
  });

  it("doğruysa yeni şifre geçer, eskisi geçmez, eski oturumlar kapanır, yeni oturum çalışır, e-posta yazılır", async () => {
    const { kimlik, eposta, anahtar } = await musteriAc();
    const ikinciCihaz = await oturumAc(vt, "musteri", kimlik, sure);
    const yeni = await musteriSifreDegistir(
      vt,
      kimlik,
      { mevcutSifre: sifre, yeniSifre },
      "test-dogru",
      sure,
    );
    expect(await girisYap(vt, "musteri", { eposta, sifre }, sure)).toBeNull();
    expect(await girisYap(vt, "musteri", { eposta, sifre: yeniSifre }, sure)).not.toBeNull();
    expect(await oturumuDogrula(vt, "musteri", anahtar)).toBeNull();
    expect(await oturumuDogrula(vt, "musteri", ikinciCihaz.kisaAnahtar)).toBeNull();
    expect(await oturumuDogrula(vt, "musteri", yeni.kisaAnahtar)).toEqual({ hesapKimligi: kimlik });
    const epostalar = await vt
      .select({ sablon: epostaKayitlari.sablon })
      .from(epostaKayitlari)
      .where(eq(epostaKayitlari.alici, eposta));
    expect(epostalar.map(({ sablon }) => sablon)).toContain("sifre-degisti");
  });

  it("açık şifre sıfırlama bağlantısı şifre değişince ölür", async () => {
    const { kimlik } = await musteriAc();
    await vt.insert(musteriSifreSifirlamalari).values({
      hesap_kimligi: kimlik,
      anahtar_ozeti: `ozet-${randomUUID()}`,
      bitis: new Date(Date.now() + 3_600_000),
    });
    await musteriSifreDegistir(
      vt,
      kimlik,
      { mevcutSifre: sifre, yeniSifre },
      "test-sifirlama",
      sure,
    );
    expect(
      await vt
        .select()
        .from(musteriSifreSifirlamalari)
        .where(eq(musteriSifreSifirlamalari.hesap_kimligi, kimlik)),
    ).toEqual([]);
  });

  it("aynı anda iki değişiklikten biri geçer, öteki 'şifre yanlış' alır; kilitlenme ve 500 yok", async () => {
    const { kimlik, eposta } = await musteriAc();
    const sonuclar = await Promise.all(
      ["birinci-yeni-sifre-1", "ikinci-yeni-sifre-2"].map((yeni) =>
        hatasi(
          musteriSifreDegistir(
            vt,
            kimlik,
            { mevcutSifre: sifre, yeniSifre: yeni },
            `test-ayni-anda-${randomUUID()}`,
            sure,
          ),
        ),
      ),
    );
    expect(sonuclar.filter((sonuc) => sonuc === undefined)).toHaveLength(1);
    expect(sonuclar.filter((sonuc) => sonuc !== undefined)).toEqual([
      { kod: "dogrulama", ayrinti: [{ alan: "mevcutSifre", kod: "sifre-yanlis" }] },
    ]);
    const gecen = sonuclar[0] === undefined ? "birinci-yeni-sifre-1" : "ikinci-yeni-sifre-2";
    expect(await girisYap(vt, "musteri", { eposta, sifre: gecen }, sure)).not.toBeNull();
  });

  it("açık duran şifre değişikliğinin arkasındaki değişiklik kilitte bekler ve 'şifre yanlış' alır", async () => {
    const { kimlik } = await musteriAc();
    let ikinci: Promise<unknown> | undefined;
    await vt.transaction(async (islem) => {
      // Birinci değişiklik şifre doğrulandıktan sonra hesabı paylaşımlı kilitlemiş, henüz yazmamış hâlde durur.
      await islem
        .select({ kimlik: musteriler.kimlik })
        .from(musteriler)
        .where(eq(musteriler.kimlik, kimlik))
        .for("share");
      ikinci = hatasi(
        musteriSifreDegistir(
          vt,
          kimlik,
          { mevcutSifre: sifre, yeniSifre },
          `test-sira-${randomUUID()}`,
          sure,
        ),
      );
      await kilitBekleyeniGor(vt);
      await islem
        .update(musteriler)
        .set({ sifre_ozeti: "baska-bir-ozet" })
        .where(eq(musteriler.kimlik, kimlik));
    });
    expect(await ikinci).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "mevcutSifre", kod: "sifre-yanlis" }],
    });
  });

  it("yanlış denemeler girişin deneme sınırına sayılır", async () => {
    const { kimlik } = await musteriAc();
    const baglanti = `test-sinir-${randomUUID()}`;
    for (let sira = 0; sira < girisDenemeSiniri.hesap.deneme; sira += 1) {
      await hatasi(
        musteriSifreDegistir(
          vt,
          kimlik,
          { mevcutSifre: "yanlis-sifre-12", yeniSifre },
          baglanti,
          sure,
        ),
      );
    }
    expect(
      (
        await hatasi(
          musteriSifreDegistir(vt, kimlik, { mevcutSifre: sifre, yeniSifre }, baglanti, sure),
        )
      )?.kod,
    ).toBe("istek-siniri");
  });
});
