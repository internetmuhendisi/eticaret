// Demo içe aktarma (kart 0347, karar 0204, teknik kararlar karar 0208 ve planlar/demo-ice-aktarma.md). Mağaza sahibi bir
// demo paketinin düzenini ve menülerini, isterse örnek verisini (katalog, sayfalar, blog, kuponlar) ve önerilen temasını
// kendi mağazasına alır. İş arka planda, tek veritabanı işleminde yapılır: ya hepsi yazılır ya hiçbiri.
//
// - Aktarılan kayıt örnek işaretini taşır (ice_aktarma_kimligi, model.ts); işlemin başında `set local` ile yazılır,
//   kurulum yazıcıları değişmeden işaretli yazar. Yönetici kaydı değiştirince işaret kalkar.
// - Mağazada aynı adlı kategori (üst düzey), marka, etiket ya da özellik varsa demo ona bağlanır (kullanıcı kararı).
// - Başka bir demoya geçişte ve geri dönüşte yalnız dokunulmamış örnekler kaldırılır (ornekleriKaldir).
// - Geri dönüş içe aktarmanın düzenden önceki hâlini ve (değiştirdiyse) temasını getirir (kullanıcı kararı).
// - Kilit sırası (karar 0208): demo, tema, düzen, menü, katalog, kategori, marka, etiket, özellik, ürün, içerik, kupon,
//   vergi. Yazıcıların kendi kilit alması aynı işlemde yeniden girişlidir.
import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, notExists, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { demoKlasoru, demoTaniminiOku, type Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { demoIceAktarmaDurumlari, demoIceAktarmaYazari } from "../../kayitlar/demo.ts";
import { adAnahtariSql } from "../../metinler/ad-anahtari.ts";
import { metinOkuyucu } from "../../metinler/metin.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import {
  type BolumKutuphanesi,
  baslangicBaglariniCoz,
  baslangictanDuzen,
  duzenBaglariniCevir,
  duzenBaslangicBaglari,
  duzenSorunlari,
} from "../../vitrin/bolum-kutuphanesi/duzen.ts";
import { bolumKutuphanesi } from "../../vitrin/bolum-kutuphanesi/kutuphane.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { dosyaKlasoru } from "../dosya/servis.ts";
import { duzenKilidiAl, duzenServisi } from "../duzen/servis.ts";
import { etiketler, urunEtiketleri } from "../etiket/model.ts";
import { etiketServisi } from "../etiket/servis.ts";
import { favoriler } from "../favori/model.ts";
import { bosAdresAdiBul } from "../gorunurluk/adres-adi-kullanimi.ts";
import { blogYaz } from "../icerik/baslangic.ts";
import { blogGorselAdlari } from "../icerik/baslangic-semasi.ts";
import { blogKategorileri, blogYazilari, sabitSayfalar } from "../icerik/model.ts";
import { sabitSayfaServisi } from "../icerik/sayfa.ts";
import { sayfalariYaz } from "../icerik/sayfa-kurulumu.ts";
import { icerikKilidiAl, icerikServisi } from "../icerik/servis.ts";
import { kuponBaslangicKilidiAl, kuponlariYaz } from "../kampanya/baslangic.ts";
import { kuponlar } from "../kampanya/model.ts";
import { kuponServisi } from "../kampanya/servis.ts";
import { kategoriler, urunKategorileri } from "../kategori/model.ts";
import { kategoriKilidiAl, kategoriSil } from "../kategori/servis.ts";
import { magazaninAdi } from "../magaza-ayarlari/servis.ts";
import { markalar, urunMarkalari } from "../marka/model.ts";
import { markaServisi } from "../marka/servis.ts";
import { menuleriYaz } from "../menu/baslangic.ts";
import { menuler } from "../menu/model.ts";
import { menuKilidiAl, menuSil } from "../menu/servis.ts";
import { ozellikler, ozellikSecenekleri, urunOzellikDegerleri } from "../ozellik/model.ts";
import { ozellikServisi } from "../ozellik/servis.ts";
import { siparisKalemleri } from "../siparis/model.ts";
import { temaKilidiAl, temaServisi } from "../tema/servis.ts";
import { baslangicGorselleriyle, katalogKilidiAl, katalogYaz } from "../urun/baslangic.ts";
import { katalogGorselAdlari } from "../urun/baslangic-semasi.ts";
import type { GrupTablosu } from "../urun/grup.ts";
import { urunKilidiAl } from "../urun/kilit.ts";
import { urunler } from "../urun/model.ts";
import { siteninUrunServisi } from "../urun/servis.ts";
import { vergiKilidiAl } from "../vergi/servis.ts";
import { yorumlar } from "../yorum/model.ts";
import { demoIceAktarmalari, iceAktarmaAyari } from "./model.ts";
import { type DemoPaketi, demoKodlari, demoPaketiniOku } from "./paket.ts";

const durum = Object.fromEntries(demoIceAktarmaDurumlari.map((d) => [d, d])) as {
  [D in (typeof demoIceAktarmaDurumlari)[number]]: D;
};

