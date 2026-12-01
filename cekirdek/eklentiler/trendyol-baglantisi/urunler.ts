// Ürünlerin Trendyol'daki durumu (kart 0387, karar 0232): panelin okuduğu ve istediği her şey. Trendyol'a istek
// göndermez (panel ve uçlar da kullanır; karar 0229): gönderim ve satıştan kaldırma satırı "bekleyen işlem"le yazar ve
// eşitleme işini kuyruğa koyar (ilanlar.ts); Trendyol'a esitleme.ts gider.
//
// - Gönder: eksiği olan ürün gönderilmez ("gonderilemez", nedenleri ekranda). Hiç gönderilmemiş ürün "gönderiliyor"
//   durumuyla satır alır; satırı olan ürünün durumu değişmez, bekleyen işlem yazılır (sonuç gelince durum değişir).
//   Ekranda bekleyen işlemi ya da sonucu beklenen isteği olan ürün "gönderiliyor" görünür (gorunenDurum). Satıştaki
//   ürünün içeriği aynıysa hiçbir şey gitmez. Sonucu beklenen ürüne yeni istek eklenmez.
// - Satıştan kaldır: Trendyol'un onayladığı ürün; hiç gönderilmemiş ürün "gonderilmedi", onaylanmamış ürün
//   "onaylanmadi" ile işlenemez (arşiv yalnız onaylı ürüne uygulanır).
// - Her istek değişiklik kaydına girer (trendyol-urunu); sonuç kaydını eşitleme yazar.
import { and, eq, inArray, isNotNull, isNull, notInArray, or, type SQL, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import {
  type TrendyolUrunDurumu,
  type TrendyolUrunIslemi,
  type TrendyolUrunSuzgeci,
  trendyolUrunDurumlari,
} from "../../kayitlar/eklentiler.ts";
import type { TopluSonuc } from "../../kayitlar/liste.ts";
import { degisikligiKaydet } from "../../moduller/degisiklik-kaydi/servis.ts";
import { urunler } from "../../moduller/urun/model.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt, kimlikMi } from "../../veritabani/kimlik.ts";
import { eklentiAcikMi } from "../acik.ts";
import { trendyolCevirisi, type UrunEksigi } from "./ceviri.ts";
import { esitlemeyiIste } from "./ilanlar.ts";
import { trendyolUrunleri } from "./model.ts";

export type TrendyolUrunBilgisi = {
  // Ekranın durumu: bekleyen işlem ya da sonucu beklenen istek varsa "gonderiliyor".
  gorunen: TrendyolUrunDurumu;
  durum: TrendyolUrunDurumu;
  islem: TrendyolUrunIslemi | null;
  nedenler: string[];
  sonEsitleme: Date | null;
  durumZamani: Date;
  adres: string | null;
  olusturuldu: boolean;
};

// Gönderim sırasında yazılan kalemler (barkod ürüne buradan bulunur); alindi: Trendyol bu barkodu oluşturdu (kısmen
// oluşturulan varyantlı ürün kalanını yeniden oluşturur). Eski satırda alan yoksa alınmış sayılır.
export type TrendyolKalemi = { birim: string; barkod: string; alindi?: boolean };
export const kalemleriOku = (metin: string): TrendyolKalemi[] => {
  try {
    const deger = JSON.parse(metin) as unknown;
    return Array.isArray(deger)
      ? deger.filter(
          (k): k is TrendyolKalemi =>
            typeof k === "object" &&
            k !== null &&
            typeof (k as TrendyolKalemi).birim === "string" &&
            typeof (k as TrendyolKalemi).barkod === "string",
        )
      : [];
  } catch {
    return [];
  }
};

// Gönderilebilecek mi: yeniden gönderilen (Trendyol'un daha önce aldığı) ve satıştan kaldırılmış ürün ayrıca yazılır.
export type GonderimOnizlemesi = {
  gonderilecek: { kimlik: string; ad: string; yeniden: boolean }[];
  gonderilemez: { kimlik: string; ad: string; eksikler: UrunEksigi[] }[];
  // Sonucu beklenen ürün: yeni istek eklenmez.
  bekleyen: { kimlik: string; ad: string }[];
};

// Ekranın durumu (liste süzgeci de aynı kuraldır: gonderiliyorKosulu).
export const gorunenDurum = (satir: {
  durum: string;
  islem: string | null;
  toplu_istek: string | null;
}): TrendyolUrunDurumu =>
  satir.islem !== null || satir.toplu_istek !== null
    ? "gonderiliyor"
    : (satir.durum as TrendyolUrunDurumu);
const gonderiliyorKosulu = sql`(${trendyolUrunleri.durum} = 'gonderiliyor' or ${trendyolUrunleri.islem} is not null or ${trendyolUrunleri.toplu_istek} is not null)`;

const kayitYaz = (
  islem: VeritabaniIslemi,
  kim: DegisikligiYapan,
  urun: string,
  ne: "trendyol.urun-gonderimi-istendi" | "trendyol.satistan-kaldirma-istendi",
  eski: TrendyolUrunDurumu | null,
  yeni: TrendyolUrunDurumu,
) =>
  degisikligiKaydet(islem, {
    kim,
    islem: ne,
    kayit: { tur: "trendyol-urunu", kimlik: urun },
    eski: eski === null ? null : { durum: eski },
    yeni: { durum: yeni, islem: ne === "trendyol.urun-gonderimi-istendi" ? "gonder" : "kaldir" },
  });

export const trendyolUrunServisi = (site: Site) => {
  const ceviri = trendyolCevirisi(site);
  const acikMi = () => eklentiAcikMi(site, "trendyol-baglantisi");

  const durumlar = async (
    vt: Veritabani | VeritabaniIslemi,
    kimlikler: readonly string[],
  ): Promise<Map<string, TrendyolUrunBilgisi>> => {
    const gecerli = [...new Set(kimlikler.filter(kimlikMi).map(kimligiDuzelt))];
    if (gecerli.length === 0) return new Map();
    const satirlar = await vt
      .select()
      .from(trendyolUrunleri)
      .where(inArray(trendyolUrunleri.urun_kimligi, gecerli));
    return new Map(
      satirlar.map((s) => [
        s.urun_kimligi,
        {
          gorunen: gorunenDurum(s),
          durum: s.durum as TrendyolUrunDurumu,
          islem: s.islem as TrendyolUrunIslemi | null,
          nedenler: s.nedenler,
          sonEsitleme: s.son_esitleme_zamani,
          durumZamani: s.durum_zamani,
          adres: s.adres,
          olusturuldu: s.olusturuldu,
        },
      ]),
    );
  };

  const onizle = async (
    vt: Veritabani,
    kimlikler: readonly string[],
  ): Promise<GonderimOnizlemesi> => {
    const gecerli = [...new Set(kimlikler.filter(kimlikMi).map(kimligiDuzelt))];
    const [ceviriler, bilgiler] = await Promise.all([
      ceviri.cevir(vt, gecerli),
      durumlar(vt, gecerli),
    ]);
    const sonuc: GonderimOnizlemesi = { gonderilecek: [], gonderilemez: [], bekleyen: [] };
    for (const kimlik of gecerli) {
      const c = ceviriler.get(kimlik);
      if (c === undefined) continue;
      const bilgi = bilgiler.get(kimlik);
      if (bilgi !== undefined && bilgi.gorunen === "gonderiliyor") {
        sonuc.bekleyen.push({ kimlik, ad: c.ad });
      } else if (c.eksikler.length > 0) {
        sonuc.gonderilemez.push({ kimlik, ad: c.ad, eksikler: c.eksikler });
      } else {
        sonuc.gonderilecek.push({ kimlik, ad: c.ad, yeniden: bilgi?.olusturuldu === true });
      }
    }
    return sonuc;
  };

  // Gönderimi ister: her ürün kendi işleminde (toplu işlemin kuralı). Ürünün satırı kilitlenir: aynı anda iki istek
  // tek bekleyen işlem yazar.
  const gonder = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    kimlikler: readonly string[],
  ): Promise<TopluSonuc> => {
    const sonuc: TopluSonuc = { islenen: [], islenemeyen: [] };
    const gecerli = [...new Set(kimlikler.filter(kimlikMi).map(kimligiDuzelt))];
    const ceviriler = await ceviri.cevir(vt, gecerli);
    // Aynı ürün iki kez verilirse bir kez işlenir.
    for (const kimlik of [...new Set(kimlikler)]) {
      const k = kimlikMi(kimlik) ? kimligiDuzelt(kimlik) : kimlik;
      const c = ceviriler.get(k);
      if (c === undefined) {
        sonuc.islenemeyen.push({ anahtar: kimlik, kod: "bulunamadi" });
        continue;
      }
      if (c.eksikler.length > 0) {
        sonuc.islenemeyen.push({ anahtar: kimlik, kod: "gonderilemez" });
        continue;
      }
      const yazildi = await vt.transaction(async (islem) => {
        const [satir] = await islem
          .select()
          .from(trendyolUrunleri)
          .where(eq(trendyolUrunleri.urun_kimligi, k))
          .for("update");
        if (satir !== undefined && (satir.islem !== null || satir.toplu_istek !== null)) {
          return "bekliyor" as const;
        }
        const eski = (satir?.durum ?? null) as TrendyolUrunDurumu | null;
        const yeni: TrendyolUrunDurumu = eski ?? "gonderiliyor";
        if (satir === undefined) {
          await islem.insert(trendyolUrunleri).values({
            urun_kimligi: k,
            durum: yeni,
            islem: "gonder",
            istek_zamani: sql`now()`,
          });
        } else {
          await islem
            .update(trendyolUrunleri)
            .set({ islem: "gonder", istek_zamani: sql`now()` })
            .where(eq(trendyolUrunleri.urun_kimligi, k));
        }
        await kayitYaz(islem, kim, k, "trendyol.urun-gonderimi-istendi", eski, yeni);
        await esitlemeyiIste(islem, "panel");
        return "tamam" as const;
      });
      if (yazildi === "bekliyor") sonuc.islenemeyen.push({ anahtar: kimlik, kod: "bekliyor" });
      else sonuc.islenen.push(kimlik);
    }
    return sonuc;
  };

  const kaldir = async (
    vt: Veritabani,
    kim: DegisikligiYapan,
    kimlikler: readonly string[],
  ): Promise<TopluSonuc> => {
    const sonuc: TopluSonuc = { islenen: [], islenemeyen: [] };
    for (const kimlik of [...new Set(kimlikler)]) {
      if (!kimlikMi(kimlik)) {
        sonuc.islenemeyen.push({ anahtar: kimlik, kod: "bulunamadi" });
        continue;
      }
      const k = kimligiDuzelt(kimlik);
      const kod = await vt.transaction(async (islem) => {
        const [satir] = await islem
          .select()
          .from(trendyolUrunleri)
          .where(eq(trendyolUrunleri.urun_kimligi, k))
          .for("update");
        if (satir === undefined || !satir.olusturuldu) return "gonderilmedi" as const;
        if (satir.durum === "satistan-kaldirildi") return "kaldirildi" as const;
        // Onaylanmamış ürün Trendyol'da arşive alınamaz (onaylı ürünler uçtur).
        if (satir.icerik_kimligi === null) return "onaylanmadi" as const;
        if (satir.islem !== null || satir.toplu_istek !== null) return "bekliyor" as const;
        await islem
          .update(trendyolUrunleri)
          .set({ islem: "kaldir", istek_zamani: sql`now()` })
          .where(eq(trendyolUrunleri.urun_kimligi, k));
        await kayitYaz(
          islem,
          kim,
          k,
          "trendyol.satistan-kaldirma-istendi",
          satir.durum as TrendyolUrunDurumu,
          satir.durum as TrendyolUrunDurumu,
        );
        await esitlemeyiIste(islem, "panel");
        return "tamam" as const;
      });
      if (kod === "tamam") sonuc.islenen.push(kimlik);
      else sonuc.islenemeyen.push({ anahtar: kimlik, kod });
    }
    return sonuc;
  };

  // Ürünler listesinin Trendyol süzgeci: ürünün kimliği üzerine koşul. "gonderilemez" hiç gönderilmemiş ürünlerin
  // çevirisinden bulunur (eksiği olanlar); öteki seçenekler satırın durumudur.
  const suzgecKosulu = async (
    vt: Veritabani,
    secilenler: readonly TrendyolUrunSuzgeci[],
  ): Promise<SQL | undefined> => {
    if (secilenler.length === 0) return undefined;
    const durumlarSecilen = secilenler.filter((s): s is TrendyolUrunDurumu =>
      (trendyolUrunDurumlari as readonly string[]).includes(s),
    );
    const kosullar: SQL[] = [];
    // Görünen durum: "gonderiliyor" bekleyen işlemi olanları da kapsar, öteki durumlar onları dışarıda bırakır.
    const sonuclanmis = durumlarSecilen.filter((d) => d !== "gonderiliyor");
    const durumKosulu = [
      ...(durumlarSecilen.includes("gonderiliyor") ? [gonderiliyorKosulu] : []),
      ...(sonuclanmis.length === 0
        ? []
        : [sql`(${inArray(trendyolUrunleri.durum, sonuclanmis)} and not ${gonderiliyorKosulu})`]),
    ];
    if (durumKosulu.length > 0) {
      kosullar.push(
        sql`${urunler.kimlik} in (select ${trendyolUrunleri.urun_kimligi} from ${trendyolUrunleri} where ${sql.join(durumKosulu, sql` or `)})`,
      );
    }
    const satirsiz = async () =>
      (
        await vt
          .select({ kimlik: urunler.kimlik })
          .from(urunler)
          .where(
            and(
              isNull(urunler.silinme_zamani),
              notInArray(
                urunler.kimlik,
                vt.select({ k: trendyolUrunleri.urun_kimligi }).from(trendyolUrunleri),
              ),
            ),
          )
      ).map((u) => u.kimlik);
    const gonderilmedi = secilenler.includes("gonderilmedi");
    const gonderilemez = secilenler.includes("gonderilemez");
    if (gonderilmedi || gonderilemez) {
      // İki seçenek birbirini dışlar: eksiği olan gönderilmemiş ürün "gonderilmedi"de sayılmaz.
      const adaylar = await satirsiz();
      const eksikli = new Set(
        [...(await ceviri.cevir(vt, adaylar))]
          .filter(([, c]) => c.eksikler.length > 0)
          .map(([kimlik]) => kimlik),
      );
      const secilen = adaylar.filter((k) => (eksikli.has(k) ? gonderilemez : gonderilmedi));
      kosullar.push(secilen.length === 0 ? sql`false` : inArray(urunler.kimlik, secilen));
    }
    return kosullar.length === 1 ? kosullar[0] : sql`(${sql.join(kosullar, sql` or `)})`;
  };

  // Satırı olan ürünlerin sayısı durumlarına göre (Durum sekmesi).
  const durumSayilari = async (vt: Veritabani): Promise<Record<TrendyolUrunDurumu, number>> => {
    const gorunen = sql<string>`case when ${gonderiliyorKosulu} then 'gonderiliyor' else ${trendyolUrunleri.durum} end`;
    const satirlar = await vt
      .select({ durum: gorunen, sayi: sql<number>`count(*)::int` })
      .from(trendyolUrunleri)
      .innerJoin(
        urunler,
        and(eq(urunler.kimlik, trendyolUrunleri.urun_kimligi), isNull(urunler.silinme_zamani)),
      )
      .groupBy(gorunen);
    return Object.fromEntries(
      trendyolUrunDurumlari.map((d) => [d, satirlar.find((s) => s.durum === d)?.sayi ?? 0]),
    ) as Record<TrendyolUrunDurumu, number>;
  };

  // Sonucu beklenen istek var mı (eşitleme bekleyen iş): Durum sekmesi.
  const bekleyenSayisi = async (vt: Veritabani): Promise<number> =>
    (
      await vt
        .select({ sayi: sql<number>`count(*)::int` })
        .from(trendyolUrunleri)
        .where(or(isNotNull(trendyolUrunleri.islem), isNotNull(trendyolUrunleri.toplu_istek)))
    )[0]?.sayi ?? 0;

  return {
    acikMi,
    durumlar,
    onizle,
    gonder,
    kaldir,
    suzgecKosulu,
    durumSayilari,
    bekleyenSayisi,
    ceviri,
  };
};
