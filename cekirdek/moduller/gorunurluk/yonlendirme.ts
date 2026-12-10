// Elle yönlendirmeler (kart 0472, karar 0269): mağaza sahibinin eski sitesinden ya da kaldırdığı sayfalardan kalan
// adresleri yeni yerine kalıcı olarak (308) yönlendirmesi.
//
// Vitrin bir adresi şu sırayla çözer (ara katman, cekirdek/uygulama/proxy.ts):
// 1. Bugün açılan kayıt (ürün, kategori, ...) ya da sitenin kendi sayfası: yönlendirme yapılmaz.
// 2. Ad değişince oluşan eski adres (karar 0103): kaydın bugünkü adresine.
// 3. Elle yönlendirme: buradaki tablodan.
// 4. Kaldırılan ürün: "artık satılmıyor" (410, kaldirilan-urun.ts).
// 5. Bulunamadı (404).
//
// Kurallar:
// - Eşleşme yalnız yoladır (yonlendirme-yolu.ts): harf büyüklüğü ve sondaki "/" fark etmez, sorgu yeni adrese taşınır.
// - Kaynak sitenin bugünkü sayfası, bugün açılan bir kaydın adresi ya da zaten yönlenen eski adres olamaz.
// - Hedef bir kayıt (kimliğiyle: ad değişse de bugünkü adrese) ya da sitenin bir yoludur. Kaydın sayfasının yolu
//   verilirse kayda çevrilir. Hedef kayıt sonradan kaldırılırsa yönlendirme çalışmaz, panel söyler.
// - Zincir kurulmaz: hedef başka bir yönlendirmenin kaynağıysa onun hedefi yazılır; yeni kaynak başka
//   yönlendirmelerin hedefiyse onların hedefi yeni hedefe çevrilir. Kaynağın kendisine dönen hedef "dongu"dur.
// - Mağaza başına en çok yonlendirmeSinirlari.enCok. Bütün yazmalar tek işlem kilidi altında sırayla yapılır.
// - Her yazım değişiklik kaydına aynı işlemde girer; zincir kısalınca değişen öteki yönlendirmeler yan etki yazar.
import { asc, count, eq, inArray, sql } from "drizzle-orm";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import {
  kayitYolKokleri,
  type YonlendirmeHatasi,
  yonlendirmeSinirlari,
} from "../../kayitlar/yonlendirme.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt, kimlikMi } from "../../veritabani/kimlik.ts";
import { kayitDegeriYasakMi } from "../degisiklik-kaydi/deger.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { kayitAdresiniCoz, kayitlarinAdresleri } from "./adres.ts";
import { yonlendirmeler } from "./model.ts";
import { yonlendirmeOnbelleginiBosalt } from "./yonlendirme-onbellegi.ts";
import { type YonlendirmeHedefGirdisi, yonlendirmeGirdisi } from "./yonlendirme-semalari.ts";
import {
  hedefYolunuDenetle,
  kayitYolu,
  kaynakYolunuDenetle,
  sorguyuTasi,
} from "./yonlendirme-yolu.ts";

export type YonlendirmeHedefi =
  | { tur: "yol"; yol: string }
  | { tur: "kayit"; kayitTuru: AdresliKayitTuru; kimlik: string };

export type Yonlendirme = {
  kimlik: string;
  kaynak: string;
  hedef: YonlendirmeHedefi;
  olusturmaZamani: Date;
};

const kilit = "yonlendirme";
const yaz = <T>(vt: Veritabani | VeritabaniIslemi, is: (islem: VeritabaniIslemi) => Promise<T>) =>
  vt
    .transaction(async (islem) => {
      await islem.execute(sql`select pg_advisory_xact_lock(hashtext(${kilit}))`);
      return is(islem);
    })
    .then((sonuc) => {
      // Ara katmanın tablosu kayıt bitince boşalır (aynı süreçte; ötekiler süresi dolunca okur).
      yonlendirmeOnbelleginiBosalt();
      return sonuc;
    });

const hata = (
  tur: "dogrulama" | "cakisma" | "is-kurali",
  alan: string,
  kod: YonlendirmeHatasi,
  ek?: object,
) => new BilinenHata(tur, [{ alan, kod, ...ek }]);

