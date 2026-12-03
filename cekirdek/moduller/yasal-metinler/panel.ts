// Panelin yasal metinler işlemleri (kart 0368, karar 0217): liste, bir metnin ayrıntısı, yeni sürümü yayınlamak,
// şablona dönmek, sürüm geçmişi ve eski bir sürümü okumak. Yazan işlemler metnin kilidini alır ve ekranın gördüğü
// sürümü ister: arada yayın olduysa "cakisma", hiçbir şey yazılmaz. Değişiklik kaydına metin ve not girmez.
import { and, asc, count, desc, eq, gt, inArray, sql } from "drizzle-orm";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import { siparisOnayTurKodlari } from "../../kayitlar/musteri-onaylari.ts";
import {
  type YasalBilgi,
  type YasalMetinKodu,
  yasalBilgiler,
  yasalMetinKodlari,
  yasalMetinSiniri,
  yasalSurumNotuSiniri,
} from "../../kayitlar/yasal-metinler.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { degisiklikKayitlari } from "../degisiklik-kaydi/model.ts";
import { degisikligiKaydet } from "../degisiklik-kaydi/servis.ts";
import { yoneticiler } from "../ekip/model.ts";
import { musteriOnaylari } from "../musteri/model.ts";
import { siparisler } from "../siparis/model.ts";
import { aciklamayiTemizle } from "../urun/aciklama.ts";
import { isaretHatalari } from "./isaretler.ts";
import { yasalMetinSurumleri } from "./model.ts";
import {
  baslangicliSonSurum,
  gecerliYasalSurum,
  sablonSurumuAdi,
  type YasalBilgiDegerleri,
  type YasalMetinSurumu,
  yasalBilgiAdi,
  yasalBilgileriOku,
  yasalMetinBasligi,
  yasalMetinKilidiAl,
  yasalSablonu,
  yasalSurumuDoldur,
} from "./servis.ts";

const bilgiKodlari = Object.keys(yasalBilgiler) as YasalBilgi[];

// Şablonun bu sitede alınabilecek yeni sürümü var mı: metnin şablondan alınmış son sürümü (varsa) bugünkü şablondan
// eskiyse. Mağaza sahibi metni hiç şablondan almadıysa (yalnız kendi yazdıysa) da bugünkü şablon farklıdır.
export const sablonDurumu = (site: Site, kod: YasalMetinKodu, surumler: YasalMetinSurumu[]) => {
  const bugunku = sablonSurumuAdi(site, kod) ?? null;
  const sonSablon = surumler.filter((s) => s.kaynak === "sablon").at(-1)?.sablon_surumu ?? null;
  return { bugunku, yeniSurumVar: bugunku !== null && sonSablon !== null && sonSablon !== bugunku };
};

const surumleriOku = (vt: Veritabani, kod?: YasalMetinKodu) =>
  vt
    .select()
    .from(yasalMetinSurumleri)
    .where(kod === undefined ? undefined : eq(yasalMetinSurumleri.metin, kod))
    .orderBy(asc(yasalMetinSurumleri.metin), asc(yasalMetinSurumleri.sira));

export type YasalMetinSatiri = {
  kod: YasalMetinKodu;
  baslik: string;
  sira: number;
  kaynak: YasalMetinSurumu["kaynak"];
  zaman: Date;
  eksikler: YasalBilgi[];
  sablonunYeniSurumuVar: boolean;
};

// Listedeki metinler kayıt sırasıyla. Sürümü olmayan metnin şablonu burada yazılır; şablonu olmayan metin listede yok.
export const yasalMetinListesi = async (
  vt: Veritabani,
  site: Site,
): Promise<YasalMetinSatiri[]> => {
  for (const kod of yasalMetinKodlari) await gecerliYasalSurum(vt, site, kod);
  const [satirlar, degerler] = await Promise.all([surumleriOku(vt), yasalBilgileriOku(vt, site)]);
  return yasalMetinKodlari.flatMap((kod) => {
    const surumler = satirlar.filter((s) => s.metin === kod);
    const son = surumler.at(-1);
    if (son === undefined) return [];
    return [
      {
        kod,
        baslik: yasalMetinBasligi(site, kod),
        sira: son.sira,
        kaynak: son.kaynak,
        zaman: son.zaman,
        eksikler: yasalSurumuDoldur(site, son, degerler).eksikler,
        sablonunYeniSurumuVar: sablonDurumu(site, kod, surumler).yeniSurumVar,
      },
    ];
  });
};

