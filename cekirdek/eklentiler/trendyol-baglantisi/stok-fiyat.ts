// Stok ve fiyatın Trendyol'la eşitlenmesi (kart 0388, karar 0233): yalnız arka plan işi (isler.ts) çağırır, Trendyol'a
// istek gönderir. Stok sitede tutulur, Trendyol onun yansımasıdır; yön tektir (siteden Trendyol'a).
//
// - Adaylar: çekirdeğin stok ve fiyat kancalarının izleri (kanca.ts); zamanlı taramada ayrıca Trendyol'un aldığı
//   birimler (en uzun süredir karşılaştırılmayan önce, stokTaramaSiniri kadar) ve indirimi son taramadan beri başlayan
//   ya da biten birimler. Süresi dolan ayırma, ayar değişikliği (fiyat farkı, gizli stok, vergi) ve kaçan değişiklik
//   taramayla bulunur.
// - Değer: iş çalışırken çevirinin kuralıyla okunur (ceviri.ts, stokVeFiyatlar): art arda gelen değişikliklerde son
//   değer kazanır. Aynı anda iki iş çalışmaz (danışma kilidi, ayrı bağlantıda; sipariş ve panel bu kilidi beklemez):
//   sonra okunan değer sonra gönderilir, eski değer yenisinin üstüne yazılmaz.
// - Gönderim: son gönderilenden farklı olan barkodlar (trendyol_stok_fiyatlari), en çok 1000 kalemlik isteklerle.
//   Trendyol aynı isteği 15 dakika içinde tekrar kabul etmez (belge): gövdenin özeti göndermeden önce yazılır. Değer
//   eski değerine döndüğü için gövde 15 dakika içinde gönderilmiş gövdeyle aynıysa stok ve fiyat iki ayrı istekle
//   gider (ikisi de farklı gövdedir); onlar da yakında gittiyse iş o süre sonrasına ertelenir. Trendyol isteği reddederse (400) önce
//   gönderilmiş gövdede bu "tekrar" sayılır ve ertelenir, öteki retler barkodun hatası olarak yazılır; iş hatalı işlere
//   düşmez. Trendyol'a ulaşılamazsa iş hata verir, kuyruk yeniden dener (iz kalır).
// - Sonuç: istek sonradan işlenir; numarasıyla sorulur, kalemin hatası barkoda yazılır (Trendyol'un metniyle). Sonucu
//   topluSonucSaat içinde alınamayan isteğin değeri bilinmez sayılır (satırı silinir, tarama yeniden gönderir).
import { createHash } from "node:crypto";
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { gunluk } from "../../izleme/gunluk.ts";
import { trendyolAyari } from "../../kayitlar/eklentiler.ts";
import { birimFiyatlari } from "../../moduller/fiyat/model.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { trendyolCevirisi } from "./ceviri.ts";
import { stokFiyatEsitlemesiniIste } from "./ilanlar.ts";
import {
  trendyolBaglantiDurumu,
  trendyolStokFiyatDegisiklikleri,
  trendyolStokFiyatlari,
  trendyolStokIstekleri,
  trendyolUrunleri,
} from "./model.ts";
import {
  TrendyolHatasi,
  type TrendyolIstemcisi,
  type TrendyolStokFiyatKalemi,
  trendyolSinirlari,
} from "./trendyol.ts";
import { kalemleriOku } from "./urunler.ts";

// Stok ve fiyatı gönderilen ürünler: Trendyol'un aldığı, satıştan kaldırılmamış ve reddedilmemiş.
const gonderilenDurumlar = ["gonderiliyor", "onay-bekliyor", "satista", "esitleme-hatasi"];
const kurusa = (tl: number): number => Math.round(tl * 100);

type Aday = { barkod: string; birim: string; urun: string };
type SonSatir = typeof trendyolStokFiyatlari.$inferSelect;

const parcala = <T>(liste: readonly T[], boyut: number): T[][] => {
  const sonuc: T[][] = [];
  for (let i = 0; i < liste.length; i += boyut) sonuc.push(liste.slice(i, i + boyut));
  return sonuc;
};

