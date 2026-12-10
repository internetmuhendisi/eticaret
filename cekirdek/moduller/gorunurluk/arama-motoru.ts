// Arama motorlarına ne verildiğinin tek kuralı (kart 0372, karar 0222). Uygulamanın robots.txt'si ve site haritası
// bunu kullanır. Sunucudaki ön kapı kapalı adreste robots.txt'yi kendisi verir (sunucu/on-kapi/Caddyfile,
// "arama-kapali"); metni kapaliRobotsMetni ile aynıdır (testte). Ayar açıkken istek uygulamaya gelir.
import { siteHaritasiAdresi } from "../../kayitlar/arama-motoru.ts";
import { logoUcuYolu, urunGorseliYolu, vitrinGorseliYolu } from "../../kayitlar/gorsel-yollari.ts";
import { vitrinAdresleri } from "../../vitrin/adresler.ts";
import { panelAdresi } from "../../yonetim-paneli/adresler.ts";

// Asıl adres arama motorlarına açık mı (kural dizin.ts'te, ara katman da okur).
export { aramaMotorunaAcikMi } from "./dizin.ts";

// Açık sitede taranmayan yollar: panel, kapı, geliştirme, müşterinin hesabı ve oturumu, sepet, ödeme ve sipariş,
// arama sonuçları. Sayfaların çoğu ayrıca noindex taşır; robots.txt taramayı baştan keser.
export const taranmayanYollar = [
  panelAdresi,
  "/kapi/",
  "/gelistirme",
  vitrinAdresleri.giris,
  vitrinAdresleri.kayit,
  vitrinAdresleri.sifremiUnuttum,
  vitrinAdresleri.sifreYenile,
  vitrinAdresleri.hesabim,
  vitrinAdresleri.favoriler,
  vitrinAdresleri.sepet,
  vitrinAdresleri.odeme,
  vitrinAdresleri.siparisAlindi,
  vitrinAdresleri.siparisTakibi,
  vitrinAdresleri.havaleBildirimi,
  vitrinAdresleri.arama,
] as const;

// Kapının altında taranabilen görsel uçları: ürün görseli, vitrin görseli ve logo. Arama motoru sayfayı görselleriyle
// görür; en uzun eşleşen kural geçerlidir, "Allow" kapının "Disallow"unu bu yollarda açar.
export const taranabilenKapiYollari = [urunGorseliYolu, vitrinGorseliYolu, logoUcuYolu] as const;

export const kapaliRobotsMetni = "User-agent: *\nDisallow: /\n";

// Sitenin robots.txt'si. Kök, sitenin adresidir (siteAdresi): site haritasının adresi mutlak yazılır.
export const robotsMetni = (acik: boolean, kok: string): string =>
  acik
    ? [
        "User-agent: *",
        ...taranabilenKapiYollari.map((yol) => `Allow: ${yol}`),
        ...taranmayanYollar.map((yol) => `Disallow: ${yol}`),
        "",
        `Sitemap: ${kok}${siteHaritasiAdresi}`,
        "",
      ].join("\n")
    : kapaliRobotsMetni;
