// Sabit sayfa girdisinin şemaları (kart 0273). Panelin ekranı, uçlar ve sitenin başlangıç dosyası aynı alanları
// kullanır. Hata iletileri koddur (sabitSayfaHatalari); metni ekran çözer.
import { z } from "zod";
import { sabitSayfaDurumlari, sabitSayfaSinirlari } from "../../kayitlar/sayfa.ts";
import { adresAdiKalibi, adresAdiUzunlugu } from "../../metinler/adres-adi.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { kayitMetni } from "../degisiklik-kaydi/deger.ts";
import { aramaAciklamasiSemasi, aramaBasligiSemasi } from "../gorunurluk/arama-alanlari.ts";

export const sabitSayfaHatalari = [
  "kayda-uygun-degil",
  "adres-adi-bicimi",
  // Silinmemiş başka bir sayfa bu adres adını kullanıyor.
  "adres-adi-tekrar",
  // Başka bir kaydın eski adresi: eski bağlantılar ona yönlenir (kart 0330, karar 0193).
  "adres-adi-eski",
  // Ekranın gördüğü sayfa arada değişti: hiçbir şey yazılmaz.
  "sayfa-degisti",
  "sayfa-siniri",
] as const;
export type SabitSayfaHatasi = (typeof sabitSayfaHatalari)[number];

// Kodların panel metinleri (ekran çözer).
export const sabitSayfaHataMetinleri = Object.fromEntries(
  sabitSayfaHatalari.map((kod) => [kod, `yonetim.sabitSayfa.hata.${kod}`]),
) as Record<SabitSayfaHatasi, `yonetim.sabitSayfa.hata.${SabitSayfaHatasi}`>;
const hata = (kod: SabitSayfaHatasi) => kod;

const adresAdi = z
  .string()
  .trim()
  .max(adresAdiUzunlugu)
  .regex(adresAdiKalibi, hata("adres-adi-bicimi"));

// Alanların kuralları tek yerdedir: uçlar, servis ve sitenin başlangıç dosyası (sayfa-baslangici.ts) bunları kullanır.
export const sabitSayfaAlanlari = {
  baslik: kayitMetni(sabitSayfaSinirlari.baslik),
  adresAdi,
  // Biçimli metin (HTML). Kayda girmez; vitrin yazarken temizler (aciklamayiTemizle). Boş olabilir.
  icerik: z.string().max(sabitSayfaSinirlari.icerik),
  // Arama motoru açıklaması ve başlığı: bütün kayıtların ortak kuralı (kart 0470). Boş yazı alanı boşaltır.
  aciklama: aramaAciklamasiSemasi,
  aramaBasligi: aramaBasligiSemasi,
  durum: z.enum(sabitSayfaDurumlari),
};

// Yeni sayfa. Verilmeyen adres adı başlıktan üretilir; durum verilmezse taslaktır.
export const sabitSayfaGirdisi = z.strictObject({
  baslik: sabitSayfaAlanlari.baslik,
  adresAdi: sabitSayfaAlanlari.adresAdi.optional(),
  icerik: sabitSayfaAlanlari.icerik.optional(),
  aciklama: sabitSayfaAlanlari.aciklama.optional(),
  aramaBasligi: sabitSayfaAlanlari.aramaBasligi.optional(),
  durum: sabitSayfaAlanlari.durum.default("taslak"),
});
export type SabitSayfaGirdisi = z.input<typeof sabitSayfaGirdisi>;

// Değişiklik: yalnız verilen alan değişir, null açıklamayı boşaltır.
export const sabitSayfaDegisikligi = z.strictObject({
  baslik: sabitSayfaAlanlari.baslik.optional(),
  adresAdi: sabitSayfaAlanlari.adresAdi.optional(),
  icerik: sabitSayfaAlanlari.icerik.optional(),
  aciklama: sabitSayfaAlanlari.aciklama.optional(),
  aramaBasligi: sabitSayfaAlanlari.aramaBasligi.optional(),
  durum: sabitSayfaAlanlari.durum.optional(),
});
export type SabitSayfaDegisikligi = z.input<typeof sabitSayfaDegisikligi>;

// Uçların zarfı: sayfanın alanları servisin şemasıyla doğrulanır (hata alanın adıyla ve kodla döner).
const nesne = z.record(z.string(), z.unknown());
export const sabitSayfaEklemeSemasi = z.strictObject({ sayfa: nesne });
// Ekranın gördüğü sayfanın son değişme anı (ISO): arada değişmişse sayfa-degisti.
export const sabitSayfaDegisikligiSemasi = z.strictObject({
  kimlik: kimlikSemasi,
  gorulen: z.iso.datetime({ offset: true }),
  sayfa: nesne,
});
export const sabitSayfaKimlikSemasi = z.strictObject({ kimlik: kimlikSemasi });