export const trendyolStokFiyatEsitlemesi = (site: Site) => {
  const ceviri = trendyolCevirisi(site);

  // Trendyol'un aldığı barkodlar (birim → barkod), yalnız verilen ürünlerin ya da (urunler yoksa) hepsinin.
  const alinanBarkodlar = async (vt: Veritabani, urunler?: readonly string[]): Promise<Aday[]> => {
    if (urunler !== undefined && urunler.length === 0) return [];
    const satirlar = await vt
      .select({ urun: trendyolUrunleri.urun_kimligi, kalemler: trendyolUrunleri.kalemler })
      .from(trendyolUrunleri)
      .where(
        and(
          eq(trendyolUrunleri.olusturuldu, true),
          inArray(trendyolUrunleri.durum, gonderilenDurumlar),
          urunler === undefined ? undefined : inArray(trendyolUrunleri.urun_kimligi, [...urunler]),
        ),
      );
    return satirlar.flatMap((s) =>
      kalemleriOku(s.kalemler)
        .filter((k) => k.alindi !== false)
        .map((k) => ({ barkod: k.barkod, birim: k.birim, urun: s.urun })),
    );
  };

  // Adaylar: izlerin birimleri; taramada ayrıca en uzun süredir karşılaştırılmayanlar ve indirimi başlayıp bitenler.
  const adaylariBul = async (
    vt: Veritabani,
    izler: readonly { birim: string }[],
    tarama: boolean,
  ): Promise<Aday[]> => {
    const izliBirimler = new Set(izler.map((i) => i.birim));
    const izliUrunler =
      izliBirimler.size === 0
        ? []
        : (
            await vt.execute<{ urun: string }>(sql`
              select distinct urun_kimligi as urun from urun_birimleri
              where kimlik in (${sql.join(
                [...izliBirimler].map((b) => sql`${b}::uuid`),
                sql`, `,
              )})`)
          ).rows.map((r) => r.urun);
    if (!tarama) {
      return (await alinanBarkodlar(vt, izliUrunler)).filter((a) => izliBirimler.has(a.birim));
    }
    const hepsi = await alinanBarkodlar(vt);
    const kontroller = new Map(
      (
        await vt
          .select({
            barkod: trendyolStokFiyatlari.barkod,
            an: trendyolStokFiyatlari.kontrol_zamani,
          })
          .from(trendyolStokFiyatlari)
      ).map((s) => [s.barkod, s.an?.getTime() ?? 0]),
    );
    const [durum] = await vt
      .select({ an: trendyolBaglantiDurumu.son_stok_taramasi_zamani })
      .from(trendyolBaglantiDurumu)
      .where(eq(trendyolBaglantiDurumu.tek, true));
    // İndirimi son taramadan beri (ilk taramada son bir günde) başlayan ya da biten birimler.
    const indirimliler = new Set(
      (
        await vt
          .select({ birim: birimFiyatlari.birim_kimligi })
          .from(birimFiyatlari)
          .where(
            sql`(${birimFiyatlari.indirim_baslangici} between ${durum?.an ?? sql`now() - interval '1 day'`} and now())
              or (${birimFiyatlari.indirim_bitisi} between ${durum?.an ?? sql`now() - interval '1 day'`} and now())`,
          )
      ).map((s) => s.birim),
    );
    const sirali = [...hepsi].sort(
      (x, y) => (kontroller.get(x.barkod) ?? 0) - (kontroller.get(y.barkod) ?? 0),
    );
    const secilen = new Set(sirali.slice(0, trendyolAyari.stokTaramaSiniri).map((a) => a.barkod));
    return hepsi.filter(
      (a) => secilen.has(a.barkod) || izliBirimler.has(a.birim) || indirimliler.has(a.birim),
    );
  };

  // Gönderilmiş isteklerin sonucu: kalemin hatası barkoda yazılır, başarı hatayı siler. Yeni bir istek gönderilmiş
  // barkod eski isteğin sonucunu almaz (toplu_istek koşulu).
  const sonuclariSor = async (vt: Veritabani, istemci: TrendyolIstemcisi) => {
    const bekleyenler = await vt
      .select({
        barkod: trendyolStokFiyatlari.barkod,
        istek: trendyolStokFiyatlari.toplu_istek,
        an: trendyolStokFiyatlari.toplu_istek_zamani,
      })
      .from(trendyolStokFiyatlari)
      .where(isNotNull(trendyolStokFiyatlari.toplu_istek));
    const istekler = new Map<string, { barkodlar: string[]; an: Date | null }>();
    for (const b of bekleyenler) {
      const kayit = istekler.get(b.istek as string) ?? { barkodlar: [], an: b.an };
      kayit.barkodlar.push(b.barkod);
      istekler.set(b.istek as string, kayit);
    }
    for (const [numara, { barkodlar, an }] of istekler) {
      const ayniIstek = eq(trendyolStokFiyatlari.toplu_istek, numara);
      const eski =
        an !== null && Date.now() - an.getTime() > trendyolAyari.topluSonucSaat * 3_600_000;
      // Stok ve fiyat ayrı gittiyse iki numara (virgülle); ikisi de sonuçlanınca yazılır.
      const sonuclar: Awaited<ReturnType<TrendyolIstemcisi["topluIstekSonucu"]>>[] = [];
      for (const tek of numara.split(",")) {
        try {
          sonuclar.push(await istemci.topluIstekSonucu(tek));
        } catch (hata) {
          if (!(hata instanceof TrendyolHatasi) || hata.tur !== "istek") throw hata;
        }
      }
      if (
        sonuclar.length < numara.split(",").length ||
        sonuclar.some((x) => x.status !== "COMPLETED")
      ) {
        // Sonuçlanmayan istek: değeri bilinmez, satır silinir (tarama yeniden gönderir).
        if (eski) await vt.delete(trendyolStokFiyatlari).where(ayniIstek);
        continue;
      }
      const hatalar = new Map<string, string[]>();
      for (const kalem of sonuclar.flatMap((x) => x.items)) {
        const barkod = (kalem.requestItem as { barcode?: unknown } | null | undefined)?.barcode;
        if (typeof barkod !== "string" || kalem.status !== "FAILED") continue;
        hatalar.set(barkod, [...(hatalar.get(barkod) ?? []), ...kalem.failureReasons]);
      }
      for (const barkod of barkodlar) {
        await vt
          .update(trendyolStokFiyatlari)
          .set({
            toplu_istek: null,
            toplu_istek_zamani: null,
            nedenler: [...new Set(hatalar.get(barkod) ?? [])],
          })
          .where(and(eq(trendyolStokFiyatlari.barkod, barkod), ayniIstek));
      }
    }
  };

  const isle = async (
    vt: Veritabani,
    istemci: TrendyolIstemcisi,
    { tarama, isKimligi }: { tarama: boolean; isKimligi: string },
  ): Promise<void> => {
    // Taramanın anı başta alınır: indirim penceresi bir sonraki taramada buradan başlar (okuma ile yazma arasında
    // başlayan indirim kaçmasın).
    const [baslangic] = (await vt.execute<{ an: string }>(sql`select now()::text as an`)).rows;
    await sonuclariSor(vt, istemci);
    // İzler kimliğiyle okunur; sonunda yalnız okunan satırlar silinir (okunduktan sonra yazılan iz kalır).
    const izler = await vt
      .select({
        kimlik: trendyolStokFiyatDegisiklikleri.kimlik,
        birim: trendyolStokFiyatDegisiklikleri.birim_kimligi,
      })
      .from(trendyolStokFiyatDegisiklikleri);
    const adaylar = await adaylariBul(vt, izler, tarama);
    const izliBirimler = new Set(izler.map((i) => i.birim));
    const [degerler, sonlar] = await Promise.all([
      ceviri.stokVeFiyatlar(
        vt,
        adaylar.map((a) => a.birim),
      ),
      adaylar.length === 0
        ? Promise.resolve([] as SonSatir[])
        : vt
            .select()
            .from(trendyolStokFiyatlari)
            .where(
              inArray(
                trendyolStokFiyatlari.barkod,
                adaylar.map((a) => a.barkod),
              ),
            ),
    ]);
    const sonOf = new Map(sonlar.map((s) => [s.barkod, s]));
    let uyusmazlik = 0;
    const gidecek: { aday: Aday; kalem: TrendyolStokFiyatKalemi; stok: boolean; fiyat: boolean }[] =
      [];
    for (const aday of adaylar) {
      const d = degerler.get(aday.birim);
      // Olmayan (silinmiş satırı da gitmiş) birim satılamaz.
      const miktar = d?.miktar ?? 0;
      const fiyat = d?.fiyat ?? undefined;
      const son = sonOf.get(aday.barkod);
      const stokFarkli = son === undefined || son.miktar !== miktar;
      const fiyatFarkli =
        fiyat !== undefined &&
        (son === undefined ||
          son.liste_fiyati !== kurusa(fiyat.listPrice) ||
          son.satis_fiyati !== kurusa(fiyat.salePrice));
      if (!stokFarkli && !fiyatFarkli) continue;
      // Uyuşmazlık: izi olmayan ama sitedeki değeri son gönderilenden farklı birim (kancanın kaçırdığı, süresi dolan
      // ayırma, zamanlı indirim, ayar değişikliği). Hiç gönderilmemiş barkod sayılmaz.
      if (son !== undefined && !izliBirimler.has(aday.birim)) uyusmazlik += 1;
      gidecek.push({
        aday,
        kalem: {
          barcode: aday.barkod,
          quantity: miktar,
          ...(fiyat === undefined
            ? {}
            : { listPrice: fiyat.listPrice, salePrice: fiyat.salePrice }),
        },
        stok: stokFarkli,
        fiyat: fiyatFarkli,
      });
    }

    // Gönderim: barkod sırasıyla parçalar (gövde her seferinde aynı sırada kurulur).
    gidecek.sort((x, y) => (x.kalem.barcode < y.kalem.barcode ? -1 : 1));
    const ertelenenBirimler = new Set<string>();
    let stokGitti = false;
    let gidenSayisi = 0;
    let fiyatGitti = false;
    const tekrarSuresi = trendyolAyari.stokTekrarDakika * 60_000;
    const govdeOzeti = (kalemler: readonly TrendyolStokFiyatKalemi[]) =>
      createHash("sha256")
        .update(JSON.stringify({ items: kalemler }))
        .digest("hex");
    const oncekiAn = async (ozet: string) =>
      (
        await vt
          .select({
            zaman: trendyolStokIstekleri.zaman,
            is: trendyolStokIstekleri.is_kimligi,
            kabul: trendyolStokIstekleri.kabul,
          })
          .from(trendyolStokIstekleri)
          .where(eq(trendyolStokIstekleri.ozet, ozet))
      )[0];
    // Gövde 15 dakika içinde gönderildi mi. Bu işin önceki denemesi gönderdiyse (Trendyol'a ulaşılamadı, ulaşmış
    // olabilir) iş ertelenmez, hata verir: kuyruk yeniden dener ve deneme hakkı sayılır (kesinti hatalı işlere düşer).
    const yakindaGitti = (k: { zaman: Date; is: string | null } | undefined): boolean => {
      if (k === undefined || Date.now() - k.zaman.getTime() >= tekrarSuresi) return false;
      if (k.is === isKimligi) {
        throw new Error(
          "Stok isteği önceki denemede gönderildi; Trendyol'un tekrar süresi bekleniyor.",
        );
      }
      return true;
    };
    for (const parca of parcala(gidecek, trendyolSinirlari.topluKalem)) {
      const tam = parca.map((p) => p.kalem);
      // Gövde 15 dakika içinde gönderilmişse (değer eski değerine döndü) stok ve fiyat iki ayrı istekle gider: ikisi
      // de o gövdeden farklıdır. Onlar da yakında gittiyse iş ertelenir.
      let govdeler: TrendyolStokFiyatKalemi[][] = [tam];
      if (yakindaGitti(await oncekiAn(govdeOzeti(tam)))) {
        // Yalnız değişen parça gider: değişmeyen fiyat ayrı istekte yeniden gönderilmez.
        const stokla = parca
          .filter((p) => p.stok)
          .map(({ kalem: k }) => ({ barcode: k.barcode, quantity: k.quantity }));
        const fiyatla = parca
          .filter((p) => p.fiyat && p.kalem.listPrice !== undefined)
          .map(({ kalem: k }) => ({
            barcode: k.barcode,
            listPrice: k.listPrice,
            salePrice: k.salePrice,
          }));
        govdeler = [stokla, fiyatla].filter((g) => g.length > 0);
        let engelli = false;
        for (const g of govdeler) engelli ||= yakindaGitti(await oncekiAn(govdeOzeti(g)));
        if (engelli) {
          for (const p of parca) ertelenenBirimler.add(p.aday.birim);
          continue;
        }
      }
      const numaralar: string[] = [];
      let nedenler: string[] = [];
      let tekrar = false;
      for (const govde of govdeler) {
        const ozet = govdeOzeti(govde);
        const onceki = await oncekiAn(ozet);
        // Göndermeden önce yazılır: zaman aşımına uğrayıp Trendyol'a ulaşmış istek de sayılsın.
        await vt
          .insert(trendyolStokIstekleri)
          .values({ ozet, is_kimligi: isKimligi })
          .onConflictDoUpdate({
            target: trendyolStokIstekleri.ozet,
            set: { zaman: sql`now()`, is_kimligi: isKimligi, kabul: false },
          });
        try {
          numaralar.push(await istemci.stokVeFiyat(govde));
          await vt
            .update(trendyolStokIstekleri)
            .set({ kabul: true })
            .where(eq(trendyolStokIstekleri.ozet, ozet));
        } catch (hata) {
          if (!(hata instanceof TrendyolHatasi)) throw hata;
          if (hata.gonderilmedi) {
            // İstek ağa hiç çıkmadı (az önce ulaşılamadı): kayıt önceki hâline döner, değer ertelenmesin.
            if (onceki === undefined) {
              await vt.delete(trendyolStokIstekleri).where(eq(trendyolStokIstekleri.ozet, ozet));
            } else {
              await vt
                .update(trendyolStokIstekleri)
                .set({ zaman: onceki.zaman, is_kimligi: onceki.is, kabul: onceki.kabul })
                .where(eq(trendyolStokIstekleri.ozet, ozet));
            }
          }
          if (hata.tur !== "istek") throw hata;
          // Trendyol'un aldığı gövdenin yakında (iki tekrar süresi içinde) gelen reddi: tekrar kuralı (saatler farklı
          // olabilir); ertelenir. Öteki ret barkodun hatasıdır: kalıcı ret sonsuza ertelenmez (bağımsız kontrolün bulgusu).
          if (onceki?.kabul === true && Date.now() - onceki.zaman.getTime() < 2 * tekrarSuresi) {
            tekrar = true;
          } else nedenler = [...nedenler, hata.message];
        }
      }
      if (tekrar) {
        for (const p of parca) ertelenenBirimler.add(p.aday.birim);
        continue;
      }
      const numara = numaralar.length === 0 ? undefined : numaralar.join(",");
      for (const p of parca) {
        const satir = {
          urun_kimligi: p.aday.urun,
          birim_kimligi: p.aday.birim,
          miktar: p.kalem.quantity as number,
          ...(p.kalem.listPrice === undefined
            ? {}
            : {
                liste_fiyati: kurusa(p.kalem.listPrice),
                satis_fiyati: kurusa(p.kalem.salePrice as number),
              }),
          gonderilme_zamani: sql`now()`,
          toplu_istek: numara ?? null,
          toplu_istek_zamani: numara === undefined ? null : sql`now()`,
          nedenler,
          kontrol_zamani: sql`now()`,
        };
        await vt
          .insert(trendyolStokFiyatlari)
          .values({ barkod: p.kalem.barcode, ...satir })
          .onConflictDoUpdate({ target: trendyolStokFiyatlari.barkod, set: satir });
      }
      if (numara !== undefined) {
        gidenSayisi += parca.length;
        stokGitti ||= parca.some((p) => p.stok);
        fiyatGitti ||= parca.some((p) => p.fiyat);
      }
    }

    // Karşılaştırılan ama gidecek bir şeyi olmayan barkodlar: taramada sıranın sonuna.
    const gidenler = new Set(gidecek.map((g) => g.kalem.barcode));
    const bakilanlar = adaylar.map((a) => a.barkod).filter((b) => !gidenler.has(b));
    for (const parca of parcala(bakilanlar, trendyolSinirlari.topluKalem)) {
      await vt
        .update(trendyolStokFiyatlari)
        .set({ kontrol_zamani: sql`now()` })
        .where(inArray(trendyolStokFiyatlari.barkod, parca));
    }
    // Okunan izler silinir; ertelenen birimlerinki kalır.
    const silinecek = izler.filter((i) => !ertelenenBirimler.has(i.birim)).map((i) => i.kimlik);
    for (const parca of parcala(silinecek, trendyolSinirlari.topluKalem)) {
      await vt
        .delete(trendyolStokFiyatDegisiklikleri)
        .where(inArray(trendyolStokFiyatDegisiklikleri.kimlik, parca));
    }
    if (ertelenenBirimler.size > 0) {
      await stokFiyatEsitlemesiniIste(vt, {
        gecikmeSaniye: trendyolAyari.stokTekrarDakika * 60 + 5,
        kosulsuz: true,
      });
    }
    // Okunduktan sonra yazılan (ertelenmemiş) iz kaldıysa yeni iş: o işlem bekleyen bir iş görüp kendininkini koymamış
    // olabilir (bağımsız kontrolün bulgusu).
    const [kalan] = await vt
      .select({ birim: trendyolStokFiyatDegisiklikleri.birim_kimligi })
      .from(trendyolStokFiyatDegisiklikleri)
      .where(
        ertelenenBirimler.size === 0
          ? undefined
          : sql`${trendyolStokFiyatDegisiklikleri.birim_kimligi} not in (${sql.join(
              [...ertelenenBirimler].map((b) => sql`${b}::uuid`),
              sql`, `,
            )})`,
      )
      .limit(1);
    if (kalan !== undefined) await stokFiyatEsitlemesiniIste(vt);
    const durumAlanlari = {
      ...(stokGitti ? { son_stok_zamani: sql`now()` } : {}),
      ...(fiyatGitti ? { son_fiyat_zamani: sql`now()` } : {}),
      ...(tarama
        ? {
            son_stok_taramasi_zamani: sql`${baslangic?.an}::timestamptz`,
            son_stok_taramasi_uyusmazlik: uyusmazlik,
          }
        : {}),
    };
    if (Object.keys(durumAlanlari).length > 0) {
      await vt
        .insert(trendyolBaglantiDurumu)
        .values({ tek: true, ...durumAlanlari })
        .onConflictDoUpdate({ target: trendyolBaglantiDurumu.tek, set: durumAlanlari });
    }
    if (tarama) {
      await vt
        .delete(trendyolStokIstekleri)
        .where(sql`${trendyolStokIstekleri.zaman} < now() - interval '1 day'`);
    }
    gunluk.bilgi("trendyol stok ve fiyat eşitlendi", {
      tarama,
      giden: gidenSayisi,
      ertelenen: ertelenenBirimler.size,
      uyusmazlik,
    });
  };

  // Aynı anda tek eşitleme: kilit ayrı bir bağlantıdaki işlemde tutulur, iş öteki bağlantılarla yazar (Trendyol'u
  // beklerken hiçbir satır kilitli kalmaz: sipariş ve panel beklemez).
  const esitle = (
    vt: Veritabani,
    istemci: TrendyolIstemcisi,
    secenekler: { tarama: boolean; isKimligi: string },
  ): Promise<void> =>
    vt.transaction(async (kilit) => {
      await kilit.execute(sql`select pg_advisory_xact_lock(hashtext('trendyol_stok_fiyat'))`);
      await isle(vt, istemci, secenekler);
    });

  return { esitle, sonuclariSor };
};