export type YasalMetinAyrintisi = {
  kod: YasalMetinKodu;
  baslik: string;
  surum: Pick<YasalMetinSurumu, "kimlik" | "sira" | "kaynak" | "zaman" | "not">;
  // Bilgi işaretli metin (düzenleyici bunu kutulara çevirir).
  sablon: string;
  eksikler: YasalBilgi[];
  bilgiler: { bilgi: YasalBilgi; ad: string; deger: string | null; zorunlu: boolean }[];
  // Bugünkü şablonun sürümünün adı ve metnin şablonla aynı olup olmadığı.
  sablonSurumu: string | null;
  sablonlaAyni: boolean;
  sablonunYeniSurumuVar: boolean;
};

export const yasalMetinAyrintisi = async (
  vt: Veritabani,
  site: Site,
  kod: YasalMetinKodu,
): Promise<YasalMetinAyrintisi | null> => {
  const son = await gecerliYasalSurum(vt, site, kod);
  if (son === undefined) return null;
  const [surumler, degerler] = await Promise.all([
    surumleriOku(vt, kod),
    yasalBilgileriOku(vt, site),
  ]);
  const sablon = sablonDurumu(site, kod, surumler);
  const metindeGecenler = new Set([...son.sablon.matchAll(/\{\??([a-zA-Z]+)\}/g)].map((e) => e[1]));
  return {
    kod,
    baslik: yasalMetinBasligi(site, kod),
    surum: {
      kimlik: son.kimlik,
      sira: son.sira,
      kaynak: son.kaynak,
      zaman: son.zaman,
      not: son.not,
    },
    sablon: son.sablon,
    eksikler: yasalSurumuDoldur(site, son, degerler).eksikler,
    // Yalnız metinde geçen bilgiler (taslak): "Bilgi ekle" ile konan yenisi yayından sonra görünür.
    bilgiler: bilgiKodlari
      .filter((bilgi) => metindeGecenler.has(bilgi))
      .map((bilgi) => ({
        bilgi,
        ad: yasalBilgiAdi(site, bilgi),
        deger: bilgiDegeri(degerler, bilgi),
        zorunlu: yasalBilgiler[bilgi].zorunlu,
      })),
    sablonSurumu: sablon.bugunku,
    sablonlaAyni: son.kaynak === "sablon" && son.sablon_surumu === sablon.bugunku,
    sablonunYeniSurumuVar: sablon.yeniSurumVar,
  };
};

const bilgiDegeri = (degerler: YasalBilgiDegerleri, bilgi: YasalBilgi): string | null => {
  const deger = degerler[bilgi]?.trim() ?? "";
  return deger === "" ? null : deger;
};

// Mağaza sahibinin metni: biçimli metin temizliğinden geçer; boş, çok uzun ya da işareti bozuk metin alanın
// koduyla reddedilir.
export const yasalSablonuDenetle = (ham: string): string => {
  const sablon = aciklamayiTemizle(ham) ?? "";
  if (sablon === "") throw new BilinenHata("dogrulama", [{ alan: "sablon", kod: "too_small" }]);
  if (sablon.length > yasalMetinSiniri)
    throw new BilinenHata("dogrulama", [{ alan: "sablon", kod: "too_big" }]);
  const hatalar = isaretHatalari(sablon);
  if (hatalar.length > 0) {
    throw new BilinenHata(
      "dogrulama",
      hatalar.map((hata) => ({ alan: "sablon", ...hata })),
    );
  }
  return sablon;
};

const notuDenetle = (not: string | undefined): string | null => {
  const temiz = not?.trim() ?? "";
  if ([...temiz].length > yasalSurumNotuSiniri)
    throw new BilinenHata("dogrulama", [{ alan: "not", kod: "too_big" }]);
  return temiz === "" ? null : temiz;
};

