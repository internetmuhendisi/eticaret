// Sitenin başlangıç kataloğunu (baslangic/katalog.json, kart 0084) bir kez yazar.
//
// - Ne zaman: arka plan süreci açılırken (arka-plan-isleri/surec.ts). Katalog hiç kurulmamışsa
//   (ürün, kategori, marka, etiket ya da özellik tablosunda, silinmiş bile olsa, tek satır yoksa)
//   dosya yazılır.
//   Sonra dosya kullanılmaz: mağaza sahibinin sildiği ürün geri gelmez (karar 0060'taki yol).
// - Nasıl: yalnız servislerle. Doğrulama, adres adı, değişiklik kaydı, fiyat geçmişi ve stok geçmişi
//   panelden girilen bir üründeki gibidir. Yazan, değişiklik kaydında "baslangic-katalog" adlı sistem
//   işlemidir.
// - Bütün katalog tek veritabanı işlemindedir: bir parça yazılamazsa hiçbiri yazılmaz, yarım katalog
//   kalmaz. Servisler kendi işlemlerini bu işlemin içinde kayıt noktası olarak açar. İşlem önce kendi
//   kilidini alır: aynı anda açılan iki süreç kataloğu iki kez yazmaz.
// - Kilit sırası: katalog, kategori, marka, etiket, özellik, ürün; sonra gerekirse vergi (vergi tablosu
//   kurulmamışsa okuma onu kurar). Katalog kurulu mu sorusu bu kilitler alındıktan sonra sorulur: arada
//   panelden açılan bir kategori, marka, etiket, özellik ya da ürün kataloğa karışmaz (kart 0084
//   kontrolü; özellik kart 0100). Hiçbir iş ürün kilidinden sonra kategori, grup ya da özellik kilidini,
//   vergi kilidinden sonra ötekileri almaz.
// - Özellikler ve varyantlar (kart 0100): özellikler ürünlerden önce yazılır, ürünün değerleri ürün
//   girdisiyle gider (liste değeri seçeneğin kimliğine çevrilir). Seçenekli üründe seçenekler panelde
//   olduğu gibi eklenir (ilk seçenek basit birimi siler), her birleşim kendi birimidir; fiyatı ve stoğu
//   o birime yazılır, görseli ürünün galerisindeki öğedir.
// - Galeri görselleri (kart 0087): dosya kaydetme bir veritabanı işleminin içinde çağrılamaz (karar
//   0058). Bu yüzden katalog kurulu değilse görseller önce, her biri kendi işleminde, boyutlarıyla dosya
//   deposuna kaydedilir; katalog işlemi onları kimlikleriyle galeriye bağlar. Katalog yazılmazsa (hata
//   ya da arada başka bir süreç kurdu) bu çağrının kaydettiği görseller ve boyutları silinmiş
//   işaretlenir; kayıtsız dosyaların temizliği kart 0093'tedir. Görsel kaydedilemezse katalog yazılmaz.
//   Kategorinin görseli de aynı yolla kaydedilir (kart 0115).
import { readFile } from "node:fs/promises";
import { sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { type DegisikligiYapan, sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { dosyaKlasoru, dosyaSil, gorselKaydet } from "../dosya/servis.ts";
import { etiketler } from "../etiket/model.ts";
import { etiketServisi } from "../etiket/servis.ts";
import { siteninFiyatServisi } from "../fiyat/servis.ts";
import { kategoriler } from "../kategori/model.ts";
import { kategoriEkle, kategoriKilidiAl } from "../kategori/servis.ts";
import { markalar } from "../marka/model.ts";
import { markaServisi } from "../marka/servis.ts";
import { ozellikler } from "../ozellik/model.ts";
import { ozellikServisi } from "../ozellik/servis.ts";
import { stokServisi } from "../stok/servis.ts";
import { siteninVergiServisi } from "../vergi/servis.ts";
import { yorumServisi } from "../yorum/servis.ts";
import { type KatalogBaslangici, katalogGorselAdlari } from "./baslangic-semasi.ts";
import { urunKilidiAl } from "./kilit.ts";
import { urunler } from "./model.ts";
import { siteninUrunServisi } from "./servis.ts";
import { birlesimAnahtari, secenekleriOku } from "./varyant.ts";

export const baslangicKatalogYazari = sistemIslemi("baslangic-katalog");

export const katalogKilidiAl = (islem: VeritabaniIslemi) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext('katalog-baslangic'))`);

const bosKatalogMu = (katalog: KatalogBaslangici) =>
  katalog.kategoriler.length === 0 &&
  katalog.markalar.length === 0 &&
  katalog.etiketler.length === 0 &&
  katalog.ozellikler.length === 0 &&
  katalog.urunler.length === 0;

// Silinmiş satır da sayılır: mağaza sahibi her şeyi silse de katalog yeniden yazılmaz. Başlangıç düzeni de
// kataloğa başvurmadan önce bunu sorar (cekirdek/moduller/duzen/baslangic.ts).
export const katalogKuruluMu = async (islem: VeritabaniIslemi) => {
  for (const tablo of [urunler, kategoriler, markalar, etiketler, ozellikler]) {
    const satir = await islem.select({ kimlik: tablo.kimlik }).from(tablo).limit(1);
    if (satir.length > 0) return true;
  }
  return false;
};

const kimligi = (harita: ReadonlyMap<string, string>, adresAdi: string) => {
  const kimlik = harita.get(adresAdi);
  // Şema bağlantıların dosyada karşılığı olduğunu denetler; buraya düşen bir yazılım hatasıdır.
  if (kimlik === undefined) throw new Error(`Başlangıç kataloğunda ${adresAdi} bulunamadı.`);
  return kimlik;
};

// Verilen görselleri (baslangic/gorseller/ klasöründeki dosya adları) boyutlarıyla dosya deposuna kaydeder ve
// dosya adından kaydın kimliğine haritayla yaz'ı çağırır. Dosya kaydetme veritabanı işleminin içinde
// çağrılamaz (karar 0058), bu yüzden yaz'dan öncedir. Bir görsel kaydedilemezse, yaz hata verirse ya da false
// dönerse (arada başka bir süreç kurdu) kaydedilenler silinmiş işaretlenir. Başlangıç düzeni de kullanır.
export const baslangicGorselleriyle = async (
  vt: Veritabani,
  site: Site,
  adlar: ReadonlySet<string>,
  klasor: () => string,
  yaz: (gorseller: Map<string, string>) => Promise<boolean>,
  // Her görsel kaydedilince kaydedilenlerin sayısıyla çağrılır (demo içe aktarmanın ilerlemesi, kart 0348).
  kaydedildi?: (adet: number) => Promise<void>,
): Promise<boolean> => {
  const kaydedilenler: string[] = [];
  let yazildi = false;
  try {
    const kimlikler = new Map<string, string>();
    for (const ad of adlar) {
      const yol = site.katalogGorselleri[ad];
      // Site doğrulaması her adın dosyasını bulur; buraya düşen bir yazılım hatasıdır.
      if (yol === undefined) throw new Error(`Başlangıç görseli bulunamadı: ${ad}.`);
      const sonuc = await gorselKaydet(vt, await readFile(yol), klasor());
      if (!sonuc.tamam) {
        throw new Error(`Başlangıç görseli kaydedilemedi: ${ad} (${sonuc.hata}).`);
      }
      kaydedilenler.push(sonuc.dosya.kimlik, ...Object.values(sonuc.boyutlar).map((d) => d.kimlik));
      kimlikler.set(ad, sonuc.dosya.kimlik);
      await kaydedildi?.(kimlikler.size);
    }
    yazildi = await yaz(kimlikler);
    return yazildi;
  } finally {
    // Temizlik hatası asıl hatanın üstüne yazmaz: günlüğe yazılır, kalan dosyaların temizliği kart
    // 0093'tedir.
    if (!yazildi) {
      for (const kimlik of kaydedilenler) {
        await dosyaSil(vt, kimlik).catch((hata: unknown) =>
          gunluk.hata("başlangıç görseli silinmiş işaretlenemedi", { hata }),
        );
      }
    }
  }
};

// Katalog yazıldıysa true. Dosya boşsa ya da katalog zaten kurulmuşsa hiçbir şey yazılmaz. klasor,
// görsellerin kaydedileceği dosya klasörüdür; verilmezse sitenin klasörü (DOSYA_KLASORU), yalnız katalogda
// görsel varsa sorulur.
export const katalogBaslangiciniKur = async (
  vt: Veritabani,
  site: Site,
  klasor: () => string = dosyaKlasoru,
): Promise<boolean> => {
  const katalog = site.katalogBaslangici;
  if (bosKatalogMu(katalog)) return false;
  // Kurulu katalogda görseller boşuna kaydedilmesin. Kesin cevap işlemin içinde, kilitlerden sonradır.
  if (await vt.transaction(katalogKuruluMu)) return false;
  return baslangicGorselleriyle(vt, site, katalogGorselAdlari(katalog), klasor, (gorseller) =>
    katalogIsleminiYaz(vt, site, gorseller),
  );
};

const katalogIsleminiYaz = (
  vt: Veritabani,
  site: Site,
  gorseller: Map<string, string>,
): Promise<boolean> =>
  vt.transaction(async (islem) => {
    await katalogKilidiAl(islem);
    await kategoriKilidiAl(islem);
    await markaServisi.kilidiAl(islem);
    await etiketServisi.kilidiAl(islem);
    await ozellikServisi.kilidiAl(islem);
    await urunKilidiAl(islem);
    if (await katalogKuruluMu(islem)) return false;
    await katalogYaz(islem, site, site.katalogBaslangici, gorseller, {
      kim: baslangicKatalogYazari,
    });
    return true;
  });

// Katalogun yazılmış kayıtları: paketteki adres adından (özellikte addan) kimliğe. Eşleşen kayıt (demo içe aktarma)
// mağazanın kimliğiyle girer.
export type YazilanKatalog = {
  kategori: Map<string, string>;
  marka: Map<string, string>;
  etiket: Map<string, string>;
  urun: Map<string, string>;
};

// Demo içe aktarmanın seçenekleri (kart 0347, karar 0204). Başlangıç kurulumu yalnız kim verir.
export type KatalogYazmaSecenekleri = {
  kim: DegisikligiYapan;
  // Mağazada aynı adlı kayıt: yazılmaz, kimliği kullanılır. Anahtar paketteki adres adı (özellikte ad).
  eslesenler?: {
    kategori: ReadonlyMap<string, string>;
    marka: ReadonlyMap<string, string>;
    etiket: ReadonlyMap<string, string>;
    ozellik: ReadonlyMap<string, { kimlik: string; secenekler: ReadonlyMap<string, string> }>;
  };
  // Yazılan kaydın adres adı (mağazada kullanılmışsa sayılı). Verilmezse paketteki ad.
  adresAdi?: (tur: "kategori" | "marka" | "etiket" | "urun", adresAdi: string) => Promise<string>;
  // Yazılan özelliğin adı (aynı adlı ama eşleşmeyen özellik sayılı ad alır).
  ozellikAdi?: (ad: string) => Promise<string>;
  urunAdi?: (ad: string) => string;
  // Örnek yorumlar: başlangıç kurulumunda yazılır, içe aktarmada yazılmaz (gerçek mağazada sahte yorum olurdu).
  yorumlar?: boolean;
};

// Katalogun kayıtlarını çağıranın işleminde yazar. Kilitler ve "kurulu mu" sorusu çağıranındır (kilit sırası yukarıda).
export const katalogYaz = async (
  islem: VeritabaniIslemi,
  site: Site,
  katalog: KatalogBaslangici,
  gorseller: ReadonlyMap<string, string>,
  secenekler: KatalogYazmaSecenekleri,
): Promise<YazilanKatalog> => {
  const { kim, eslesenler } = secenekler;
  const adresAdi = secenekler.adresAdi ?? (async (_tur, ad) => ad);
  const ozellikAdi = secenekler.ozellikAdi ?? (async (ad: string) => ad);
  const urunAdi = secenekler.urunAdi ?? ((ad: string) => ad);
  const urunServisi = siteninUrunServisi(site);
  const fiyatServisi = siteninFiyatServisi(site);
  const stok = stokServisi();
  // Vergi sınıfı adla bulunur; yalnız silinmemiş sınıflar. Vergi tablosu henüz kurulmamışsa bu okuma
  // onu da başlangıç verisiyle kurar.
  const vergiSiniflari = new Map(
    (await siteninVergiServisi(site).tabloyuOku(islem)).map((sinif) => [sinif.ad, sinif.kimlik]),
  );
  const kategoriKimlikleri = new Map<string, string>();
  for (const kategori of katalog.kategoriler) {
    const { gorsel, ...alanlar } = kategori;
    const eslesen = eslesenler?.kategori.get(kategori.adresAdi);
    if (eslesen !== undefined) {
      kategoriKimlikleri.set(kategori.adresAdi, eslesen);
      continue;
    }
    const yazilan = { ...alanlar, adresAdi: await adresAdi("kategori", alanlar.adresAdi) };
    kategoriKimlikleri.set(
      kategori.adresAdi,
      await kategoriEkle(
        islem,
        kim,
        gorsel === undefined ? yazilan : { ...yazilan, gorsel: kimligi(gorseller, gorsel) },
      ),
    );
  }
  const markaKimlikleri = new Map<string, string>();
  for (const marka of katalog.markalar) {
    const eslesen = eslesenler?.marka.get(marka.adresAdi);
    markaKimlikleri.set(
      marka.adresAdi,
      eslesen ??
        (await markaServisi.ekle(islem, kim, {
          ...marka,
          adresAdi: await adresAdi("marka", marka.adresAdi),
        })),
    );
  }
  const etiketKimlikleri = new Map<string, string>();
  for (const etiket of katalog.etiketler) {
    const eslesen = eslesenler?.etiket.get(etiket.adresAdi);
    etiketKimlikleri.set(
      etiket.adresAdi,
      eslesen ??
        (await etiketServisi.ekle(islem, kim, {
          ...etiket,
          adresAdi: await adresAdi("etiket", etiket.adresAdi),
        })),
    );
  }

  // Özellik adından kimliğine ve (liste türünde) seçenek adından kimliğine.
  const ozellikKimlikleri = new Map<string, { kimlik: string; secenekler: Map<string, string> }>();
  for (const ozellik of katalog.ozellikler) {
    const eslesen = eslesenler?.ozellik.get(ozellik.ad);
    if (eslesen !== undefined) {
      ozellikKimlikleri.set(ozellik.ad, {
        kimlik: eslesen.kimlik,
        secenekler: new Map(eslesen.secenekler),
      });
      continue;
    }
    const kimlik = await ozellikServisi.ekle(islem, kim, {
      ...ozellik,
      ad: await ozellikAdi(ozellik.ad),
    });
    const okunan = await ozellikServisi.oku(kimlik, islem);
    if (okunan === undefined) throw new Error(`${ozellik.ad} özelliği okunamadı.`);
    ozellikKimlikleri.set(ozellik.ad, {
      kimlik,
      secenekler: new Map(okunan.secenekler.map((s) => [s.ad, s.kimlik])),
    });
  }

  // İlgili ürünler bütün ürünler yazıldıktan sonra bağlanır: dosyada sonra gelen ürün de seçilebilir.
  const urunKimlikleri = new Map<string, string>();
  for (const urun of katalog.urunler) {
    const {
      fiyat,
      stok: miktar,
      ilgiliUrunler,
      galeri,
      vergiSinifi,
      kategoriler,
      etiketler,
      marka,
      ozellikler: degerler,
      secenekler,
      birlesimler,
      // Örnek yorumlar ürünler yazıldıktan sonra yazılır (aşağıda).
      yorumlar: _yorumlar,
      ...alanlar
    } = urun;
    const sinif = vergiSinifi === null ? null : vergiSiniflari.get(vergiSinifi);
    if (sinif === undefined) {
      throw new Error(
        `Başlangıç kataloğundaki ${urun.adresAdi} ürününün vergi sınıfı yok: ${vergiSinifi}.`,
      );
    }
    const kimlik = await urunServisi.urunEkle(islem, kim, {
      ...alanlar,
      ad: urunAdi(alanlar.ad),
      adresAdi: await adresAdi("urun", alanlar.adresAdi),
      vergiSinifi: sinif,
      kategoriler: kategoriler.map((ad) => kimligi(kategoriKimlikleri, ad)),
      etiketler: etiketler.map((ad) => kimligi(etiketKimlikleri, ad)),
      marka: marka === undefined ? null : kimligi(markaKimlikleri, marka),
      ozellikler: degerler.map(({ ozellik, deger }) => {
        const tanim = ozellikKimlikleri.get(ozellik);
        if (tanim === undefined) throw new Error(`Başlangıç kataloğunda ${ozellik} özelliği yok.`);
        const secenek = typeof deger === "string" ? tanim.secenekler.get(deger) : undefined;
        return { ozellik: tanim.kimlik, deger: secenek ?? deger };
      }),
    });
    urunKimlikleri.set(urun.adresAdi, kimlik);
    const galeriOgeleri = new Map<string, string>();
    for (const oge of galeri) {
      if ("video" in oge) {
        await urunServisi.galeriyeVideoEkle(islem, kim, kimlik, {
          adres: oge.video,
          alternatifMetin: oge.alternatifMetin,
        });
        continue;
      }
      const dosya = gorseller.get(oge.gorsel);
      if (dosya === undefined) throw new Error(`Görsel kaydedilmemiş: ${oge.gorsel}.`);
      galeriOgeleri.set(
        oge.gorsel,
        await urunServisi.galeriyeGorselEkle(islem, kim, kimlik, {
          dosya,
          alternatifMetin: oge.alternatifMetin,
        }),
      );
    }
    const birimiDoldur = async (
      birim: string,
      birimFiyati: typeof fiyat,
      birimStogu: number | undefined,
    ) => {
      if (birimFiyati !== undefined) await fiyatServisi.fiyatYaz(islem, kim, birim, birimFiyati);
      if (birimStogu !== undefined && birimStogu > 0) {
        await stok.stokDuzelt(islem, kim, birim, {
          gorulenMiktar: 0,
          yeniMiktar: birimStogu,
          sebep: "yeni-mal",
        });
      }
    };
    if (secenekler.length === 0) {
      const birim = (await urunServisi.urunuOku(islem, kimlik))?.birimler[0]?.kimlik;
      if (birim === undefined) throw new Error(`${urun.adresAdi} ürününün birimi okunamadı.`);
      await birimiDoldur(birim, fiyat, miktar);
      continue;
    }
    // Basit ürünün birimi seçenekler eklenince ilk değerlerin birleşimi olur (karar 0163): katalogda o birleşim varsa
    // alanlarını alır, yoksa silinir.
    const ilkBirim = (await urunServisi.urunuOku(islem, kimlik))?.birimler[0]?.kimlik;
    if (ilkBirim === undefined) throw new Error(`${urun.adresAdi} ürününün birimi okunamadı.`);
    for (const secenek of secenekler) await urunServisi.secenekEkle(islem, kim, kimlik, secenek);
    // Seçeneklerin sırasıyla, değer adından kimliğine.
    const degerKimlikleri = (
      (await secenekleriOku(islem, [kimlik], { silinmisler: false })).get(kimlik) ?? []
    ).map((secenek) => new Map(secenek.degerler.map((d) => [d.ad, d.kimlik])));
    const ilkAnahtar = birlesimAnahtari(
      degerKimlikleri.map((degerler) => degerler.values().next().value ?? ""),
    );
    let ilkBirimKullanildi = false;
    for (const {
      degerler: adlar,
      gorsel,
      fiyat: birimFiyati,
      stok: birimStogu,
      ...birimAlanlari
    } of birlesimler) {
      const degerler = adlar.map((ad, sira) => {
        const deger = degerKimlikleri[sira]?.get(ad);
        if (deger === undefined) throw new Error(`${urun.adresAdi} ürününde ${ad} değeri yok.`);
        return deger;
      });
      const alanlar = {
        ...birimAlanlari,
        ...(gorsel === undefined ? {} : { gorsel: kimligi(galeriOgeleri, gorsel) }),
      };
      let birim: string;
      if (!ilkBirimKullanildi && birlesimAnahtari(degerler) === ilkAnahtar) {
        await urunServisi.birlesimDegistir(islem, kim, ilkBirim, alanlar);
        birim = ilkBirim;
        ilkBirimKullanildi = true;
      } else {
        birim = await urunServisi.birlesimEkle(islem, kim, kimlik, { ...alanlar, degerler });
      }
      await birimiDoldur(birim, birimFiyati, birimStogu);
    }
    if (!ilkBirimKullanildi) await urunServisi.birlesimSil(islem, kim, ilkBirim);
  }
  // Örnek yorumlar (kart 0139): ürünler yazıldıktan sonra, katalogdaki sırayla (sonra gelen daha yeni).
  const yorumYazari = yorumServisi(site);
  for (const urun of secenekler.yorumlar === false ? [] : katalog.urunler) {
    for (const yorum of urun.yorumlar) {
      await yorumYazari.baslangicYorumuEkle(
        islem,
        kim,
        kimligi(urunKimlikleri, urun.adresAdi),
        yorum,
      );
    }
  }
  for (const urun of katalog.urunler) {
    if (urun.ilgiliUrunler.length === 0) continue;
    await urunServisi.urunDegistir(islem, kim, kimligi(urunKimlikleri, urun.adresAdi), {
      ilgiliUrunler: urun.ilgiliUrunler.map((ad) => kimligi(urunKimlikleri, ad)),
    });
  }
  return {
    kategori: kategoriKimlikleri,
    marka: markaKimlikleri,
    etiket: etiketKimlikleri,
    urun: urunKimlikleri,
  };
};