type Satir = typeof yonlendirmeler.$inferSelect;
const satirdanYonlendirme = (s: Satir): Yonlendirme => ({
  kimlik: s.kimlik,
  kaynak: s.kaynak_yolu,
  hedef:
    s.hedef_turu === "kayit"
      ? {
          tur: "kayit",
          kayitTuru: s.hedef_kayit_turu as AdresliKayitTuru,
          kimlik: s.hedef_kayit_kimligi as string,
        }
      : { tur: "yol", yol: s.hedef_yolu as string },
  olusturmaZamani: s.olusturma_zamani,
});

const hedefAlanlari = (hedef: YonlendirmeHedefi, anahtar: string | null) =>
  hedef.tur === "kayit"
    ? {
        hedef_turu: "kayit",
        hedef_kayit_turu: hedef.kayitTuru,
        hedef_kayit_kimligi: hedef.kimlik,
        hedef_yolu: null,
        hedef_yolu_anahtari: null,
      }
    : {
        hedef_turu: "yol",
        hedef_kayit_turu: null,
        hedef_kayit_kimligi: null,
        hedef_yolu: hedef.yol,
        hedef_yolu_anahtari: anahtar,
      };

// Değişiklik kaydının değeri: yol ya da kaydın türü ve kimliği.
const kayitDegeri = (kaynak: string, hedef: YonlendirmeHedefi): Record<string, unknown> => ({
  kaynak,
  ...(hedef.tur === "yol"
    ? { hedefYolu: hedef.yol }
    : { hedefKayitTuru: hedef.kayitTuru, hedefKayitKimligi: hedef.kimlik }),
});

// Kaynağın veritabanına bakan kuralları: başka elle yönlendirmenin kaynağı, bugün açılan kaydın adresi ya da yönlenen
// eski adres değil.
const kaynagiDenetle = async (
  islem: VeritabaniIslemi,
  ham: string,
  haric?: string,
): Promise<{ yol: string; anahtar: string }> => {
  const sonuc = kaynakYolunuDenetle(ham);
  if (!sonuc.tamam) throw hata("dogrulama", "kaynak", sonuc.kod);
  if (kayitDegeriYasakMi(sonuc.yol)) throw hata("dogrulama", "kaynak", "kaynak-bicimi");
  const kayit = kayitYolu(sonuc.anahtar);
  if (kayit !== undefined) {
    const cozum = await kayitAdresiniCoz(islem, kayit.tur, kayit.adresAdi);
    if (cozum.sonuc === "kayit") {
      throw hata("cakisma", "kaynak", "kaynak-kayit", { kayitTuru: kayit.tur, ad: cozum.kayit.ad });
    }
    if (cozum.sonuc === "yonlendir") throw hata("cakisma", "kaynak", "kaynak-eski-adres");
  }
  const [var_] = await islem
    .select({ kimlik: yonlendirmeler.kimlik })
    .from(yonlendirmeler)
    .where(eq(yonlendirmeler.kaynak_anahtari, sonuc.anahtar))
    .limit(1);
  if (var_ !== undefined && var_.kimlik !== haric) throw hata("cakisma", "kaynak", "kaynak-var");
  return { yol: sonuc.yol, anahtar: sonuc.anahtar };
};

// Sorgulu hedef: kayıt hedefi bugünkü adresine sorgu eklenmiş yol olur (sorgulu kayıt yolu yol kalır).
const sorguEkle = async (
  islem: VeritabaniIslemi,
  hedef: YonlendirmeHedefi,
  sorgu: string,
): Promise<YonlendirmeHedefGirdisi> => {
  if (hedef.tur === "yol") return { tur: "yol", yol: sorguyuTasi(hedef.yol, sorgu) };
  if (sorgu === "") return hedef;
  const acik = await kayitlarinAdresleri(islem, hedef.kayitTuru, [hedef.kimlik]);
  const adres = acik.get(hedef.kimlik);
  if (adres === undefined) throw hata("dogrulama", "hedef", "hedef-kayit-yok");
  return {
    tur: "yol",
    yol: sorguyuTasi(`/${kayitYolKokleri[hedef.kayitTuru]}/${adres.adresAdi}`, sorgu),
  };
};

