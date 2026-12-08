// Destek erişimi gerçek veritabanıyla (kart 0461, karar 0261):
// - İstek: erişim açıksa tek kullanımlık anahtar yazılır (yalnız özeti), adres sitenin giriş sayfasıdır, anahtar #
//   sonrasında; destek hesabı yoksa altyapı sahibinin e-postasıyla açılır; aynı e-postayla olağan hesap varsa açılmaz.
//   Erişim kapalıyken hiçbir şey yazılmaz.
// - Kullanım: anahtar bir kez geçer; süresi dolmuş, uydurma ve kullanılmış anahtar aynı cevabı alır; erişim arada
//   kapandıysa geçmez. Açılan oturum iki aşamadan geçmiş sayılır, kesin son anı en çok bir saattir, yenileme onu
//   geçmez. Giriş kayda girer, mağaza sahibine (destek hesabı hariç) e-posta gider, ayar kapalı da olsa.
// - Kapatma: açık destek oturumu kapanır, olağan oturum kapanmaz; ayar kayda girer.
// - Liste: girişler en yeni önce, neden ve destek hesabının oturum süresince yaptığı değişiklik sayısıyla.
// - İki site birbirinin destek girişini görmez.
import { join, resolve } from "node:path";
import { eq, sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { type Site, siteKlasorunuOku } from "../../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { destekAyari } from "../../../kayitlar/oturum.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { degisiklikKayitlari } from "../../degisiklik-kaydi/model.ts";
import { degisikligiKaydet } from "../../degisiklik-kaydi/servis.ts";
import { epostaKayitlari } from "../../eposta/model.ts";
import { siteninServisi } from "../../magaza-ayarlari/servis.ts";
import { oturumuDogrula, oturumuYenile } from "../../oturum/servis.ts";
import {
  destekDurumu,
  destekErisiminiDegistir,
  destekGirisiHazirla,
  destekGirisiniKullan,
  destekGirisListesi,
} from "../destek.ts";
import { destekGirisleri, yoneticiler, yoneticiOturumlari } from "../model.ts";
import { tamYetkiliYoneticiAc } from "../servis.ts";

const ornekler = resolve(import.meta.dirname, "../../../ayar-semasi/testler/ornek-siteler");
const klasor = siteKlasorunuOku(join(ornekler, "gecerli"));
// Gönderen adresi olan site: destek girişinin e-postası yazılır (gönderici yerel posta kutusudur).
const site: Site = {
  ...klasor,
  ayarlar: { ...klasor.ayarlar, epostaGonderenAdresi: "bildirim@ornek.test" },
};
const siteAnahtari = Symbol.for("cekirdek.calisanSite");
const ortak = globalThis as Record<symbol, unknown>;
let onceki: unknown;
beforeAll(() => {
  onceki = ortak[siteAnahtari];
  ortak[siteAnahtari] = site;
});
afterAll(() => {
  ortak[siteAnahtari] = onceki;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const sistem: DegisikligiYapan = { tur: "sistem", ad: "deneme" };
const sifre = "uzun-bir-deneme-sifresi";
const altyapi = "altyapi@ornek.test";
const sure = 30 * 60;

const temizlenecekler: (() => Promise<void>)[] = [];
const siteAc = async (): Promise<Veritabani> => {
  // Yerel posta kutusu: göndericisi bağlı site (olay haberi testiyle aynı).
  vi.stubEnv("EPOSTA_SUNUCUSU", "smtp://localhost:51025");
  const acilan = await denemeSitesiAc("destek");
  temizlenecekler.push(acilan.sil);
  return acilan.vt;
};
afterEach(async () => {
  for (const temizle of temizlenecekler.splice(0)) await temizle();
});

const hatasi = async (is: Promise<unknown>) => {
  const hata = await is.then(
    () => undefined,
    (yakalanan: unknown) => yakalanan,
  );
  if (!(hata instanceof BilinenHata)) throw new Error(`Bilinen hata beklenirdi: ${String(hata)}`);
  return hata;
};

const anahtari = (adres: string) => {
  const anahtar = new URLSearchParams(new URL(adres).hash.slice(1)).get("anahtar");
  if (anahtar === null) throw new Error(`Adreste anahtar yok: ${adres}`);
  return anahtar;
};

// Mağazanın sahibi (davetle gelmiş sayılır) ve isteğe bağlı destek hesabı.
const magaza = async (vt: Veritabani) => {
  const { hesapKimligi } = await tamYetkiliYoneticiAc(
    vt,
    { eposta: "sahip@ornek.test", sifre, acilisYolu: "davet" },
    sistem,
  );
  return { kimlik: hesapKimligi, kim: { tur: "yonetici" as const, kimlik: hesapKimligi } };
};

const satirSayisi = async (vt: Veritabani) => (await vt.select().from(destekGirisleri)).length;

describe("destek girişi isteği", () => {
  it("anahtar # sonrasında, özeti yazılır; destek hesabı yoksa açılır, varsa aynısı kullanılır", async () => {
    const vt = await siteAc();
    await magaza(vt);
    const { adres, bitis } = await destekGirisiHazirla(vt, site, {
      neden: "Kargo ücreti",
      eposta: altyapi,
    });
    expect(adres).toMatch(/^https:\/\/[^#]+\/yonetim\/giris\/destek#anahtar=[A-Za-z0-9_-]{43}$/);
    expect(bitis.getTime() - Date.now()).toBeLessThanOrEqual(
      destekAyari.girisAnahtariSaniye * 1000,
    );
    const [satir] = await vt.select().from(destekGirisleri);
    expect(satir?.neden).toBe("Kargo ücreti");
    expect(satir?.anahtar_ozeti).not.toContain(anahtari(adres));
    expect(satir?.giris_zamani).toBeNull();
    const destekler = await vt
      .select({ eposta: yoneticiler.eposta })
      .from(yoneticiler)
      .where(eq(yoneticiler.acilis_yolu, "destek"));
    expect(destekler).toEqual([{ eposta: altyapi }]);
    await destekGirisiHazirla(vt, site, { neden: "İkinci", eposta: "baska@ornek.test" });
    expect(
      (await vt.select().from(yoneticiler).where(eq(yoneticiler.acilis_yolu, "destek"))).length,
    ).toBe(1);
  });

  it("erişim kapalıyken ve e-posta olağan bir hesabınsa hiçbir şey yazılmaz", async () => {
    const vt = await siteAc();
    const sahip = await magaza(vt);
    await destekErisiminiDegistir(vt, site, { acik: false }, sahip.kim);
    const kapali = await hatasi(destekGirisiHazirla(vt, site, { neden: "x", eposta: altyapi }));
    expect(kapali.ayrinti).toEqual([{ alan: "destek", kod: "destek-kapali" }]);
    expect(await satirSayisi(vt)).toBe(0);
    await destekErisiminiDegistir(vt, site, { acik: true }, sahip.kim);
    const kullanimda = await hatasi(
      destekGirisiHazirla(vt, site, { neden: "x", eposta: "sahip@ornek.test" }),
    );
    expect(kullanimda.ayrinti).toEqual([{ alan: "destek", kod: "eposta-kullanimda" }]);
    expect(await satirSayisi(vt)).toBe(0);
  });
});

describe("destek girişinin kullanılması", () => {
  it("bir kez geçer; oturum iki aşamalı sayılır, kesin son anı bir saat; kayıt ve e-posta", async () => {
    const vt = await siteAc();
    await magaza(vt);
    // Mağaza sahibi bildirimleri kapatsa da destek girişinin e-postası gider.
    await siteninServisi(site).degistir(
      vt,
      sistem,
      { kapaliYoneticiBildirimleri: ["yeni-siparis", "yorum"] },
      {
        kendiIslevi: true,
      },
    );
    const { adres } = await destekGirisiHazirla(vt, site, {
      neden: "Kargo ücreti",
      eposta: altyapi,
    });
    const once = Date.now();
    const { anahtarlar, hesapKimligi } = await destekGirisiniKullan(
      vt,
      site,
      { anahtar: anahtari(adres) },
      sure,
    );
    expect(await oturumuDogrula(vt, "yonetici", anahtarlar.kisaAnahtar)).toEqual({ hesapKimligi });
    const [oturum] = await vt
      .select()
      .from(yoneticiOturumlari)
      .where(eq(yoneticiOturumlari.hesap_kimligi, hesapKimligi));
    expect(oturum?.iki_asama_zamani).not.toBeNull();
    const enGec = oturum?.en_gec_bitis?.getTime() ?? 0;
    expect(enGec - once).toBeGreaterThan(destekAyari.oturumEnCokSaniye * 1000 - 5000);
    expect(enGec - once).toBeLessThanOrEqual(destekAyari.oturumEnCokSaniye * 1000 + 5000);
    const [satir] = await vt.select().from(destekGirisleri);
    expect(satir?.oturum_kimligi).toBe(oturum?.kimlik);
    expect(satir?.bitis?.getTime()).toBe(enGec);
    const kayit = await vt
      .select()
      .from(degisiklikKayitlari)
      .where(eq(degisiklikKayitlari.islem, "destek-girisi.acildi"));
    expect(kayit.map((k) => [k.kim_kimligi, k.kayit_kimligi])).toEqual([
      [hesapKimligi, satir?.kimlik],
    ]);
    const epostalar = await vt
      .select({ alici: epostaKayitlari.alici, sablon: epostaKayitlari.sablon })
      .from(epostaKayitlari)
      .where(eq(epostaKayitlari.sablon, "yonetici-destek-girisi"));
    expect(epostalar).toEqual([{ alici: "sahip@ornek.test", sablon: "yonetici-destek-girisi" }]);

    const ikinci = await hatasi(destekGirisiniKullan(vt, site, { anahtar: anahtari(adres) }, sure));
    expect(ikinci.kod).toBe("is-kurali");
    expect(ikinci.ayrinti).toBeUndefined();
  });

  it("uydurma ve süresi dolmuş anahtar aynı cevabı alır; erişim arada kapandıysa geçmez", async () => {
    const vt = await siteAc();
    const sahip = await magaza(vt);
    const uydurma = await hatasi(destekGirisiniKullan(vt, site, { anahtar: "a".repeat(43) }, sure));
    expect([uydurma.kod, uydurma.ayrinti]).toEqual(["is-kurali", undefined]);
    const { adres } = await destekGirisiHazirla(vt, site, { neden: "x", eposta: altyapi });
    await vt.update(destekGirisleri).set({ anahtar_bitis: sql`now() - interval '1 second'` });
    const dolmus = await hatasi(destekGirisiniKullan(vt, site, { anahtar: anahtari(adres) }, sure));
    expect([dolmus.kod, dolmus.ayrinti]).toEqual(["is-kurali", undefined]);

    const { adres: yeni } = await destekGirisiHazirla(vt, site, { neden: "y", eposta: altyapi });
    await destekErisiminiDegistir(vt, site, { acik: false }, sahip.kim);
    const kapali = await hatasi(destekGirisiniKullan(vt, site, { anahtar: anahtari(yeni) }, sure));
    expect(kapali.ayrinti).toEqual([{ alan: "destek", kod: "destek-kapali" }]);
    expect(await vt.select().from(yoneticiOturumlari)).toEqual([]);
  });

  it("yenileme kesin son anı geçmez; son an gelince oturum geçmez", async () => {
    const vt = await siteAc();
    await magaza(vt);
    const { adres } = await destekGirisiHazirla(vt, site, { neden: "x", eposta: altyapi });
    const { anahtarlar } = await destekGirisiniKullan(vt, site, { anahtar: anahtari(adres) }, sure);
    // Son anı yakına çek: yenileme hareketsizlik sınırını onun ötesine taşımaz.
    const yakin = new Date(Date.now() + 60_000);
    await vt.update(yoneticiOturumlari).set({ en_gec_bitis: yakin });
    const yenilenen = await oturumuYenile(vt, "yonetici", anahtarlar.yenilemeAnahtari, sure);
    expect(yenilenen.durum).toBe("yenilendi");
    const [oturum] = await vt.select().from(yoneticiOturumlari);
    expect(oturum?.oturum_bitis.getTime()).toBe(yakin.getTime());
    // Son an geçince kısa anahtar da yenileme de geçmez.
    await vt.update(yoneticiOturumlari).set({
      en_gec_bitis: sql`now() - interval '1 second'`,
      oturum_bitis: sql`now() - interval '1 second'`,
    });
    if (yenilenen.durum !== "yenilendi") throw new Error("yenilenmedi");
    expect(await oturumuDogrula(vt, "yonetici", yenilenen.anahtarlar.kisaAnahtar)).toBeNull();
    expect(
      (await oturumuYenile(vt, "yonetici", yenilenen.anahtarlar.yenilemeAnahtari, sure)).durum,
    ).toBe("gecersiz");
  });
});

describe("erişimin kapatılması ve liste", () => {
  it("kapatınca destek oturumu kapanır, olağan oturum açık kalır; durum ve kayıt", async () => {
    const vt = await siteAc();
    const sahip = await magaza(vt);
    const { adres } = await destekGirisiHazirla(vt, site, { neden: "x", eposta: altyapi });
    const destek = await destekGirisiniKullan(vt, site, { anahtar: anahtari(adres) }, sure);
    expect(await destekDurumu(vt, site)).toEqual({ acik: true, oturumAcik: true });
    // Olağan bir oturum: aynı tabloya destek dışı satır.
    await vt.insert(yoneticiOturumlari).values({
      hesap_kimligi: sahip.kimlik,
      kisa_anahtar_ozeti: "olagan-kisa",
      kisa_anahtar_bitis: new Date(Date.now() + 600_000),
      yenileme_anahtari_ozeti: "olagan-yenileme",
      oturum_bitis: new Date(Date.now() + 600_000),
      iki_asama_zamani: new Date(),
    });
    expect(await destekErisiminiDegistir(vt, site, { acik: false }, sahip.kim)).toEqual({
      acik: false,
      oturumAcik: false,
    });
    expect(await oturumuDogrula(vt, "yonetici", destek.anahtarlar.kisaAnahtar)).toBeNull();
    const olagan = await vt
      .select({ kapanma: yoneticiOturumlari.kapanma_zamani })
      .from(yoneticiOturumlari)
      .where(eq(yoneticiOturumlari.kisa_anahtar_ozeti, "olagan-kisa"));
    expect(olagan).toEqual([{ kapanma: null }]);
    const kayit = await vt
      .select({ kim: degisiklikKayitlari.kim_kimligi, yeni: degisiklikKayitlari.yeni_deger })
      .from(degisiklikKayitlari)
      .where(eq(degisiklikKayitlari.islem, "magaza-ayari.degisti"));
    expect(kayit.at(-1)?.kim).toBe(sahip.kimlik);
  });

  it("liste en yeni önce, neden ve oturum süresince değişiklik sayısıyla; iki site ayrı", async () => {
    const vt = await siteAc();
    const oteki = await siteAc();
    await magaza(vt);
    const ilk = await destekGirisiHazirla(vt, site, { neden: "Birinci", eposta: altyapi });
    const birinci = await destekGirisiniKullan(vt, site, { anahtar: anahtari(ilk.adres) }, sure);
    await vt.transaction((islem) =>
      degisikligiKaydet(islem, {
        kim: { tur: "yonetici", kimlik: birinci.hesapKimligi },
        islem: "rol.verildi",
        kayit: { tur: "yonetici", kimlik: birinci.hesapKimligi },
        eski: null,
        yeni: { rol: "gorevli" },
      }),
    );
    const ikinciIstek = await destekGirisiHazirla(vt, site, { neden: "İkinci", eposta: altyapi });
    await destekGirisiniKullan(vt, site, { anahtar: anahtari(ikinciIstek.adres) }, sure);
    // Kullanılmamış istek listede yoktur.
    await destekGirisiHazirla(vt, site, { neden: "Kullanılmadı", eposta: altyapi });
    const liste = await destekGirisListesi(vt);
    expect(liste.map((s) => [s.neden, s.degisiklik, s.acik])).toEqual([
      // Değişiklik birinci oturumdayken yazıldı; ikinci giriş ondan sonradır.
      ["İkinci", 0, true],
      ["Birinci", 1, true],
    ]);
    expect(await destekGirisListesi(oteki)).toEqual([]);
  });
});