// Yeni sürümü yazar. Ekranın gördüğü sürüm son sürüm değilse "cakisma". Mağaza sahibinin metni son sürümle aynıysa
// "dogrulama" (degisiklik-yok): not tek başına sürüm değildir, kaynağı şablon olan metin "değiştirildi" sayılmaz.
// Şablona dönüşte metin zaten bugünkü şablonsa hiçbir şey yazılmaz.
const yeniSurumYaz = async (
  vt: Veritabani,
  site: Site,
  kim: DegisikligiYapan,
  girdi: {
    kod: YasalMetinKodu;
    gorulen: string;
    sablon: string;
    kaynak: YasalMetinSurumu["kaynak"];
    sablonSurumu: string | null;
    not: string | null;
    islem: "yasal-metin.yayinlandi" | "yasal-metin.sablona-donuldu";
  },
): Promise<{ kimlik: string; sira: number }> =>
  vt.transaction(async (islem) => {
    await yasalMetinKilidiAl(islem, girdi.kod);
    const son = await baslangicliSonSurum(islem, site, girdi.kod);
    if (son === undefined) throw new BilinenHata("bulunamadi");
    if (son.kimlik !== girdi.gorulen) throw new BilinenHata("cakisma");
    if (girdi.kaynak === "magaza" && son.sablon === girdi.sablon) {
      throw new BilinenHata("dogrulama", [{ alan: "sablon", kod: "degisiklik-yok" }]);
    }
    if (
      son.sablon === girdi.sablon &&
      son.kaynak === girdi.kaynak &&
      son.sablon_surumu === girdi.sablonSurumu
    ) {
      return { kimlik: son.kimlik, sira: son.sira };
    }
    const [yazilan] = await islem
      .insert(yasalMetinSurumleri)
      .values({
        metin: girdi.kod,
        sira: son.sira + 1,
        sablon: girdi.sablon,
        kaynak: girdi.kaynak,
        sablon_surumu: girdi.sablonSurumu,
        not: girdi.not,
      })
      .returning({ kimlik: yasalMetinSurumleri.kimlik, sira: yasalMetinSurumleri.sira });
    if (yazilan === undefined) throw new Error("Yasal metnin sürümü yazılamadı.");
    await degisikligiKaydet(islem, {
      kim,
      islem: girdi.islem,
      kayit: { tur: "yasal-metin", kimlik: yazilan.kimlik },
      eski: { sira: son.sira, kaynak: son.kaynak },
      yeni: { metin: girdi.kod, sira: yazilan.sira, kaynak: girdi.kaynak },
    });
    return yazilan;
  });

export const yasalMetniYayinla = async (
  vt: Veritabani,
  site: Site,
  kim: DegisikligiYapan,
  girdi: { kod: YasalMetinKodu; gorulen: string; sablon: string; not?: string | undefined },
): Promise<{ kimlik: string; sira: number }> =>
  yeniSurumYaz(vt, site, kim, {
    kod: girdi.kod,
    gorulen: girdi.gorulen,
    sablon: yasalSablonuDenetle(girdi.sablon),
    kaynak: "magaza",
    sablonSurumu: null,
    not: notuDenetle(girdi.not),
    islem: "yasal-metin.yayinlandi",
  });

// Bugünkü şablonu yeni sürüm olarak yayınlar. Şablonu olmayan ülkede "bulunamadi".
export const yasalMetniSablonaDondur = async (
  vt: Veritabani,
  site: Site,
  kim: DegisikligiYapan,
  girdi: { kod: YasalMetinKodu; gorulen: string; not?: string | undefined },
): Promise<{ kimlik: string; sira: number }> => {
  const sablon = yasalSablonu(site, girdi.kod);
  const ad = sablonSurumuAdi(site, girdi.kod);
  if (sablon === undefined || ad === undefined) throw new BilinenHata("bulunamadi");
  return yeniSurumYaz(vt, site, kim, {
    kod: girdi.kod,
    gorulen: girdi.gorulen,
    sablon: sablon.html,
    kaynak: "sablon",
    sablonSurumu: ad,
    not: notuDenetle(girdi.not),
    islem: "yasal-metin.sablona-donuldu",
  });
};

export type YasalSurumSatiri = {
  kimlik: string;
  sira: number;
  kaynak: YasalMetinSurumu["kaynak"];
  sablonSurumu: string | null;
  zaman: Date;
  not: string | null;
  // Yayınlayan yöneticinin e-postası; sistemin yazdığı (ilk sürüm) ya da kapatılmış hesapta null.
  yayinlayan: string | null;
  onaySayisi: number;
};