// Hedefi çözer: kaydın yolunu kayda çevirir, başka yönlendirmenin kaynağına giden yolu onun hedefine kısaltır. Sıra
// vitrininkidir: bugün açılan kayıt ve yönlenen eski adres elle yönlendirmeden önce gelir; kaynağı açılan kayda ait
// (etkisiz) yönlendirmenin hedefi zincire girmez.
const hedefiCoz = async (
  islem: VeritabaniIslemi,
  girdi: YonlendirmeHedefGirdisi,
  kaynakAnahtari: string,
  haric?: string,
  derinlik = 0,
): Promise<{ hedef: YonlendirmeHedefi; anahtar: string | null }> => {
  if (girdi.tur === "kayit") {
    const acik = await kayitlarinAdresleri(islem, girdi.kayitTuru, [girdi.kimlik]);
    if (!acik.has(girdi.kimlik)) throw hata("dogrulama", "hedef", "hedef-kayit-yok");
    // Kaydın bugünkü adresi kaynağın kendisiyse yönlendirme kendine döner.
    const adres = acik.get(girdi.kimlik)?.adresAdi as string;
    if (`/${kayitYolKokleri[girdi.kayitTuru]}/${adres}` === kaynakAnahtari) {
      throw hata("dogrulama", "hedef", "dongu");
    }
    return {
      hedef: { tur: "kayit", kayitTuru: girdi.kayitTuru, kimlik: girdi.kimlik },
      anahtar: null,
    };
  }
  const sonuc = hedefYolunuDenetle(girdi.yol);
  if (!sonuc.tamam) throw hata("dogrulama", "hedef", sonuc.kod);
  if (kayitDegeriYasakMi(sonuc.yol)) throw hata("dogrulama", "hedef", "hedef-bicimi");
  if (sonuc.anahtar === kaynakAnahtari) throw hata("dogrulama", "hedef", "dongu");
  // Zincir tek adımdır; bozuk veride sonsuza dönülmez.
  if (derinlik > 3) throw hata("dogrulama", "hedef", "dongu");
  const kayit = kayitYolu(sonuc.anahtar);
  if (kayit !== undefined) {
    let cozum = await kayitAdresiniCoz(islem, kayit.tur, kayit.adresAdi);
    if (cozum.sonuc === "yonlendir")
      cozum = await kayitAdresiniCoz(islem, kayit.tur, cozum.adresAdi);
    if (cozum.sonuc === "kayit") {
      // Sorgusuz kayıt yolu kayda çevrilir: ad değişse de yönlendirme bugünkü adrese gider. Sorgulu yol olduğu gibi kalır.
      if (sonuc.sorgu === "") {
        return hedefiCoz(
          islem,
          { tur: "kayit", kayitTuru: kayit.tur, kimlik: cozum.kayit.kimlik },
          kaynakAnahtari,
          haric,
          derinlik + 1,
        );
      }
      return { hedef: { tur: "yol", yol: sonuc.yol }, anahtar: sonuc.anahtar };
    }
  }
  // Başka bir yönlendirmenin kaynağı: onun hedefi, hedefin sorgusu eklenerek.
  const [zincir] = await islem
    .select()
    .from(yonlendirmeler)
    .where(eq(yonlendirmeler.kaynak_anahtari, sonuc.anahtar))
    .limit(1);
  if (zincir !== undefined && zincir.kimlik !== haric) {
    const sonraki = await sorguEkle(islem, satirdanYonlendirme(zincir).hedef, sonuc.sorgu);
    return hedefiCoz(islem, sonraki, kaynakAnahtari, haric, derinlik + 1);
  }
  if (kayit !== undefined) throw hata("dogrulama", "hedef", "hedef-kayit-yok");
  return { hedef: { tur: "yol", yol: sonuc.yol }, anahtar: sonuc.anahtar };
};

