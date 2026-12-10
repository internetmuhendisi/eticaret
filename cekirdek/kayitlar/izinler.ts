// İzinlerin tek kaydı (.claude/rules/yetki.md, karar 0040). Her modül kendi izinlerini izinler.ts
// dosyasında yazar, burada toplanır. Roller bu izinlerden oluşur. Liste belgede de yazar:
// cekirdek/moduller/ekip/izinler-ve-roller.md.
import { hataliIsIzinleri } from "../arka-plan-isleri/izinler.ts";
import { stokBildirimiIzinleri } from "../eklentiler/stoga-gelince-haber-ver/izinler.ts";
import { trendyolIzinleri } from "../eklentiler/trendyol-baglantisi/izinler.ts";
import { demoIzinleri } from "../moduller/demo/izinler.ts";
import { dosyaIzinleri } from "../moduller/dosya/izinler.ts";
import { duzenIzinleri } from "../moduller/duzen/izinler.ts";
import { ekipIzinleri } from "../moduller/ekip/izinler.ts";
import { etiketIzinleri } from "../moduller/etiket/izinler.ts";
import { favoriIzinleri } from "../moduller/favori/izinler.ts";
import { fiyatIzinleri } from "../moduller/fiyat/izinler.ts";
import { yonlendirmeIzinleri } from "../moduller/gorunurluk/izinler.ts";
import { icerikIzinleri } from "../moduller/icerik/izinler.ts";
import { kampanyaIzinleri } from "../moduller/kampanya/izinler.ts";
import { kategoriIzinleri } from "../moduller/kategori/izinler.ts";
import { magazaAyarlariIzinleri } from "../moduller/magaza-ayarlari/izinler.ts";
import { markaIzinleri } from "../moduller/marka/izinler.ts";
import { menuIzinleri } from "../moduller/menu/izinler.ts";
import { musteriIzinleri } from "../moduller/musteri/izinler.ts";
import { odemeIzinleri, odemeYontemiIzinleri } from "../moduller/odeme/izinler.ts";
import { ozellikIzinleri } from "../moduller/ozellik/izinler.ts";
import { raporIzinleri } from "../moduller/rapor/izinler.ts";
import { siparisIzinleri } from "../moduller/siparis/izinler.ts";
import { siteDurumuIzinleri } from "../moduller/site-durumu/izinler.ts";
import { stokIzinleri } from "../moduller/stok/izinler.ts";
import { temaIzinleri } from "../moduller/tema/izinler.ts";
import { urunIzinleri } from "../moduller/urun/izinler.ts";
import { vergiIzinleri } from "../moduller/vergi/izinler.ts";
import { yasalMetinIzinleri } from "../moduller/yasal-metinler/izinler.ts";
import { yorumIzinleri } from "../moduller/yorum/izinler.ts";
import type { Kapi } from "./kapi.ts";

// Hesap yalnız kendi kayıtlarını, ekibinin kayıtlarını ya da bütün kayıtları görür.
export const izinKapsamlari = ["kendi", "ekip", "tumu"] as const;
export type IzinKapsami = (typeof izinKapsamlari)[number];

// Müşteri izninin kapsamı yalnız "kendi" olabilir. Sahip girişinin izni bütün siteyi kapsar: istek sahip panelinin
// bu siteye özel anahtarıyla gelir (kart 0399).
export type IzinTanimi =
  | { giris: "musteri"; kapsam: "kendi" }
  | { giris: "yonetici"; kapsam: IzinKapsami }
  | { giris: "sahip"; kapsam: "tumu" };

export const modulIzinleri = {
  // Sitedeki görselleri görmek (kart 0261).
  dosya: dosyaIzinleri,
  duzen: duzenIzinleri,
  ekip: ekipIzinleri,
  etiket: etiketIzinleri,
  favori: favoriIzinleri,
  fiyat: fiyatIzinleri,
  // Hatalı arka plan işleri (kart 0059).
  "hatali-is": hataliIsIzinleri,
  // Blog yazıları (kart 0272).
  icerik: icerikIzinleri,
  kategori: kategoriIzinleri,
  // Kuponlar (kart 0313): kampanya modülünün izin adı.
  kupon: kampanyaIzinleri,
  "magaza-ayarlari": magazaAyarlariIzinleri,
  marka: markaIzinleri,
  menu: menuIzinleri,
  musteri: musteriIzinleri,
  odeme: odemeIzinleri,
  // Ödeme yöntemleri ve banka hesapları (kart 0214): ödeme modülünün ayrı izin adı.
  "odeme-yontemi": odemeYontemiIzinleri,
  ozellik: ozellikIzinleri,
  // Raporlar (kart 0317).
  rapor: raporIzinleri,
  siparis: siparisIzinleri,
  // Sitenin durum ucu, sahip girişi (kart 0399).
  "site-durumu": siteDurumuIzinleri,
  stok: stokIzinleri,
  // Eklenti (kart 0144, karar 0117).
  "stok-bildirimi": stokBildirimiIzinleri,
  trendyol: trendyolIzinleri,
  tema: temaIzinleri,
  // Demo içe aktarma (kart 0347).
  demo: demoIzinleri,
  urun: urunIzinleri,
  vergi: vergiIzinleri,
  // Yasal metinler (kart 0368).
  "yasal-metin": yasalMetinIzinleri,
  // Elle yönlendirmeler (kart 0472): görünürlük modülünün izin adı.
  yonlendirme: yonlendirmeIzinleri,
  yorum: yorumIzinleri,
} as const;

export const izinler = {
  ...demoIzinleri,
  ...dosyaIzinleri,
  ...duzenIzinleri,
  ...ekipIzinleri,
  ...etiketIzinleri,
  ...favoriIzinleri,
  ...fiyatIzinleri,
  ...hataliIsIzinleri,
  ...icerikIzinleri,
  ...kategoriIzinleri,
  ...kampanyaIzinleri,
  ...magazaAyarlariIzinleri,
  ...markaIzinleri,
  ...menuIzinleri,
  ...musteriIzinleri,
  ...odemeIzinleri,
  ...odemeYontemiIzinleri,
  ...ozellikIzinleri,
  ...raporIzinleri,
  ...siparisIzinleri,
  ...siteDurumuIzinleri,
  ...stokIzinleri,
  ...stokBildirimiIzinleri,
  ...temaIzinleri,
  ...trendyolIzinleri,
  ...urunIzinleri,
  ...vergiIzinleri,
  ...yasalMetinIzinleri,
  ...yonlendirmeIzinleri,
  ...yorumIzinleri,
} as const satisfies Record<string, IzinTanimi>;
export type IzinAdi = keyof typeof izinler;

// Bir girişin kullanabileceği izinler.
export type GirisIzni<Giris extends Kapi> = {
  [Ad in IzinAdi]: (typeof izinler)[Ad]["giris"] extends Giris ? Ad : never;
}[IzinAdi];

// Herkese açık girişteki uçların izin beyanı. Başka girişte kullanılamaz.
export const herkeseAcik = "herkese-acik";
export type HerkeseAcik = typeof herkeseAcik;
