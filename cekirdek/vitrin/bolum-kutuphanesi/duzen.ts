// Bölüm kütüphanesi ve düzenin şeması (kart 0106, karar 0081). Düz TypeScript: site klasörü doğrulaması,
// tema şeması, düzen servisi ve vitrin aynı kuralları kullanır.
//
// Düzen: her düzen alanında (üst kısım, ana sayfa, alt kısım) sırasıyla bölümler. Her bölüm bir türün
// örneğidir: kendi kimliği, görünümü, görünürlüğü ve alan değerleri vardır. Aynı türden birden çok bölüm
// aynı düzende olabilir.
import { z } from "zod";
import { type DuzenAlani, duzenAlanlari } from "../../kayitlar/tema.ts";
import { kayitAlaniYasakMi } from "../../moduller/degisiklik-kaydi/deger.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import {
  type AlanTarifi,
  type BolumDegerleri,
  type BolumTarifi,
  bolumAlanHatalari,
  bolumBaglari,
  bolumDegerSemasi,
  type Kip,
  kayitliKip,
  type ListeTarifi,
  type TekAlanTarifi,
} from "./tarif.ts";

export type BolumKutuphanesi = Readonly<Record<string, BolumTarifi>>;

// Bir düzen alanındaki bölüm sayısının üst sınırı.
export const alandakiEnCokBolum = 50;

// Bölüm, görünüm ve alan kodları.
const kodKalibi = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const alanKoduKalibi = /^[a-z][a-zA-Z0-9]*$/;

export const duzenHatalari = [
  "bolum-tanimsiz",
  "bolum-alani-uygun-degil",
  "gorunum-tanimsiz",
  "kimlik-tekrar",
  "alan-dolu",
  ...bolumAlanHatalari,
] as const;
export type DuzenHatasi = (typeof duzenHatalari)[number];

export type DuzenSorunu = { yer: (string | number)[]; kod: string };

export type BolumOrnegi = {
  kimlik: string;
  tur: string;
  gorunum: string;
  gizli: boolean;
  degerler: BolumDegerleri;
};
export type Duzen = Record<DuzenAlani, BolumOrnegi[]>;

export const bosDuzen = (): Duzen => ({ "ust-kisim": [], "ana-sayfa": [], "alt-kisim": [] });

// Kütüphanenin kendi tutarlılığı: kayıt anahtarı türün koduyla aynı, kodlar kalıba uygun, görünüm kodları
// tekil, listenin sınırları doğru. Alan kodları değişiklik kaydına girer: kayıtta yasak bir sözcük
// (telefon, eposta, anahtar...) taşıyamaz, yoksa her kayıt düşerdi. Testte denetlenir (cekirdek/vitrin/bolum-kutuphanesi/testler/).
// Seçim alanının seçenekleri tekil, varsayılanı seçeneklerden biri olmalı (kart 0110).
const secimSorunlari = (alan: AlanTarifi, yer: string): string[] => {
  if (alan.tur !== "secim") return [];
  const kodlar = alan.secenekler.map((secenek) => secenek.kod);
  return [
    ...(new Set(kodlar).size === kodlar.length ? [] : [`${yer}: seçenek tekrarı`]),
    ...(kodlar.includes(alan.varsayilan) ? [] : [`${yer}: varsayılan seçeneklerde yok`]),
  ];
};

