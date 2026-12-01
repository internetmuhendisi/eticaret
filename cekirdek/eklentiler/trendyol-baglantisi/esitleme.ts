// Ürünlerin Trendyol'la eşitlenmesi (kart 0387, karar 0232): yalnız arka plan işi (isler.ts) çağırır, Trendyol'a
// istek gönderir. Sırası:
//   1. Değişen ürünler (ürün kancasının izi; zamanlı tarama kaçanları da bulur): Trendyol'un aldığı ürün silindiyse,
//      arşive alındıysa ya da sayfası kapandıysa satıştan kaldırılır, değiştiyse içeriği güncellenir; hiç
//      gönderilmemiş ürün "yeni ürünler kendiliğinden gönderilsin" açıkken ve eksiği yoksa gönderilir.
//   2. Bekleyen işlemler: oluşturma, onaysız ürünün güncellenmesi, onaylı ürünün içeriği, arşiv durumu; her biri en
//      çok 1000 kalemlik toplu istek. Satırlar önce işin kimliğiyle alınır (toplu_istek "alindi:<iş>"), istek
//      gönderilince numarası yazılır: aynı ürün iki işte gönderilmez; işin yeniden denemesi yalnız kendi aldığını
//      yeniden gönderir (isKimligi). Alınıp sonucu yazılamamış satır 10 dakika sonra yeniden alınır.
//   3. Toplu isteklerin sonucu: kalem barkoduyla (içerikte contentId ile) ürüne bulunur. FAILED kalemi olan ürün
//      eşitleme hatasıdır (Trendyol'un nedeni aynen); sonucu 4 saatte alınamayan istek de.
//   4. Onay bekleyenler: onaylı ürünler listesinde birimi görünen ürün satışta (ya da arşivdeyse satıştan
//      kaldırılmış), reddedilen ürünler listesindeki reddedildi (nedeni Trendyol'un metniyle, panel bildirimi).
// Her durum değişikliği değişiklik kaydına sistemin yazımı olarak girer.
import { and, asc, desc, eq, inArray, isNotNull, isNull, type SQL, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { sistemIslemi } from "../../kayitlar/degisiklik-islemleri.ts";
import {
  type TrendyolTopluIstekTuru,
  type TrendyolUrunDurumu,
  trendyolAyari,
} from "../../kayitlar/eklentiler.ts";
import { urunDurumVitrini } from "../../kayitlar/urun.ts";
import { degisikligiKaydet } from "../../moduller/degisiklik-kaydi/servis.ts";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis.ts";
import { urunler } from "../../moduller/urun/model.ts";
import { panelBildirimiYaz } from "../../moduller/yonetici-bildirimi/panel.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { trendyolCevirisi } from "./ceviri.ts";
import { trendyolStokFiyatlari, trendyolUrunDegisiklikleri, trendyolUrunleri } from "./model.ts";
import {
  type TrendyolGuncellemeOzelligi,
  TrendyolHatasi,
  type TrendyolIstemcisi,
  type TrendyolUrunKalemi,
  trendyolSinirlari,
} from "./trendyol.ts";
import { kalemleriOku } from "./urunler.ts";

const sistem = sistemIslemi("trendyol");
// Ürünün sayfası şu an vitrinde açılıyor mu (silinmemiş, durumu sayfa açar, zamanı geldi).
const sayfasiAcikMi = (u: { durum: string; yayin: Date | null; silindi: boolean }): boolean => {
  const v = urunDurumVitrini[u.durum as keyof typeof urunDurumVitrini];
  return (
    !u.silindi &&
    v !== undefined &&
    v.sayfa &&
    (!v.zamanli || (u.yayin !== null && u.yayin.getTime() <= Date.now()))
  );
};
// Alınmış ama numarası yazılmamış satır bu süreden sonra yeniden alınır (iş öldü).
const alinmaSuresiDakika = 10;
// Bir eşitlemede en çok: alınacak satır, taramada bakılacak ürün, onayı sorulacak ürün (her biri iki istek).
const alinmaSiniri = 3000;
const taramaSiniri = 500;
const onaySiniri = 40;

type UrunSatiri = typeof trendyolUrunleri.$inferSelect;
type DurumGuncellemesi = {
  durum: TrendyolUrunDurumu;
  nedenler?: string[];
  olusturuldu?: boolean;
  icerik_kimligi?: number;
  adres?: string | null;
  toplu_istek?: null;
  toplu_istek_zamani?: null;
  son_esitleme_zamani?: SQL;
  islem?: "gonder" | null;
  istek_zamani?: SQL;
  kalemler?: string;
};

const parcala = <T>(liste: readonly T[], boyut: number): T[][] => {
  const sonuc: T[][] = [];
  for (let i = 0; i < liste.length; i += boyut) sonuc.push(liste.slice(i, i + boyut));
  return sonuc;
};

const guncellemeOzellikleri = (
  ozellikler: TrendyolUrunKalemi["attributes"],
): TrendyolGuncellemeOzelligi[] =>
  ozellikler.map((o) =>
    o.attributeValueId === undefined
      ? { attributeId: o.attributeId, attributeValue: o.customAttributeValue ?? "" }
      : { attributeId: o.attributeId, attributeValueIds: [o.attributeValueId] },
  );

// Oluşturma isteğinin stok ve fiyatı (kart 0388): barkod başına son gönderilen değer (stok-fiyat.ts karşılaştırır).
const olusturmaDegerleriniYaz = async (
  vt: Veritabani,
  parca: readonly { urun: string; birim: string; kalem: TrendyolUrunKalemi }[],
) => {
  for (const { urun, birim, kalem } of parca) {
    const satir = {
      urun_kimligi: urun,
      birim_kimligi: birim,
      miktar: kalem.quantity,
      liste_fiyati: Math.round(kalem.listPrice * 100),
      satis_fiyati: Math.round(kalem.salePrice * 100),
      gonderilme_zamani: sql`now()`,
      toplu_istek: null,
      toplu_istek_zamani: null,
      nedenler: [],
      kontrol_zamani: sql`now()`,
    };
    await vt
      .insert(trendyolStokFiyatlari)
      .values({ barkod: kalem.barcode, ...satir })
      .onConflictDoUpdate({ target: trendyolStokFiyatlari.barkod, set: satir });
  }
};

export const trendyolEsitlemesi = (site: Site) => {
  const ceviri = trendyolCevirisi(site);

  // Durumu yazar; koşul verilirse yalnız koşula uyan satır (aynı anda çalışan iki iş eski sonucu yeninin üstüne
  // yazmasın). Satır değişmediyse kayıt ve bildirim yazılmaz; değiştiyse true döner.
  const durumYaz = async (
    vt: Veritabani | VeritabaniIslemi,
    satir: Pick<UrunSatiri, "urun_kimligi" | "durum" | "durum_zamani">,
    yeni: DurumGuncellemesi,
    kosul?: SQL,
  ): Promise<boolean> =>
    vt.transaction(async (islem) => {
      const yazilan = await islem
        .update(trendyolUrunleri)
        .set({
          ...yeni,
          ...(yeni.nedenler === undefined ? {} : { nedenler: [...new Set(yeni.nedenler)] }),
          ...(yeni.durum === satir.durum ? {} : { durum_zamani: sql`now()` }),
        })
        .where(and(eq(trendyolUrunleri.urun_kimligi, satir.urun_kimligi), kosul))
        .returning({ k: trendyolUrunleri.urun_kimligi });
      if (yazilan.length === 0) return false;
      if (yeni.durum === satir.durum) return true;
      await degisikligiKaydet(islem, {
        kim: sistem,
        islem: "trendyol.urun-durumu-degisti",
        kayit: { tur: "trendyol-urunu", kimlik: satir.urun_kimligi },
        eski: { durum: satir.durum },
        yeni: {
          durum: yeni.durum,
          ...(yeni.nedenler === undefined || yeni.nedenler.length === 0
            ? {}
            : { nedenler: [...new Set(yeni.nedenler)] }),
        },
      });
      if (yeni.durum === "reddedildi") {
        const [urun] = await islem
          .select({ ad: urunler.ad })
          .from(urunler)
          .where(eq(urunler.kimlik, satir.urun_kimligi));
        // Aynı ret bir kez bildirilir: anahtar önceki durumun anıdır.
        await panelBildirimiYaz(islem, {
          bildirim: "trendyol-ret",
          anahtar: `trendyol-ret:${satir.urun_kimligi}:${satir.durum_zamani.toISOString()}`,
          kayit: satir.urun_kimligi,
          ozet: { urun: urun?.ad ?? "" },
        });
      }
      return true;
    });

  // 1. Değişen ürünler. Kancanın izleri ve (tarama) gönderilmiş ürünler ile kendiliğinden gönderilecek yenileri.
  const degisiklikleriIsle = async (vt: Veritabani, { tarama }: { tarama: boolean }) => {
    // İzler zamanıyla (yazı olarak, mikro saniye kaybolmasın) okunur; sonunda yalnız okunan an silinir: okunduktan
    // sonra yenilenen iz (başka an) kalır.
    const izler = (
      await vt.execute<{ urun: string; zaman: string }>(
        sql`select ${trendyolUrunDegisiklikleri.urun_kimligi} as urun, ${trendyolUrunDegisiklikleri.zaman}::text as zaman from ${trendyolUrunDegisiklikleri}`,
      )
    ).rows;
    const adaylar = new Set(izler.map((i) => i.urun));
    const ayarlar = await siteninMagazaAyarlari(vt, site);
    if (tarama) {
      // Kaçan değişiklik: Trendyol'un aldığı, işlemi beklemeyen ürünler, en uzun süredir bakılmayan önce (içerik
      // özeti karşılaştırılır; bir taramada en çok taramaSiniri).
      for (const s of await vt
        .select({ k: trendyolUrunleri.urun_kimligi })
        .from(trendyolUrunleri)
        .where(and(eq(trendyolUrunleri.olusturuldu, true), isNull(trendyolUrunleri.islem)))
        .orderBy(sql`${trendyolUrunleri.son_esitleme_zamani} asc nulls first`)
        .limit(taramaSiniri)) {
        adaylar.add(s.k);
      }
      if (ayarlar.trendyolYeniUrunler) {
        for (const u of await vt
          .select({ k: urunler.kimlik })
          .from(urunler)
          .where(
            and(
              isNull(urunler.silinme_zamani),
              sql`${urunler.kimlik} not in (select ${trendyolUrunleri.urun_kimligi} from ${trendyolUrunleri})`,
            ),
          )
          .orderBy(desc(urunler.guncellenme_zamani))
          .limit(taramaSiniri)) {
          adaylar.add(u.k);
        }
      }
    }
    if (adaylar.size === 0) return;
    const liste = [...adaylar];
    const [satirlar, urunSatirlari, ceviriler] = await Promise.all([
      vt.select().from(trendyolUrunleri).where(inArray(trendyolUrunleri.urun_kimligi, liste)),
      vt
        .select({
          kimlik: urunler.kimlik,
          durum: urunler.durum,
          yayin: urunler.yayin_zamani,
          silindi: sql<boolean>`${urunler.silinme_zamani} is not null`,
        })
        .from(urunler)
        .where(inArray(urunler.kimlik, liste)),
      ceviri.cevir(vt, liste),
    ]);
    const urunBilgisi = new Map(urunSatirlari.map((u) => [u.kimlik, u]));
    const bekleyenIzler = new Set<string>();
    const satirOf = new Map(satirlar.map((s) => [s.urun_kimligi, s]));
    for (const kimlik of liste) {
      const u = urunBilgisi.get(kimlik);
      const s = satirOf.get(kimlik);
      const sayfasiAcik = u !== undefined && sayfasiAcikMi(u);
      const c = ceviriler.get(kimlik);
      if (s === undefined) {
        // Kendiliğinden gönderim: yalnız yayında ve eksiksiz ürün.
        if (
          ayarlar.trendyolYeniUrunler &&
          sayfasiAcik &&
          c !== undefined &&
          c.eksikler.length === 0
        ) {
          await vt.transaction(async (islem) => {
            const eklendi = await islem
              .insert(trendyolUrunleri)
              .values({
                urun_kimligi: kimlik,
                durum: "gonderiliyor",
                islem: "gonder",
                istek_zamani: sql`now()`,
              })
              .onConflictDoNothing()
              .returning({ k: trendyolUrunleri.urun_kimligi });
            if (eklendi.length === 0) return;
            await degisikligiKaydet(islem, {
              kim: sistem,
              islem: "trendyol.urun-gonderimi-istendi",
              kayit: { tur: "trendyol-urunu", kimlik },
              eski: null,
              yeni: { durum: "gonderiliyor" },
            });
          });
        }
        continue;
      }
      // Sonucu beklenen istek varken iz kalır: sonuç gelince bir sonraki eşitleme işler.
      if (s.toplu_istek !== null) {
        bekleyenIzler.add(kimlik);
        continue;
      }
      if (!s.olusturuldu) continue;
      if (!sayfasiAcik) {
        // Satıştan kaldırma bekleyen güncellemenin önüne geçer (silinen, arşive alınan ürün). Onaylanmamış ürün arşive
        // alınamaz: onaylanınca bir sonraki tarama kaldırır.
        if (
          s.durum === "satistan-kaldirildi" ||
          s.islem === "kaldir" ||
          s.icerik_kimligi === null
        ) {
          continue;
        }
        await vt
          .update(trendyolUrunleri)
          .set({ islem: "kaldir", istek_zamani: sql`now()` })
          .where(
            and(eq(trendyolUrunleri.urun_kimligi, kimlik), isNull(trendyolUrunleri.toplu_istek)),
          );
        continue;
      }
      if (s.islem !== null) continue;
      if (s.durum === "satistan-kaldirildi") continue;
      if (c !== undefined && c.eksikler.length === 0 && c.icerikOzeti !== s.icerik_ozeti) {
        await vt
          .update(trendyolUrunleri)
          .set({ islem: "gonder", istek_zamani: sql`now()` })
          .where(and(eq(trendyolUrunleri.urun_kimligi, kimlik), isNull(trendyolUrunleri.islem)));
      } else if (tarama) {
        // Bakıldı: bir sonraki taramada sıranın sonuna.
        await vt
          .update(trendyolUrunleri)
          .set({ son_esitleme_zamani: sql`now()` })
          .where(eq(trendyolUrunleri.urun_kimligi, kimlik));
      }
    }
    for (const iz of izler) {
      if (bekleyenIzler.has(iz.urun)) continue;
      await vt
        .delete(trendyolUrunDegisiklikleri)
        .where(
          and(
            eq(trendyolUrunDegisiklikleri.urun_kimligi, iz.urun),
            sql`${trendyolUrunDegisiklikleri.zaman} = ${iz.zaman}::timestamptz`,
          ),
        );
    }
  };

  // 2. Bekleyen işlemler.
  const bekleyenleriGonder = async (
    vt: Veritabani,
    istemci: TrendyolIstemcisi,
    isKimligi: string,
  ) => {
    const alinan = `alindi:${isKimligi}`;
    // Bu işin daha önce aldığı (yeniden deneme) ve sahipsiz kalanlar da alınır; bir işte en çok alinmaSiniri satır.
    await vt.execute(sql`
      update ${trendyolUrunleri} set toplu_istek = ${alinan}, toplu_istek_zamani = now()
      where ${trendyolUrunleri.urun_kimligi} in (
        select ${trendyolUrunleri.urun_kimligi} from ${trendyolUrunleri}
        where ${trendyolUrunleri.islem} is not null and (
          ${trendyolUrunleri.toplu_istek} is null
          or ${trendyolUrunleri.toplu_istek} = ${alinan}
          or (${trendyolUrunleri.toplu_istek} like 'alindi:%'
            and ${trendyolUrunleri.toplu_istek_zamani} < now() - make_interval(mins => ${alinmaSuresiDakika})))
        order by ${trendyolUrunleri.istek_zamani}
        limit ${alinmaSiniri}
        for update skip locked)`);
    const satirlar = await vt
      .select()
      .from(trendyolUrunleri)
      .where(eq(trendyolUrunleri.toplu_istek, alinan))
      .orderBy(asc(trendyolUrunleri.istek_zamani));
    if (satirlar.length === 0) return;
    const alinanKosulu = eq(trendyolUrunleri.toplu_istek, alinan);
    const birak = (kimlikler: string[], yeni: { islem: null }) =>
      kimlikler.length === 0
        ? Promise.resolve()
        : vt
            .update(trendyolUrunleri)
            .set({ toplu_istek: null, toplu_istek_zamani: null, ...yeni })
            .where(and(inArray(trendyolUrunleri.urun_kimligi, kimlikler), alinanKosulu));
    // Bir parçanın gönderimi: numarası yazılır. Trendyol isteği reddettiyse (400) parçanın ürünleri eşitleme hatasıdır
    // (Trendyol'un iletisiyle), ötekiler sürer; ulaşılamazsa iş hata verir, satırlar bu işte kalır (yeniden deneme).
    const parcayiGonder = async (
      tur: TrendyolTopluIstekTuru,
      urunleri: string[],
      gonder: () => Promise<string>,
    ): Promise<boolean> => {
      try {
        const numara = await gonder();
        await vt
          .update(trendyolUrunleri)
          .set({ toplu_istek: `${tur}:${numara}`, toplu_istek_zamani: sql`now()`, islem: null })
          .where(and(inArray(trendyolUrunleri.urun_kimligi, urunleri), alinanKosulu));
        return true;
      } catch (hata) {
        if (!(hata instanceof TrendyolHatasi) || hata.tur !== "istek") throw hata;
        for (const s of satirlar.filter((x) => urunleri.includes(x.urun_kimligi))) {
          await durumYaz(
            vt,
            s,
            {
              durum: "esitleme-hatasi",
              nedenler: [hata.message],
              islem: null,
              toplu_istek: null,
              toplu_istek_zamani: null,
            },
            alinanKosulu,
          );
        }
        return false;
      }
    };

    // Gönderilecek ama sayfası artık açılmayan (silinen, arşive alınan) ürün: Trendyol'un onayladığıysa satıştan
    // kalkar, onaylanmamışsa (arşive alınamaz) bekleyen işlem bırakılır.
    const kapali = new Set(
      (
        await vt
          .select({
            k: urunler.kimlik,
            durum: urunler.durum,
            yayin: urunler.yayin_zamani,
            silindi: sql<boolean>`${urunler.silinme_zamani} is not null`,
          })
          .from(urunler)
          .where(
            inArray(
              urunler.kimlik,
              satirlar.map((s) => s.urun_kimligi),
            ),
          )
      )
        .filter((u) => !sayfasiAcikMi(u))
        .map((u) => u.k),
    );
    for (const s of satirlar) {
      if (s.islem === "gonder" && s.olusturuldu && kapali.has(s.urun_kimligi)) {
        if (s.durum === "satistan-kaldirildi" || s.icerik_kimligi === null) {
          await birak([s.urun_kimligi], { islem: null });
          s.islem = null;
        } else s.islem = "kaldir";
      }
    }
    // Satıştan kaldırma: Trendyol'un aldığı her barkod arşive.
    const kaldirilacak = satirlar.filter((s) => s.islem === "kaldir");
    const arsivKalemleri = kaldirilacak.flatMap((s) =>
      kalemleriOku(s.kalemler)
        .filter((k) => k.alindi !== false)
        .map((k) => ({ urun: s.urun_kimligi, barcode: k.barkod })),
    );
    await birak(
      kaldirilacak
        .filter((s) => !arsivKalemleri.some((k) => k.urun === s.urun_kimligi))
        .map((s) => s.urun_kimligi),
      { islem: null },
    );
    for (const parca of parcala(arsivKalemleri, trendyolSinirlari.topluKalem)) {
      await parcayiGonder("arsiv", [...new Set(parca.map((k) => k.urun))], () =>
        istemci.arsivDurumu(parca.map(({ barcode }) => ({ barcode, archived: true }))),
      );
    }

    // Gönderim: çeviri; eksiği olan ürün gönderilmez.
    const gonderilecek = satirlar.filter((s) => s.islem === "gonder");
    if (gonderilecek.length === 0) return;
    const ceviriler = await ceviri.cevir(
      vt,
      gonderilecek.map((s) => s.urun_kimligi),
    );
    const olustur: { urun: string; birim: string; kalem: TrendyolUrunKalemi }[] = [];
    const onaysiz: { urun: string; kalem: TrendyolUrunKalemi }[] = [];
    const icerik: { urun: string; icerik: number; kalem: TrendyolUrunKalemi }[] = [];
    const geriAl: { urun: string; barcode: string }[] = [];
    for (const s of gonderilecek) {
      const c = ceviriler.get(s.urun_kimligi);
      if (c === undefined || c.eksikler.length > 0 || c.kalemler.length === 0) {
        // Hiç gönderilmemiş ürün satırını kaybeder (gönderilemez görünür); gönderilmiş olan eşitleme hatasıdır.
        if (!s.olusturuldu) {
          await vt.transaction(async (islem) => {
            const silinen = await islem
              .delete(trendyolUrunleri)
              .where(and(eq(trendyolUrunleri.urun_kimligi, s.urun_kimligi), alinanKosulu))
              .returning({ k: trendyolUrunleri.urun_kimligi });
            if (silinen.length === 0) return;
            await degisikligiKaydet(islem, {
              kim: sistem,
              islem: "trendyol.urun-durumu-degisti",
              kayit: { tur: "trendyol-urunu", kimlik: s.urun_kimligi },
              eski: { durum: s.durum },
              yeni: null,
            });
          });
        } else {
          await durumYaz(
            vt,
            s,
            {
              durum: "esitleme-hatasi",
              nedenler: [],
              islem: null,
              toplu_istek: null,
              toplu_istek_zamani: null,
            },
            alinanKosulu,
          );
        }
        continue;
      }
      if (s.durum === "satistan-kaldirildi") {
        // Önce arşivden çıkar; sonuç gelince içerik yeniden bakılır (sonuclariSor).
        for (const k of kalemleriOku(s.kalemler).filter((x) => x.alindi !== false)) {
          geriAl.push({ urun: s.urun_kimligi, barcode: k.barkod });
        }
        continue;
      }
      const onceki = new Map(kalemleriOku(s.kalemler).map((k) => [k.barkod, k.alindi !== false]));
      // Trendyol'un almadığı barkodlar (hiç gönderilmemiş ürün ya da kısmen oluşturulmuş varyantlı ürün) oluşturulur;
      // aynı ürünün öteki barkodları bir sonraki eşitlemede güncellenir (bir ürün tek toplu istekte bekler).
      const alinmamis = c.kalemler.filter(
        (k) => !s.olusturuldu || onceki.get(k.kalem.barcode) !== true,
      );
      if (
        alinmamis.length === 0 &&
        c.icerikOzeti === s.icerik_ozeti &&
        s.durum !== "reddedildi" &&
        s.durum !== "esitleme-hatasi"
      ) {
        // İçerik aynı: gidecek bir şey yok (fiyat ve stok, stok-fiyat.ts).
        await birak([s.urun_kimligi], { islem: null });
        continue;
      }
      // Kalemler (Trendyol'un aldığı barkodlarla) ve özet gönderimle yazılır.
      await vt
        .update(trendyolUrunleri)
        .set({
          kalemler: JSON.stringify(
            c.kalemler.map((k) => ({
              birim: k.birim,
              barkod: k.kalem.barcode,
              alindi: onceki.get(k.kalem.barcode) === true && s.olusturuldu,
            })),
          ),
          icerik_ozeti: c.icerikOzeti,
        })
        .where(and(eq(trendyolUrunleri.urun_kimligi, s.urun_kimligi), alinanKosulu));
      if (alinmamis.length > 0) {
        for (const { birim, kalem } of alinmamis) {
          olustur.push({ urun: s.urun_kimligi, birim, kalem });
        }
      } else if (s.icerik_kimligi !== null) {
        // Onaylı ürünün içeriği bir kalemdir (birimler ortak).
        icerik.push({
          urun: s.urun_kimligi,
          icerik: s.icerik_kimligi,
          kalem: (c.kalemler[0] as { kalem: TrendyolUrunKalemi }).kalem,
        });
      } else {
        for (const { kalem } of c.kalemler) onaysiz.push({ urun: s.urun_kimligi, kalem });
      }
    }
    // Parçalar ürünü bölmez: bir ürünün kalemleri aynı istekte gider.
    const urunleBol = <T extends { urun: string }>(liste: T[]): T[][] => {
      const sonuc: T[][] = [];
      let parca: T[] = [];
      for (const urun of [...new Set(liste.map((x) => x.urun))]) {
        const kalemleri = liste.filter((x) => x.urun === urun);
        if (parca.length + kalemleri.length > trendyolSinirlari.topluKalem && parca.length > 0) {
          sonuc.push(parca);
          parca = [];
        }
        parca.push(...kalemleri);
      }
      if (parca.length > 0) sonuc.push(parca);
      return sonuc;
    };
    for (const parca of urunleBol(olustur)) {
      const gitti = await parcayiGonder("olustur", [...new Set(parca.map((p) => p.urun))], () =>
        istemci.urunleriOlustur(parca.map((p) => p.kalem)),
      );
      // Oluşturmayla giden stok ve fiyat son gönderilen değerdir (kart 0388): eşitleme aynısını yeniden göndermez.
      if (gitti) await olusturmaDegerleriniYaz(vt, parca);
    }
    for (const parca of urunleBol(onaysiz)) {
      await parcayiGonder("onaysiz", [...new Set(parca.map((p) => p.urun))], () =>
        istemci.onaysizGuncelle(
          parca.map(({ kalem }) => {
            const { quantity: _m, listPrice: _l, salePrice: _s, attributes, ...kalan } = kalem;
            return { ...kalan, attributes: guncellemeOzellikleri(attributes) };
          }),
        ),
      );
    }
    for (const parca of urunleBol(icerik)) {
      await parcayiGonder("icerik", [...new Set(parca.map((p) => p.urun))], () =>
        istemci.icerikGuncelle(
          parca.map((p) => ({
            contentId: p.icerik,
            title: p.kalem.title,
            description: p.kalem.description,
            images: p.kalem.images,
            attributes: guncellemeOzellikleri(p.kalem.attributes),
          })),
        ),
      );
    }
    for (const parca of urunleBol(geriAl)) {
      await parcayiGonder("arsiv", [...new Set(parca.map((p) => p.urun))], () =>
        istemci.arsivDurumu(parca.map((p) => ({ barcode: p.barcode, archived: false }))),
      );
    }
  };

  // 3. Toplu isteklerin sonucu. Her istek kendi başına: birinin sorulamaması ötekileri durdurmaz (Trendyol'a
  // ulaşılamıyorsa iş hata verir). 4 saatte sonuçlanmayan istek eşitleme hatasıdır.
  const sonuclariSor = async (vt: Veritabani, istemci: TrendyolIstemcisi) => {
    const bekleyenler = await vt
      .select()
      .from(trendyolUrunleri)
      .where(
        and(
          isNotNull(trendyolUrunleri.toplu_istek),
          sql`${trendyolUrunleri.toplu_istek} not like 'alindi:%'`,
        ),
      );
    const istekler = new Map<string, UrunSatiri[]>();
    for (const s of bekleyenler) {
      istekler.set(s.toplu_istek as string, [...(istekler.get(s.toplu_istek as string) ?? []), s]);
    }
    for (const [anahtar, satirlar] of istekler) {
      const ayrac = anahtar.indexOf(":");
      const tur = anahtar.slice(0, ayrac) as TrendyolTopluIstekTuru;
      const numara = anahtar.slice(ayrac + 1);
      const ayniIstek = eq(trendyolUrunleri.toplu_istek, anahtar);
      const ortak = {
        toplu_istek: null,
        toplu_istek_zamani: null,
        son_esitleme_zamani: sql`now()`,
      };
      const eskiMi = satirlar.every(
        (s) =>
          s.toplu_istek_zamani !== null &&
          Date.now() - s.toplu_istek_zamani.getTime() > trendyolAyari.topluSonucSaat * 3_600_000,
      );
      const sonuclanmadi = async () => {
        for (const s of satirlar) {
          await durumYaz(vt, s, { durum: "esitleme-hatasi", nedenler: [], ...ortak }, ayniIstek);
        }
      };
      let sonuc: Awaited<ReturnType<TrendyolIstemcisi["topluIstekSonucu"]>>;
      try {
        sonuc = await istemci.topluIstekSonucu(numara);
      } catch (hata) {
        if (!(hata instanceof TrendyolHatasi) || hata.tur !== "istek") throw hata;
        if (eskiMi) await sonuclanmadi();
        continue;
      }
      if (sonuc.status !== "COMPLETED") {
        if (eskiMi) await sonuclanmadi();
        continue;
      }
      // Kalemin ürünü: barkod (içerikte contentId). Barkod başına sonuç: kısmen oluşturulan ürün kalanını bilir.
      const hatalar = new Map<string, string[]>();
      const basariliBarkodlar = new Set<string>();
      const basarili = new Set<string>();
      for (const kalem of sonuc.items) {
        const istek = (kalem.requestItem ?? {}) as { barcode?: unknown; contentId?: unknown };
        const urun = satirlar.find((s) =>
          tur === "icerik"
            ? s.icerik_kimligi === istek.contentId
            : kalemleriOku(s.kalemler).some((k) => k.barkod === istek.barcode),
        );
        if (urun === undefined) continue;
        if (kalem.status === "FAILED") {
          hatalar.set(urun.urun_kimligi, [
            ...(hatalar.get(urun.urun_kimligi) ?? []),
            ...kalem.failureReasons,
          ]);
        } else {
          basarili.add(urun.urun_kimligi);
          if (typeof istek.barcode === "string") basariliBarkodlar.add(istek.barcode);
        }
      }
      for (const s of satirlar) {
        // Oluşturmada Trendyol'un aldığı barkodlar işaretlenir; biri alındıysa ürün oluşturulmuş sayılır.
        const alinan =
          tur === "olustur"
            ? kalemleriOku(s.kalemler).map((k) => ({
                ...k,
                alindi: k.alindi === true || basariliBarkodlar.has(k.barkod),
              }))
            : undefined;
        const olusturmaAlanlari =
          alinan === undefined
            ? {}
            : {
                kalemler: JSON.stringify(alinan),
                olusturuldu: alinan.some((k) => k.alindi),
              };
        const nedenler = hatalar.get(s.urun_kimligi);
        if (nedenler !== undefined) {
          await durumYaz(
            vt,
            s,
            { durum: "esitleme-hatasi", nedenler, ...ortak, ...olusturmaAlanlari },
            ayniIstek,
          );
          continue;
        }
        if (!basarili.has(s.urun_kimligi)) {
          // Sonuçta kalemi olmayan ürün: Trendyol bildirmedi; eşitleme hatası (yeniden gönderilebilir).
          await durumYaz(vt, s, { durum: "esitleme-hatasi", nedenler: [], ...ortak }, ayniIstek);
          continue;
        }
        if (tur === "olustur") {
          await durumYaz(
            vt,
            s,
            { durum: "onay-bekliyor", nedenler: [], ...ortak, ...olusturmaAlanlari },
            ayniIstek,
          );
        } else if (tur === "onaysiz") {
          await durumYaz(vt, s, { durum: "onay-bekliyor", nedenler: [], ...ortak }, ayniIstek);
        } else if (tur === "icerik") {
          await durumYaz(
            vt,
            s,
            {
              durum:
                s.durum === "gonderiliyor" || s.durum === "esitleme-hatasi"
                  ? "satista"
                  : (s.durum as TrendyolUrunDurumu),
              nedenler: [],
              ...ortak,
            },
            ayniIstek,
          );
        } else {
          // Arşiv: kaldırma isteğinde durum değişmemiştir; geri alma onaylı ürünü satışa döndürür (onaylanmamışı onay
          // beklemeye) ve içeriği yeniden bakılır.
          const kaldirildi = s.durum !== "satistan-kaldirildi";
          await durumYaz(
            vt,
            s,
            {
              durum: kaldirildi
                ? "satistan-kaldirildi"
                : s.icerik_kimligi === null
                  ? "onay-bekliyor"
                  : "satista",
              nedenler: [],
              ...ortak,
              ...(kaldirildi ? {} : { islem: "gonder", istek_zamani: sql`now()` }),
            },
            ayniIstek,
          );
        }
      }
    }
  };

  // 4. Onay bekleyenlerin sonucu: en uzun süredir bakılmayan önce, bir eşitlemede en çok onaySiniri ürün; her ürün
  // barkoduyla onaylı listede, yoksa reddedilenlerde aranır (liste taraması büyük mağazada ilerlemiyordu).
  const onaylariSor = async (vt: Veritabani, istemci: TrendyolIstemcisi) => {
    const beklemede = and(
      eq(trendyolUrunleri.durum, "onay-bekliyor"),
      isNull(trendyolUrunleri.toplu_istek),
      isNull(trendyolUrunleri.islem),
    );
    const bekleyenler = await vt
      .select()
      .from(trendyolUrunleri)
      .where(beklemede)
      .orderBy(sql`${trendyolUrunleri.son_esitleme_zamani} asc nulls first`)
      .limit(onaySiniri);
    for (const s of bekleyenler) {
      const barkod = kalemleriOku(s.kalemler).find((k) => k.alindi !== false)?.barkod;
      if (barkod === undefined) continue;
      const onayli = await istemci.onayliUrunler({ sayfa: 0, barkod });
      const icerik = onayli.content.find((c) => c.variants.some((v) => v.barcode === barkod));
      const birim = icerik?.variants.find((v) => v.barcode === barkod);
      if (icerik !== undefined && birim !== undefined) {
        await durumYaz(
          vt,
          s,
          {
            durum: birim.archived === true ? "satistan-kaldirildi" : "satista",
            nedenler: [],
            icerik_kimligi: icerik.contentId,
            adres: birim.productUrl ?? null,
            son_esitleme_zamani: sql`now()`,
          },
          beklemede,
        );
        continue;
      }
      const reddedilen = (
        await istemci.onaysizUrunler({ sayfa: 0, durum: "rejected", barkod })
      ).content.find((u) => u.barcode === barkod);
      if (reddedilen !== undefined) {
        const nedenler = (reddedilen.rejectReasonDetails ?? []).map((d) =>
          [d.rejectReason, d.rejectReasonDetail]
            .filter((x) => x !== null && x !== undefined && x !== "")
            .join(": "),
        );
        await durumYaz(
          vt,
          s,
          { durum: "reddedildi", nedenler, son_esitleme_zamani: sql`now()` },
          beklemede,
        );
        continue;
      }
      // Sonuç yok: sıranın sonuna.
      await vt
        .update(trendyolUrunleri)
        .set({ son_esitleme_zamani: sql`now()` })
        .where(and(eq(trendyolUrunleri.urun_kimligi, s.urun_kimligi), beklemede));
    }
  };

  const esitle = async (
    vt: Veritabani,
    istemci: TrendyolIstemcisi,
    { isKimligi, tarama }: { isKimligi: string; tarama: boolean },
  ) => {
    await degisiklikleriIsle(vt, { tarama });
    await bekleyenleriGonder(vt, istemci, isKimligi);
    await sonuclariSor(vt, istemci);
    await onaylariSor(vt, istemci);
    gunluk.bilgi("trendyol ürünleri eşitlendi", { tarama });
  };

  return { esitle, degisiklikleriIsle, bekleyenleriGonder, sonuclariSor, onaylariSor };
};
