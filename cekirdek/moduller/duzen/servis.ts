// Sitenin düzenini okuyan ve değiştiren tek yol (kart 0106, karar 0081).
//
// - Düzen sürüm sürüm saklanır (model.ts), son sürüm geçerlidir. Sitenin hiç sürümü yoksa ilk okumada
//   başlangıç düzeniyle (site klasöründeki baslangic/duzen.json ya da başlangıç temasının düzeni) bir kez
//   yazılır; her bölüme yeni bir kimlik verilir. Sitenin dosyasındaki adres adları kayıtların kimliğine
//   çevrilir; dosya kataloğa başvuruyorsa düzen katalogdan önce kurulmaz (baslangic.ts, kart 0114). Arka plan
//   süreci açılırken katalog ve menülerden sonra düzeni kurar (baslangiciKur).
// - Bölüm işlemleri: ekleme, alan değerlerini ve görünümü değiştirme, gizleme ve gösterme, bir alandaki
//   bölümleri sıralama, silme. Her işlem bütün düzeni yeni sürüm olarak yazar ve değişiklik kaydına girer,
//   ikisi aynı veritabanı işleminde. Yazmalar düzen kilidini alır: aynı anda gelen iki işlem sırayla çalışır,
//   biri ötekini ezmez.
// - Eklenen ya da değişen bölüm bölüm kütüphanesinin kurallarından geçer (tür, alan, görünüm, değerler) ve
//   başvurduğu kayıtların (görsel, kategori, marka, etiket, ürün; menü koduyla, kart 0108) var ve silinmemiş
//   olduğu denetlenir.
//   Başvurulan satırlar paylaşımlı kilitlenir: aynı anda silinen kayda bağlanılmaz.
// - Vitrin yalnız görünür, türü kütüphanede olan, değerleri geçerli ve bağlı olduğu işlevi yazılmış bölümleri
//   çizer. Panel her bölümün çizilip çizilmediğini ve nedenini görür.
//
// İzin kapıda denetlenir (izinler.ts); servis yalnız kimin yaptığını kayda yazar.
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { hatayiKaydet } from "../../izleme/hata-katmani.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { type DegisikligiYapan, sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import { type Islev, yazilanIslevler } from "../../kayitlar/islevler.ts";
import { type DuzenAlani, duzenAlanlari } from "../../kayitlar/tema.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt, kimlikMi } from "../../veritabani/kimlik.ts";
import {
  alandakiEnCokBolum,
  type BolumKutuphanesi,
  type BolumOrnegi,
  baslangictanDuzen,
  bolumuDenetle,
  bosDuzen,
  type Duzen,
  type DuzenSorunu,
  duzenBaslangicBaglari,
  duzeniCevir,
  duzenSemasi,
  duzenSorunlari,
} from "../../vitrin/bolum-kutuphanesi/duzen.ts";
import { bolumKutuphanesi } from "../../vitrin/bolum-kutuphanesi/kutuphane.ts";
import {
  type BolumBaglari,
  type BolumDegerleri,
  bolumBaglari,
  bosBaglar,
  kayitliKip,
} from "../../vitrin/bolum-kutuphanesi/tarif.ts";
import { degisiklikKayitlari } from "../degisiklik-kaydi/model.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { dosyaKlasoru, gorselHazirMi } from "../dosya/servis.ts";
import { etiketler } from "../etiket/model.ts";
import { kategoriler } from "../kategori/model.ts";
import { kategoriKilidiAl } from "../kategori/servis.ts";
import { markalar } from "../marka/model.ts";
import { menuler } from "../menu/model.ts";
import { baslangicGorselleriyle } from "../urun/baslangic.ts";
import { urunler } from "../urun/model.ts";
import { baslangicDuzeniniBagla, KatalogBekleniyor } from "./baslangic.ts";
import { duzenSurumleri } from "./model.ts";

// Başlangıç düzenini yazan, değişiklik kaydında "kim" olarak görünür.
export const duzenBaslangicYazari = sistemIslemi("baslangic-duzeni");

export const duzenServisHatalari = [
  "siralama-gecersiz",
  "alan-dolu",
  "onceki-surum-yok",
  "surum-kullanilamaz",
  "tema-degisikligi",
  "duzen-degisti",
] as const;

// Tema servisinin düzene yazdığı işlemler (kart 0113): bu sürümler panelin "Önceki hâline dön"üyle geri alınmaz.
const temaninDuzenIslemleri = ["duzen.tema-degisti", "duzen.geri-donuldu"] as const;