export const kutuphaneSorunlari = (kutuphane: BolumKutuphanesi): string[] => {
  const sorunlar: string[] = [];
  for (const [anahtar, tarif] of Object.entries(kutuphane)) {
    const yer = `bolum ${anahtar}`;
    if (anahtar !== tarif.tur) sorunlar.push(`${yer}: kayıt anahtarı türün koduyla aynı değil`);
    if (!kodKalibi.test(tarif.tur)) sorunlar.push(`${yer}: tür kodu kalıba uymuyor`);
    const gorunumler = tarif.gorunumler.map((gorunum) => gorunum.kod);
    if (new Set(gorunumler).size !== gorunumler.length) sorunlar.push(`${yer}: görünüm tekrarı`);
    for (const kod of gorunumler) {
      if (!kodKalibi.test(kod)) sorunlar.push(`${yer}: görünüm kodu kalıba uymuyor: ${kod}`);
    }
    for (const [kod, alan] of Object.entries(tarif.alanlar)) {
      if (!alanKoduKalibi.test(kod)) sorunlar.push(`${yer}: alan kodu kalıba uymuyor: ${kod}`);
      if (kayitAlaniYasakMi(kod)) sorunlar.push(`${yer}: alan kodu kayda yazılamaz: ${kod}`);
      sorunlar.push(...secimSorunlari(alan, `${yer}: ${kod}`));
      if (alan.tur !== "liste") continue;
      if (alan.enAz < 0 || alan.enCok < Math.max(1, alan.enAz)) {
        sorunlar.push(`${yer}: ${kod}: listenin sınırları yanlış`);
      }
      for (const [altKod, alt] of Object.entries(alan.alanlar)) {
        sorunlar.push(...secimSorunlari(alt, `${yer}: ${kod}.${altKod}`));
        if (!alanKoduKalibi.test(altKod) || kayitAlaniYasakMi(altKod)) {
          sorunlar.push(
            `${yer}: ${kod}: alan kodu kalıba uymuyor ya da kayda yazılamaz: ${altKod}`,
          );
        }
      }
    }
  }
  return sorunlar;
};

const sorunlariCevir = (yer: (string | number)[], hata: z.ZodError): DuzenSorunu[] =>
  hata.issues.map((sorun) => ({
    yer: [
      ...yer,
      ...sorun.path.map((parca) => (typeof parca === "symbol" ? String(parca) : parca)),
    ],
    kod: (duzenHatalari as readonly string[]).includes(sorun.message) ? sorun.message : sorun.code,
  }));

// Bir bölümün türü, alanı, görünümü ve değerleri. Değerleri şemadan geçmiş hâliyle döndürür.
export const bolumuDenetle = (
  kutuphane: BolumKutuphanesi,
  alan: DuzenAlani,
  bolum: { tur: string; gorunum: string; degerler: unknown },
  yer: (string | number)[],
  kip: Kip,
): { degerler: BolumDegerleri } | { sorunlar: DuzenSorunu[] } => {
  const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
  if (tarif === undefined) return { sorunlar: [{ yer: [...yer, "tur"], kod: "bolum-tanimsiz" }] };
  const sorunlar: DuzenSorunu[] = [];
  if (!tarif.duzenAlanlari.includes(alan)) {
    sorunlar.push({ yer: [...yer, "tur"], kod: "bolum-alani-uygun-degil" });
  }
  if (!tarif.gorunumler.some((gorunum) => gorunum.kod === bolum.gorunum)) {
    sorunlar.push({ yer: [...yer, "gorunum"], kod: "gorunum-tanimsiz" });
  }
  const degerler = bolumDegerSemasi(tarif, kip).safeParse(bolum.degerler);
  if (!degerler.success) sorunlar.push(...sorunlariCevir([...yer, "degerler"], degerler.error));
  if (sorunlar.length > 0 || !degerler.success) return { sorunlar };
  return { degerler: degerler.data };
};

// Başlangıç düzeni (temanın ve sitenin başlangıç dosyası): bölümlerin kimliği yoktur, kurulumda üretilir.
// Görünüm verilmezse ilk görünüm, görünürlük verilmezse görünür. Temanın düzeninde kayda başvuran alanlar boş
// kalır, sitenin düzeninde adres adıyla yazılır (tarif.ts, Kip).
const baslangicBolumu = z.strictObject({
  tur: z.string().regex(kodKalibi),
  gorunum: z.string().regex(kodKalibi).optional(),
  gizli: z.boolean().default(false),
  degerler: z.record(z.string(), z.unknown()).default({}),
});
export const baslangicDuzeniSemasi = z.strictObject(
  Object.fromEntries(
    duzenAlanlari.map((alan) => [alan, z.array(baslangicBolumu).max(alandakiEnCokBolum)]),
  ) as Record<DuzenAlani, z.ZodArray<typeof baslangicBolumu>>,
);
export type BaslangicDuzeni = z.output<typeof baslangicDuzeniSemasi>;
export type BaslangicDuzeniGirdisi = z.input<typeof baslangicDuzeniSemasi>;

