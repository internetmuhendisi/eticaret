// Stoğu okuyan ve değiştiren tek yol (kart 0082, karar 0068).
//
// - Stok satılabilir birime bağlıdır (karar 0062), tek depo vardır. Takibin açık olup olmadığı üründedir.
//   Takibi kapalı üründe düşürme ve artırma stoğa dokunmaz, geçmişe bir şey yazmaz.
// - Üç yol vardır:
//   - stokDus: sipariş oluşurken, çağıranın veritabanı işleminin içinde. "Yeterliyse düş" tek sorgudur:
//     satır kilidi aynı anda gelen iki isteği sıraya koyar, ikincisi koşulu güncel miktarla yeniden
//     sınar; son ürün iki kez düşmez. Başka ödemelerin süresi dolmamış ayırmaları düşülmüş sayılır (kart 0214).
//   - stokArtir: iptal ve iadede, çağıranın işleminin içinde.
//   - stokDuzelt: panelden elle, sebeple ve ekranın gördüğü miktarla; kendi işlemini açar.
//   - stokAyir ve ayirmayiBirak: ödemede stoğa dokunmadan birimi süreli ayırır (kart 0213).
// - Her değişiklik stok geçmişine aynı işlemde yazılır (kim, ne zaman, neden, önceki ve sonraki miktar);
//   geçmiş sonradan değiştirilemez (tetikleyici). Elle düzeltme değişiklik kaydına da girer; siparişin
//   düşürmesi girmez, siparişin kendi geçmişi vardır.
// - Kilit sırası hep aynıdır: önce ürün ve birim satırları paylaşımlı (takip ve silinme okunurken
//   değişmesin), sonra birimin stok satırı. Birden çok kalem birim kimliği sırasıyla işlenir: iki
//   sipariş aynı birimleri ters sırada kilitleyip birbirini beklemez. Ürünün işlem kilidi
//   (urun/kilit.ts) alınmaz: bütün siparişler tek kuyruğa girerdi. Çağıran, aynı işlemde düşürmeden ya
//   da artırmadan sonra ürünün işlem kilidini almaz (ürün ya da fiyat yazmaz): ürün değişikliği önce o
//   kilidi alıp sonra bu işlemin paylaşımlı kilitlediği ürün satırını bekler, iki işlem birbirini
//   bekleyip kilitlenir. Gerekirse kilit düşürmeden önce alınır (kart 0082 kontrolü).
// - Stoğu sıfırdan (ya da altından) yukarı çıkan birim, artırmada ve elle düzeltmede aynı işlemin içinde
//   eklentilerin stok kancalarına bildirilir (cekirdek/eklentiler/stok-kancalari.ts, karar 0117). Kanca yalnız işi
//   kuyruğa koyar; işlem geri alınırsa iş de girmez.
// - Düşürme ya da artırma bir kalemde reddedilirse o çağrının bütün kalemleri geri alınır (iç kayıt
//   noktası); çağıranın işlemi hatayı yakalarsa geri kalanı bozulmadan sürebilir.
//
// İzin kapıda denetlenir (izinler.ts); servis yalnız kimin yaptığını kayda yazar.
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import type { z } from "zod";
import { stokDegisti, stokGeldi } from "../../eklentiler/stok-kancalari.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import {
  type ArtirmaSebebi,
  aracStokSebepleri,
  type DusmeSebebi,
  type StokSebebi,
  stokSebepleri,
} from "../../kayitlar/stok.ts";
import type { StokUyarisiTuru } from "../../kayitlar/yonetici-bildirimi.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { kimligiDuzelt, kimlikMi } from "../../veritabani/kimlik.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { urunBirimleri, urunler } from "../urun/model.ts";
import { stokUyarisiYaz } from "../yonetici-bildirimi/servis.ts";
import { birimStoklariniOku } from "./durum.ts";
import { birimStoklari, stokAyirmalari, stokGecmisi } from "./model.ts";
import {
  type AracDuzeltmesi,
  aracDuzeltmesi,
  type ElleDuzeltme,
  elleDuzeltme,
  enCokStok,
  type StokHatasi,
  type StokKalemi,
  stokHatalari,
  stokKalemleri,
} from "./semalar.ts";

export type BirimStogu = { miktar: number; takip: boolean };

