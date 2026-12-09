// Elle yönlendirmeler ve kaldırılan ürünün adresi gerçek veritabanıyla (kart 0472, karar 0269): kaynağın ve hedefin
// kuralları, zincirin kısalması ve döngü, sınır, değişiklik kaydı, ara katmanın çözümü (sıra: açılan kayıt, eski
// adres, elle yönlendirme), önbelleğin servisin yazımıyla boşalması; kaldırılan ürünün 410'u yalnız bir kez
// yayınlanmış, mağazanın kendi ürününde; ilk yayın anının tetikleyicisi.
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import type { DegisikligiYapan } from "../../../kayitlar/degisiklik-islemleri.ts";
import { ayrilmisYolKokleri, kayitYolKokleri } from "../../../kayitlar/yonlendirme.ts";
import type { Veritabani } from "../../../veritabani/baglanti.ts";
import { denemeSitesiAc } from "../../../veritabani/testler/deneme-sitesi.ts";
import { kategoriDegistir, kategoriEkle, kategoriSil } from "../../kategori/servis.ts";
import { urunServisi } from "../../urun/servis.ts";
import { kaldirilanUrun } from "../kaldirilan-urun.ts";
import { yonlendirmeOku, yonlendirmeServisi } from "../yonlendirme.ts";
import { elleYonlendirmeAdresi } from "../yonlendirme-cozumu.ts";
import { yonlendirmeOnbelleginiBosalt, yonlendirmeTablosu } from "../yonlendirme-onbellegi.ts";
import { kaynakYolunuDenetle } from "../yonlendirme-yolu.ts";

const urunSrv = urunServisi(() => "Europe/Istanbul");
const yonetici = (): DegisikligiYapan => ({ tur: "yonetici", kimlik: randomUUID() });

const silinecekler: (() => Promise<void>)[] = [];
const siteAc = async (): Promise<Veritabani> => {
  const site = await denemeSitesiAc("yonlen");
  silinecekler.push(site.sil);
  return site.vt;
};
afterEach(async () => {
  await Promise.all(silinecekler.splice(0).map((sil) => sil()));
});

const hatasi = (soz: Promise<unknown>) =>
  soz.then(
    () => "hata yok",
    (hata: { kod?: unknown; ayrinti?: unknown }) => ({ kod: hata.kod, ayrinti: hata.ayrinti }),
  );
const ekle = (vt: Veritabani, kaynak: string, hedef: unknown) =>
  yonlendirmeServisi.ekle(vt, yonetici(), { kaynak, hedef });
const yola = (yol: string) => ({ tur: "yol", yol });
const urunEkle = (vt: Veritabani, ad: string, adresAdi: string, durum = "yayinda" as const) =>
  urunSrv.urunEkle(vt, yonetici(), { ad, adresAdi, vergiSinifi: null, durum });

describe("kaynak", () => {
  it("biçim, sorgu, uzunluk ve sitenin kendi sayfaları reddedilir, hiçbir şey yazılmaz", async () => {
    expect(kaynakYolunuDenetle("/./sepet")).toEqual({ tamam: false, kod: "kaynak-bicimi" });
    expect(kaynakYolunuDenetle("/x/%2E%2E/sepet")).toEqual({ tamam: false, kod: "kaynak-bicimi" });
    const vt = await siteAc();
    const kod = async (kaynak: string) =>
      ((await hatasi(ekle(vt, kaynak, yola("/")))) as { ayrinti: { kod: string }[] }).ayrinti[0]
        ?.kod;
    expect(await kod("eski.html")).toBe("kaynak-bicimi");
    expect(await kod("//baska-site.com/x")).toBe("kaynak-bicimi");
    expect(await kod("/eski site/x")).toBe("kaynak-bicimi");
    expect(await kod("/%zz")).toBe("kaynak-bicimi");
    expect(await kod("/a@b")).toBe("kaynak-bicimi");
    expect(await kod("/eski?id=4")).toBe("kaynak-sorgulu");
    expect(await kod(`/${"a".repeat(500)}`)).toBe("kaynak-uzun");
    for (const ayrilmis of [
      "/",
      "/sepet",
      "/Sepet/",
      "/yonetim/urunler",
      "/kapi/x",
      "/blog",
      "/%73epet",
    ]) {
      expect(await kod(ayrilmis), ayrilmis).toBe("kaynak-ayrilmis");
    }
    const sayi = await vt.execute<{ sayi: number }>(
      sql`select count(*)::int as sayi from yonlendirmeler`,
    );
    expect(sayi.rows[0]?.sayi).toBe(0);
  });

  it("bugün açılan kaydın adresi kaydın adıyla, yönlenen eski adres ve aynı kaynak reddedilir", async () => {
    const vt = await siteAc();
    await urunEkle(vt, "Lavanta Kandil", "lavanta-kandil");
    expect(await hatasi(ekle(vt, "/urun/lavanta-kandil", yola("/")))).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "kaynak", kod: "kaynak-kayit", kayitTuru: "urun", ad: "Lavanta Kandil" }],
    });
    const kategori = await kategoriEkle(vt, yonetici(), { ad: "Ev", adresAdi: "ev" });
    await kategoriDegistir(vt, yonetici(), kategori, { adresAdi: "ev-ve-yasam" });
    expect(await hatasi(ekle(vt, "/kategori/ev", yola("/")))).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "kaynak", kod: "kaynak-eski-adres" }],
    });
    // Taslak ürünün adresi açılmaz: yönlendirilebilir.
    await urunEkle(vt, "Taslak", "taslak-urun", "taslak");
    await ekle(vt, "/urun/taslak-urun", yola("/"));
    await ekle(vt, "/eski-site/Termos.html", yola("/"));
    expect(await hatasi(ekle(vt, "/eski-site/termos.html/", yola("/sepet")))).toEqual({
      kod: "cakisma",
      ayrinti: [{ alan: "kaynak", kod: "kaynak-var" }],
    });
  });
});