// Başlangıç düzeninin kütüphaneye göre sorunları (yer: alan, sıra, alan adı). kip: temanın düzeni kayda
// başvuramaz ("yok"), sitenin düzeni adres adıyla başvurur ("adres-adi").
export const baslangicDuzeniSorunlari = (
  duzen: BaslangicDuzeni,
  kutuphane: BolumKutuphanesi,
  kip: Kip,
): DuzenSorunu[] =>
  duzenAlanlari.flatMap((alan) =>
    duzen[alan].flatMap((bolum, sira) => {
      const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
      const sonuc = bolumuDenetle(
        kutuphane,
        alan,
        { ...bolum, gorunum: bolum.gorunum ?? tarif?.gorunumler[0].kod ?? "" },
        [alan, sira],
        kip,
      );
      return "sorunlar" in sonuc ? sonuc.sorunlar : [];
    }),
  );

// Sitenin başlangıç düzeninin adres adıyla başvurduğu kayıt türleri (kart 0114) ve dosya adıyla başvurduğu
// görsel (kart 0115). Kayıtlar başlangıç kataloğunda, görsel baslangic/gorseller/ klasöründe aranır.
export const baslangicKayitTurleri = ["kategori", "marka", "etiket", "urun"] as const;
export type BaslangicKayitTuru = (typeof baslangicKayitTurleri)[number];
export const baslangicBagTurleri = [...baslangicKayitTurleri, "gorsel"] as const;
export type BaslangicBagTuru = (typeof baslangicBagTurleri)[number];

// Bir bölümün başlangıç başvuruları: tür, adres adı (görselde dosya adı) ve değerlerdeki yolu
// ("kutular.0.kategori").
const adresAdiBaglari = (tarif: BolumTarifi, degerler: BolumDegerleri) => {
  const baglar = bolumBaglari(tarif, degerler);
  return baslangicBagTurleri.flatMap((tur) =>
    [...baglar[tur]].flatMap(([adresAdi, yollar]) => yollar.map((yol) => ({ tur, adresAdi, yol }))),
  );
};

// Sitenin başlangıç düzeninde başvurulan ama verilen kümelerde olmayan adres adları (site doğrulaması
// kümeleri başlangıç kataloğundan kurar). Düzen önce baslangicDuzeniSorunlari'ndan geçmiş olmalı.
export const baslangicDuzeniBulunamayanlar = (
  duzen: BaslangicDuzeni,
  kutuphane: BolumKutuphanesi,
  varolanlar: Readonly<Record<BaslangicKayitTuru, ReadonlySet<string>>>,
): { yer: (string | number)[]; tur: BaslangicKayitTuru; adresAdi: string }[] =>
  duzenAlanlari.flatMap((alan) =>
    duzen[alan].flatMap((bolum, sira) => {
      const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
      if (tarif === undefined) return [];
      return adresAdiBaglari(tarif, bolum.degerler).flatMap(({ tur, adresAdi, yol }) =>
        tur === "gorsel" || varolanlar[tur].has(adresAdi)
          ? []
          : [{ yer: [alan, sira, "degerler", ...yol.split(".")], tur, adresAdi }],
      );
    }),
  );

// Düzenin türlere göre başvurduğu adres adları ve görsel dosyaları.
export const duzenBaslangicBaglari = (
  duzen: Record<DuzenAlani, readonly Pick<BolumOrnegi, "tur" | "degerler">[]>,
  kutuphane: BolumKutuphanesi,
): Record<BaslangicBagTuru, Set<string>> => {
  const adlar = {
    kategori: new Set<string>(),
    marka: new Set<string>(),
    etiket: new Set<string>(),
    urun: new Set<string>(),
    gorsel: new Set<string>(),
  };
  for (const alan of duzenAlanlari) {
    for (const bolum of duzen[alan]) {
      const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
      if (tarif === undefined) continue;
      for (const { tur, adresAdi } of adresAdiBaglari(tarif, bolum.degerler))
        adlar[tur].add(adresAdi);
    }
  }
  return adlar;
};