export type StokGecmisiSatiri = {
  kimlik: string;
  zaman: Date;
  oncekiMiktar: number;
  sonrakiMiktar: number;
  sebep: StokSebebi;
  not: string | null;
  kaynak: string | null;
  kim: DegisikligiYapan;
};

// Bir sayfada okunan geçmiş satırının üst sınırı (.claude/rules/veritabani.md).
export const stokGecmisiSayfasi = 100;

type Sorun = { alan: string; kod: string; birim?: string };
const dogrulamaHatasi = (sorunlar: Sorun[]) => new BilinenHata("dogrulama", sorunlar);
const sorun = (alan: string, kod: StokHatasi, birim?: string): Sorun =>
  birim === undefined ? { alan, kod } : { alan, kod, birim };

const bilinenKodlar = new Set<string>(stokHatalari);
const girdiyiDogrula = <T>(sonuc: z.ZodSafeParseResult<T>): T => {
  if (sonuc.success) return sonuc.data;
  throw dogrulamaHatasi(
    sonuc.error.issues.map((s) => ({
      alan: s.path.join("."),
      kod: bilinenKodlar.has(s.message) ? s.message : s.code,
    })),
  );
};

// Aynı birimin kalemleri toplanır, birimler kimlik sırasıyla döner (kilit sırası).
const kalemleriTopla = (ham: StokKalemi[]): { birim: string; adet: number }[] => {
  const kalemler = girdiyiDogrula(stokKalemleri.safeParse(ham));
  const toplam = new Map<string, number>();
  for (const { birim, adet } of kalemler) toplam.set(birim, (toplam.get(birim) ?? 0) + adet);
  // Toplanmış adet de sınırın içinde kalır (kart 0082 kontrolü): tek kalem sınırı şemadadır.
  const asan = [...toplam].filter(([, adet]) => adet > enCokStok);
  if (asan.length > 0) {
    throw dogrulamaHatasi(asan.map(([birim]) => sorun("kalemler", "miktar-siniri", birim)));
  }
  return [...toplam]
    .map(([birim, adet]) => ({ birim, adet }))
    .toSorted((a, b) => (a.birim < b.birim ? -1 : a.birim > b.birim ? 1 : 0));
};

const kimSutunlari = (kim: DegisikligiYapan) => ({
  kim_turu: kim.tur,
  kim_kimligi: kim.tur === "sistem" ? null : kim.kimlik,
  kim_adi: kim.tur === "sistem" ? kim.ad : null,
});

type GecmisGirdisi = {
  birim: string;
  onceki: number;
  sonraki: number;
  sebep: StokSebebi;
  not?: string | null | undefined;
  kaynak?: string | null | undefined;
  kim: DegisikligiYapan;
};

// Geçmiş satırının okunan hâli.
const gecmisSatiri = (s: typeof stokGecmisi.$inferSelect): StokGecmisiSatiri => ({
  kimlik: s.kimlik,
  zaman: s.zaman,
  oncekiMiktar: s.onceki_miktar,
  sonrakiMiktar: s.sonraki_miktar,
  sebep: s.sebep as StokSebebi,
  not: s.not,
  kaynak: s.kaynak_kimligi,
  kim:
    s.kim_turu === "sistem"
      ? { tur: "sistem", ad: s.kim_adi ?? "" }
      : {
          tur: s.kim_turu as "yonetici" | "musteri" | "sahip",
          kimlik: s.kim_kimligi ?? "",
        },
});

// Geçmişin zamanı satır kilidi alındıktan sonraki saattir, işlemin başladığı an değil: aynı anda
// başlayan iki değişiklikte geçmişin sırası yazılma sırasıyla aynı olsun (fiyat geçmişiyle aynı yol).
const gecmiseYaz = (islem: VeritabaniIslemi, g: GecmisGirdisi) =>
  islem.insert(stokGecmisi).values({
    birim_kimligi: g.birim,
    zaman: sql`clock_timestamp()`,
    onceki_miktar: g.onceki,
    sonraki_miktar: g.sonraki,
    sebep: g.sebep,
    not: g.not ?? null,
    kaynak_kimligi: g.kaynak ?? null,
    ...kimSutunlari(g.kim),
  });

