// Yasal metinler (kart 0063, karar 0215, karar 0216). Metin ülkenin şablonundan (cekirdek/bolgeler/yasal/<ülke>.json)
// gelir ve mağaza bilgileriyle, satıcı bilgileriyle ve ayarlarla dolar. Şablon hukukçu onayından geçmemiş örnektir:
// doğruluğu mağaza sahibinin hukukçusuna bağlıdır. Mağaza sahibinin metni düzenlemesi ve sürümlerin veritabanında
// saklanması kart 0368'dedir.
//
// Kurallar:
// - Şablonda {bilgi} bilginin değeriyle (HTML'e kaçırılarak) dolar. Zorunlu bilgi boşsa yerinde köşeli parantezli adı
//   görünür ve metin eksik sayılır; {?bilgi}...{/} parçası bilgi boşsa hiç görünmez. Kayıtta olmayan bilgi adı hatadır.
// - Dolmuş metin vitrinin biçimli metin temizliğinden (aciklamayiTemizle) geçer. Şablonun bölüm başlıkları (h3)
//   sayfanın h1'inin altında h2 olur ve içindekiler için sırasıyla kimlik alır.
// - Metnin sürümü şablonun son sürümüdür ("<ülke>-<sürüm>"); onay kaydı bu sürümü yazar. Şablonun içeriği değişince
//   sürüm artar (testler/sablon.test.ts özeti karşılaştırır).

import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { adresYazisi } from "../../bolgeler/adres-yazisi.ts";
import trSablonlari from "../../bolgeler/yasal/tr.json" with { type: "json" };
import { type MusteriOnayTuru, musteriOnayTurleri } from "../../kayitlar/musteri-onaylari.ts";
import {
  type YasalBilgi,
  type YasalMetinKodu,
  yasalBilgiler,
  yasalMetinKodlari,
  yasalMetinler,
} from "../../kayitlar/yasal-metinler.ts";
import { doldur } from "../../metinler/doldur.ts";
import { type MetinAnahtari, metinOkuyucu } from "../../metinler/metin.ts";
import { siteninBicimleyicisi } from "../../metinler/site-metni.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { htmlKacir } from "../eposta/sablon.ts";
import { magazaninAdi, siteninMagazaAyarlari } from "../magaza-ayarlari/servis.ts";
import { aciklamayiTemizle, bicimliMetninDuzYazisi } from "../urun/aciklama.ts";

type SablonSurumu = { surum: number; tarih: string; ozet: string };
export type YasalSablon = { surumler: SablonSurumu[]; html: string };
type UlkeSablonlari = Record<YasalMetinKodu, YasalSablon>;

// Şablonu olan ülkeler. Yeni ülke <ülke kodu>.json dosyasıyla gelir ve buraya eklenir.
export const yasalSablonlar: Record<string, UlkeSablonlari> = {
  TR: trSablonlari as UlkeSablonlari,
};

// Sitenin şablonunun ülkesi: ilk satış ülkesi. Şablonu olmayan ülkede metin yoktur (site doğrulaması değil, açılış
// kontrolü bunu söyler).
export const sablonUlkesi = (site: Site): string | undefined => site.ayarlar.satisUlkeleri[0];

export const yasalSablonu = (site: Site, kod: YasalMetinKodu): YasalSablon | undefined => {
  const ulke = sablonUlkesi(site);
  return ulke === undefined ? undefined : yasalSablonlar[ulke]?.[kod];
};

const sonSurum = (sablon: YasalSablon): SablonSurumu => {
  const son = sablon.surumler.at(-1);
  if (son === undefined) throw new Error("Yasal metin şablonunun sürümü yok.");
  return son;
};

// Metnin sürümü: "<ülke>-<şablonun sürümü>". Şablon yoksa undefined.
export const yasalMetinSurumu = (site: Site, kod: YasalMetinKodu): string | undefined => {
  const sablon = yasalSablonu(site, kod);
  const ulke = sablonUlkesi(site);
  return sablon === undefined || ulke === undefined
    ? undefined
    : `${ulke.toLowerCase()}-${sonSurum(sablon).surum}`;
};