// Yeni kaynağa giden yönlendirmeleri (zincir) yeni hedefe çevirir; gelenin hedefindeki sorgu yeni hedefe eklenir.
const zinciriKisalt = async (
  islem: VeritabaniIslemi,
  kim: DegisikligiYapan,
  kaynakAnahtari: string,
  hedef: YonlendirmeHedefi,
): Promise<void> => {
  const gelenler = await islem
    .select()
    .from(yonlendirmeler)
    .where(eq(yonlendirmeler.hedef_yolu_anahtari, kaynakAnahtari));
  for (const gelen of gelenler) {
    const onceki = satirdanYonlendirme(gelen);
    const soru = onceki.hedef.tur === "yol" ? onceki.hedef.yol.indexOf("?") : -1;
    const sorgu = soru === -1 || onceki.hedef.tur !== "yol" ? "" : onceki.hedef.yol.slice(soru + 1);
    const yeni = await hedefiCoz(
      islem,
      await sorguEkle(islem, hedef, sorgu),
      gelen.kaynak_anahtari,
      gelen.kimlik,
    );
    await islem
      .update(yonlendirmeler)
      .set({ ...hedefAlanlari(yeni.hedef, yeni.anahtar), degisme_zamani: sql`clock_timestamp()` })
      .where(eq(yonlendirmeler.kimlik, gelen.kimlik));
    await degisikligiKaydet(islem, {
      kim,
      islem: "yonlendirme.degisti",
      kayit: { tur: "yonlendirme", kimlik: gelen.kimlik },
      eski: kayitDegeri(onceki.kaynak, onceki.hedef),
      yeni: kayitDegeri(onceki.kaynak, yeni.hedef),
      yanEtki: true,
    });
  }
};

const girdiyiOku = (ham: unknown) => {
  const sonuc = yonlendirmeGirdisi.safeParse(ham);
  if (!sonuc.success) {
    throw new BilinenHata(
      "dogrulama",
      sonuc.error.issues.map((sorun) => ({ alan: sorun.path.join("."), kod: sorun.code })),
    );
  }
  return sonuc.data;
};

const ekle = async (
  vt: Veritabani | VeritabaniIslemi,
  kim: DegisikligiYapan,
  ham: unknown,
): Promise<Yonlendirme> => {
  const girdi = girdiyiOku(ham);
  return yaz(vt, async (islem) => {
    const [sayim] = await islem.select({ sayi: count() }).from(yonlendirmeler);
    if ((sayim?.sayi ?? 0) >= yonlendirmeSinirlari.enCok) {
      throw hata("is-kurali", "yonlendirme", "sinir");
    }
    const kaynak = await kaynagiDenetle(islem, girdi.kaynak);
    const { hedef, anahtar } = await hedefiCoz(islem, girdi.hedef, kaynak.anahtar);
    const [satir] = await islem
      .insert(yonlendirmeler)
      .values({
        kaynak_yolu: kaynak.yol,
        kaynak_anahtari: kaynak.anahtar,
        ...hedefAlanlari(hedef, anahtar),
      })
      .returning();
    if (satir === undefined) throw new Error("Yönlendirme yazılamadı.");
    await degisikligiKaydet(islem, {
      kim,
      islem: "yonlendirme.eklendi",
      kayit: { tur: "yonlendirme", kimlik: satir.kimlik },
      eski: null,
      yeni: kayitDegeri(kaynak.yol, hedef),
    });
    await zinciriKisalt(islem, kim, kaynak.anahtar, hedef);
    return satirdanYonlendirme(satir);
  });
};

const oku = async (islem: VeritabaniIslemi, kimlikHam: string): Promise<Satir> => {
  if (!kimlikMi(kimlikHam)) throw new BilinenHata("bulunamadi");
  const [satir] = await islem
    .select()
    .from(yonlendirmeler)
    .where(eq(yonlendirmeler.kimlik, kimligiDuzelt(kimlikHam)))
    .limit(1);
  if (satir === undefined) throw new BilinenHata("bulunamadi");
  return satir;
};

