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
import { isDeepStrictEqual } from "node:util";
import { and, desc, eq, inArray, isNull, type SQL, sql } from "drizzle-orm";
import { demoKlasoru, demoTaniminiOku, type Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import { demoIceAktarmaDurumlari, demoIceAktarmaYazari } from "../../kayitlar/demo.ts";
import type { DemoGorseli } from "../../kayitlar/demo-paketi.ts";
import { adAnahtariSql } from "../../metinler/ad-anahtari.ts";
import { metinOkuyucu } from "../../metinler/metin.ts";
import { yeniTemaninAyarlari } from "../../temalar/ayarlar.ts";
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
import { yoneticiler } from "../ekip/model.ts";
import { etiketler } from "../etiket/model.ts";
import { etiketServisi } from "../etiket/servis.ts";
import { bosAdresAdiBul } from "../gorunurluk/adres-adi-kullanimi.ts";
import { blogYaz } from "../icerik/baslangic.ts";
import { blogGorselAdlari } from "../icerik/baslangic-semasi.ts";
import { blogKategorileri, blogYazilari, sabitSayfalar } from "../icerik/model.ts";
import { sayfalariYaz } from "../icerik/sayfa-kurulumu.ts";
import { icerikKilidiAl } from "../icerik/servis.ts";
import { kuponBaslangicKilidiAl, kuponlariYaz } from "../kampanya/baslangic.ts";
import { kuponlar } from "../kampanya/model.ts";
import { kategoriler } from "../kategori/model.ts";
import { kategoriKilidiAl } from "../kategori/servis.ts";
import { magazaninAdi } from "../magaza-ayarlari/servis.ts";
import { markalar } from "../marka/model.ts";
import { markaServisi } from "../marka/servis.ts";
import { menuleriYaz } from "../menu/baslangic.ts";
import { menuler, menuOgeleri } from "../menu/model.ts";
import { menuKilidiAl } from "../menu/servis.ts";
import { ozellikler, ozellikSecenekleri } from "../ozellik/model.ts";
import { ozellikServisi } from "../ozellik/servis.ts";
import { temaKilidiAl, temaServisi } from "../tema/servis.ts";
import { baslangicGorselleriyle, katalogKilidiAl, katalogYaz } from "../urun/baslangic.ts";
import { type KatalogBaslangici, katalogGorselAdlari } from "../urun/baslangic-semasi.ts";
import { stokKoduKullaniliyor } from "../urun/dogrulama.ts";
import type { GrupTablosu } from "../urun/grup.ts";
import { urunKilidiAl } from "../urun/kilit.ts";
import { urunBirimleri, urunler } from "../urun/model.ts";
import { stokKoduEnCok } from "../urun/semalar.ts";
import { vergiKilidiAl } from "../vergi/servis.ts";
import { panelBildirimiYaz } from "../yonetici-bildirimi/panel.ts";
import { type DemoOzeti, demoIceAktarmalari, iceAktarmaAyari } from "./model.ts";
import {
  type DemoPaketi,
  demoGorseliniOku,
  demoIcerikSayilari,
  demoKodlari,
  demoPaketiniOku,
} from "./paket.ts";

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

// İstek ve geri dönüş demo kilidini beklemez: içe aktarma sürerken kilit dakikalarca tutulur, ekranın isteği beklemek
// yerine "iş sürüyor" alır (bağımsız kontrolün bulgusu).
const demoKilidiniDene = async (islem: VeritabaniIslemi) => {
  const sonuc = await islem.execute<{ alindi: boolean }>(
    sql`select pg_try_advisory_xact_lock(hashtext('demo-ice-aktarma')) as alindi`,
  );
  if (sonuc.rows[0]?.alindi !== true) {
    throw new BilinenHata("cakisma", [{ alan: "demo", kod: "is-suruyor" }]);
  }
};

// Kilit sırası (dosyanın başındaki not). Demo kilidi ilk alınır: aynı anda tek içe aktarma ya da geri dönüş.
const butunKilitleriAl = async (islem: VeritabaniIslemi, { bekle }: { bekle: boolean }) => {
  await (bekle ? demoKilidiAl(islem) : demoKilidiniDene(islem));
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

// Çakışan stok kodu sayı alır (kart 0348, karar 0209: karar 0208'in "çakışan kod sayı alır" kuralı stok koduna da).
// Paketin bir biriminin stok kodu mağazanın silinmemiş bir biriminde (harf ayrımsız) varsa demonunki "<kod>-2",
// "<kod>-3"... olur; aday paketin öteki kodlarıyla da çakışmaz. Mağazanın kaydı değişmez. Stok koduna başka kayıt
// başvurmaz: paketin kopyasında değiştirmek güvenlidir (adres adlarının tersine, karar 0208'in 5a'sı).
const stokKodlariniCoz = async (
  islem: VeritabaniIslemi,
  katalog: KatalogBaslangici,
): Promise<KatalogBaslangici> => {
  const paketinKodlari = new Set(
    katalog.urunler.flatMap((urun) =>
      [urun.stokKodu, ...urun.birlesimler.map((b) => b.stokKodu)].flatMap((kod) =>
        kod === undefined || kod === null ? [] : [kod.toLowerCase()],
      ),
    ),
  );
  const coz = async <K extends string | null | undefined>(kod: K): Promise<K | string> => {
    if (kod === undefined || kod === null || !(await stokKoduKullaniliyor(islem, kod))) return kod;
    const yeni = await bosDegerBul(
      kod,
      (sayi) => `${kod.slice(0, stokKoduEnCok - String(sayi).length - 1)}-${sayi}`,
      async (aday) =>
        aday === kod ||
        paketinKodlari.has(aday.toLowerCase()) ||
        (await stokKoduKullaniliyor(islem, aday)),
    );
    paketinKodlari.add(yeni.toLowerCase());
    return yeni;
  };
  const urunler: KatalogBaslangici["urunler"] = [];
  for (const urun of katalog.urunler) {
    const birlesimler: typeof urun.birlesimler = [];
    for (const birlesim of urun.birlesimler) {
      birlesimler.push({ ...birlesim, stokKodu: await coz(birlesim.stokKodu) });
    }
    urunler.push({ ...urun, stokKodu: await coz(urun.stokKodu), birlesimler });
  }
  return { ...katalog, urunler };
};

// Bir içe aktarmanın dokunulmamış örneklerini kaldırır (geçiş ve geri dönüş, karar 0208). Kaldırma silinme işaretidir
// ve hepsi işlemin anıyla (now()) yazılır: geçişin kaldırdıkları geri dönüşte aynı anla bulunup geri getirilir
// (ornekleriGeriGetir, kullanıcı kararı). Servislerin silme yolu kullanılmaz: bağlantıları kalıcı siler, geri
// getirilemez. Bağlantı silmeye gerek yoktur: kaldırılan kayda kalan (silinmemiş) bir ürün ya da yazı bağlı değildir.
//
// Dokunulmamış örnek: işareti duruyor ve mağazanın kalan bir kaydı ona başvurmuyor.
// - Ürün: sipariş kalemi, yorum, favori, süren ödemenin stok ayırması yok; mağazanın menü öğesi, kuponunun kapsamı ve
//   kalan bir ürünün ilgili ürünleri onu göstermiyor.
// - Kategori: kalan ürün ya da alt kategori bağlı değil, mağazanın menüsü ve kuponu göstermiyor.
// - Marka, etiket, özellik: kalan ürün bağlı değil (markayı mağazanın menüsü göstermiyor).
// - Blog yazısı ve sayfa: mağazanın menüsü göstermiyor. Blog kategorisi: kalan yazısı yok.
// - Kupon: hiç kullanılmamış. Menü: her zaman (öğeleriyle).
// "Mağazanın" kaydı: bu içe aktarmanın olmayan, silinmemiş kayıt (işaretsiz ya da başka bir içe aktarmanın).
const ornekleriKaldir = async (
  islem: VeritabaniIslemi,
  iceAktarma: string,
): Promise<Record<string, number>> => {
  const sayilar: Record<string, number> = {};
  const kaldir = async (tur: string, sorgu: SQL) => {
    const sonuc = await islem.execute<{ kimlik: string }>(sql`${sorgu}`);
    if (sonuc.rows.length > 0) sayilar[tur] = sonuc.rows.length;
    return sonuc.rows.map((satir) => satir.kimlik);
  };
  // Mağazanın menüsünde bu sütunla gösterilen kayıt.
  const menudeMi = (sutun: SQL, kimlik: SQL) => sql`exists (
    select 1 from menu_ogeleri o join menuler m on m.kimlik = o.menu_kimligi
    where o.${sutun} = ${kimlik} and o.silinme_zamani is null and m.silinme_zamani is null
      and m.ice_aktarma_kimligi is distinct from ${iceAktarma})`;
  const kuponKapsamindaMi = (sutun: SQL, kimlik: SQL) => sql`exists (
    select 1 from kupon_kapsami kk join kuponlar k on k.kimlik = kk.kupon_kimligi
    where kk.${sutun} = ${kimlik} and k.silinme_zamani is null
      and k.ice_aktarma_kimligi is distinct from ${iceAktarma})`;

  const urunler_ = await kaldir(
    "urun",
    sql`update urunler u set silinme_zamani = now(), guncellenme_zamani = now()
      where u.ice_aktarma_kimligi = ${iceAktarma} and u.silinme_zamani is null
        and not exists (select 1 from siparis_kalemleri where urun_kimligi = u.kimlik)
        and not exists (select 1 from yorumlar where urun_kimligi = u.kimlik)
        and not exists (select 1 from favoriler where urun_kimligi = u.kimlik)
        and not exists (select 1 from stok_ayirmalari a join urun_birimleri b on b.kimlik = a.birim_kimligi
          where b.urun_kimligi = u.kimlik and a.bitis_zamani > now())
        and not ${menudeMi(sql`urun_kimligi`, sql`u.kimlik`)}
        and not ${kuponKapsamindaMi(sql`urun_kimligi`, sql`u.kimlik`)}
        and not exists (select 1 from urun_ilgilileri i join urunler s on s.kimlik = i.urun_kimligi
          where i.ilgili_kimligi = u.kimlik and s.silinme_zamani is null
            and s.ice_aktarma_kimligi is distinct from ${iceAktarma})
      returning u.kimlik`,
  );
  if (urunler_.length > 0) {
    await islem
      .update(urunBirimleri)
      .set({ silinme_zamani: sql`now()`, guncellenme_zamani: sql`now()` })
      .where(
        and(inArray(urunBirimleri.urun_kimligi, urunler_), isNull(urunBirimleri.silinme_zamani)),
      );
  }
  await kaldir(
    "kupon",
    sql`update kuponlar k set silinme_zamani = now()
      where k.ice_aktarma_kimligi = ${iceAktarma} and k.silinme_zamani is null
        and not exists (select 1 from kupon_kullanimlari where kupon_kimligi = k.kimlik)
      returning k.kimlik`,
  );
  // Kalan ürün: silinmemiş (bu içe aktarmanın dokunulmamış ürünleri az önce kaldırıldı).
  const kalanUrunBagli = (tablo: SQL, sutun: SQL, kimlik: SQL) => sql`exists (
    select 1 from ${tablo} b join urunler u on u.kimlik = b.urun_kimligi
    where b.${sutun} = ${kimlik} and u.silinme_zamani is null)`;
  await kaldir(
    "kategori",
    sql`update kategoriler k set silinme_zamani = now(), guncellenme_zamani = now()
      where k.ice_aktarma_kimligi = ${iceAktarma} and k.silinme_zamani is null
        and not ${kalanUrunBagli(sql`urun_kategorileri`, sql`kategori_kimligi`, sql`k.kimlik`)}
        and not exists (select 1 from kategoriler alt where alt.ust_kimligi = k.kimlik and alt.silinme_zamani is null
          and alt.ice_aktarma_kimligi is distinct from ${iceAktarma})
        and not ${menudeMi(sql`kategori_kimligi`, sql`k.kimlik`)}
        and not ${kuponKapsamindaMi(sql`kategori_kimligi`, sql`k.kimlik`)}
      returning k.kimlik`,
  );
  await kaldir(
    "marka",
    sql`update markalar g set silinme_zamani = now(), guncellenme_zamani = now()
      where g.ice_aktarma_kimligi = ${iceAktarma} and g.silinme_zamani is null
        and not ${kalanUrunBagli(sql`urun_markalari`, sql`grup_kimligi`, sql`g.kimlik`)}
        and not ${menudeMi(sql`marka_kimligi`, sql`g.kimlik`)}
      returning g.kimlik`,
  );
  await kaldir(
    "etiket",
    sql`update etiketler g set silinme_zamani = now(), guncellenme_zamani = now()
      where g.ice_aktarma_kimligi = ${iceAktarma} and g.silinme_zamani is null
        and not ${kalanUrunBagli(sql`urun_etiketleri`, sql`grup_kimligi`, sql`g.kimlik`)}
      returning g.kimlik`,
  );
  await kaldir(
    "ozellik",
    sql`update ozellikler o set silinme_zamani = now(), guncellenme_zamani = now()
      where o.ice_aktarma_kimligi = ${iceAktarma} and o.silinme_zamani is null
        and not ${kalanUrunBagli(sql`urun_ozellik_degerleri`, sql`ozellik_kimligi`, sql`o.kimlik`)}
      returning o.kimlik`,
  );
  await kaldir(
    "blogYazisi",
    sql`update blog_yazilari y set silinme_zamani = now(), guncellenme_zamani = clock_timestamp()
      where y.ice_aktarma_kimligi = ${iceAktarma} and y.silinme_zamani is null
        and not ${menudeMi(sql`blog_yazisi_kimligi`, sql`y.kimlik`)}
      returning y.kimlik`,
  );
  await kaldir(
    "blogKategorisi",
    sql`update blog_kategorileri k set silinme_zamani = now(), guncellenme_zamani = now()
      where k.ice_aktarma_kimligi = ${iceAktarma} and k.silinme_zamani is null
        and not exists (select 1 from blog_yazilari y where y.kategori_kimligi = k.kimlik and y.silinme_zamani is null)
      returning k.kimlik`,
  );
  await kaldir(
    "sayfa",
    sql`update sabit_sayfalar s set silinme_zamani = now(), guncellenme_zamani = clock_timestamp()
      where s.ice_aktarma_kimligi = ${iceAktarma} and s.silinme_zamani is null
        and not ${menudeMi(sql`sayfa_kimligi`, sql`s.kimlik`)}
      returning s.kimlik`,
  );
  const menuler_ = await kaldir(
    "menu",
    sql`update menuler m set silinme_zamani = now(), guncellenme_zamani = now()
      where m.ice_aktarma_kimligi = ${iceAktarma} and m.silinme_zamani is null
      returning m.kimlik`,
  );
  if (menuler_.length > 0) {
    await islem
      .update(menuOgeleri)
      .set({ silinme_zamani: sql`now()`, guncellenme_zamani: sql`now()` })
      .where(and(inArray(menuOgeleri.menu_kimligi, menuler_), isNull(menuOgeleri.silinme_zamani)));
  }
  return sayilar;
};

// Geri dönüş (kullanıcı kararı): geri alınan içe aktarmanın geçişte kaldırdığı önceki örnekler geri gelir. Onlar o
// içe aktarmanın işleminde, işlemin anıyla kaldırılmıştı; satırın bitiş zamanı aynı işlemde now() ile yazıldığı için o
// andır. Arada adres adı, stok kodu ya da kodu başka bir kayda verilen örnek geri gelmez (kendi kayıt noktasında
// denenir), atlananlarda sayılır; geri kalanı gelir (bağımsız kontrolün bulgusu: tek çakışma geri dönüşü durdurmasın).
const ornekleriGeriGetir = async (
  islem: VeritabaniIslemi,
  iceAktarma: string,
): Promise<{ geriGelen: Record<string, number>; atlanan: Record<string, number> }> => {
  const geriGelen: Record<string, number> = {};
  const atlanan: Record<string, number> = {};
  // An veritabanında karşılaştırılır: uygulamanın tarihi mikrosaniyeyi taşımaz.
  const an = sql`(select bitis_zamani from demo_ice_aktarmalari where kimlik = ${iceAktarma})`;
  const getir = async (tur: string, tablo: string): Promise<string[]> => {
    const adaylar = await islem.execute<{ kimlik: string }>(
      sql`select kimlik from ${sql.identifier(tablo)}
        where ice_aktarma_kimligi is not null and ice_aktarma_kimligi <> ${iceAktarma}
          and silinme_zamani = ${an}`,
    );
    const gelenler: string[] = [];
    for (const { kimlik } of adaylar.rows) {
      try {
        await islem.transaction(async (nokta) => {
          await nokta.execute(
            sql`update ${sql.identifier(tablo)} set silinme_zamani = null where kimlik = ${kimlik}`,
          );
        });
        gelenler.push(kimlik);
      } catch (yakalanan) {
        const kod = (yakalanan as { cause?: { code?: string } }).cause?.code;
        if (kod !== "23505") throw yakalanan;
        atlanan[tur] = (atlanan[tur] ?? 0) + 1;
      }
    }
    if (gelenler.length > 0) geriGelen[tur] = gelenler.length;
    return gelenler;
  };
  const urunler_ = await getir("urun", "urunler");
  if (urunler_.length > 0) {
    await islem
      .update(urunBirimleri)
      .set({ silinme_zamani: null })
      .where(
        and(
          inArray(urunBirimleri.urun_kimligi, urunler_),
          sql`${urunBirimleri.silinme_zamani} = ${an}`,
        ),
      );
  }
  for (const [tur, tablo] of [
    ["kupon", "kuponlar"],
    ["kategori", "kategoriler"],
    ["marka", "markalar"],
    ["etiket", "etiketler"],
    ["ozellik", "ozellikler"],
    ["blogKategorisi", "blog_kategorileri"],
    ["blogYazisi", "blog_yazilari"],
    ["sayfa", "sabit_sayfalar"],
  ] as const) {
    await getir(tur, tablo);
  }
  const menuler_ = await getir("menu", "menuler");
  if (menuler_.length > 0) {
    await islem
      .update(menuOgeleri)
      .set({ silinme_zamani: null })
      .where(
        and(
          inArray(menuOgeleri.menu_kimligi, menuler_),
          sql`${menuOgeleri.silinme_zamani} = ${an}`,
        ),
      );
  }
  return { geriGelen, atlanan };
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
    ? await katalogYaz(islem, site, await stokKodlariniCoz(islem, paket.katalog), gorseller, {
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

// Demolar ekranı açık mı: altyapı sahibinin ayarı; tema demosunda (ziyaretçi yalnız gezer) her zaman kapalı. Panelin
// menüsü de bununla sorar (kart 0348).
export const demolarAcikMi = (site: Site): boolean =>
  site.ayarlar.demolarEkrani && !site.ayarlar.temaDemosu;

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

  const acikMi = () => demolarAcikMi(site());

  // Ekranın verisi: sunulan paketlerin tanımları (sitenin diline, para birimine ve saat dilimine uymayan paket
  // sunulmaz), son tamamlanan içe aktarma (geri dönüş onu alır), süren iş ve son başarısız iş.
  // Sunulan paketlerin tanımları: sitenin diline, para birimine ve saat dilimine uymayan paket sunulmaz.
  const sunulanTanimlar = () =>
    sunulanKodlar().flatMap((kod) => {
      const tanim = demoTaniminiOku(demoKlasoru(siteKlasoru(), kod));
      if (!tanim.gecerli) return [];
      const { ayarlar } = site();
      const uygun =
        tanim.deger.dil === ayarlar.dil &&
        tanim.deger.paraBirimi === ayarlar.paraBirimi &&
        tanim.deger.saatDilimi === ayarlar.saatDilimi;
      return uygun ? [tanim.deger] : [];
    });

  // isteyenEpostasi: isteyen yöneticinin e-postası yalnız istenince döner (ekran, ekip.gor izni olana; kart 0348).
  const durumOku = async (vt: Veritabani, { isteyenEpostasi = false } = {}) => {
    if (!acikMi()) return { acik: false as const };
    // Kartın içerik sayıları paketin parçalarından (kart 0348).
    const demolar = sunulanTanimlar().map((tanim) => ({
      ...tanim,
      sayilar: demoIcerikSayilari(demoKlasoru(siteKlasoru(), tanim.kod)),
    }));
    // İsteyenin e-postası "Son içe aktarma"da görünür (kart 0348); kapatılmış hesabınki de.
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
        asama: demoIceAktarmalari.asama,
        gorselKaydedilen: demoIceAktarmalari.gorsel_kaydedilen,
        gorselToplam: demoIceAktarmalari.gorsel_toplam,
        ozet: demoIceAktarmalari.ozet,
        isteyen: isteyenEpostasi ? yoneticiler.eposta : sql<string | null>`null`,
      })
      .from(demoIceAktarmalari)
      .leftJoin(yoneticiler, eq(yoneticiler.kimlik, demoIceAktarmalari.isteyen))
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

  // Paketin panelde gösterilen görseli (kart 0348): yalnız sunulan paketin, yalnız tanımın adlandırdığı görselleri.
  // Demolar ekranı kapalıyken ya da paket sunulmuyorsa bulunamadı.
  const gorselOku = (kod: string, gorsel: DemoGorseli) => {
    if (!acikMi()) throw new BilinenHata("bulunamadi");
    const tanim = sunulanTanimlar().find((t) => t.kod === kod);
    if (tanim === undefined) throw new BilinenHata("bulunamadi");
    const dosya = demoGorseliniOku(demoKlasoru(siteKlasoru(), kod), tanim, gorsel);
    if (dosya === undefined) throw new BilinenHata("bulunamadi");
    return dosya;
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
      await demoKilidiniDene(islem);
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

  // Bitiş bildirimi (kart 0348): içe aktarma iznine sahip yöneticilere panelde, e-postasız. Tamamlanan içe aktarmada
  // yazımla aynı işlemde, başarısızda satırı kapatan yazımla aynı işlemde.
  const bitisBildirimi = (
    islem: Veritabani | VeritabaniIslemi,
    kimlik: string,
    ad: string,
    sonuc: "tamamlandi" | "basarisiz",
  ) =>
    panelBildirimiYaz(islem, {
      bildirim: "demo",
      anahtar: `demo-ice-aktarma:${kimlik}`,
      kayit: kimlik,
      ozet: { ad, durum: sonuc },
    });

  // Paketin adı (bildirim için): tanım okunamazsa kodu.
  const demoAdi = (kod: string): string => {
    const tanim = demoTaniminiOku(demoKlasoru(siteKlasoru(), kod));
    return tanim.gecerli ? tanim.deger.ad : kod;
  };

  // Satırı kapatan her yazım (işin hatası, son hatası, yarıda kalan işin temizliği) kapattığı satırın bitiş bildirimini
  // aynı işlemde yazar: mağaza sahibi sonucu sayfadan ayrılmış olsa da öğrenir.
  const basarisizKapat = (vt: Veritabani, kosul: SQL, hata: string): Promise<number> =>
    vt.transaction(async (islem) => {
      const kapanan = await islem
        .update(demoIceAktarmalari)
        .set({ durum: durum.basarisiz, hata, asama: null, bitis_zamani: sql`now()` })
        .where(and(kosul, inArray(demoIceAktarmalari.durum, [durum.bekliyor, durum.calisiyor])))
        .returning({ kimlik: demoIceAktarmalari.kimlik, demo: demoIceAktarmalari.demo });
      for (const satir of kapanan) {
        await bitisBildirimi(islem, satir.kimlik, demoAdi(satir.demo), "basarisiz");
      }
      return kapanan.length;
    });

  const basarisizYaz = (vt: Veritabani, kimlik: string, hata: string) =>
    basarisizKapat(vt, eq(demoIceAktarmalari.kimlik, kimlik), hata);

  // Arka plan işi. Düşen iş satırda "basarisiz" olur, hata kuyruğa geri atılır (hata kaydı için). İş tek denemelidir:
  // tek işlem olduğu için yarım bir şey kalmaz; süreç iş sırasında ölürse kuyruk işi yeniden çalıştırmaz, işin son
  // hatası satırı "basarisiz" yazar (isler.ts). sinyal: kuyruğun iş süresi dolunca işlem kaydedilmez.
  const calistir = async (
    vt: Veritabani,
    kimlik: string,
    sinyal?: AbortSignal,
  ): Promise<"tamamlandi" | "basarisiz" | "yok"> => {
    const [satir] = await vt
      .update(demoIceAktarmalari)
      .set({ durum: durum.calisiyor })
      .where(
        and(eq(demoIceAktarmalari.kimlik, kimlik), eq(demoIceAktarmalari.durum, durum.bekliyor)),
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
      // İlerleme (kart 0348): her yazım kendi başına görünür; tek işlemin içindekiler iş bitene kadar görünmez.
      const ilerlemeYaz = async (deger: Partial<typeof demoIceAktarmalari.$inferInsert>) => {
        await vt
          .update(demoIceAktarmalari)
          .set(deger)
          .where(
            and(
              eq(demoIceAktarmalari.kimlik, satir.kimlik),
              eq(demoIceAktarmalari.durum, durum.calisiyor),
            ),
          );
      };
      await ilerlemeYaz({ asama: "gorseller", gorsel_toplam: adlar.size, gorsel_kaydedilen: 0 });
      const yaz = async (gorseller: ReadonlyMap<string, string>) => {
        await ilerlemeYaz({ asama: "yaziliyor" });
        return vt.transaction(async (islem) => {
          await butunKilitleriAl(islem, { bekle: true });
          await islem.execute(sql`select set_config(${iceAktarmaAyari}, ${satir.kimlik}, true)`);
          // Geçiş: önceki içe aktarmaların dokunulmamış örnekleri kaldırılır.
          const oncekiler = await islem
            .select({ kimlik: demoIceAktarmalari.kimlik })
            .from(demoIceAktarmalari)
            .where(eq(demoIceAktarmalari.durum, durum.tamamlandi));
          const kaldirilan: Record<string, number> = {};
          for (const onceki of oncekiler) {
            const sayilar = await ornekleriKaldir(islem, onceki.kimlik);
            for (const [tur, adet] of Object.entries(sayilar)) {
              kaldirilan[tur] = (kaldirilan[tur] ?? 0) + adet;
            }
          }
          const oncekiDuzen = await duzen.islemdekiDuzen(islem);
          const oncekiTema = await tema.temaDurumu(islem);
          // Tema yalnız gerçekten değişirse yazılır ve satıra yazılır (geri dönüş ona bakar). Mağaza sahibinin renk,
          // yazı tipi ve köşe ayarları korunur; yeni temanın kabul etmediği ayar atılır (panelin geçişiyle aynı kural).
          const temaDegisti = satir.tema !== null && satir.tema !== oncekiTema.tema;
          if (temaDegisti) {
            const yeniTema = site().temalar.find((t) => t.kod === satir.tema);
            if (yeniTema === undefined) throw new Error(`Tema bulunamadı: ${satir.tema}.`);
            await tema.temayiYayinla(islem, demoIceAktarmaYazari, {
              tema: yeniTema.kod,
              ayarlar: yeniTemaninAyarlari(yeniTema.tanim, oncekiTema.ayarlar),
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
          if (sinyal?.aborted === true) throw new Error("Demo içe aktarmanın süresi doldu.");
          const ozet: DemoOzeti = {
            yazilan: await yazilanSayilari(islem, satir.kimlik),
            kaldirilan,
          };
          const [bitti] = await islem
            .update(demoIceAktarmalari)
            .set({
              durum: durum.tamamlandi,
              asama: null,
              ozet,
              tema: temaDegisti ? satir.tema : null,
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
              ...ozet,
            },
          });
          await bitisBildirimi(islem, satir.kimlik, paket.tanim.ad, "tamamlandi");
          return true;
        });
      };
      await (adlar.size === 0
        ? yaz(new Map())
        : baslangicGorselleriyle(
            vt,
            { ...site(), katalogGorselleri: paket.gorseller },
            adlar,
            klasor,
            yaz,
            (adet) => ilerlemeYaz({ gorsel_kaydedilen: adet }),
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
      await butunKilitleriAl(islem, { bekle: false });
      const [son] = await islem
        .select()
        .from(demoIceAktarmalari)
        .where(eq(demoIceAktarmalari.durum, durum.tamamlandi))
        .orderBy(desc(demoIceAktarmalari.bitis_zamani))
        .limit(1);
      if (son === undefined || son.kimlik !== gorulen.toLowerCase()) {
        throw new BilinenHata("cakisma", [{ alan: "iceAktarma", kod: "ice-aktarma-degisti" }]);
      }
      // İçe aktarmadan sonra düzen ya da tema değiştiyse hiçbir şey yazılmaz. İçerik karşılaştırılır, sıra değil: sonraki
      // içe aktarmanın geri alınması bu içe aktarmanın bıraktığı hâli yeni sürümle getirir.
      const ayni = (a: unknown, b: unknown) =>
        isDeepStrictEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)));
      const suankiDuzen = await duzen.islemdekiDuzen(islem);
      const yazilanDuzen =
        son.duzen_surumu === null
          ? undefined
          : await duzen.islemdeSurumOku(islem, son.duzen_surumu);
      const suankiTema = await tema.temaDurumu(islem);
      const temaDegisti = son.tema !== null;
      const birakilanTema =
        son.onceki_tema_surumu === null
          ? undefined
          : await tema.islemdeSurumOku(islem, son.onceki_tema_surumu + (temaDegisti ? 1 : 0));
      if (
        yazilanDuzen === undefined ||
        birakilanTema === undefined ||
        !ayni(suankiDuzen.duzen, yazilanDuzen.duzen) ||
        !ayni(
          { tema: suankiTema.tema, ayarlar: suankiTema.ayarlar },
          { tema: birakilanTema.tema, ayarlar: birakilanTema.ayarlar },
        )
      ) {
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
      // Önce bu içe aktarmanın örnekleri kalkar (adres adları ve kodlar serbest kalır), sonra geçişte kaldırdığı
      // önceki örnekler geri gelir (kullanıcı kararı).
      const kaldirilan = await ornekleriKaldir(islem, son.kimlik);
      const { geriGelen, atlanan } = await ornekleriGeriGetir(islem, son.kimlik);
      await islem
        .update(demoIceAktarmalari)
        .set({ durum: durum["geri-alindi"], geri_alinma_zamani: sql`now()` })
        .where(eq(demoIceAktarmalari.kimlik, son.kimlik));
      await degisikligiKaydet(islem, {
        kim,
        islem: "demo.geri-alindi",
        kayit: { tur: "demo-ice-aktarma", kimlik: son.kimlik },
        eski: { demo: son.demo },
        yeni: { kaldirilan, geriGelen, atlanan },
      });
    });
  };

  // Yarım kalma süresini geçmiş "bekliyor" ve "calisiyor" iş başarısız yazılır (karar 0208); temizlik işi yarım saatte
  // bir çalışır.
  const yarimKalanlariKapat = (vt: Veritabani, dakika: number): Promise<number> =>
    basarisizKapat(
      vt,
      sql`${demoIceAktarmalari.istek_zamani} < now() - make_interval(mins => ${dakika})`,
      "yarim-kaldi",
    );

  return {
    sunulanKodlar,
    durumOku,
    gorselOku,
    iste,
    isiBasarisizYaz: basarisizYaz,
    calistir,
    geriAl,
    yarimKalanlariKapat,
  };
};