describe("hedef", () => {
  it("kaydın yolu kayda çevrilir, ad değişince yönlendirme bugünkü adrese gider", async () => {
    const vt = await siteAc();
    const kategori = await kategoriEkle(vt, yonetici(), { ad: "Ev", adresAdi: "ev" });
    const y = await ekle(vt, "/eski/ev", yola("/kategori/ev"));
    expect(y.hedef).toEqual({ tur: "kayit", kayitTuru: "kategori", kimlik: kategori });
    await kategoriDegistir(vt, yonetici(), kategori, { adresAdi: "ev-ve-yasam" });
    expect(await elleYonlendirmeAdresi(vt, "/eski/ev", "")).toBe("/kategori/ev-ve-yasam");
    // Eski adresi verilen kayıt da bulunur; sorgulu kayıt yolu yol olarak kalır.
    expect((await ekle(vt, "/eski/ev2", yola("/kategori/ev"))).hedef).toEqual({
      tur: "kayit",
      kayitTuru: "kategori",
      kimlik: kategori,
    });
    expect((await ekle(vt, "/eski/ev3", yola("/kategori/ev-ve-yasam?renk=mavi"))).hedef).toEqual({
      tur: "yol",
      yol: "/kategori/ev-ve-yasam?renk=mavi",
    });
    // Kayıt kaldırılınca yönlendirme çalışmaz (bulunamadı).
    await kategoriSil(vt, yonetici(), kategori);
    expect(await elleYonlendirmeAdresi(vt, "/eski/ev", "")).toBeNull();
  });

  it("biçim, panel ve kapı, açılmayan kayıt ve kaynağın kendisi reddedilir", async () => {
    const vt = await siteAc();
    const kod = async (hedef: unknown) =>
      ((await hatasi(ekle(vt, "/eski", hedef))) as { ayrinti: { kod: string }[] }).ayrinti[0]?.kod;
    expect(await kod(yola("kategori"))).toBe("hedef-bicimi");
    expect(await kod(yola("//baska.com"))).toBe("hedef-bicimi");
    expect(await kod(yola("/a#b"))).toBe("hedef-bicimi");
    expect(await kod(yola("/yonetim"))).toBe("hedef-ayrilmis");
    expect(await kod(yola("/kapi/herkese-acik/saglik"))).toBe("hedef-ayrilmis");
    // Nokta adımları tarayıcıda yolu kısaltır: panel, kapı ve Next.js dosyalarına çıkılamaz.
    expect(await kod(yola("/a/../yonetim"))).toBe("hedef-bicimi");
    expect(await kod(yola("/./kapi/x"))).toBe("hedef-bicimi");
    expect(await kod(yola("/%2e%2e/_next/x"))).toBe("hedef-bicimi");
    expect(await kod(yola("/a%5c..%5cyonetim"))).toBe("hedef-bicimi");
    expect(await kod(yola("/urun/olmayan"))).toBe("hedef-kayit-yok");
    expect(await kod({ tur: "kayit", kayitTuru: "urun", kimlik: randomUUID() })).toBe(
      "hedef-kayit-yok",
    );
    expect(await kod(yola("/Eski/"))).toBe("dongu");
    const taslak = await urunEkle(vt, "Taslak", "taslak", "taslak");
    expect(await kod({ tur: "kayit", kayitTuru: "urun", kimlik: taslak })).toBe("hedef-kayit-yok");
  });

  it("zincir tek adıma iner, döngü reddedilir, kısalan yönlendirme kayda girer", async () => {
    const vt = await siteAc();
    const a = await ekle(vt, "/a", yola("/b"));
    // Yeni kaynak /b: /a artık /c'ye gider.
    await ekle(vt, "/b", yola("/c"));
    expect((await yonlendirmeOku(vt, a.kimlik))?.hedef).toEqual({ tur: "yol", yol: "/c" });
    // Hedef başka yönlendirmenin kaynağıysa onun hedefi yazılır.
    const d = await ekle(vt, "/d", yola("/A/"));
    expect(d.hedef).toEqual({ tur: "yol", yol: "/c" });
    // /c → /a: /a /c'ye gider, kendine döner.
    expect(await hatasi(ekle(vt, "/c", yola("/a")))).toEqual({
      kod: "dogrulama",
      ayrinti: [{ alan: "hedef", kod: "dongu" }],
    });
    const kayit = await vt.execute<{ islem: string; kimlik: string }>(
      sql`select islem, kayit_kimligi as kimlik from degisiklik_kayitlari where kayit_turu = 'yonlendirme' order by islem`,
    );
    expect(kayit.rows.filter((s) => s.islem === "yonlendirme.eklendi")).toHaveLength(3);
    expect(kayit.rows.filter((s) => s.islem === "yonlendirme.degisti")).toEqual([
      { islem: "yonlendirme.degisti", kimlik: a.kimlik },
    ]);
  });

  it("zincirde hedefin sorgusu taşınır; kısalan yönlendirmenin sorgusu yeni hedefe eklenir", async () => {
    const vt = await siteAc();
    await ekle(vt, "/a", yola("/b"));
    expect((await ekle(vt, "/d", yola("/a?x=1"))).hedef).toEqual({ tur: "yol", yol: "/b?x=1" });
    const g = await ekle(vt, "/g", yola("/k?y=2"));
    await ekle(vt, "/k", yola("/m"));
    expect((await yonlendirmeOku(vt, g.kimlik))?.hedef).toEqual({ tur: "yol", yol: "/m?y=2" });
  });

  it("kaynağı sonradan açılan kayda ait yönlendirme zincire girmez: hedef kaydın kendisidir", async () => {
    const vt = await siteAc();
    await ekle(vt, "/urun/yeni-gelen", yola("/arama?ara=x"));
    const urun = await urunEkle(vt, "Yeni Gelen", "yeni-gelen");
    expect((await ekle(vt, "/eski-yeni", yola("/urun/yeni-gelen"))).hedef).toEqual({
      tur: "kayit",
      kayitTuru: "urun",
      kimlik: urun,
    });
  });

  it("değiştirme ve silme; olmayan yönlendirme bulunamadı", async () => {
    const vt = await siteAc();
    const y = await ekle(vt, "/eski", yola("/x"));
    await yonlendirmeServisi.degistir(vt, yonetici(), y.kimlik, {
      kaynak: "/eski2",
      hedef: yola("/y"),
    });
    expect(await yonlendirmeOku(vt, y.kimlik)).toMatchObject({
      kaynak: "/eski2",
      hedef: yola("/y"),
    });
    expect(await elleYonlendirmeAdresi(vt, "/eski", "")).toBeNull();
    expect(await elleYonlendirmeAdresi(vt, "/eski2", "")).toBe("/y");
    await yonlendirmeServisi.sil(vt, yonetici(), y.kimlik);
    expect(await elleYonlendirmeAdresi(vt, "/eski2", "")).toBeNull();
    expect(await hatasi(yonlendirmeServisi.sil(vt, yonetici(), y.kimlik))).toEqual({
      kod: "bulunamadi",
      ayrinti: undefined,
    });
  });

  it("sınır dolunca yenisi eklenmez", async () => {
    const vt = await siteAc();
    await vt.execute(
      sql`insert into yonlendirmeler (kaynak_yolu, kaynak_anahtari, hedef_turu, hedef_yolu, hedef_yolu_anahtari)
          select '/s' || i, '/s' || i, 'yol', '/', '/' from generate_series(1, 2000) i`,
    );
    expect(await hatasi(ekle(vt, "/yeni", yola("/")))).toEqual({
      kod: "is-kurali",
      ayrinti: [{ alan: "yonlendirme", kod: "sinir" }],
    });
  });
});