// Birimin ve ürününün satırı, paylaşımlı kilitle: takip ve silinme bu işlem bitene kadar değişmez.
const birimiKilitle = async (islem: VeritabaniIslemi, birim: string) => {
  const [bulunan] = await islem
    .select({
      takip: urunler.stok_takibi,
      esik: urunler.dusuk_stok_esigi,
      urunSilinme: urunler.silinme_zamani,
      birimSilinme: urunBirimleri.silinme_zamani,
    })
    .from(urunBirimleri)
    .innerJoin(urunler, eq(urunler.kimlik, urunBirimleri.urun_kimligi))
    .where(eq(urunBirimleri.kimlik, birim))
    .for("share", { of: [urunBirimleri, urunler] });
  if (bulunan === undefined) return undefined;
  return {
    takip: bulunan.takip,
    esik: bulunan.esik,
    silinmis: bulunan.urunSilinme !== null || bulunan.birimSilinme !== null,
  };
};

// Birimin başka oturumlarının süresi dolmamış ayırmalarının toplamı (alt sorgu). Süre veritabanının saatiyle.
const digerAyirmalar = (birim: string, oturum: string | undefined) =>
  sql`(select coalesce(sum(${stokAyirmalari.adet}), 0) from ${stokAyirmalari} where ${stokAyirmalari.birim_kimligi} = ${birim} and ${stokAyirmalari.bitis_zamani} > now()${
    oturum === undefined ? sql`` : sql` and ${stokAyirmalari.oturum_kimligi} <> ${oturum}`
  })`;

const kaynakDenetle = (kaynak: string | undefined) => {
  if (kaynak !== undefined && !kimlikMi(kaynak)) {
    throw dogrulamaHatasi([{ alan: "kaynak", kod: "invalid_format" }]);
  }
};

// Düşürmenin geçtiği eşik (kart 0241): sıfıra ya da altına inen "tükendi", eşiğe ya da altına inen "düşük" (stokDurumu
// ile aynı kural: miktar <= eşik; eşik 0 düşük stoğu kapatır). Zaten altında olan birim yeniden uyarmaz.
export const stokUyarisiTuru = (
  onceki: number,
  sonraki: number,
  esik: number,
): StokUyarisiTuru | undefined => {
  if (sonraki <= 0 && onceki > 0) return "tukendi";
  if (esik > 0 && sonraki <= esik && onceki > esik) return "dusuk";
  return undefined;
};