const silinecek = Symbol("silinecek");

// Değerlerin içinde silinmek üzere işaretlenmiş liste öğelerini kaldırır.
const isaretlileriKaldir = (deger: unknown): unknown => {
  if (Array.isArray(deger)) {
    return deger.filter((oge) => oge !== silinecek).map(isaretlileriKaldir);
  }
  if (deger !== null && typeof deger === "object") {
    return Object.fromEntries(
      Object.entries(deger).map(([anahtar, alt]) => [anahtar, isaretlileriKaldir(alt)]),
    );
  }
  return deger;
};

// Yolun ucuna yazar. Yolun üstündeki bir öğe silinmek üzere işaretlenmişse (aynı öğenin başka bir bağı
// bulunamamıştı) yazmaz: öğe zaten düşecektir.
const yolaYaz = (kok: Record<string, unknown>, yol: string[], deger: unknown) => {
  let ust: unknown = kok;
  for (const parca of yol.slice(0, -1)) {
    ust = (ust as Record<string, unknown>)[parca];
    if (ust === null || typeof ust !== "object") return;
  }
  (ust as Record<string, unknown>)[yol[yol.length - 1] ?? ""] = deger;
};

const yoldakiDeger = (kok: Record<string, unknown>, yol: string[]): unknown => {
  let deger: unknown = kok;
  for (const parca of yol) {
    if (deger === null || typeof deger !== "object") return undefined;
    deger = (deger as Record<string, unknown>)[parca];
  }
  return deger;
};

const sayiMi = (parca: string | undefined) => parca !== undefined && /^\d+$/.test(parca);

// Kurulan başlangıç düzenindeki adres adlarını ve görsel dosya adlarını kimliğe çevirir (kart 0114, 0115).
// kimlikler: türe göre adres adından silinmemiş kaydın kimliğine, görselde dosya adından kaydedilen dosyanın
// kimliğine. Bulunamayan adres adı (kurulumdan önce mağaza sahibi kaydı silmiş ya da adres
// adını değiştirmiş) kendi öğesiyle düşer: elle seçilen listede yalnız o ürün (seçim boş kalırsa onu taşıyan
// liste öğesi, örneğin sekme), bir listenin öğesindeyse o öğe, bölümün kendi alanındaysa bölüm. Önce bulunan
// bütün bağlar yazılır, sonra düşenler işaretlenir: aynı öğenin iki bağı bulunamasa da öğe bir kez düşer.
// Kalan bölüm kayıtlı düzenin kurallarından geçmezse (listenin en az sınırı, boş kalan elle seçim) o da düşer.
// bulunamayanlar hatanın kaydı içindir.
export const baslangicBaglariniCoz = (
  duzen: Duzen,
  kutuphane: BolumKutuphanesi,
  kimlikler: Readonly<Record<BaslangicBagTuru, ReadonlyMap<string, string>>>,
): { duzen: Duzen; bulunamayanlar: string[] } => {
  const bulunamayanlar: string[] = [];
  const cozulen = bosDuzen();
  for (const alan of duzenAlanlari) {
    for (const bolum of duzen[alan]) {
      const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
      if (tarif === undefined) {
        cozulen[alan].push(bolum);
        continue;
      }
      const degerler = structuredClone(bolum.degerler);
      const eksikler: string[][] = [];
      for (const { tur, adresAdi, yol } of adresAdiBaglari(tarif, bolum.degerler)) {
        const kimlik = kimlikler[tur].get(adresAdi);
        if (kimlik !== undefined) yolaYaz(degerler, yol.split("."), kimlik);
        else {
          bulunamayanlar.push(`${alan} ${bolum.tur}: ${tur} ${adresAdi}`);
          eksikler.push(yol.split("."));
        }
      }
      // Bölümün kendi alanındaki bağ (liste ya da elle seçim değil) bulunamadı: bölüm düşer.
      if (
        eksikler.some((parcalar) => !sayiMi(parcalar[parcalar.length - 1]) && !sayiMi(parcalar[1]))
      ) {
        continue;
      }
      // Elle seçimden yalnız o ürün; listenin öğesindeki başka bağda o öğe.
      for (const parcalar of eksikler) {
        if (sayiMi(parcalar[parcalar.length - 1])) yolaYaz(degerler, parcalar, silinecek);
        else yolaYaz(degerler, parcalar.slice(0, 2), silinecek);
      }
      // Bir liste öğesinin içindeki elle seçim boş kaldıysa o öğe de düşer (örneğin sekmeli vitrinin sekmesi).
      for (const parcalar of eksikler) {
        if (!sayiMi(parcalar[parcalar.length - 1]) || !sayiMi(parcalar[1])) continue;
        const secim = yoldakiDeger(degerler, parcalar.slice(0, -1));
        if (Array.isArray(secim) && secim.every((oge) => oge === silinecek)) {
          yolaYaz(degerler, parcalar.slice(0, 2), silinecek);
        }
      }
      const aday = { ...bolum, degerler: isaretlileriKaldir(degerler) as BolumDegerleri };
      const sonuc = bolumuDenetle(kutuphane, alan, aday, [], kayitliKip);
      if ("sorunlar" in sonuc) {
        bulunamayanlar.push(`${alan} ${bolum.tur}: bölüm kurallara uymadığı için yazılmadı`);
        continue;
      }
      cozulen[alan].push({ ...aday, degerler: sonuc.degerler });
    }
  }
  return { duzen: cozulen, bulunamayanlar };
};