describe("ara katmanın çözümü", () => {
  it("harf büyüklüğü ve sondaki / fark etmez, sorgu taşınır; servis yazınca önbellek boşalır", async () => {
    const vt = await siteAc();
    expect(await elleYonlendirmeAdresi(vt, "/Eski-Site/Termos.html/", "?utm=1")).toBeNull();
    await ekle(vt, "/eski-site/termos.html", yola("/arama?ara=termos"));
    expect(await elleYonlendirmeAdresi(vt, "/Eski-Site/Termos.html/", "?utm=1")).toBe(
      "/arama?ara=termos&utm=1",
    );
    expect(await elleYonlendirmeAdresi(vt, "/eski-site/termos%2Ehtml", "")).toBe(
      "/arama?ara=termos",
    );
  });

  it("kaynak sonradan açılan bir kaydın adresi olursa kayıt kazanır", async () => {
    const vt = await siteAc();
    await ekle(vt, "/urun/yeni-urun", yola("/"));
    expect(await elleYonlendirmeAdresi(vt, "/urun/yeni-urun", "")).toBe("/");
    await urunEkle(vt, "Yeni", "yeni-urun");
    expect(await elleYonlendirmeAdresi(vt, "/urun/yeni-urun", "")).toBeNull();
  });
});

describe("önbellek", () => {
  it("okuma sürerken boşaltılırsa okunan eski tablo saklanmaz, sonraki istek yeniden okur", async () => {
    const sahip = {};
    let okuma = 0;
    let bitir: () => void = () => {};
    const ilk = yonlendirmeTablosu(sahip, async () => {
      okuma += 1;
      await new Promise<void>((tamam) => {
        bitir = tamam;
      });
      return new Map();
    });
    yonlendirmeOnbelleginiBosalt();
    bitir();
    await ilk;
    await yonlendirmeTablosu(sahip, async () => {
      okuma += 1;
      return new Map();
    });
    expect(okuma).toBe(2);
  });
});