// Sürüm geçmişi en yeni önce. Onay sayısı o sürüme verilen müşteri onayları ve o sürümle verilmiş siparişlerdir
// (ön bilgilendirme ve mesafeli satış, kart 0369; siparişe dönmemiş ödeme oturumu ve panelden girilen siparişte
// yöneticinin beyanı sayılmaz).
export const yasalSurumGecmisi = async (
  vt: Veritabani,
  site: Site,
  kod: YasalMetinKodu,
): Promise<YasalSurumSatiri[]> => {
  await gecerliYasalSurum(vt, site, kod);
  const surumler = await vt
    .select()
    .from(yasalMetinSurumleri)
    .where(eq(yasalMetinSurumleri.metin, kod))
    .orderBy(desc(yasalMetinSurumleri.sira));
  const kimlikler = surumler.map((s) => s.kimlik);
  if (kimlikler.length === 0) return [];
  const [yayinlayanlar, onaylar, siparisOnaylari] = await Promise.all([
    vt
      .select({ kayit: degisiklikKayitlari.kayit_kimligi, eposta: yoneticiler.eposta })
      .from(degisiklikKayitlari)
      .leftJoin(yoneticiler, eq(yoneticiler.kimlik, degisiklikKayitlari.kim_kimligi))
      .where(
        and(
          eq(degisiklikKayitlari.kayit_turu, "yasal-metin"),
          inArray(degisiklikKayitlari.kayit_kimligi, kimlikler),
        ),
      ),
    vt
      .select({ surum: musteriOnaylari.metin_surumu, sayi: count() })
      .from(musteriOnaylari)
      // Yalnız verilen onay sayılır: ticari ileti izninde "verilmedi" ve "geri alındı" satırları da vardır (kart 0371).
      .where(
        and(inArray(musteriOnaylari.metin_surumu, kimlikler), eq(musteriOnaylari.verildi, true)),
      )
      .groupBy(musteriOnaylari.metin_surumu),
    vt.execute<{ surum: string; sayi: number }>(
      sql`select onay->>'metinSurumu' as surum, count(*)::int as sayi
        from ${siparisler}, jsonb_array_elements(${siparisler.onaylar}) as onay
        where (onay->>'verildi')::boolean and not onay ? 'beyan'
          and onay->>'tur' in (${sql.join(
            siparisOnayTurKodlari.map((tur) => sql`${tur}`),
            sql`, `,
          )})
          and onay->>'metinSurumu' in (${sql.join(
            kimlikler.map((k) => sql`${k}`),
            sql`, `,
          )})
        group by 1`,
    ),
  ]);
  return surumler.map((s) => ({
    kimlik: s.kimlik,
    sira: s.sira,
    kaynak: s.kaynak,
    sablonSurumu: s.sablon_surumu,
    zaman: s.zaman,
    not: s.not,
    yayinlayan: yayinlayanlar.find((y) => y.kayit === s.kimlik)?.eposta ?? null,
    onaySayisi:
      (onaylar.find((o) => o.surum === s.kimlik)?.sayi ?? 0) +
      (siparisOnaylari.rows.find((o) => o.surum === s.kimlik)?.sayi ?? 0),
  }));
};

// Eski bir sürümün metni, sitenin bugünkü bilgileriyle dolu (onay anındaki aynen hâli onayın kopyasındadır);
// geçerli olduğu aralık bir sonraki sürümün zamanına kadardır. Başka metnin ya da olmayan sürüm null.
export const yasalSurumuOku = async (
  vt: Veritabani,
  site: Site,
  kod: YasalMetinKodu,
  kimlik: string,
): Promise<{ sira: number; html: string; baslangic: Date; bitis: Date | null } | null> => {
  const [surum] = await vt
    .select()
    .from(yasalMetinSurumleri)
    .where(and(eq(yasalMetinSurumleri.metin, kod), eq(yasalMetinSurumleri.kimlik, kimlik)));
  if (surum === undefined) return null;
  const [sonraki] = await vt
    .select({ zaman: yasalMetinSurumleri.zaman })
    .from(yasalMetinSurumleri)
    .where(and(eq(yasalMetinSurumleri.metin, kod), gt(yasalMetinSurumleri.sira, surum.sira)))
    .orderBy(asc(yasalMetinSurumleri.sira))
    .limit(1);
  const { html } = yasalSurumuDoldur(site, surum, await yasalBilgileriOku(vt, site));
  return { sira: surum.sira, html, baslangic: surum.zaman, bitis: sonraki?.zaman ?? null };
};

// Adresten ya da istekten gelen kodun kayıttaki bir metin olup olmadığı.
export const yasalMetinKoduMu = (kod: string): kod is YasalMetinKodu =>
  (yasalMetinKodlari as readonly string[]).includes(kod);