// Düzendeki menü kodlarını ve blog kategorisi adres adlarını haritayla çevirir (demo içe aktarma, kart 0347): demonun
// menüsü ve blog kategorisi mağazada kullanılan bir koda denk geldiyse sayılı kodla yazılmıştır, mağazanın aynı adlı
// blog kategorisine bağlandıysa onun adres adıyla. Haritada olmayan değer alandan kaldırılır (örnek verisiz içe
// aktarmada blog kategorisi yazılmaz). Değerler kopyalanır, verilen düzen değişmez.
export const duzenBaglariniCevir = (
  duzen: Duzen,
  kutuphane: BolumKutuphanesi,
  haritalar: { menu: ReadonlyMap<string, string>; "blog-kategorisi": ReadonlyMap<string, string> },
): Duzen => {
  const cevir = (alan: TekAlanTarifi, deger: unknown): unknown => {
    if (typeof deger !== "string") return deger;
    if (alan.tur === "menu") return haritalar.menu.get(deger);
    if (alan.tur === "blog-kategorisi") return haritalar["blog-kategorisi"].get(deger);
    return deger;
  };
  const yaz = (hedef: Record<string, unknown>, kod: string, deger: unknown) => {
    if (deger === undefined) delete hedef[kod];
    else hedef[kod] = deger;
  };
  return Object.fromEntries(
    duzenAlanlari.map((alan) => [
      alan,
      duzen[alan].map((bolum) => {
        const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
        if (tarif === undefined) return bolum;
        const degerler: Record<string, unknown> = { ...bolum.degerler };
        for (const [kod, alanTarifi] of Object.entries(tarif.alanlar)) {
          if (!(kod in degerler)) continue;
          if (alanTarifi.tur !== "liste") {
            yaz(degerler, kod, cevir(alanTarifi, degerler[kod]));
            continue;
          }
          const liste = degerler[kod];
          if (!Array.isArray(liste)) continue;
          degerler[kod] = liste.map((oge: Record<string, unknown>) => {
            const yeni: Record<string, unknown> = { ...oge };
            for (const [altKod, altDeger] of Object.entries(oge)) {
              const alt = alanTarifi.alanlar[altKod];
              if (alt !== undefined) yaz(yeni, altKod, cevir(alt, altDeger));
            }
            return yeni;
          });
        }
        return { ...bolum, degerler: degerler as BolumDegerleri };
      }),
    ]),
  ) as Duzen;
};