// Onay satırına yazılan sürüm (musteri-onaylari.ts). Şablonu olmayan ülkede "sablon-yok": gerçek mağaza o ülkede
// açılmaz (yasalMetinDurumu kırmızı), demo sitede kayıt yine yapılır ve satır şablonsuz olduğunu söyler.
export const sablonYokSurumu = "sablon-yok";
export const onayMetniSurumu = (site: Site, tur: MusteriOnayTuru): string => {
  const onay: { yasalMetin: YasalMetinKodu } | { metinSurumu: string } = musteriOnayTurleri[tur];
  return "metinSurumu" in onay
    ? onay.metinSurumu
    : (yasalMetinSurumu(site, onay.yasalMetin) ?? sablonYokSurumu);
};

export type YasalBilgiDegerleri = { [B in YasalBilgi]?: string | undefined };

const yasalBilgiKodlari = Object.keys(yasalBilgiler) as YasalBilgi[];
const bilgiAdiMi = (ad: string): ad is YasalBilgi => Object.hasOwn(yasalBilgiler, ad);
const kosulluParca = /\{\?([a-zA-Z]+)\}([\s\S]*?)\{\/\}/g;
const bilgiParcasi = /\{([a-zA-Z]+)\}/g;

// Şablonu bilgilerle doldurur. Döner: temizlenmiş HTML, başlıklar (içindekiler) ve eksik zorunlu bilgiler.
export const yasalMetniDoldur = (
  html: string,
  degerler: YasalBilgiDegerleri,
  bilgiEtiketi: (bilgi: YasalBilgi) => string,
): { html: string; basliklar: { kimlik: string; baslik: string }[]; eksikler: YasalBilgi[] } => {
  const eksikler = new Set<YasalBilgi>();
  const bilgi = (ad: string): YasalBilgi => {
    if (!bilgiAdiMi(ad)) throw new Error(`Yasal metin şablonunda kayıtta olmayan bilgi: ${ad}.`);
    return ad;
  };
  const dolu = (ad: YasalBilgi) => (degerler[ad] ?? "").trim() !== "";
  const kosulsuz = html.replace(kosulluParca, (_, ad: string, ic: string) =>
    dolu(bilgi(ad)) ? ic : "",
  );
  // İç içe ya da kapanmamış koşullu parça vitrine işaret olarak düşerdi: şablonun hatasıdır.
  if (/\{\?|\{\/\}/.test(kosulsuz))
    throw new Error("Yasal metin şablonunda kapanmamış koşullu parça.");
  const doldurulmus = kosulsuz.replace(bilgiParcasi, (_, ad: string) => {
    const b = bilgi(ad);
    if (dolu(b)) return htmlKacir(degerler[b] ?? "");
    if (yasalBilgiler[b].zorunlu) eksikler.add(b);
    return htmlKacir(`[${bilgiEtiketi(b)}]`);
  });
  const temiz = aciklamayiTemizle(doldurulmus) ?? "";
  const basliklar: { kimlik: string; baslik: string }[] = [];
  const kimlikli = temiz.replace(/<h3>([\s\S]*?)<\/h3>/g, (_, ic: string) => {
    const kimlik = `bolum-${basliklar.length + 1}`;
    basliklar.push({ kimlik, baslik: bicimliMetninDuzYazisi(ic) });
    return `<h2 id="${kimlik}">${ic}</h2>`;
  });
  return { html: kimlikli, basliklar, eksikler: yasalBilgiKodlari.filter((b) => eksikler.has(b)) };
};

// Bilgilerin değerleri: mağaza ayarlarından, satıcı bilgilerinden ve site ayarlarından, sitenin diliyle biçimlenmiş.
export const yasalBilgileriOku = async (
  vt: Veritabani,
  site: Site,
): Promise<YasalBilgiDegerleri> => {
  const metin = metinOkuyucu(site.ayarlar.dil);
  const bicim = siteninBicimleyicisi(site.ayarlar);
  const [ayarlar, ad] = await Promise.all([
    siteninMagazaAyarlari(vt, site),
    magazaninAdi(vt, site),
  ]);
  const satici = ayarlar.saticiBilgileri;
  const gun = (sayi: number, anahtar: MetinAnahtari) =>
    doldur(metin(anahtar), { gun: bicim.sayi(sayi) });
  return {
    magazaAdi: ad,
    saticiUnvani: satici?.unvan,
    saticiAdresi:
      ayarlar.magazaAdresi === undefined
        ? undefined
        : adresYazisi(ayarlar.magazaAdresi, bicim.ulkeAdi),
    telefon: ayarlar.iletisimTelefonu,
    eposta: ayarlar.iletisimEpostasi,
    vergiDairesi: satici?.vergiDairesi,
    vergiNumarasi: satici?.vergiNumarasi,
    mersisNumarasi: satici?.mersisNumarasi,
    ticaretSicilNumarasi: satici?.ticaretSicilNumarasi,
    kepAdresi: satici?.kepAdresi,
    siteAdresi: siteAdresi(site.kimlik),
    kargoyaVermeSuresi:
      ayarlar.kargoyaVermeSuresi === 0
        ? metin("vitrin.yasal.sure.ayniGun")
        : gun(ayarlar.kargoyaVermeSuresi, "vitrin.yasal.sure.isGunu"),
    iadeTalebiSuresi: gun(ayarlar.iadeTalebiSuresi, "vitrin.yasal.sure.gun"),
    iadeKargosu: metin(`vitrin.yasal.iadeKargosu.${ayarlar.iadeKargosu}`),
    // Boş liste boş yazıdır: çerez politikasının video bölümü görünmez.
    videoSiteleri: bicim.veListesi(
      site.ayarlar.videoSiteleri.map((kod) => metin(`vitrin.yasal.videoSitesi.${kod}`)),
    ),
    saklamaSuresi: doldur(metin("vitrin.yasal.sure.yil"), {
      yil: bicim.sayi(site.ayarlar.kisiselVeriSaklamaYili),
    }),
  };
};

export type YasalMetin = {
  kod: YasalMetinKodu;
  baslik: string;
  html: string;
  basliklar: { kimlik: string; baslik: string }[];
  surum: string;
  tarih: string;
  eksikler: YasalBilgi[];
};

export const yasalMetinBasligi = (site: Site, kod: YasalMetinKodu): string =>
  metinOkuyucu(site.ayarlar.dil)(`vitrin.yasal.metin.${kod}`);

// Bir metin, sitenin bilgileriyle dolu. Şablonu olmayan ülkede null.
export const yasalMetniOku = async (
  vt: Veritabani,
  site: Site,
  kod: YasalMetinKodu,
  degerler?: YasalBilgiDegerleri,
): Promise<YasalMetin | null> => {
  const sablon = yasalSablonu(site, kod);
  const surum = yasalMetinSurumu(site, kod);
  if (sablon === undefined || surum === undefined) return null;
  const metin = metinOkuyucu(site.ayarlar.dil);
  const dolu = yasalMetniDoldur(sablon.html, degerler ?? (await yasalBilgileriOku(vt, site)), (b) =>
    metin(`vitrin.yasal.bilgi.${b}`),
  );
  return {
    kod,
    baslik: yasalMetinBasligi(site, kod),
    surum,
    tarih: sonSurum(sablon).tarih,
    ...dolu,
  };
};

// Vitrinin adres adından metnin kodu.
export const adresAdindanYasalMetin = (adresAdi: string): YasalMetinKodu | undefined =>
  yasalMetinKodlari.find((kod) => yasalMetinler[kod].adresAdi === adresAdi);

// Metinlerin hazır olup olmadığı (yer tutucu kontrolü): her metnin eksik zorunlu bilgileri, şablonu olmayan metinler.
// Gerçek mağazada eksik bilgi ya da şablonu olmayan metin varsa kırmızıdır; demo sitede yalnız bilgi verir. Satışa
// açılıştan önceki kontrol (kart 0374) bunu çağırır.
export type YasalMetinDurumu = {
  metinler: { kod: YasalMetinKodu; eksikler: YasalBilgi[]; sablonYok: boolean }[];
  eksikBilgiler: YasalBilgi[];
  kirmizi: boolean;
};
export const yasalMetinDurumu = async (vt: Veritabani, site: Site): Promise<YasalMetinDurumu> => {
  const degerler = await yasalBilgileriOku(vt, site);
  const metinler = await Promise.all(
    yasalMetinKodlari.map(async (kod) => {
      const metin = await yasalMetniOku(vt, site, kod, degerler);
      return { kod, eksikler: metin?.eksikler ?? [], sablonYok: metin === null };
    }),
  );
  const eksik = new Set(metinler.flatMap((m) => m.eksikler));
  const eksikBilgiler = yasalBilgiKodlari.filter((b) => eksik.has(b));
  return {
    metinler,
    eksikBilgiler,
    kirmizi:
      site.kimlik.tur === "gercek" &&
      (eksikBilgiler.length > 0 || metinler.some((m) => m.sablonYok)),
  };
};