// Bölümün vitrinde çizilmeme nedeni: panel bunu gösterir.
export type CizilmemeNedeni =
  | { tur: "gizli" }
  | { tur: "islev-yok"; islev: Islev }
  | { tur: "tanimsiz" }
  | { tur: "gecersiz" };

export type DuzenDurumu = {
  kimlik: string;
  sira: number;
  duzen: Duzen;
};

export type BolumGirdisi = {
  tur: string;
  gorunum?: string | undefined;
  gizli?: boolean | undefined;
  degerler: BolumDegerleri;
};

type Sorun = { alan: string; kod: string };
const dogrulama = (sorunlar: Sorun[]) => new BilinenHata("dogrulama", sorunlar);
const sorunlariCevir = (sorunlar: DuzenSorunu[], onEk: string[] = []): Sorun[] =>
  sorunlar.map(({ yer, kod }) => ({ alan: [...onEk, ...yer].join("."), kod }));

export const duzenKilidiAl = (islem: VeritabaniIslemi) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext('duzen'))`);

const alanlar = {
  kimlik: duzenSurumleri.kimlik,
  sira: duzenSurumleri.sira,
  duzen: duzenSurumleri.duzen,
};

type Satir = { kimlik: string; sira: number; duzen: unknown };

// Kayıtlı düzenin biçimi. Biçime uymuyorsa hata verir: bir veri değişikliğiyle düzeltilmeli. Değerler burada
// kütüphaneye göre denetlenmez (kütüphaneden çıkan tür düzeni okunmaz yapmasın). Eski bir çekirdeğin kaldırdığı
// görünüm, alan ve seçenek kodları bugünkü karşılıklarına çevrilir (kart 0122, karar 0113): düzen her okunduğunda
// buradan geçer, bir sonraki kaydedilişinde yeni kodla yazılır.
const durum = (satir: Satir, kutuphane: BolumKutuphanesi): DuzenDurumu => {
  const sonuc = duzenSemasi.safeParse(satir.duzen);
  if (!sonuc.success) {
    throw new Error(
      `Düzen sürümü biçime uymuyor: sıra ${satir.sira}. Bir veri değişikliğiyle düzeltilmeli.`,
    );
  }
  return { kimlik: satir.kimlik, sira: satir.sira, duzen: duzeniCevir(sonuc.data, kutuphane) };
};

// Bölümün değişiklik kaydındaki hâli.
const bolumKaydi = (bolum: BolumOrnegi, alan: DuzenAlani) => ({
  alan,
  kimlik: bolum.kimlik,
  tur: bolum.tur,
  gorunum: bolum.gorunum,
  gizli: bolum.gizli,
  degerler: JSON.parse(JSON.stringify(bolum.degerler)) as Record<string, unknown>,
});

// Kimlik dışarıdan gelir: büyük harfle de yazılabilir, düzendeki kimlikler küçük harflidir (kart 0119).
const bolumuBul = (duzen: Duzen, kimlikGirdisi: string) => {
  const kimlik = kimligiDuzelt(kimlikGirdisi);
  for (const alan of duzenAlanlari) {
    const sira = duzen[alan].findIndex((bolum) => bolum.kimlik === kimlik);
    const bolum = duzen[alan][sira];
    if (bolum !== undefined) return { alan, sira, bolum };
  }
  return undefined;
};

// Başvurulan kayıtların var ve silinmemiş olduğu, aynı işlemde paylaşımlı kilitlenerek. Görsel boyutlarıyla
// hazır olmalı (galerideki kuralın aynısı).
// Kategoriye başvuran yazma önce kategori kilidini alır (kart 0125, karar 0114): kategori silme üstü ve altlarını
// sırayla günceller, bölüm aynı satırları ters sırayla kilitlerse ikisi birbirini bekleyip kilitlenir (gerçek
// veritabanıyla ölçüldü). Kilit sırası düzen, kategori, satırlar (başlangıç düzeniyle aynı, baslangic.ts);
// kategori servisi düzen kilidini almaz. Satırlar kimlik sırasıyla kilitlenir.
const baglariDenetle = async (islem: VeritabaniIslemi, baglar: BolumBaglari): Promise<Sorun[]> => {
  const sorunlar: Sorun[] = [];
  if (baglar.kategori.size > 0) await kategoriKilidiAl(islem);
  const eksik = (yollar: string[] | undefined, kod: string) => {
    for (const yol of yollar ?? []) sorunlar.push({ alan: `degerler.${yol}`, kod });
  };
  const tablolar = [
    ["kategori", kategoriler],
    ["marka", markalar],
    ["etiket", etiketler],
    ["urun", urunler],
  ] as const;
  for (const [tur, tablo] of tablolar) {
    const kimlikler = [...baglar[tur].keys()];
    if (kimlikler.length === 0) continue;
    const bulunan = await islem
      .select({ kimlik: tablo.kimlik })
      .from(tablo)
      .where(and(inArray(tablo.kimlik, kimlikler.filter(kimlikMi)), isNull(tablo.silinme_zamani)))
      .orderBy(tablo.kimlik)
      .for("share");
    const varolan = new Set(bulunan.map((satir) => satir.kimlik));
    for (const kimlik of kimlikler) {
      if (!varolan.has(kimlik)) eksik(baglar[tur].get(kimlik), "kayit-yok");
    }
  }
  // Menü koduyla başvurulur (kart 0108): kod silinmemiş bir menünün olmalı. Menü satırı paylaşımlı kilitlenir,
  // aynı anda silinen menüye bağlanılmaz. Kilit sırası: düzen, menü satırı; menü servisi düzen kilidini almaz.
  const menuKodlari = [...baglar.menu.keys()];
  if (menuKodlari.length > 0) {
    const bulunan = await islem
      .select({ kod: menuler.kod })
      .from(menuler)
      .where(and(inArray(menuler.kod, menuKodlari), isNull(menuler.silinme_zamani)))
      .orderBy(menuler.kod)
      .for("share");
    const varolan = new Set(bulunan.map((satir) => satir.kod));
    for (const kod of menuKodlari) {
      if (!varolan.has(kod)) eksik(baglar.menu.get(kod), "kayit-yok");
    }
  }
  for (const [gorsel, yollar] of baglar.gorsel) {
    if ((await gorselHazirMi(islem, gorsel)) !== "hazir") eksik(yollar, "gorsel-gecersiz");
  }
  return sorunlar;
};

export const duzenServisi = (
  site: () => Site,
  kutuphane: () => BolumKutuphanesi = () => bolumKutuphanesi,
  islevler: () => Readonly<Record<Islev, boolean>> = () => yazilanIslevler,
) => {
  const sonSatir = async (vt: Veritabani | VeritabaniIslemi): Promise<Satir | undefined> => {
    const [satir] = await vt
      .select(alanlar)
      .from(duzenSurumleri)
      .orderBy(desc(duzenSurumleri.sira))
      .limit(1);
    return satir;
  };

  // Kilit alınmış işlemin içinde: sürüm yoksa başlangıç düzenini yazar ve son satırı döndürür.
  // gorseller: açılıştaki kurulumun kaydettiği görseller, dosya adından kimliğe (kart 0115).
  const baslangicliSon = async (
    islem: VeritabaniIslemi,
    gorseller?: ReadonlyMap<string, string>,
  ): Promise<Satir> => {
    const son = await sonSatir(islem);
    if (son !== undefined) return son;
    // Kayda başvuruyorsa ve katalog kurulmamışsa KatalogBekleniyor: hiçbir şey yazılmaz.
    const { duzen, bulunamayanlar } = await baslangicDuzeniniBagla(
      islem,
      baslangictanDuzen(site().duzenBaslangici, kutuphane(), randomUUID),
      kutuphane(),
      gorseller,
    );
    const denenen = duzenSorunlari(duzen, kutuphane());
    if ("sorunlar" in denenen) {
      throw new Error(
        `Başlangıç düzeni bölüm kütüphanesine uymuyor: ${sorunlariCevir(denenen.sorunlar)
          .map((s) => `${s.alan} ${s.kod}`)
          .join(", ")}.`,
      );
    }
    const [yazilan] = await islem
      .insert(duzenSurumleri)
      .values({ sira: 1, duzen: denenen.duzen })
      .returning(alanlar);
    if (yazilan === undefined) throw new Error("Başlangıç düzeni yazılamadı.");
    await degisikligiKaydet(islem, {
      kim: duzenBaslangicYazari,
      islem: "duzen.baslangic",
      kayit: { tur: "duzen-surumu", kimlik: yazilan.kimlik },
      eski: null,
      yeni: {
        bolumler: duzenAlanlari.flatMap((alan) =>
          denenen.duzen[alan].map((bolum) => bolumKaydi(bolum, alan)),
        ),
      },
    });
    // Kurulumdan önce mağaza sahibi bağlanılan kaydı silmiş ya da adres adını değiştirmiş: o öğe yazılmadı.
    // Başlangıç düzeni bir kez yazıldığı için hata bir kez kaydedilir (işlem sonradan düşerse yeniden
    // denenir ve yeniden kaydedilir).
    if (bulunamayanlar.length > 0) {
      hatayiKaydet(
        new Error(
          `Başlangıç düzeninde bağlanılan kayıt bulunamadı, öğe yazılmadı: ${bulunamayanlar.join(", ")}.`,
        ),
        { kaynak: "duzen-baslangici" },
      );
    }
    return yazilan;
  };

  // Geçerli düzen. Sürüm yoksa başlangıç düzeni bir kez yazılır.
  const duzenOku = async (vt: Veritabani): Promise<DuzenDurumu> => {
    const son = await sonSatir(vt);
    if (son !== undefined) return durum(son, kutuphane());
    return durum(
      await vt.transaction(async (islem) => {
        await duzenKilidiAl(islem);
        return baslangicliSon(islem);
      }),
      kutuphane(),
    );
  };

  // Bölümü kütüphaneye ve veritabanına göre denetler; geçerse değerleri şemadan geçmiş hâliyle döndürür.
  const bolumuHazirla = async (
    islem: VeritabaniIslemi,
    alan: DuzenAlani,
    bolum: { tur: string; gorunum: string; degerler: unknown },
  ): Promise<BolumDegerleri> => {
    const sonuc = bolumuDenetle(kutuphane(), alan, bolum, [], kayitliKip);
    if ("sorunlar" in sonuc) throw dogrulama(sorunlariCevir(sonuc.sorunlar));
    const tarif = kutuphane()[bolum.tur];
    if (tarif === undefined) throw dogrulama([{ alan: "tur", kod: "bolum-tanimsiz" }]);
    const sorunlar = await baglariDenetle(islem, bolumBaglari(tarif, sonuc.degerler));
    if (sorunlar.length > 0) throw dogrulama(sorunlar);
    return sonuc.degerler;
  };

  // Bir işlemi kilit altında son düzene uygular ve yeni sürüm olarak yazar. degistir yeni düzeni ve kaydın
  // değerlerini döndürür; düzen değişmediyse undefined döndürür ve hiçbir şey yazılmaz.
  const degistir = async <T>(
    vt: Veritabani,
    kim: DegisikligiYapan,
    degistir: (
      duzen: Duzen,
      islem: VeritabaniIslemi,
    ) => Promise<
      | {
          duzen: Duzen;
          islem: Parameters<typeof degisikligiKaydet>[1]["islem"];
          eski: Record<string, unknown> | null;
          yeni: Record<string, unknown> | null;
          sonuc: T;
        }
      | { degismedi: T }
    >,
  ): Promise<T> =>
    vt.transaction(async (islem) => {
      await duzenKilidiAl(islem);
      const son = durum(await baslangicliSon(islem), kutuphane());
      const sonuc = await degistir(structuredClone(son.duzen), islem);
      if ("degismedi" in sonuc) return sonuc.degismedi;
      // Yazılan düzen okunacak biçimde olmalı: biçimi bozuk bir sürüm her okumayı düşürürdü ve sürümler
      // değiştirilemez.
      if (!duzenSemasi.safeParse(sonuc.duzen).success) {
        throw new Error("Yazılacak düzen biçime uymuyor; sürüm yazılmadı.");
      }
      const [yazilan] = await islem
        .insert(duzenSurumleri)
        .values({ sira: son.sira + 1, duzen: sonuc.duzen })
        .returning(alanlar);
      if (yazilan === undefined) throw new Error("Düzen sürümü yazılamadı.");
      await degisikligiKaydet(islem, {
        kim,
        islem: sonuc.islem,
        kayit: { tur: "duzen-surumu", kimlik: yazilan.kimlik },
        eski: sonuc.eski,
        yeni: sonuc.yeni,
      });
      return sonuc.sonuc;
    });

  // Vitrinin gördüğü düzen. Katalog henüz kurulmadıysa başlangıç düzeni yazılamaz: vitrin düzeni boş görür.
  // Açılışın ilk saniyelerinde olağandır; katalog kurulamadıysa sonraki açılışa kadar sürer (katalog hatası
  // ayrıca kaydedilir). Süreç başına bir kez günlüğe uyarı yazılır.
  const vitrinDuzeni = async (vt: Veritabani): Promise<Duzen> => {
    try {
      return (await duzenOku(vt)).duzen;
    } catch (hata) {
      if (!(hata instanceof KatalogBekleniyor)) throw hata;
      if (!katalogBekleniyorYazildi) {
        katalogBekleniyorYazildi = true;
        gunluk.uyari("vitrin düzeni boş görüyor: başlangıç düzeni kataloğu bekliyor");
      }
      return bosDuzen();
    }
  };

  // Başlangıç düzenini kurar (arka plan süreci açılırken, katalog ve menülerden sonra). Yazıldıysa true;
  // düzen kuruluysa false. klasor, düzenin görsellerinin kaydedileceği dosya klasörüdür; yalnız düzen görsele
  // başvuruyorsa sorulur (kart 0115). Görseller işlemden önce kaydedilir, düzen yazılmazsa silinmiş işaretlenir.
  const baslangiciKur = async (
    vt: Veritabani,
    klasor: () => string = dosyaKlasoru,
  ): Promise<boolean> => {
    const yaz = (gorseller?: ReadonlyMap<string, string>) =>
      vt.transaction(async (islem) => {
        await duzenKilidiAl(islem);
        if ((await sonSatir(islem)) !== undefined) return false;
        await baslangicliSon(islem, gorseller);
        return true;
      });
    const adlar = duzenBaslangicBaglari(site().duzenBaslangici, kutuphane()).gorsel;
    if (adlar.size === 0) return yaz();
    // Kurulu düzende görseller boşuna kaydedilmesin. Kesin cevap işlemin içinde, kilitten sonradır.
    if ((await sonSatir(vt)) !== undefined) return false;
    return baslangicGorselleriyle(vt, site(), adlar, klasor, yaz);
  };

  // Tema değişikliği için (kart 0113): tema servisi tema kilidini aldıktan sonra aynı veritabanı işleminde
  // çağırır. Kilit sırası tema, düzen; düzen işlemleri tema kilidini almaz, kilitlenme olmaz.
  const islemdekiDuzen = async (islem: VeritabaniIslemi): Promise<DuzenDurumu> => {
    await duzenKilidiAl(islem);
    return durum(await baslangicliSon(islem), kutuphane());
  };

  const islemdeSurumOku = async (
    islem: VeritabaniIslemi,
    sira: number,
  ): Promise<DuzenDurumu | undefined> => {
    const [satir] = await islem
      .select(alanlar)
      .from(duzenSurumleri)
      .where(eq(duzenSurumleri.sira, sira));
    return satir === undefined ? undefined : durum(satir, kutuphane());
  };

  // Düzeni yeni sürüm olarak yazar ve kayda geçirir; son sürümle aynıysa yazmaz, son sürümü döndürür.
  // islemdekiDuzen ile kilit alınmış olmalı.
  const islemdeDuzenYaz = async (
    islem: VeritabaniIslemi,
    kim: DegisikligiYapan,
    son: DuzenDurumu,
    duzen: Duzen,
    kayit: {
      islem: Parameters<typeof degisikligiKaydet>[1]["islem"];
      eski: Record<string, unknown>;
      yeni: Record<string, unknown>;
    },
  ): Promise<DuzenDurumu> => {
    if (
      isDeepStrictEqual(JSON.parse(JSON.stringify(son.duzen)), JSON.parse(JSON.stringify(duzen)))
    ) {
      return son;
    }
    if (!duzenSemasi.safeParse(duzen).success) {
      throw new Error("Yazılacak düzen biçime uymuyor; sürüm yazılmadı.");
    }
    const [yazilan] = await islem
      .insert(duzenSurumleri)
      .values({ sira: son.sira + 1, duzen })
      .returning(alanlar);
    if (yazilan === undefined) throw new Error("Düzen sürümü yazılamadı.");
    await degisikligiKaydet(islem, {
      kim,
      islem: kayit.islem,
      kayit: { tur: "duzen-surumu", kimlik: yazilan.kimlik },
      eski: { ...kayit.eski, sira: son.sira },
      yeni: { ...kayit.yeni, sira: yazilan.sira },
    });
    return durum(yazilan, kutuphane());
  };

  const bolumunuBul = (duzen: Duzen, kimlik: string) => {
    const bulunan = kimlikMi(kimlik) ? bolumuBul(duzen, kimlik) : undefined;
    if (bulunan === undefined) throw new BilinenHata("bulunamadi");
    return bulunan;
  };

  // Alana yeni bölüm ekler; sıra verilmezse sona. Yeni bölümün kimliğini döndürür.
  const bolumEkle = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    alan: DuzenAlani,
    girdi: BolumGirdisi,
    sira?: number,
  ): Promise<string> => {
    if (!(duzenAlanlari as readonly string[]).includes(alan)) {
      throw dogrulama([{ alan: "alan", kod: "invalid_value" }]);
    }
    return degistir(vt, kim, async (duzen, islem) => {
      if (duzen[alan].length >= alandakiEnCokBolum)
        throw dogrulama([{ alan: "alan", kod: "alan-dolu" }]);
      const tarif = Object.hasOwn(kutuphane(), girdi.tur) ? kutuphane()[girdi.tur] : undefined;
      const bolum: BolumOrnegi = {
        kimlik: randomUUID(),
        tur: girdi.tur,
        gorunum: girdi.gorunum ?? tarif?.gorunumler[0].kod ?? "",
        gizli: girdi.gizli ?? false,
        degerler: {},
      };
      bolum.degerler = await bolumuHazirla(islem, alan, { ...bolum, degerler: girdi.degerler });
      const yer =
        sira === undefined || !Number.isSafeInteger(sira)
          ? duzen[alan].length
          : Math.min(Math.max(0, sira), duzen[alan].length);
      duzen[alan].splice(yer, 0, bolum);
      return {
        duzen,
        islem: "duzen.bolum-eklendi",
        eski: null,
        yeni: { ...bolumKaydi(bolum, alan), sira: yer },
        sonuc: bolum.kimlik,
      };
    });
  };

  // Bölümün değerlerini ve görünümünü değiştirir. Değerler bütün olarak verilir.
  const bolumDegistir = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    kimlik: string,
    girdi: { gorunum?: string | undefined; degerler?: BolumDegerleri | undefined },
  ): Promise<void> =>
    degistir(vt, kim, async (duzen, islem) => {
      const { alan, sira, bolum } = bolumunuBul(duzen, kimlik);
      const yeni: BolumOrnegi = {
        ...bolum,
        gorunum: girdi.gorunum ?? bolum.gorunum,
        degerler: girdi.degerler ?? bolum.degerler,
      };
      yeni.degerler = await bolumuHazirla(islem, alan, yeni);
      // Alanların sırası karşılaştırmaya girmez: veritabanı nesnenin anahtarlarını kendi sırasıyla saklar.
      if (isDeepStrictEqual(bolumKaydi(yeni, alan), bolumKaydi(bolum, alan))) {
        return { degismedi: undefined };
      }
      duzen[alan][sira] = yeni;
      return {
        duzen,
        islem: "duzen.bolum-degisti",
        eski: bolumKaydi(bolum, alan),
        yeni: bolumKaydi(yeni, alan),
        sonuc: undefined,
      };
    });

  // Bölümü gizler ya da gösterir. Değerlerine bakılmaz: bölüm yalnız görünürlüğü değişir.
  const bolumGorunurlugu = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    kimlik: string,
    gizli: boolean,
  ): Promise<void> =>
    degistir(vt, kim, async (duzen) => {
      const { alan, sira, bolum } = bolumunuBul(duzen, kimlik);
      if (bolum.gizli === gizli) return { degismedi: undefined };
      duzen[alan][sira] = { ...bolum, gizli };
      return {
        duzen,
        islem: gizli ? "duzen.bolum-gizlendi" : "duzen.bolum-gosterildi",
        eski: { alan, kimlik, tur: bolum.tur, gizli: bolum.gizli },
        yeni: { alan, kimlik, tur: bolum.tur, gizli },
        sonuc: undefined,
      };
    });

  // Bir alandaki bölümlerin yeni sırası: alandaki bütün bölümlerin kimlikleri, her biri bir kez.
  const bolumleriSirala = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    alan: DuzenAlani,
    kimliklerGirdisi: readonly string[],
  ): Promise<void> => {
    const kimlikler = kimliklerGirdisi.map(kimligiDuzelt);
    if (!(duzenAlanlari as readonly string[]).includes(alan)) {
      throw dogrulama([{ alan: "alan", kod: "invalid_value" }]);
    }
    return degistir(vt, kim, async (duzen) => {
      const eski = duzen[alan].map((bolum) => bolum.kimlik);
      const ayniKume =
        kimlikler.length === eski.length &&
        new Set(kimlikler).size === kimlikler.length &&
        kimlikler.every((kimlik) => eski.includes(kimlik));
      if (!ayniKume) throw dogrulama([{ alan: "kimlikler", kod: "siralama-gecersiz" }]);
      if (kimlikler.every((kimlik, sira) => eski[sira] === kimlik)) return { degismedi: undefined };
      const bolumler = new Map(duzen[alan].map((bolum) => [bolum.kimlik, bolum]));
      duzen[alan] = kimlikler.map((kimlik) => bolumler.get(kimlik) as BolumOrnegi);
      return {
        duzen,
        islem: "duzen.bolumler-siralandi",
        eski: { alan, sira: eski },
        yeni: { alan, sira: [...kimlikler] },
        sonuc: undefined,
      };
    });
  };

  // Yeni sürümün sırasını döndürür: panelin "Geri al"ı yalnız bu silme hâlâ son değişiklikse döner (karar 0115).
  const bolumSil = async (vt: Veritabani, kim: DegisikligiYapan, kimlik: string): Promise<number> =>
    degistir(vt, kim, async (duzen, islem) => {
      const { alan, sira, bolum } = bolumunuBul(duzen, kimlik);
      const son = await sonSatir(islem);
      duzen[alan].splice(sira, 1);
      return {
        duzen,
        islem: "duzen.bolum-silindi",
        eski: { ...bolumKaydi(bolum, alan), sira },
        yeni: null,
        sonuc: (son?.sira ?? 0) + 1,
      };
    });

  // Düzenin önceki hâline döner (kart 0142, karar 0080 ve 0115): son sürümden bir önceki sürümün düzeni yeni
  // sürüm olarak yazılır, "son değişikliği geri al". Art arda çağrılırsa son iki hâl arasında gidip gelir
  // (temanın geri dönüşüyle aynı kural).
  // - beklenenSon, çağıranın son gördüğü sürümün sırasıdır. Kilit alındıktan sonra son sürüm başkaysa (arada
  //   başka bir değişiklik, aynı düğmeye ikinci basış) hiçbir şey yazılmaz: geri alınan, kullanıcının gördüğü
  //   değişiklik olmalı.
  // - Son değişiklik bir tema değişikliğiyle geldiyse dönülmez: tema ve düzen yalnız tema servisi üzerinden
  //   birlikte değişir (karar 0091); düzeni tek başına geri almak yeni temaya eski temanın düzenini koyardı.
  // - Önceki hâlin başvurduğu bir kayıt (kategori, ürün, menü, görsel...) sonradan silindiyse dönülmez: silinmiş
  //   kayda başvuran bölüm yazılmasın. Türü kütüphaneden çıkmış bölüm olduğu gibi döner (vitrinde zaten çizilmez).
  // Yeni sürümün sırasını döndürür.
  const oncekiHaleDon = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    beklenenSon: number,
  ): Promise<number> =>
    degistir(vt, kim, async (duzen, islem) => {
      const son = await sonSatir(islem);
      if (son === undefined || son.sira !== beklenenSon) {
        throw new BilinenHata("cakisma", [{ alan: "son", kod: "duzen-degisti" }]);
      }
      const hedef = await islemdeSurumOku(islem, son.sira - 1);
      if (hedef === undefined) {
        throw new BilinenHata("is-kurali", [{ alan: "sira", kod: "onceki-surum-yok" }]);
      }
      const [temadan] = await islem
        .select({ islem: degisiklikKayitlari.islem })
        .from(degisiklikKayitlari)
        .where(
          and(
            eq(degisiklikKayitlari.kayit_turu, "duzen-surumu"),
            eq(degisiklikKayitlari.kayit_kimligi, son.kimlik),
            inArray(degisiklikKayitlari.islem, temaninDuzenIslemleri),
          ),
        )
        .limit(1);
      if (temadan !== undefined) {
        throw new BilinenHata("is-kurali", [{ alan: "sira", kod: "tema-degisikligi" }]);
      }
      const baglar = bosBaglar();
      for (const alan of duzenAlanlari) {
        for (const bolum of hedef.duzen[alan]) {
          const tarif = Object.hasOwn(kutuphane(), bolum.tur) ? kutuphane()[bolum.tur] : undefined;
          if (tarif === undefined) continue;
          for (const [tur, harita] of Object.entries(bolumBaglari(tarif, bolum.degerler))) {
            for (const [kimlik, yollar] of harita) {
              const hepsi = baglar[tur as keyof BolumBaglari];
              hepsi.set(kimlik, [...(hepsi.get(kimlik) ?? []), ...yollar]);
            }
          }
        }
      }
      if ((await baglariDenetle(islem, baglar)).length > 0) {
        throw new BilinenHata("is-kurali", [{ alan: "sira", kod: "surum-kullanilamaz" }]);
      }
      if (
        isDeepStrictEqual(
          JSON.parse(JSON.stringify(duzen)),
          JSON.parse(JSON.stringify(hedef.duzen)),
        )
      ) {
        return { degismedi: son.sira };
      }
      return {
        duzen: hedef.duzen,
        islem: "duzen.onceki-hale-donuldu",
        eski: { sira: son.sira },
        yeni: { geriDonulenSira: hedef.sira },
        sonuc: son.sira + 1,
      };
    });

  // Bölümün vitrinde çizilip çizilmeyeceği; çizilmeyecekse nedeni.
  const cizilmemeNedeni = (alan: DuzenAlani, bolum: BolumOrnegi): CizilmemeNedeni | undefined => {
    if (bolum.gizli) return { tur: "gizli" };
    const tarif = Object.hasOwn(kutuphane(), bolum.tur) ? kutuphane()[bolum.tur] : undefined;
    if (tarif === undefined) return { tur: "tanimsiz" };
    if ("sorunlar" in bolumuDenetle(kutuphane(), alan, bolum, [], kayitliKip)) {
      return { tur: "gecersiz" };
    }
    if (tarif.islev !== undefined && !islevler()[tarif.islev]) {
      return { tur: "islev-yok", islev: tarif.islev };
    }
    return undefined;
  };

  // Panelin düzen ekranı: her alandaki bölümler sırasıyla ve vitrinde çizilmeme nedenleriyle.
  // Sürümün sırasıyla birlikte (kart 0142): panel "önceki hâline dön"ü yalnız önceki sürüm varken gösterir.
  const panelDuzenDurumu = async (vt: Veritabani) => {
    const { sira, duzen } = await duzenOku(vt);
    return { sira, alanlar: panelAlanlari(duzen) };
  };
  const panelDuzeni = async (vt: Veritabani) => panelAlanlari((await duzenOku(vt)).duzen);
  const panelAlanlari = (duzen: Duzen) =>
    Object.fromEntries(
      duzenAlanlari.map((alan) => [
        alan,
        duzen[alan].map((bolum) => {
          const neden = cizilmemeNedeni(alan, bolum);
          return { bolum, cizilir: neden === undefined, ...(neden === undefined ? {} : { neden }) };
        }),
      ]),
    ) as Record<DuzenAlani, { bolum: BolumOrnegi; cizilir: boolean; neden?: CizilmemeNedeni }[]>;

  // Vitrinin çizeceği bölümler, sırasıyla. Türü kütüphaneden çıkmış ya da değerleri artık geçersiz bölüm
  // vitrini düşürmez: çizilmez ve hata süreç başına bir kez kaydedilir.
  const cizilecekBolumler = async (vt: Veritabani, alan: DuzenAlani): Promise<BolumOrnegi[]> => {
    const duzen = await vitrinDuzeni(vt);
    return duzen[alan].filter((bolum) => {
      const neden = cizilmemeNedeni(alan, bolum);
      if (neden?.tur === "tanimsiz" || neden?.tur === "gecersiz") {
        birKezKaydet(
          `${neden.tur}:${bolum.kimlik}`,
          `Düzendeki bölüm çizilemiyor (${neden.tur}): ${bolum.tur} ${bolum.kimlik}.`,
        );
      }
      return neden === undefined;
    });
  };

  // Vitrinde çizilen bölümlerin başvurduğu görseller (kart 0110): vitrin görseli ucu yalnız bunları ve
  // kategorilerin görsellerini verir. Gizli, geçersiz ya da işlevi yazılmamış bölümün görseli yoktur. Düzen
  // bir kez okunur.
  const vitrindekiGorseller = async (vt: Veritabani): Promise<Set<string>> => {
    const duzen = await vitrinDuzeni(vt);
    const gorseller = new Set<string>();
    for (const alan of duzenAlanlari) {
      for (const bolum of duzen[alan]) {
        if (cizilmemeNedeni(alan, bolum) !== undefined) continue;
        const tarif = kutuphane()[bolum.tur];
        if (tarif === undefined) continue;
        for (const gorsel of bolumBaglari(tarif, bolum.degerler).gorsel.keys())
          gorseller.add(gorsel);
      }
    }
    return gorseller;
  };

  return {
    duzenOku,
    baslangiciKur,
    vitrindekiGorseller,
    bolumEkle,
    bolumDegistir,
    bolumGorunurlugu,
    bolumleriSirala,
    bolumSil,
    oncekiHaleDon,
    panelDuzeni,
    panelDuzenDurumu,
    cizilecekBolumler,
    islemdekiDuzen,
    islemdeSurumOku,
    islemdeDuzenYaz,
  };
};

let katalogBekleniyorYazildi = false;

// Vitrinin her isteğinde tekrarlanan sorun süreç başına bir kez kaydedilir.
const kaydedilenSorunlar = new Set<string>();
const birKezKaydet = (anahtar: string, ileti: string): void => {
  if (kaydedilenSorunlar.has(anahtar)) return;
  kaydedilenSorunlar.add(anahtar);
  hatayiKaydet(new Error(ileti), { kaynak: "duzen" });
};