// Başlangıç düzeninden kurulacak düzen: her bölüme yeni bir kimlik verilir. Düzen önce
// baslangicDuzeniSorunlari ile denetlenmiş olmalı.
export const baslangictanDuzen = (
  duzen: BaslangicDuzeni,
  kutuphane: BolumKutuphanesi,
  yeniKimlik: () => string,
): Duzen =>
  Object.fromEntries(
    duzenAlanlari.map((alan) => [
      alan,
      duzen[alan].map(
        (bolum): BolumOrnegi => ({
          kimlik: yeniKimlik(),
          tur: bolum.tur,
          gorunum: bolum.gorunum ?? kutuphane[bolum.tur]?.gorunumler[0].kod ?? "",
          gizli: bolum.gizli,
          degerler: bolum.degerler,
        }),
      ),
    ]),
  ) as Duzen;

// Kütüphanenin kodları (kart 0122): her türün görünümleri ve alanları. Listenin alt alanı "liste.alt", seçim
// alanının her seçeneği ve renk alanının her rengi "alan=seçenek" yazılır. Yayınlanan kodların kaydıyla karşılaştırılır
// (testler/yayinlanan-kodlar.test.ts): kayıttaki bir kod ya tarifte ya da tarifin eski kodlarında durur.
export type KutuphaneKodlari = Record<string, { gorunumler: string[]; alanlar: string[] }>;

// Seçim alanının seçenekleri ve renk alanının renkleri düzende kod olarak saklanır.
const secenekKodlari = (
  alan: AlanTarifi | ListeTarifi["alanlar"][string],
  yol: string,
): string[] => {
  if (alan.tur === "secim") return alan.secenekler.map((secenek) => `${yol}=${secenek.kod}`);
  if (alan.tur === "renk") return alan.renkler.map((renk) => `${yol}=${renk}`);
  return [];
};

export const kutuphaneKodlari = (kutuphane: BolumKutuphanesi): KutuphaneKodlari =>
  Object.fromEntries(
    Object.entries(kutuphane).map(([tur, tarif]) => [
      tur,
      {
        gorunumler: tarif.gorunumler.map((gorunum) => gorunum.kod),
        alanlar: Object.entries(tarif.alanlar).flatMap(([kod, alan]) => [
          kod,
          ...secenekKodlari(alan, kod),
          ...(alan.tur === "liste"
            ? Object.entries(alan.alanlar).flatMap(([altKod, alt]) => [
                `${kod}.${altKod}`,
                ...secenekKodlari(alt, `${kod}.${altKod}`),
              ])
            : []),
        ]),
      },
    ]),
  );

type Degerler = Record<string, unknown>;
const nesneMi = (deger: unknown): deger is Degerler =>
  typeof deger === "object" && deger !== null && !Array.isArray(deger);

// Bir nesnede eski alan kodunu yenisine taşır ya da (null) atar. Yeni kodda zaten değer varsa eski değer atılır.
const alaniTasi = (degerler: Degerler, eski: string, yeni: string | null) => {
  if (!Object.hasOwn(degerler, eski)) return;
  const deger = degerler[eski];
  delete degerler[eski];
  if (yeni !== null && !Object.hasOwn(degerler, yeni)) degerler[yeni] = deger;
};

// "alan" ya da "liste.alt" yolundaki her nesneye (listede her öğeye) işi uygular.
const yoldakiler = (
  degerler: Degerler,
  yol: string,
  is: (nesne: Degerler, kod: string) => void,
) => {
  const [ust, alt] = yol.split(".");
  if (ust === undefined) return;
  if (alt === undefined) {
    is(degerler, ust);
    return;
  }
  const liste = degerler[ust];
  if (!Array.isArray(liste)) return;
  for (const oge of liste) if (nesneMi(oge)) is(oge, alt);
};