describe("kaldırılan ürün", () => {
  const isaretle = (vt: Veritabani, kimlik: string) =>
    vt.execute(
      sql`update urunler set ilk_yayin_zamani = now() - interval '1 day' where kimlik = ${kimlik}`,
    );

  it("yayınlanmış ürün silinince ve arşive alınınca bulunur, açık ürün bulunmaz", async () => {
    const vt = await siteAc();
    const silinen = await urunEkle(vt, "Silinen", "silinen");
    const arsiv = await urunEkle(vt, "Arşiv", "arsiv");
    const acik = await urunEkle(vt, "Açık", "acik");
    await isaretle(vt, silinen);
    await isaretle(vt, arsiv);
    await isaretle(vt, acik);
    await urunSrv.urunSil(vt, yonetici(), silinen);
    await urunSrv.urunDegistir(vt, yonetici(), arsiv, { durum: "arsiv" });
    expect(await kaldirilanUrun(vt, "silinen")).toEqual({ kimlik: silinen });
    expect(await kaldirilanUrun(vt, "arsiv")).toEqual({ kimlik: arsiv });
    expect(await kaldirilanUrun(vt, "acik")).toBeNull();
    expect(await kaldirilanUrun(vt, "olmayan")).toBeNull();
  });

  it("adı değişip silinen ürünün eski adresi de bulunur", async () => {
    const vt = await siteAc();
    const urun = await urunEkle(vt, "Mum", "mum");
    await isaretle(vt, urun);
    await urunSrv.urunDegistir(vt, yonetici(), urun, { adresAdi: "lavanta-kandil" });
    await urunSrv.urunSil(vt, yonetici(), urun);
    expect(await kaldirilanUrun(vt, "mum")).toEqual({ kimlik: urun });
    expect(await kaldirilanUrun(vt, "lavanta-kandil")).toEqual({ kimlik: urun });
  });

  it("hiç yayınlanmamış, zamanı gelmemiş ve demo örneği ürün bulunmaz (404)", async () => {
    const vt = await siteAc();
    const taslak = await urunEkle(vt, "Taslak", "taslak", "taslak");
    await urunSrv.urunSil(vt, yonetici(), taslak);
    expect(await kaldirilanUrun(vt, "taslak")).toBeNull();
    const ornek = await urunEkle(vt, "Örnek", "ornek");
    await isaretle(vt, ornek);
    const iceAktarma = (
      await vt.execute<{ kimlik: string }>(
        sql`insert into demo_ice_aktarmalari (demo, ornek_veri, durum, isteyen) values ('demo1', true, 'basarisiz', ${randomUUID()}) returning kimlik`,
      )
    ).rows[0];
    await vt.execute(
      sql`update urunler set ice_aktarma_kimligi = ${iceAktarma?.kimlik} where kimlik = ${ornek}`,
    );
    await vt.execute(sql`update urunler set durum = 'arsiv' where kimlik = ${ornek}`);
    expect(await kaldirilanUrun(vt, "ornek")).toBeNull();
  });

  it("ilk yayın anı: yayında ve gizlide şimdi, zamanlanmışta yayın zamanı; geçmişteki an değişmez", async () => {
    const vt = await siteAc();
    const anlar = async (kimlik: string) =>
      (
        await vt.execute<{ ilk: string | null; simdi: string }>(
          sql`select ilk_yayin_zamani::text as ilk, now()::text as simdi from urunler where kimlik = ${kimlik}`,
        )
      ).rows[0];
    const taslak = await urunEkle(vt, "Taslak", "taslak", "taslak");
    expect((await anlar(taslak))?.ilk).toBeNull();
    const yayinda = await urunEkle(vt, "Yayında", "yayinda");
    expect((await anlar(yayinda))?.ilk).not.toBeNull();
    // Gelecekteki yayın zamanı: zamanlanmış ürünün anı odur; taslağa alınınca silinir.
    const gelecek = "2099-01-01T00:00:00.000Z";
    await vt.execute(
      sql`update urunler set durum = 'zamanlanmis', yayin_zamani = ${gelecek}::timestamptz where kimlik = ${taslak}`,
    );
    expect(new Date((await anlar(taslak))?.ilk ?? "").toISOString()).toBe(gelecek);
    await vt.execute(
      sql`update urunler set durum = 'taslak', yayin_zamani = null where kimlik = ${taslak}`,
    );
    expect((await anlar(taslak))?.ilk).toBeNull();
    // Yayındaki ürünün anı taslağa alınıp yeniden yayınlansa da, alanı boşaltan ya da değiştiren yazımda da değişmez.
    const ilk = (await anlar(yayinda))?.ilk;
    await urunSrv.urunDegistir(vt, yonetici(), yayinda, { durum: "taslak" });
    await urunSrv.urunDegistir(vt, yonetici(), yayinda, { durum: "gizli" });
    await vt.execute(sql`update urunler set ilk_yayin_zamani = null where kimlik = ${yayinda}`);
    await vt.execute(
      sql`update urunler set ilk_yayin_zamani = '2020-01-01' where kimlik = ${yayinda}`,
    );
    expect((await anlar(yayinda))?.ilk).toBe(ilk);
  });

  it("servisle yayınlanıp silinen ürün elle bir şey yazılmadan bulunur", async () => {
    const vt = await siteAc();
    const urun = await urunEkle(vt, "Pamuk Havlu", "pamuk-havlu");
    await urunSrv.urunSil(vt, yonetici(), urun);
    expect(await kaldirilanUrun(vt, "pamuk-havlu")).toEqual({ kimlik: urun });
  });
});

describe("kayıt", () => {
  it("ayrılmış kökler vitrinin ve uygulamanın üst adres klasörleriyle aynıdır, kayıt kökleri ayrıdır", () => {
    const app = join(import.meta.dirname, "../../../uygulama/app");
    const klasorler = (yol: string) =>
      readdirSync(yol, { withFileTypes: true })
        .filter((g) => g.isDirectory() && !g.name.startsWith("[") && !g.name.startsWith("("))
        .map((g) => g.name);
    const sayfalar = [
      ...klasorler(app),
      ...klasorler(join(app, "(vitrin)")),
      ...klasorler(join(app, "(odeme)")),
    ];
    const kayitKokleri = Object.values(kayitYolKokleri) as string[];
    const beklenen = sayfalar.filter((ad) => !kayitKokleri.includes(ad));
    for (const ad of beklenen) expect(ayrilmisYolKokleri, ad).toContain(ad);
    for (const kok of kayitKokleri) expect(ayrilmisYolKokleri).not.toContain(kok);
  });
});