// Satışa açılış ayarı Açılış bölümünde gelir (karar 0204): o zamana kadar hiçbir mağaza satışta sayılmaz. Satıştaki
// mağazaya örnek veri yazılmaz.
export const magazaSatistaMi = async (_vt: Veritabani | VeritabaniIslemi): Promise<boolean> =>
  false;

type Yonetici = { tur: "yonetici"; kimlik: string };

export type DemoIstegi = { demo: string; ornekVeri: boolean; temaDegissin: boolean };

const demoKilidiAl = (islem: VeritabaniIslemi) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext('demo-ice-aktarma'))`);

// Kilit sırası (dosyanın başındaki not). Demo kilidi ilk alınır: aynı anda tek içe aktarma ya da geri dönüş.
const butunKilitleriAl = async (islem: VeritabaniIslemi) => {
  await demoKilidiAl(islem);
  await temaKilidiAl(islem);
  await duzenKilidiAl(islem);
  await menuKilidiAl(islem);
  await katalogKilidiAl(islem);
  await kategoriKilidiAl(islem);
  await markaServisi.kilidiAl(islem);
  await etiketServisi.kilidiAl(islem);
  await ozellikServisi.kilidiAl(islem);
  await urunKilidiAl(islem);
  await icerikKilidiAl(islem);
  await kuponBaslangicKilidiAl(islem);
  await vergiKilidiAl(islem);
};

// Aynı ada bağlanan kayıtlar (kullanıcı kararı, karar 0208): anahtar paketteki adres adı (özellikte ad).
const eslesenleriBul = async (islem: VeritabaniIslemi, paket: DemoPaketi) => {
  const kategori = new Map<string, string>();
  for (const k of paket.katalog.kategoriler) {
    const [satir] = await islem
      .select({ kimlik: kategoriler.kimlik })
      .from(kategoriler)
      .where(
        and(
          isNull(kategoriler.ust_kimligi),
          isNull(kategoriler.silinme_zamani),
          eq(adAnahtariSql(kategoriler.ad), adAnahtariSql(k.ad)),
        ),
      );
    if (satir !== undefined) kategori.set(k.adresAdi, satir.kimlik);
  }
  const grup = async (tablo: GrupTablosu, liste: readonly { ad: string; adresAdi: string }[]) => {
    const sonuc = new Map<string, string>();
    for (const g of liste) {
      const [satir] = await islem
        .select({ kimlik: tablo.kimlik })
        .from(tablo)
        .where(and(isNull(tablo.silinme_zamani), eq(adAnahtariSql(tablo.ad), adAnahtariSql(g.ad))));
      if (satir !== undefined) sonuc.set(g.adresAdi, satir.kimlik);
    }
    return sonuc;
  };
  const ozellik = new Map<string, { kimlik: string; secenekler: Map<string, string> }>();
  for (const o of paket.katalog.ozellikler) {
    const [satir] = await islem
      .select({ kimlik: ozellikler.kimlik, tur: ozellikler.tur })
      .from(ozellikler)
      .where(
        and(
          isNull(ozellikler.silinme_zamani),
          eq(adAnahtariSql(ozellikler.ad), adAnahtariSql(o.ad)),
        ),
      );
    // Türü farklı ya da demonun bir seçeneği mağazanınkinde yoksa eşleşmez: demonunki sayılı adla gelir.
    if (satir === undefined || satir.tur !== o.tur) continue;
    const secenekler = new Map<string, string>();
    for (const secenek of o.secenekler ?? []) {
      const [bulunan] = await islem
        .select({ kimlik: ozellikSecenekleri.kimlik })
        .from(ozellikSecenekleri)
        .where(
          and(
            eq(ozellikSecenekleri.ozellik_kimligi, satir.kimlik),
            isNull(ozellikSecenekleri.silinme_zamani),
            eq(adAnahtariSql(ozellikSecenekleri.ad), adAnahtariSql(secenek)),
          ),
        );
      if (bulunan === undefined) break;
      secenekler.set(secenek, bulunan.kimlik);
    }
    if (secenekler.size !== (o.secenekler ?? []).length) continue;
    ozellik.set(o.ad, { kimlik: satir.kimlik, secenekler });
  }
  // Blog kategorisinin adı da mağazada tekildir: aynı adlıya bağlanır (kimliği ve düzen için adres adı).
  const blogKategorisi = new Map<string, { kimlik: string; adresAdi: string }>();
  for (const k of paket.blog.kategoriler) {
    const [satir] = await islem
      .select({ kimlik: blogKategorileri.kimlik, adresAdi: blogKategorileri.adres_adi })
      .from(blogKategorileri)
      .where(
        and(
          isNull(blogKategorileri.silinme_zamani),
          eq(adAnahtariSql(blogKategorileri.ad), adAnahtariSql(k.ad)),
        ),
      );
    if (satir !== undefined) blogKategorisi.set(k.adresAdi, satir);
  }
  return {
    kategori,
    blogKategorisi,
    marka: await grup(markalar, paket.katalog.markalar),
    etiket: await grup(etiketler, paket.katalog.etiketler),
    ozellik,
  };
};

// Mağazada kullanılan koda denk gelen menü kodu, kupon kodu, blog kategorisinin adres adı ve özellik adı sayı alır.
const bosDegerBul = async (
  temel: string,
  ek: (sayi: number) => string,
  kullanildiMi: (aday: string) => Promise<boolean>,
): Promise<string> => {
  for (let sayi = 1; ; sayi += 1) {
    const aday = sayi === 1 ? temel : ek(sayi);
    if (!(await kullanildiMi(aday))) return aday;
  }
};

// Bir içe aktarmanın dokunulmamış örneklerini kaldırır (geçiş ve geri dönüş). Dokunulmamış: işareti duruyor. Ürün
// ayrıca sipariş, yorum ve favori almamış; kategori, marka, etiket, özellik ve blog kategorisine mağazanın (işaretsiz
// ya da başka içe aktarmanın) kaydı bağlı değil; kupon hiç kullanılmamış olmalı. Kaldırma servislerin silme yoludur.
const ornekleriKaldir = async (
  islem: VeritabaniIslemi,
  site: Site,
  kim: DegisikligiYapan,
  iceAktarma: string,
): Promise<Record<string, number>> => {
  const sayilar: Record<string, number> = {};
  const say = (tur: string, adet: number) => {
    if (adet > 0) sayilar[tur] = (sayilar[tur] ?? 0) + adet;
  };
  const bu = (sutun: AnyPgColumn) => eq(sutun, iceAktarma);
  const urunServisi = siteninUrunServisi(site);
  const urunSatirlari = await islem
    .select({ kimlik: urunler.kimlik })
    .from(urunler)
    .where(
      and(
        bu(urunler.ice_aktarma_kimligi),
        isNull(urunler.silinme_zamani),
        notExists(
          islem
            .select({ k: siparisKalemleri.urun_kimligi })
            .from(siparisKalemleri)
            .where(eq(siparisKalemleri.urun_kimligi, urunler.kimlik)),
        ),
        notExists(
          islem
            .select({ k: yorumlar.urun_kimligi })
            .from(yorumlar)
            .where(eq(yorumlar.urun_kimligi, urunler.kimlik)),
        ),
        notExists(
          islem
            .select({ k: favoriler.urun_kimligi })
            .from(favoriler)
            .where(eq(favoriler.urun_kimligi, urunler.kimlik)),
        ),
      ),
    );
  for (const { kimlik } of urunSatirlari) await urunServisi.urunSil(islem, kim, kimlik);
  say("urun", urunSatirlari.length);

  const kupon = kuponServisi(site);
  const kuponSatirlari = await islem
    .select({ kimlik: kuponlar.kimlik })
    .from(kuponlar)
    .where(and(bu(kuponlar.ice_aktarma_kimligi), isNull(kuponlar.silinme_zamani)));
  // Kullanılmış kupon kalır (sil false döner).
  for (const { kimlik } of kuponSatirlari) if (await kupon.sil(islem, kim, kimlik)) say("kupon", 1);

  // Kalan ürün: silinmemiş. Bu içe aktarmanın dokunulmamış ürünleri yukarıda silindi; kalanlar mağazanın ürünü, başka
  // içe aktarmanınki ya da sipariş, yorum veya favori aldığı için kalan örnektir. Ona bağlı grup da kalır.
  const kalanUrun = (urunSutunu: AnyPgColumn) =>
    islem
      .select({ k: urunler.kimlik })
      .from(urunler)
      .where(and(eq(urunler.kimlik, urunSutunu), isNull(urunler.silinme_zamani)));

  const kategoriSatirlari = await islem
    .select({ kimlik: kategoriler.kimlik })
    .from(kategoriler)
    .where(
      and(
        bu(kategoriler.ice_aktarma_kimligi),
        isNull(kategoriler.silinme_zamani),
        notExists(
          islem
            .select({ k: urunKategorileri.urun_kimligi })
            .from(urunKategorileri)
            .where(
              and(
                eq(urunKategorileri.kategori_kimligi, kategoriler.kimlik),
                sql`exists (${kalanUrun(urunKategorileri.urun_kimligi)})`,
              ),
            ),
        ),
        // Altında başka bir kategori (mağaza sahibinin açtığı ya da başka içe aktarmanınki) varsa kategori kalır.
        sql`not exists (select 1 from kategoriler alt where alt.ust_kimligi = ${kategoriler.kimlik}
          and alt.silinme_zamani is null
          and (alt.ice_aktarma_kimligi is null or alt.ice_aktarma_kimligi <> ${iceAktarma}))`,
      ),
    );
  for (const { kimlik } of kategoriSatirlari) await kategoriSil(islem, kim, kimlik);
  say("kategori", kategoriSatirlari.length);

  for (const [tablo, baglanti, servis] of [
    [markalar, urunMarkalari, markaServisi],
    [etiketler, urunEtiketleri, etiketServisi],
  ] as const) {
    const satirlar = await islem
      .select({ kimlik: tablo.kimlik })
      .from(tablo)
      .where(
        and(
          bu(tablo.ice_aktarma_kimligi),
          isNull(tablo.silinme_zamani),
          notExists(
            islem
              .select({ k: baglanti.urun_kimligi })
              .from(baglanti)
              .where(
                and(
                  eq(baglanti.grup_kimligi, tablo.kimlik),
                  sql`exists (${kalanUrun(baglanti.urun_kimligi)})`,
                ),
              ),
          ),
        ),
      );
    for (const { kimlik } of satirlar) await servis.sil(islem, kim, kimlik);
    say(tablo === markalar ? "marka" : "etiket", satirlar.length);
  }

  const ozellikSatirlari = await islem
    .select({ kimlik: ozellikler.kimlik })
    .from(ozellikler)
    .where(
      and(
        bu(ozellikler.ice_aktarma_kimligi),
        isNull(ozellikler.silinme_zamani),
        notExists(
          islem
            .select({ k: urunOzellikDegerleri.urun_kimligi })
            .from(urunOzellikDegerleri)
            .where(
              and(
                eq(urunOzellikDegerleri.ozellik_kimligi, ozellikler.kimlik),
                sql`exists (${kalanUrun(urunOzellikDegerleri.urun_kimligi)})`,
              ),
            ),
        ),
      ),
    );
  for (const { kimlik } of ozellikSatirlari) await ozellikServisi.sil(islem, kim, kimlik);
  say("ozellik", ozellikSatirlari.length);

  const icerik = icerikServisi(() => site.ayarlar.saatDilimi);
  const yaziSatirlari = await islem
    .select({ kimlik: blogYazilari.kimlik })
    .from(blogYazilari)
    .where(and(bu(blogYazilari.ice_aktarma_kimligi), isNull(blogYazilari.silinme_zamani)));
  for (const { kimlik } of yaziSatirlari) await icerik.yaziSil(islem, kim, kimlik);
  say("blogYazisi", yaziSatirlari.length);
  const blogKategoriSatirlari = await islem
    .select({ kimlik: blogKategorileri.kimlik })
    .from(blogKategorileri)
    .where(
      and(
        bu(blogKategorileri.ice_aktarma_kimligi),
        isNull(blogKategorileri.silinme_zamani),
        notExists(
          islem
            .select({ k: blogYazilari.kimlik })
            .from(blogYazilari)
            .where(
              and(
                eq(blogYazilari.kategori_kimligi, blogKategorileri.kimlik),
                isNull(blogYazilari.silinme_zamani),
              ),
            ),
        ),
      ),
    );
  for (const { kimlik } of blogKategoriSatirlari) await icerik.kategoriSil(islem, kim, kimlik);
  say("blogKategorisi", blogKategoriSatirlari.length);

  const sayfaSatirlari = await islem
    .select({ kimlik: sabitSayfalar.kimlik })
    .from(sabitSayfalar)
    .where(and(bu(sabitSayfalar.ice_aktarma_kimligi), isNull(sabitSayfalar.silinme_zamani)));
  for (const { kimlik } of sayfaSatirlari) await sabitSayfaServisi.sayfaSil(islem, kim, kimlik);
  say("sayfa", sayfaSatirlari.length);

  const menuSatirlari = await islem
    .select({ kimlik: menuler.kimlik })
    .from(menuler)
    .where(and(bu(menuler.ice_aktarma_kimligi), isNull(menuler.silinme_zamani)));
  for (const { kimlik } of menuSatirlari) await menuSil(islem, kim, kimlik);
  say("menu", menuSatirlari.length);
  return sayilar;
};

// Paketin parçalarını mağazaya yazar ve düzeni kurar. Çağıranın işleminde, kilitler alındıktan ve örnek işareti
// yazıldıktan sonra çağrılır. Döner: yazılan düzen.
const paketiYaz = async (
  islem: VeritabaniIslemi,
  site: Site,
  kutuphane: BolumKutuphanesi,
  paket: DemoPaketi,
  ornekVeri: boolean,
  gorseller: ReadonlyMap<string, string>,
  magazaAdi: string,
) => {
  const kim = demoIceAktarmaYazari;
  const eslesenler = await eslesenleriBul(islem, paket);
  const adresAdi =
    (tur: "kategori" | "marka" | "etiket" | "urun" | "sayfa" | "blog-yazisi") =>
    async (ad: string) =>
      bosAdresAdiBul(islem, tur, ad, randomUUID());
  const okuyucu = metinOkuyucu(site.ayarlar.dil);
  const ek = okuyucu("yonetim.demolar.urunAdiEki");
  const urunAdi = (ad: string) => `${ad.slice(0, Math.max(1, 200 - ek.length))}${ek}`;

  const katalog = ornekVeri
    ? await katalogYaz(islem, site, paket.katalog, gorseller, {
        kim,
        eslesenler,
        adresAdi: (tur, ad) => adresAdi(tur)(ad),
        ozellikAdi: (ad) =>
          bosDegerBul(
            ad,
            (sayi) => `${ad} ${sayi}`,
            async (aday) =>
              (
                await islem
                  .select({ k: ozellikler.kimlik })
                  .from(ozellikler)
                  .where(
                    and(
                      isNull(ozellikler.silinme_zamani),
                      eq(adAnahtariSql(ozellikler.ad), adAnahtariSql(aday)),
                    ),
                  )
              ).length > 0,
          ),
        urunAdi,
        yorumlar: false,
      })
    : {
        kategori: new Map(eslesenler.kategori),
        marka: new Map(eslesenler.marka),
        etiket: new Map(eslesenler.etiket),
        urun: new Map<string, string>(),
      };
  const sayfalar = ornekVeri
    ? await sayfalariYaz(islem, paket.sayfalar, kim, magazaAdi, adresAdi("sayfa"))
    : new Map<string, string>();
  // Düzenin blog bölümü için: paketteki adres adından yazılan (ya da eşleşen) kategorinin adres adına.
  const blogKategoriAdresi = new Map<string, string>(
    [...eslesenler.blogKategorisi].map(([ad, { adresAdi }]) => [ad, adresAdi]),
  );
  if (ornekVeri) {
    await blogYaz(
      islem,
      paket.blog,
      site.ayarlar.saatDilimi,
      gorseller,
      kim,
      magazaAdi,
      async (tur, ad) => {
        if (tur === "yazi") return adresAdi("blog-yazisi")(ad);
        const yazilan = await bosDegerBul(
          ad,
          (sayi) => `${ad}-${sayi}`,
          async (aday) =>
            (
              await islem
                .select({ k: blogKategorileri.kimlik })
                .from(blogKategorileri)
                .where(
                  and(
                    eq(blogKategorileri.adres_adi, aday),
                    isNull(blogKategorileri.silinme_zamani),
                  ),
                )
            ).length > 0,
        );
        blogKategoriAdresi.set(ad, yazilan);
        return yazilan;
      },
      new Map([...eslesenler.blogKategorisi].map(([ad, { kimlik }]) => [ad, kimlik])),
    );
  }

  const { kodlar } = await menuleriYaz(
    islem,
    paket.menuler,
    kim,
    (tur, ad) => (tur === "sayfa" ? sayfalar.get(ad) : katalog[tur].get(ad)),
    (kod) =>
      bosDegerBul(
        kod,
        (sayi) => `${kod}-${sayi}`,
        async (aday) =>
          (
            await islem
              .select({ k: menuler.kimlik })
              .from(menuler)
              .where(and(eq(menuler.kod, aday), isNull(menuler.silinme_zamani)))
          ).length > 0,
      ),
  );

  if (ornekVeri) {
    await kuponlariYaz(
      islem,
      site,
      paket.kuponlar,
      kim,
      (tur, ad) => katalog[tur].get(ad),
      (kod) =>
        bosDegerBul(
          kod,
          (sayi) => `${kod}${sayi}`,
          async (aday) =>
            (
              await islem
                .select({ k: kuponlar.kimlik })
                .from(kuponlar)
                .where(
                  and(
                    eq(adAnahtariSql(kuponlar.kod), adAnahtariSql(aday)),
                    isNull(kuponlar.silinme_zamani),
                  ),
                )
            ).length > 0,
        ),
    );
  }

  // Düzen: paketin adres adları önceki adımların haritalarından kimliğe çevrilir. Örnek veri yoksa ürün ve etiket
  // bağları (ve mağazada karşılığı olmayan kategori ve marka) düşer, bölüm kurallarına göre öğe ya da bölüm kalkar.
  const cevrilen = duzenBaglariniCevir(
    baslangictanDuzen(paket.duzen, kutuphane, randomUUID),
    kutuphane,
    {
      menu: kodlar,
      "blog-kategorisi": blogKategoriAdresi,
    },
  );
  const { duzen } = baslangicBaglariniCoz(cevrilen, kutuphane, {
    kategori: katalog.kategori,
    marka: katalog.marka,
    etiket: katalog.etiket,
    urun: katalog.urun,
    gorsel: gorseller,
  });
  const denenen = duzenSorunlari(duzen, kutuphane);
  if ("sorunlar" in denenen) {
    throw new Error(
      `Demonun düzeni bölüm kütüphanesine uymuyor: ${denenen.sorunlar.map((s) => s.kod).join(", ")}.`,
    );
  }
  return denenen.duzen;
};

// İçe aktarmanın yazdığı kayıtların türlere göre sayısı (özet satırı için).
const yazilanSayilari = async (
  islem: VeritabaniIslemi,
  iceAktarma: string,
): Promise<Record<string, number>> => {
  const tablolar = {
    urun: urunler,
    kategori: kategoriler,
    marka: markalar,
    etiket: etiketler,
    ozellik: ozellikler,
    blogYazisi: blogYazilari,
    blogKategorisi: blogKategorileri,
    sayfa: sabitSayfalar,
    menu: menuler,
    kupon: kuponlar,
  } as const;
  const sayilar: Record<string, number> = {};
  for (const [tur, tablo] of Object.entries(tablolar)) {
    const [satir] = await islem
      .select({ adet: sql<number>`count(*)::int` })
      .from(tablo)
      .where(eq(tablo.ice_aktarma_kimligi, iceAktarma));
    if ((satir?.adet ?? 0) > 0) sayilar[tur] = satir?.adet ?? 0;
  }
  return sayilar;
};

export const demoServisi = (
  site: () => Site,
  siteKlasoru: () => string,
  secenekler: {
    kutuphane?: () => BolumKutuphanesi;
    satistaMi?: (vt: Veritabani | VeritabaniIslemi) => Promise<boolean>;
    klasor?: () => string;
  } = {},
) => {
  const kutuphane = secenekler.kutuphane ?? (() => bolumKutuphanesi);
  const satistaMi = secenekler.satistaMi ?? magazaSatistaMi;
  const klasor = secenekler.klasor ?? dosyaKlasoru;
  const duzen = duzenServisi(site, kutuphane);
  const tema = temaServisi(site, kutuphane);

  // Sitenin ayarıyla sunulan paketlerin kodları; diline, para birimine ya da saat dilimine uymayan paket okunurken
  // reddedilir (paketiOku).
  const sunulanKodlar = (): string[] => {
    const liste = site().ayarlar.kullanilabilirDemolar;
    return demoKodlari(siteKlasoru()).filter((kod) => liste === undefined || liste.includes(kod));
  };
  const paketiOku = (kod: string, temaKodu: string) => {
    if (!sunulanKodlar().includes(kod)) throw new BilinenHata("bulunamadi");
    const sonuc = demoPaketiniOku(siteKlasoru(), kod, site(), temaKodu);
    if (!sonuc.gecerli) {
      throw new BilinenHata("is-kurali", [{ alan: "demo", kod: "demo-uygun-degil" }]);
    }
    return sonuc.paket;
  };

  // Demolar ekranı açık mı: altyapı sahibinin ayarı; tema demosunda (ziyaretçi yalnız gezer) her zaman kapalı.
  const acikMi = () => site().ayarlar.demolarEkrani && !site().ayarlar.temaDemosu;

  // Ekranın verisi: sunulan paketlerin tanımları (sitenin diline, para birimine ve saat dilimine uymayan paket
  // sunulmaz), son tamamlanan içe aktarma (geri dönüş onu alır), süren iş ve son başarısız iş.
  const durumOku = async (vt: Veritabani) => {
    if (!acikMi()) return { acik: false as const };
    const demolar = sunulanKodlar().flatMap((kod) => {
      const tanim = demoTaniminiOku(demoKlasoru(siteKlasoru(), kod));
      if (!tanim.gecerli) return [];
      const { ayarlar } = site();
      const uygun =
        tanim.deger.dil === ayarlar.dil &&
        tanim.deger.paraBirimi === ayarlar.paraBirimi &&
        tanim.deger.saatDilimi === ayarlar.saatDilimi;
      return uygun ? [tanim.deger] : [];
    });
    const satirlar = await vt
      .select({
        kimlik: demoIceAktarmalari.kimlik,
        demo: demoIceAktarmalari.demo,
        ornekVeri: demoIceAktarmalari.ornek_veri,
        tema: demoIceAktarmalari.tema,
        durum: demoIceAktarmalari.durum,
        hata: demoIceAktarmalari.hata,
        istekZamani: demoIceAktarmalari.istek_zamani,
        bitisZamani: demoIceAktarmalari.bitis_zamani,
      })
      .from(demoIceAktarmalari)
      .orderBy(desc(demoIceAktarmalari.istek_zamani))
      .limit(50);
    const surenler: string[] = [durum.bekliyor, durum.calisiyor];
    return {
      acik: true as const,
      temaDegistirilebilir: site().ayarlar.temaDegistirilebilir,
      satista: await satistaMi(vt),
      demolar,
      suren: satirlar.find((s) => surenler.includes(s.durum)) ?? null,
      son: satirlar.find((s) => s.durum === durum.tamamlandi) ?? null,
      sonHata: satirlar.find((s) => s.durum === durum.basarisiz) ?? null,
    };
  };

  // İsteği yazar; işi çağıran kuyruğa koyar (isle). Süren iş varken ya da Demolar ekranı kapalıyken reddedilir.
  const iste = async (
    vt: Veritabani,
    kim: Yonetici,
    girdi: DemoIstegi,
    kuyrugaKoy: (islem: VeritabaniIslemi, kimlik: string) => Promise<void>,
  ): Promise<{ kimlik: string }> => {
    if (!acikMi()) {
      throw new BilinenHata("is-kurali", [{ alan: "demo", kod: "demolar-kapali" }]);
    }
    const suanki = (await tema.temaDurumu(vt)).tema;
    const paket = paketiOku(girdi.demo, suanki);
    const hedefTema =
      girdi.temaDegissin && paket.tanim.onerilenTema !== suanki ? paket.tanim.onerilenTema : null;
    if (hedefTema !== null && !site().ayarlar.temaDegistirilebilir) {
      throw new BilinenHata("is-kurali", [{ alan: "temaDegissin", kod: "tema-degistirilemez" }]);
    }
    if (hedefTema !== null) paketiOku(girdi.demo, hedefTema);
    return vt.transaction(async (islem) => {
      await demoKilidiAl(islem);
      if (girdi.ornekVeri && (await satistaMi(islem))) {
        throw new BilinenHata("is-kurali", [{ alan: "ornekVeri", kod: "magaza-satista" }]);
      }
      const [suren] = await islem
        .select({ kimlik: demoIceAktarmalari.kimlik })
        .from(demoIceAktarmalari)
        .where(inArray(demoIceAktarmalari.durum, [durum.bekliyor, durum.calisiyor]));
      if (suren !== undefined) {
        throw new BilinenHata("cakisma", [{ alan: "demo", kod: "is-suruyor" }]);
      }
      const [yazilan] = await islem
        .insert(demoIceAktarmalari)
        .values({
          demo: girdi.demo,
          ornek_veri: girdi.ornekVeri,
          tema: hedefTema,
          durum: durum.bekliyor,
          isteyen: kim.kimlik,
        })
        .returning({ kimlik: demoIceAktarmalari.kimlik });
      if (yazilan === undefined) throw new Error("Demo içe aktarma isteği yazılamadı.");
      await kuyrugaKoy(islem, yazilan.kimlik);
      return yazilan;
    });
  };

  const basarisizYaz = (vt: Veritabani, kimlik: string, hata: string) =>
    vt
      .update(demoIceAktarmalari)
      .set({ durum: durum.basarisiz, hata, bitis_zamani: sql`now()` })
      .where(
        and(
          eq(demoIceAktarmalari.kimlik, kimlik),
          inArray(demoIceAktarmalari.durum, [durum.bekliyor, durum.calisiyor]),
        ),
      );

  // Arka plan işi. Düşen iş satırda "basarisiz" olur, hata kuyruğa geri atılır (hata kaydı için); iş tek denemelidir:
  // tek işlem olduğu için yarım bir şey kalmaz.
  const calistir = async (
    vt: Veritabani,
    kimlik: string,
  ): Promise<"tamamlandi" | "basarisiz" | "yok"> => {
    const [satir] = await vt
      .update(demoIceAktarmalari)
      .set({ durum: durum.calisiyor })
      .where(
        and(
          eq(demoIceAktarmalari.kimlik, kimlik),
          inArray(demoIceAktarmalari.durum, [durum.bekliyor, durum.calisiyor]),
        ),
      )
      .returning();
    if (satir === undefined) return "yok";
    try {
      const suanki = (await tema.temaDurumu(vt)).tema;
      const paket = paketiOku(satir.demo, satir.tema ?? suanki);
      const magazaAdi = await magazaninAdi(vt, site());
      const adlar = new Set<string>([
        ...duzenBaslangicBaglari(paket.duzen, kutuphane()).gorsel,
        ...(satir.ornek_veri
          ? [...katalogGorselAdlari(paket.katalog), ...blogGorselAdlari(paket.blog)]
          : []),
      ]);
      const yaz = (gorseller: ReadonlyMap<string, string>) =>
        vt.transaction(async (islem) => {
          await butunKilitleriAl(islem);
          await islem.execute(sql`select set_config(${iceAktarmaAyari}, ${satir.kimlik}, true)`);
          // Geçiş: önceki içe aktarmaların dokunulmamış örnekleri kaldırılır.
          const oncekiler = await islem
            .select({ kimlik: demoIceAktarmalari.kimlik })
            .from(demoIceAktarmalari)
            .where(eq(demoIceAktarmalari.durum, durum.tamamlandi));
          const kaldirilan: Record<string, number> = {};
          for (const onceki of oncekiler) {
            const sayilar = await ornekleriKaldir(
              islem,
              site(),
              demoIceAktarmaYazari,
              onceki.kimlik,
            );
            for (const [tur, adet] of Object.entries(sayilar)) {
              kaldirilan[tur] = (kaldirilan[tur] ?? 0) + adet;
            }
          }
          const oncekiDuzen = await duzen.islemdekiDuzen(islem);
          const oncekiTema = await tema.temaDurumu(islem);
          if (satir.tema !== null && satir.tema !== oncekiTema.tema) {
            const yeniTema = site().temalar.find((t) => t.kod === satir.tema);
            if (yeniTema === undefined) throw new Error(`Tema bulunamadı: ${satir.tema}.`);
            await tema.temayiYayinla(islem, demoIceAktarmaYazari, {
              tema: yeniTema.kod,
              ayarlar: oncekiTema.ayarlar,
              duzen: "koru",
            });
          }
          const yeniDuzen = await paketiYaz(
            islem,
            site(),
            kutuphane(),
            paket,
            satir.ornek_veri,
            gorseller,
            magazaAdi,
          );
          const yazilan = await duzen.islemdeDuzenYaz(
            islem,
            demoIceAktarmaYazari,
            await duzen.islemdekiDuzen(islem),
            yeniDuzen,
            {
              islem: "duzen.demo-uygulandi",
              eski: {},
              yeni: { demo: satir.demo, iceAktarma: satir.kimlik },
            },
          );
          const [bitti] = await islem
            .update(demoIceAktarmalari)
            .set({
              durum: durum.tamamlandi,
              onceki_duzen_surumu: oncekiDuzen.sira,
              onceki_tema_surumu: oncekiTema.sira,
              duzen_surumu: yazilan.sira,
              bitis_zamani: sql`now()`,
            })
            // Arada temizlik işi yarıda kalmış sayıp kapattıysa hiçbir şey yazılmaz (işlem geri alınır).
            .where(
              and(
                eq(demoIceAktarmalari.kimlik, satir.kimlik),
                eq(demoIceAktarmalari.durum, durum.calisiyor),
              ),
            )
            .returning({ kimlik: demoIceAktarmalari.kimlik });
          if (bitti === undefined) throw new Error("Demo içe aktarma yarıda kalmış sayıldı.");
          await degisikligiKaydet(islem, {
            kim: { tur: "yonetici", kimlik: satir.isteyen },
            islem: "demo.ice-aktarildi",
            kayit: { tur: "demo-ice-aktarma", kimlik: satir.kimlik },
            eski: null,
            yeni: {
              demo: satir.demo,
              ornekVeri: satir.ornek_veri,
              tema: satir.tema,
              yazilan: await yazilanSayilari(islem, satir.kimlik),
              kaldirilan,
            },
          });
          return true;
        });
      await (adlar.size === 0
        ? yaz(new Map())
        : baslangicGorselleriyle(
            vt,
            { ...site(), katalogGorselleri: paket.gorseller },
            adlar,
            klasor,
            yaz,
          ));
      return "tamamlandi";
    } catch (hata) {
      await basarisizYaz(vt, satir.kimlik, hata instanceof BilinenHata ? hata.kod : "beklenmeyen");
      throw hata;
    }
  };

  // Son tamamlanan içe aktarmayı geri alır. gorulen: ekranın gördüğü içe aktarma. İçe aktarmanın yazdığı düzen
  // sürümünden sonra düzen ya da tema değiştiyse hiçbir şey yazılmaz (cakisma).
  const geriAl = async (vt: Veritabani, kim: Yonetici, gorulen: string): Promise<void> => {
    if (!acikMi()) {
      throw new BilinenHata("is-kurali", [{ alan: "demo", kod: "demolar-kapali" }]);
    }
    return vt.transaction(async (islem) => {
      await butunKilitleriAl(islem);
      const [son] = await islem
        .select()
        .from(demoIceAktarmalari)
        .where(eq(demoIceAktarmalari.durum, durum.tamamlandi))
        .orderBy(desc(demoIceAktarmalari.bitis_zamani))
        .limit(1);
      if (son === undefined || son.kimlik !== gorulen.toLowerCase()) {
        throw new BilinenHata("cakisma", [{ alan: "iceAktarma", kod: "ice-aktarma-degisti" }]);
      }
      const suankiDuzen = await duzen.islemdekiDuzen(islem);
      const suankiTema = await tema.temaDurumu(islem);
      const temaDegisti = son.tema !== null;
      const beklenenTema = (son.onceki_tema_surumu ?? 0) + (temaDegisti ? 1 : 0);
      if (suankiDuzen.sira !== son.duzen_surumu || suankiTema.sira !== beklenenTema) {
        throw new BilinenHata("cakisma", [{ alan: "iceAktarma", kod: "sonra-degisti" }]);
      }
      if (temaDegisti && son.onceki_tema_surumu !== null) {
        await tema.oncekiSurumeDon(
          islem,
          demoIceAktarmaYazari,
          son.onceki_tema_surumu,
          suankiTema.sira,
        );
      }
      if (son.onceki_duzen_surumu !== null) {
        const onceki = await duzen.islemdeSurumOku(islem, son.onceki_duzen_surumu);
        if (onceki === undefined) throw new Error("İçe aktarmadan önceki düzen sürümü yok.");
        await duzen.islemdeDuzenYaz(
          islem,
          demoIceAktarmaYazari,
          await duzen.islemdekiDuzen(islem),
          onceki.duzen,
          {
            islem: "duzen.demo-geri-alindi",
            eski: { iceAktarma: son.kimlik },
            yeni: { geriDonulenSira: onceki.sira },
          },
        );
      }
      const kaldirilan = await ornekleriKaldir(islem, site(), demoIceAktarmaYazari, son.kimlik);
      await islem
        .update(demoIceAktarmalari)
        .set({ durum: durum["geri-alindi"], geri_alinma_zamani: sql`now()` })
        .where(eq(demoIceAktarmalari.kimlik, son.kimlik));
      await degisikligiKaydet(islem, {
        kim,
        islem: "demo.geri-alindi",
        kayit: { tur: "demo-ice-aktarma", kimlik: son.kimlik },
        eski: { demo: son.demo },
        yeni: { kaldirilan },
      });
    });
  };

  // Süreç açılırken: yarım kalma süresini geçmiş "bekliyor" ve "calisiyor" iş başarısız yazılır (karar 0208).
  const yarimKalanlariKapat = async (vt: Veritabani, dakika: number): Promise<number> => {
    const kapatilan = await vt
      .update(demoIceAktarmalari)
      .set({ durum: durum.basarisiz, hata: "yarim-kaldi", bitis_zamani: sql`now()` })
      .where(
        and(
          inArray(demoIceAktarmalari.durum, [durum.bekliyor, durum.calisiyor]),
          sql`${demoIceAktarmalari.istek_zamani} < now() - make_interval(mins => ${dakika})`,
        ),
      )
      .returning({ kimlik: demoIceAktarmalari.kimlik });
    return kapatilan.length;
  };

  return { sunulanKodlar, durumOku, iste, calistir, geriAl, yarimKalanlariKapat };
};