// Kayıtlı bölümdeki eski kodları tarifin eski kodlarına göre bugünkü karşılıklarına çevirir (kart 0122, karar
// 0113). Bugün de geçerli olan kod değişmez; türü kütüphanede olmayan bölüm olduğu gibi kalır. Girdiyi değiştirmez.
export const eskiKodlariCevir = (kutuphane: BolumKutuphanesi, bolum: BolumOrnegi): BolumOrnegi => {
  const tarif = Object.hasOwn(kutuphane, bolum.tur) ? kutuphane[bolum.tur] : undefined;
  const eski = tarif?.eskiKodlar;
  if (tarif === undefined || eski === undefined) return bolum;
  const gecerliGorunum = tarif.gorunumler.some((gorunum) => gorunum.kod === bolum.gorunum);
  const gorunum =
    !gecerliGorunum &&
    eski.gorunumler !== undefined &&
    Object.hasOwn(eski.gorunumler, bolum.gorunum)
      ? (eski.gorunumler[bolum.gorunum] ?? bolum.gorunum)
      : bolum.gorunum;
  const degerler = structuredClone(bolum.degerler) as Degerler;
  for (const [eskiYol, yeniYol] of Object.entries(eski.alanlar ?? {})) {
    const yeniKod = yeniYol === null ? null : (yeniYol.split(".").at(-1) ?? null);
    yoldakiler(degerler, eskiYol, (nesne, kod) => alaniTasi(nesne, kod, yeniKod));
  }
  // Bugün de geçerli seçenek değişmez (görünümdeki gibi): yanlış bir eşleme mağaza sahibinin seçimini bozmasın.
  const bugunkuKodlar = new Set(kutuphaneKodlari({ [bolum.tur]: tarif })[bolum.tur]?.alanlar);
  for (const [yol, harita] of Object.entries(eski.secenekler ?? {})) {
    yoldakiler(degerler, yol, (nesne, kod) => {
      const secili = nesne[kod];
      if (
        typeof secili === "string" &&
        !bugunkuKodlar.has(`${yol}=${secili}`) &&
        Object.hasOwn(harita, secili)
      ) {
        nesne[kod] = harita[secili];
      }
    });
  }
  return { ...bolum, gorunum, degerler: degerler as BolumDegerleri };
};

export const duzeniCevir = (duzen: Duzen, kutuphane: BolumKutuphanesi): Duzen =>
  Object.fromEntries(
    duzenAlanlari.map((alan) => [
      alan,
      duzen[alan].map((bolum) => eskiKodlariCevir(kutuphane, bolum)),
    ]),
  ) as Duzen;

// Kayıtlı düzenin biçimi. Değerler ayrıca kütüphaneye göre denetlenir (duzenSorunlari).
const bolumOrnegiSemasi = z.strictObject({
  kimlik: kimlikSemasi,
  tur: z.string(),
  gorunum: z.string(),
  gizli: z.boolean(),
  degerler: z.record(z.string(), z.unknown()),
});
export const duzenSemasi = z.strictObject(
  Object.fromEntries(
    duzenAlanlari.map((alan) => [alan, z.array(bolumOrnegiSemasi).max(alandakiEnCokBolum)]),
  ) as Record<DuzenAlani, z.ZodArray<typeof bolumOrnegiSemasi>>,
);

// Bütün düzenin kütüphaneye göre sorunları: her bölümün türü, alanı, görünümü ve değerleri, kimliklerin
// tekilliği. Sorun yoksa değerleri şemadan geçmiş düzeni döndürür.
export const duzenSorunlari = (
  ham: unknown,
  kutuphane: BolumKutuphanesi,
): { duzen: Duzen } | { sorunlar: DuzenSorunu[] } => {
  const bicim = duzenSemasi.safeParse(ham);
  if (!bicim.success) return { sorunlar: sorunlariCevir([], bicim.error) };
  const sorunlar: DuzenSorunu[] = [];
  const kimlikler = new Set<string>();
  const duzen = bosDuzen();
  for (const alan of duzenAlanlari) {
    bicim.data[alan].forEach((bolum, sira) => {
      if (kimlikler.has(bolum.kimlik)) {
        sorunlar.push({ yer: [alan, sira, "kimlik"], kod: "kimlik-tekrar" });
      }
      kimlikler.add(bolum.kimlik);
      const sonuc = bolumuDenetle(kutuphane, alan, bolum, [alan, sira], kayitliKip);
      if ("sorunlar" in sonuc) sorunlar.push(...sonuc.sorunlar);
      else duzen[alan].push({ ...bolum, degerler: sonuc.degerler });
    });
  }
  return sorunlar.length > 0 ? { sorunlar } : { duzen };
};