const degistir = async (
  vt: Veritabani | VeritabaniIslemi,
  kim: DegisikligiYapan,
  kimlikHam: string,
  ham: unknown,
): Promise<Yonlendirme> => {
  const girdi = girdiyiOku(ham);
  return yaz(vt, async (islem) => {
    const onceki = await oku(islem, kimlikHam);
    const kaynak = await kaynagiDenetle(islem, girdi.kaynak, onceki.kimlik);
    const { hedef, anahtar } = await hedefiCoz(islem, girdi.hedef, kaynak.anahtar, onceki.kimlik);
    const eski = satirdanYonlendirme(onceki);
    const eskiDeger = kayitDegeri(eski.kaynak, eski.hedef);
    const yeniDeger = kayitDegeri(kaynak.yol, hedef);
    if (JSON.stringify(eskiDeger) === JSON.stringify(yeniDeger)) return eski;
    const [satir] = await islem
      .update(yonlendirmeler)
      .set({
        kaynak_yolu: kaynak.yol,
        kaynak_anahtari: kaynak.anahtar,
        ...hedefAlanlari(hedef, anahtar),
        degisme_zamani: sql`clock_timestamp()`,
      })
      .where(eq(yonlendirmeler.kimlik, onceki.kimlik))
      .returning();
    if (satir === undefined) throw new Error("Yönlendirme yazılamadı.");
    await degisikligiKaydet(islem, {
      kim,
      islem: "yonlendirme.degisti",
      kayit: { tur: "yonlendirme", kimlik: onceki.kimlik },
      eski: eskiDeger,
      yeni: yeniDeger,
    });
    if (kaynak.anahtar !== onceki.kaynak_anahtari) {
      await zinciriKisalt(islem, kim, kaynak.anahtar, hedef);
    }
    return satirdanYonlendirme(satir);
  });
};

const sil = (
  vt: Veritabani | VeritabaniIslemi,
  kim: DegisikligiYapan,
  kimlikHam: string,
): Promise<void> =>
  yaz(vt, async (islem) => {
    const satir = await oku(islem, kimlikHam);
    await islem.delete(yonlendirmeler).where(eq(yonlendirmeler.kimlik, satir.kimlik));
    const eski = satirdanYonlendirme(satir);
    await degisikligiKaydet(islem, {
      kim,
      islem: "yonlendirme.silindi",
      kayit: { tur: "yonlendirme", kimlik: satir.kimlik },
      eski: kayitDegeri(eski.kaynak, eski.hedef),
      yeni: null,
    });
  });

export const yonlendirmeleriOku = async (
  vt: Veritabani | VeritabaniIslemi,
): Promise<Yonlendirme[]> =>
  (await vt.select().from(yonlendirmeler).orderBy(asc(yonlendirmeler.olusturma_zamani))).map(
    satirdanYonlendirme,
  );

// Hedefi kayıt olan yönlendirmelerin bugünkü adresleri (açılmayan kayıt haritada yoktur).
export const hedefKayitlarininAdresleri = async (
  vt: Veritabani | VeritabaniIslemi,
  liste: readonly Yonlendirme[],
): Promise<Map<string, { ad: string; yol: string }>> => {
  const turler = new Map<AdresliKayitTuru, string[]>();
  for (const { hedef } of liste) {
    if (hedef.tur === "kayit")
      turler.set(hedef.kayitTuru, [...(turler.get(hedef.kayitTuru) ?? []), hedef.kimlik]);
  }
  const sonuc = new Map<string, { ad: string; yol: string }>();
  await Promise.all(
    [...turler].map(async ([tur, kimlikler]) => {
      const adresler = await kayitlarinAdresleri(vt, tur, kimlikler);
      for (const [kimlik, { ad, adresAdi }] of adresler) {
        sonuc.set(kimlik, { ad, yol: `/${kayitYolKokleri[tur]}/${adresAdi}` });
      }
    }),
  );
  return sonuc;
};

export const yonlendirmeServisi = { ekle, degistir, sil };

// Testlerin ve listenin tek satır okuması.
export const yonlendirmeOku = async (
  vt: Veritabani | VeritabaniIslemi,
  kimlik: string,
): Promise<Yonlendirme | null> => {
  if (!kimlikMi(kimlik)) return null;
  const [satir] = await vt
    .select()
    .from(yonlendirmeler)
    .where(inArray(yonlendirmeler.kimlik, [kimligiDuzelt(kimlik)]))
    .limit(1);
  return satir === undefined ? null : satirdanYonlendirme(satir);
};
