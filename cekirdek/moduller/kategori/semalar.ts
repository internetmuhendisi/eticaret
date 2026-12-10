// Kategori girdisinin ortak şemaları (kart 0077, karar 0063). Panelin ekranı ve uçlar aynı şemayı
// kullanır. Hata iletileri düz cümle değil koddur (kategoriHatalari); metni ekran çözer.
import { z } from "zod";
import { adresAdiKalibi, adresAdiUzunlugu } from "../../metinler/adres-adi.ts";
import type { MetinAnahtari } from "../../metinler/metin.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { kayitMetni } from "../degisiklik-kaydi/deger.ts";
import { aramaMotoruGirdisi } from "../gorunurluk/arama-alanlari.ts";

export const kategoriHatalari = [
  "kayda-uygun-degil",
  "adres-adi-bicimi",
  "adres-adi-tekrar",
  // Başka bir kaydın eski adresi: eski bağlantılar ona yönlenir (kart 0330, karar 0193).
  "adres-adi-eski",
  // Aynı üst kategorinin altında aynı adla iki kategori (büyük küçük harf ayrımsız).
  "ad-tekrar",
  // Üst kategori yok ya da silinmiş.
  "ust-gecersiz",
  // Kategori kendi altına ya da bir torununun altına taşınamaz.
  "dongu",
  // Silinen kategorinin bir alt kategorisi üste çıkınca orada aynı adlı bir kardeşle karşılaşıyor.
  "silmede-ad-tekrar",
  // Görsel yok, silinmiş, kendisi bir boyut ya da boyutları eksik (kart 0110).
  "gorsel-gecersiz",
  // Sıralama listesi üstün silinmemiş alt kategorilerinin tamamı değil: eksik, fazla ya da tekrarlı (kart 0261).
  "siralama-gecersiz",
] as const;
export type KategoriHatasi = (typeof kategoriHatalari)[number];

// Her hata kodunun ekran metni: eksik metin tür kontrolünde hata verir.
export const kategoriHataMetinleri = {
  "kayda-uygun-degil": "yonetim.kategori.hata.kayda-uygun-degil",
  "adres-adi-bicimi": "yonetim.kategori.hata.adres-adi-bicimi",
  "adres-adi-tekrar": "yonetim.kategori.hata.adres-adi-tekrar",
  "adres-adi-eski": "yonetim.kategori.hata.adres-adi-eski",
  "ad-tekrar": "yonetim.kategori.hata.ad-tekrar",
  "ust-gecersiz": "yonetim.kategori.hata.ust-gecersiz",
  dongu: "yonetim.kategori.hata.dongu",
  "silmede-ad-tekrar": "yonetim.kategori.hata.silmede-ad-tekrar",
  "gorsel-gecersiz": "yonetim.kategori.hata.gorsel-gecersiz",
  "siralama-gecersiz": "yonetim.kategori.hata.siralama-gecersiz",
} as const satisfies Record<KategoriHatasi, MetinAnahtari>;

const hata = (kod: KategoriHatasi) => kod;

const alanlar = {
  ad: kayitMetni(100),
  adresAdi: z.string().trim().max(adresAdiUzunlugu).regex(adresAdiKalibi, hata("adres-adi-bicimi")),
  aciklama: kayitMetni(10_000),
  // Üst kategorinin kimliği; null kategoriyi en üste koyar.
  ust: kimlikSemasi.nullable(),
  sira: z.int().min(0).max(9999),
  // Görselin dosya kimliği (kart 0110); null görseli kaldırır.
  gorsel: kimlikSemasi.nullable(),
};

// Yeni kategori. Verilmeyen adres adı addan üretilir, verilmeyen üst en üsttür, verilmeyen sıra
// kardeşlerin sonudur.
export const kategoriGirdisi = z.strictObject({
  ad: alanlar.ad,
  adresAdi: alanlar.adresAdi.optional(),
  aciklama: alanlar.aciklama.optional(),
  // Arama motoru başlığı ve açıklaması (kart 0470).
  ...aramaMotoruGirdisi,
  ust: alanlar.ust.default(null),
  sira: alanlar.sira.optional(),
  gorsel: alanlar.gorsel.default(null),
});
export type KategoriGirdisi = z.input<typeof kategoriGirdisi>;

// Değişiklik: yalnız verilen alan değişir. Üstün değişmesi taşımadır. Açıklamayı boşaltmak için null.
export const kategoriDegisikligi = z.strictObject({
  ad: alanlar.ad.optional(),
  adresAdi: alanlar.adresAdi.optional(),
  aciklama: alanlar.aciklama.nullable().optional(),
  ...aramaMotoruGirdisi,
  ust: alanlar.ust.optional(),
  sira: alanlar.sira.optional(),
  gorsel: alanlar.gorsel.optional(),
});
export type KategoriDegisikligi = z.input<typeof kategoriDegisikligi>;

// Uçların girdileri (kart 0261). Kategorinin alanları servis şemasıyla doğrulanır (kategoriGirdisi,
// kategoriDegisikligi): hata alanın adıyla ve kategorinin koduyla döner, uç yalnız zarfı denetler.
const kategoriNesnesi = z.record(z.string(), z.unknown());
export const kategoriEklemeSemasi = z.strictObject({ kategori: kategoriNesnesi });
export const kategoriDegisikligiSemasi = z.strictObject({
  kimlik: kimlikSemasi,
  kategori: kategoriNesnesi,
});
export const kategoriSilmeSemasi = z.strictObject({ kimlik: kimlikSemasi });
// Bir üstün altındaki kategorilerin yeni sırası; en üsttekiler için üst boştur.
export const kategoriSiralamaSemasi = z.strictObject({
  ust: kimlikSemasi.nullable(),
  kimlikler: z.array(kimlikSemasi).max(10_000),
});