export const stokServisi = () => {
  // Sipariş oluşurken: her kalemin stoğu yeterliyse düşer. Bir kalem yetmezse ya da birimi satılamazsa
  // hiçbir kalem düşmez ve çakışma hatası bütün sorunlu birimleri söyler. Çağıranın işleminde çalışır:
  // sipariş kaydıyla birlikte yazılır, birlikte geri alınır.
  // Başka ödeme oturumlarının süresi dolmamış ayırmaları stoktan düşülmüş sayılır (kart 0214, karar 0140): siparişin
  // kendi oturumu (oturum) sayılmaz, onun ayırması siparişe geçer. Ayırma da birimin stok satırını kilitler; düşürme
  // satırı koşuldan önce kilitlediği için koşul öteki işlemin ayırmasını görür.
  const stokDus = async (
    islem: VeritabaniIslemi,
    kim: DegisikligiYapan,
    hamKalemler: StokKalemi[],
    secenekler: {
      sebep: DusmeSebebi;
      kaynak?: string;
      oturum?: string;
      // Yönetici stok uyarısı (kart 0241): sitenin düşük stok eşiği (ürünün eşiği önce gelir). Verilirse düşürme
      // eşiği ya da sıfırı yukarıdan aşağı geçince uyarı aynı işlemde yazılır. Satır kilitli olduğu için aynı anda
      // iki düşürmede geçişi yalnız biri görür.
      uyari?: { dusukStokEsigi: number };
    },
  ): Promise<void> => {
    const kalemler = kalemleriTopla(hamKalemler);
    kaynakDenetle(secenekler.kaynak);
    if (secenekler.oturum !== undefined && !kimlikMi(secenekler.oturum)) {
      throw dogrulamaHatasi([{ alan: "oturum", kod: "invalid_format" }]);
    }
    await islem.transaction(async (ic) => {
      const sorunlar: Sorun[] = [];
      const degisenler: string[] = [];
      for (const { birim, adet } of kalemler) {
        const durum = kimlikMi(birim) ? await birimiKilitle(ic, birim) : undefined;
        if (durum === undefined || durum.silinmis) {
          sorunlar.push(sorun("kalemler", "birim-gecersiz", birim));
          continue;
        }
        if (!durum.takip) continue;
        // Önce stok satırı kilitlenir (kart 0214 kontrolü): koşuldaki ayırma toplamı alt sorgudur ve kilit beklenip
        // satır yeniden sınanınca yeniden okunmaz. Kilit bu sorguda beklenirse sonraki sorgu yeni anın görüntüsüyle
        // çalışır; bekleyen işlem öncekinin miktarını ve ayırmasını görür.
        await ic
          .select({ birim: birimStoklari.birim_kimligi })
          .from(birimStoklari)
          .where(eq(birimStoklari.birim_kimligi, birim))
          .for("update");
        // Yeterliyse düş: koşul ile değişiklik tek sorgudadır. Satırı başka bir işlem kilitlemişse bu
        // sorgu bekler, sonra koşulu o işlemin yazdığı miktarla yeniden sınar.
        const [yeni] = await ic
          .update(birimStoklari)
          .set({ miktar: sql`${birimStoklari.miktar} - ${adet}`, guncellenme_zamani: sql`now()` })
          .where(
            and(
              eq(birimStoklari.birim_kimligi, birim),
              sql`${birimStoklari.miktar} - ${digerAyirmalar(birim, secenekler.oturum)} >= ${adet}`,
            ),
          )
          .returning({ miktar: birimStoklari.miktar });
        if (yeni === undefined) {
          sorunlar.push(sorun("kalemler", "stok-yetersiz", birim));
          continue;
        }
        await gecmiseYaz(ic, {
          birim,
          onceki: yeni.miktar + adet,
          sonraki: yeni.miktar,
          sebep: secenekler.sebep,
          kaynak: secenekler.kaynak,
          kim,
        });
        degisenler.push(birim);
        if (secenekler.uyari !== undefined) {
          const tur = stokUyarisiTuru(
            yeni.miktar + adet,
            yeni.miktar,
            durum.esik ?? secenekler.uyari.dusukStokEsigi,
          );
          if (tur !== undefined) {
            await stokUyarisiYaz(ic, { birim, tur, miktar: yeni.miktar });
          }
        }
      }
      if (sorunlar.length > 0) throw new BilinenHata("cakisma", sorunlar);
      // Değişen birimler eklentilere bildirilir, aynı işlemde (kart 0388).
      await stokDegisti(ic, degisenler);
    });
  };

  // İptal ve iadede: her kalemin stoğu artar. Silinmiş birimin stoğu da artar (geçmiş doğru kalsın);
  // olmayan birim reddedilir. Çağıranın işleminde çalışır.
  const stokArtir = async (
    islem: VeritabaniIslemi,
    kim: DegisikligiYapan,
    hamKalemler: StokKalemi[],
    secenekler: { sebep: ArtirmaSebebi; kaynak?: string },
  ): Promise<void> => {
    const kalemler = kalemleriTopla(hamKalemler);
    kaynakDenetle(secenekler.kaynak);
    await islem.transaction(async (ic) => {
      const sorunlar: Sorun[] = [];
      const gelenler: string[] = [];
      const degisenler: string[] = [];
      for (const { birim, adet } of kalemler) {
        const durum = kimlikMi(birim) ? await birimiKilitle(ic, birim) : undefined;
        if (durum === undefined) {
          sorunlar.push(sorun("kalemler", "birim-gecersiz", birim));
          continue;
        }
        if (!durum.takip) continue;
        const [yeni] = await ic
          .insert(birimStoklari)
          .values({ birim_kimligi: birim, miktar: adet })
          .onConflictDoUpdate({
            target: birimStoklari.birim_kimligi,
            set: {
              miktar: sql`${birimStoklari.miktar} + ${adet}`,
              guncellenme_zamani: sql`now()`,
            },
            // Sonuç sınırı aşarsa satır değişmez, sorgu satır döndürmez (kart 0082 kontrolü).
            setWhere: sql`${birimStoklari.miktar} + ${adet} <= ${enCokStok}`,
          })
          .returning({ miktar: birimStoklari.miktar });
        if (yeni === undefined) {
          sorunlar.push(sorun("kalemler", "miktar-siniri", birim));
          continue;
        }
        await gecmiseYaz(ic, {
          birim,
          onceki: yeni.miktar - adet,
          sonraki: yeni.miktar,
          sebep: secenekler.sebep,
          kaynak: secenekler.kaynak,
          kim,
        });
        if (yeni.miktar - adet <= 0 && yeni.miktar > 0) gelenler.push(birim);
        degisenler.push(birim);
      }
      if (sorunlar.length > 0) throw new BilinenHata("cakisma", sorunlar);
      // Stoğu sıfırdan yukarı çıkan birimler eklentilere bildirilir, aynı işlemde (karar 0117); değişenlerin hepsi de
      // (kart 0388).
      await stokGeldi(ic, gelenler);
      await stokDegisti(ic, degisenler);
    });
  };

  // Panelden elle düzeltme: birimin stoğu yeni miktar olur. Ekranın gördüğü miktar artık doğru değilse
  // (arada sipariş düştü) çakışma döner, hiçbir şey yazılmaz. Aynı kalan miktar hiçbir yere yazılmaz.
  // Takibi kapalı üründe de düzeltilir: takip açılmadan önce stok girilebilsin. Silinmiş birim ya da
  // ürün bulunamadıdır. Panelin bir aracı (Excel ile içe aktarma, kart 0315) aynı yoldan kendi sebebiyle düzeltir
  // (aracDuzeltmesi).
  const stokDuzelt = async (
    vt: Veritabani | VeritabaniIslemi,
    kim: DegisikligiYapan,
    birim: string,
    ham: ElleDuzeltme | AracDuzeltmesi,
  ): Promise<void> => {
    const girdi: {
      yeniMiktar: number;
      gorulenMiktar: number;
      sebep: StokSebebi;
      not?: string | undefined;
    } =
      typeof ham === "object" &&
      ham !== null &&
      (aracStokSebepleri as readonly unknown[]).includes((ham as { sebep?: unknown }).sebep)
        ? girdiyiDogrula(aracDuzeltmesi.safeParse(ham))
        : girdiyiDogrula(elleDuzeltme.safeParse(ham));
    if (stokSebepleri[girdi.sebep].notZorunlu && girdi.not === undefined) {
      throw dogrulamaHatasi([sorun("not", "not-gerekli")]);
    }
    if (!kimlikMi(birim)) throw new BilinenHata("bulunamadi");
    await vt.transaction(async (islem) => {
      const durum = await birimiKilitle(islem, birim);
      if (durum === undefined || durum.silinmis) throw new BilinenHata("bulunamadi");
      await islem.insert(birimStoklari).values({ birim_kimligi: birim }).onConflictDoNothing();
      const [mevcut] = await islem
        .select({ miktar: birimStoklari.miktar })
        .from(birimStoklari)
        .where(eq(birimStoklari.birim_kimligi, birim))
        .for("update");
      if (mevcut === undefined) throw new Error("Stok satırı okunamadı.");
      if (mevcut.miktar !== girdi.gorulenMiktar) {
        throw new BilinenHata("cakisma", [sorun("gorulenMiktar", "stok-degisti")]);
      }
      if (mevcut.miktar === girdi.yeniMiktar) return;
      await islem
        .update(birimStoklari)
        .set({ miktar: girdi.yeniMiktar, guncellenme_zamani: sql`now()` })
        .where(eq(birimStoklari.birim_kimligi, birim));
      await gecmiseYaz(islem, {
        birim,
        onceki: mevcut.miktar,
        sonraki: girdi.yeniMiktar,
        sebep: girdi.sebep,
        not: girdi.not,
        kim,
      });
      // Stoğu sıfırdan yukarı çıkan birim eklentilere bildirilir, aynı işlemde (karar 0117). Takibi kapalı üründe
      // stok hiç tükenmez: bildirilmez.
      if (durum.takip && mevcut.miktar <= 0 && girdi.yeniMiktar > 0)
        await stokGeldi(islem, [birim]);
      await stokDegisti(islem, [birim]);
      await degisikligiKaydet(islem, {
        kim,
        islem: "stok.duzeltildi",
        kayit: { tur: "stok", kimlik: birim },
        eski: { miktar: mevcut.miktar },
        yeni: {
          miktar: girdi.yeniMiktar,
          sebep: girdi.sebep,
          ...(girdi.not === undefined ? {} : { not: girdi.not }),
        },
      });
    });
  };

  // Birimlerin stoğu ve ürünlerinin takibi, tek sorguyla. Stok satırı olmayan birimin stoğu sıfırdır;
  // olmayan birim haritada yoktur. Silinmiş birim de okunur: satılıp satılamayacağına (kart 0083) burada
  // bakılmaz.
  const stoklariOku = async (
    vt: Veritabani,
    birimler: string[],
  ): Promise<Map<string, BirimStogu>> => birimStoklariniOku(vt, birimler);

  // Birimin stok geçmişi, en yeni önce, en çok bir sayfa. `sonra` bir önceki sayfanın son satırının
  // kimliğidir; karşılaştırma veritabanında satırın kendi zamanı ve kimliğiyle yapılır (fiyat geçmişiyle
  // aynı yol, aynı milisaniyedeki satır kaybolmaz).
  const stokGecmisiniOku = async (
    vt: Veritabani,
    birim: string,
    secenekler: { sonra?: string; sinir?: number } = {},
  ): Promise<StokGecmisiSatiri[]> => {
    const { sonra } = secenekler;
    if (!kimlikMi(birim) || (sonra !== undefined && !kimlikMi(sonra))) return [];
    const sinir = Math.min(Math.max(secenekler.sinir ?? stokGecmisiSayfasi, 1), stokGecmisiSayfasi);
    const satirlar = await vt
      .select()
      .from(stokGecmisi)
      .where(
        and(
          eq(stokGecmisi.birim_kimligi, birim),
          sonra === undefined
            ? undefined
            : sql`(${stokGecmisi.zaman}, ${stokGecmisi.kimlik}) < (select ${stokGecmisi.zaman}, ${stokGecmisi.kimlik} from ${stokGecmisi} where ${stokGecmisi.kimlik} = ${sonra})`,
        ),
      )
      .orderBy(desc(stokGecmisi.zaman), desc(stokGecmisi.kimlik))
      .limit(sinir);
    return satirlar.map(gecmisSatiri);
  };

  // Panelin stok geçmişi (kart 0265): birimlerin (basit ürünün birimi ya da birleşimleri) geçmişi tek listede, en
  // yeni önce, en çok bir sayfa, birimiyle. `sonra` stokGecmisiniOku'daki gibidir.
  const panelStokGecmisi = async (
    vt: Veritabani,
    birimler: readonly string[],
    secenekler: { sonra?: string; sinir?: number } = {},
  ): Promise<(StokGecmisiSatiri & { birim: string })[]> => {
    const { sonra } = secenekler;
    const gecerli = birimler.filter(kimlikMi).map(kimligiDuzelt);
    if (gecerli.length === 0 || (sonra !== undefined && !kimlikMi(sonra))) return [];
    const sinir = Math.min(Math.max(secenekler.sinir ?? stokGecmisiSayfasi, 1), stokGecmisiSayfasi);
    const satirlar = await vt
      .select()
      .from(stokGecmisi)
      .where(
        and(
          inArray(stokGecmisi.birim_kimligi, gecerli),
          sonra === undefined
            ? undefined
            : sql`(${stokGecmisi.zaman}, ${stokGecmisi.kimlik}) < (select ${stokGecmisi.zaman}, ${stokGecmisi.kimlik} from ${stokGecmisi} where ${stokGecmisi.kimlik} = ${kimligiDuzelt(sonra)})`,
        ),
      )
      .orderBy(desc(stokGecmisi.zaman), desc(stokGecmisi.kimlik))
      .limit(sinir);
    return satirlar.map((s) => ({ ...gecmisSatiri(s), birim: s.birim_kimligi }));
  };

  // Birimlerin süresi dolmamış ayırmalarının toplamı (panelde "sepette ayrılmış", kart 0265); tek sorgu, ayırması
  // olmayan birim haritada yoktur.
  const ayrilanMiktarlar = async (
    vt: Veritabani,
    birimler: readonly string[],
  ): Promise<Map<string, number>> => {
    const gecerli = birimler.filter(kimlikMi).map(kimligiDuzelt);
    if (gecerli.length === 0) return new Map();
    const satirlar = await vt
      .select({
        birim: stokAyirmalari.birim_kimligi,
        adet: sql<number>`sum(${stokAyirmalari.adet})::int`,
      })
      .from(stokAyirmalari)
      .where(
        and(
          inArray(stokAyirmalari.birim_kimligi, gecerli),
          sql`${stokAyirmalari.bitis_zamani} > now()`,
        ),
      )
      .groupBy(stokAyirmalari.birim_kimligi);
    return new Map(satirlar.map(({ birim, adet }) => [birim, adet]));
  };

  // Ödemede (kart 0213, karar 0140): her kalemin takibi açık birimi oturum için bitis'e kadar ayrılır. Ayrılabilir
  // miktar stoktan, süresi dolmamış ayırmalar düşülerek bulunur. Birimin stok satırı kilitlenir:
  // aynı anda iki ödeme sıraya girer, ikincisi birincinin ayırmasını görür; son ürün iki kez ayrılmaz. Bir kalem
  // ayrılamazsa hiçbiri ayrılmaz ve çakışma hatası sorunlu birimleri söyler ("stok-yetersiz"). Stoğa ve geçmişe
  // dokunmaz: stok sipariş kurulurken düşer (kart 0214). Takibi kapalı birim ayrılmaz. Çağıranın işleminde çalışır,
  // oturumun kaydıyla birlikte yazılır. Süre veritabanının saatiyle karşılaştırılır (bitis de onun saatinden gelir).
  const stokAyir = async (
    islem: VeritabaniIslemi,
    oturum: string,
    hamKalemler: StokKalemi[],
    bitis: Date,
  ): Promise<void> => {
    const kalemler = kalemleriTopla(hamKalemler);
    await islem.transaction(async (ic) => {
      const sorunlar: Sorun[] = [];
      const ayrilanlar: string[] = [];
      for (const { birim, adet } of kalemler) {
        const durum = kimlikMi(birim) ? await birimiKilitle(ic, birim) : undefined;
        if (durum === undefined || durum.silinmis) {
          sorunlar.push(sorun("kalemler", "birim-gecersiz", birim));
          continue;
        }
        if (!durum.takip) continue;
        // Stok satırının kilidi ayırmaları sıraya koyar: bekleyen işlem sonraki sorguda öncekinin ayırmasını görür.
        const [stok] = await ic
          .select({ miktar: birimStoklari.miktar })
          .from(birimStoklari)
          .where(eq(birimStoklari.birim_kimligi, birim))
          .for("update");
        const [ayrilan] = await ic
          .select({ adet: sql<number>`coalesce(sum(${stokAyirmalari.adet}), 0)::int` })
          .from(stokAyirmalari)
          .where(
            and(
              eq(stokAyirmalari.birim_kimligi, birim),
              sql`${stokAyirmalari.bitis_zamani} > now()`,
            ),
          );
        if ((stok?.miktar ?? 0) - (ayrilan?.adet ?? 0) < adet) {
          sorunlar.push(sorun("kalemler", "stok-yetersiz", birim));
          continue;
        }
        await ic.insert(stokAyirmalari).values({
          oturum_kimligi: oturum,
          birim_kimligi: birim,
          adet,
          bitis_zamani: bitis,
        });
        ayrilanlar.push(birim);
      }
      if (sorunlar.length > 0) throw new BilinenHata("cakisma", sorunlar);
      // Ayrılan stok satılabilir stoktan düşer: eklentilere bildirilir (kart 0388).
      await stokDegisti(ic, ayrilanlar);
    });
  };

  // Oturumun ayırmaları serbest kalır (ödeme başarısız oldu, müşteri yeniden onayladı). Süresi dolan ayırma zaten
  // sayılmaz; satırı oturumuyla birlikte silinir.
  const ayirmayiBirak = async (islem: VeritabaniIslemi, oturum: string): Promise<void> => {
    const birakilan = await islem
      .delete(stokAyirmalari)
      .where(eq(stokAyirmalari.oturum_kimligi, oturum))
      .returning({ birim: stokAyirmalari.birim_kimligi });
    await stokDegisti(islem, [...new Set(birakilan.map((b) => b.birim))]);
  };

  return {
    stokDus,
    stokArtir,
    stokDuzelt,
    stoklariOku,
    stokGecmisiniOku,
    panelStokGecmisi,
    ayrilanMiktarlar,
    stokAyir,
    ayirmayiBirak,
  };
};

const servis = stokServisi();
export const calisanSiteninStokServisi = () => servis;
