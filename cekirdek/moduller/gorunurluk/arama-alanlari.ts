// Kaydın arama motoru başlığı ve açıklaması (kart 0470, karar 0266): ürün, kategori, marka, etiket, blog yazısı ve
// sabit sayfa (sabit sayfanın açıklaması kendi "aciklama" alanıdır) ile ana sayfanın mağaza ayarı aynı kuralı
// kullanır. Vitrin değeri yalnız sayfa-bilgisi.ts ile okur.
//
// - Değer düz metindir, tek satırdır: satır sonu, sekme ve ardışık boşluklar tek boşluğa çevrilir (arama sonucu da
//   böyle gösterir). Öteki denetim karakterleri ve kayda yazılamayan değer (e-posta, anahtar biçimi) modüllerin
//   ortak kodunu, "kayda-uygun-degil" alır: değer değişiklik kaydına girer.
// - Boş ya da yalnız boşluk null'a çevrilir: alan boşalır, vitrin kalıptan üretir. Uyarı sınırı (60 ve 160) panelin
//   işidir, kural yalnız en çok sınırını (120 ve 320) uygular.
import { z } from "zod";
import { aramaMotoruSinirlari } from "../../kayitlar/arama-motoru.ts";
import { kayitDegeriYasakMi, kayitMetniHatasi } from "../degisiklik-kaydi/deger.ts";

// Boşluklar çevrildikten sonra kalan denetim karakterleri.
const denetimKarakteri = /\p{Cc}/u;

const aramaMetni = (enCok: number) =>
  z
    .string()
    .transform((deger) => deger.replace(/\s+/g, " ").trim().normalize("NFC"))
    .pipe(
      z
        .string()
        // Uzunluk harf (kod noktası) sayısıdır: panelin sayacı ve veritabanının char_length'i gibi.
        .superRefine((deger, ctx) => {
          if (Array.from(deger).length > enCok) {
            ctx.addIssue({
              code: "too_big",
              origin: "string",
              maximum: enCok,
              inclusive: true,
              input: deger,
            });
          }
        })
        .refine((deger) => !denetimKarakteri.test(deger), kayitMetniHatasi)
        .refine((deger) => !kayitDegeriYasakMi(deger), kayitMetniHatasi),
    )
    .transform((deger) => (deger === "" ? null : deger));

// Girdide null ve boş yazı alanı boşaltır, verilmeyen alan değişmez.
export const aramaBasligiSemasi = aramaMetni(aramaMotoruSinirlari.baslik).nullable();
export const aramaAciklamasiSemasi = aramaMetni(aramaMotoruSinirlari.aciklama).nullable();

export const aramaMotoruGirdisi = {
  aramaBasligi: aramaBasligiSemasi.optional(),
  aramaAciklamasi: aramaAciklamasiSemasi.optional(),
};

// Okunan kaydın alanları: boşsa yok.
export type AramaMotoruBilgisi = { aramaBasligi?: string; aramaAciklamasi?: string };

// Ana sayfanın arama motoru başlığı ve açıklaması: mağaza sahibinin ayarı (anaSayfaAramaMotoru). Ayar veritabanında
// JSON'dur, boş alan yazılmaz; ikisi de boşsa ayar silinir (Mağaza bilgileri ekranı).
export const anaSayfaAramaMotoruSemasi = z.strictObject(aramaMotoruGirdisi).transform((deger) => ({
  ...(deger.aramaBasligi == null ? {} : { aramaBasligi: deger.aramaBasligi }),
  ...(deger.aramaAciklamasi == null ? {} : { aramaAciklamasi: deger.aramaAciklamasi }),
}));
