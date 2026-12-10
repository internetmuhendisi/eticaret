// Olay notlarının kaydı (kart 0441, karar 0253, 0257; tarif planlar/olay-ani.md). Türler, önemler, tarifin genel
// adımları, bekçi kontrolünün olay türü ve notun sınırları tek yerde; tablo denetimleri, servis ve ekran buradan okur.
// Bu dosya başka bir şey içe aktarmaz (sayfalar ve testler de okur), yalnız kontrol kodunun türünü.

import {
  type OlayHaberiTuru,
  olayHaberiTurleri,
} from "../../cekirdek/kayitlar/yonetici-bildirimi.ts";
import type { KontrolKodu } from "../bekci/kontroller.ts";

export const olayTurleri = [
  "site-erisilemez",
  "yedek-prova",
  "hata-artisi",
  "satis-durdu",
  "sunucu-kaynagi",
  "koruma",
  "gizli-bilgi",
  "ana-sunucu",
] as const;
export type OlayTuru = (typeof olayTurleri)[number];

export const olayOnemleri = ["kritik", "yuksek", "dusuk"] as const;
export type OlayOnemi = (typeof olayOnemleri)[number];

// Tarifin genel adımları, sırasıyla. İşaretlemek elle yapılır; panel komut çalıştırmaz.
export const olayAdimlari = [
  "fark-et",
  "kapsam",
  "haber",
  "durdur",
  "duzelt",
  "dogrula",
  "kapat",
] as const;
export type OlayAdimi = (typeof olayAdimlari)[number];

// Mağaza sahibine verilen haberin türü ve kanalı (haberin kendisi kart 0442'dedir; burada yalnız kaydı).
// Türler sitenin ucuyla ortaktır (cekirdek/kayitlar/yonetici-bildirimi.ts).
export const haberTurleri = olayHaberiTurleri;
export type HaberTuru = OlayHaberiTuru;
// Panel satırının durumu: site yazdı, site kapalıydı (açılınca yazılır), yazılamaz (sitenin çekirdeği ucu taşımıyor
// ya da sitede alıcı yok). E-postayı gönderen: site ya da sahip paneli (site kapalıyken ya da sitenin göndericisi yok).
export const haberPanelDurumlari = ["yazildi", "bekliyor", "yok"] as const;
export type HaberPanelDurumu = (typeof haberPanelDurumlari)[number];
export const haberEpostaGonderenleri = ["site", "sahip-paneli"] as const;
export type HaberEpostaGondereni = (typeof haberEpostaGonderenleri)[number];
// Olayı kapatan (kart 0443): panelin ekranı ya da sunucu aracı. Veritabanının denetimi aynı listedir.
export const olayKapatanlari = ["panel", "sunucu-araci"] as const;
export type OlayKapatani = (typeof olayKapatanlari)[number];
export const haberKanallari = ["panel-ve-eposta", "eposta"] as const;
export type HaberKanali = (typeof haberKanallari)[number];

// Bekçi kontrolünün olay türü (tarifin tablosu). Tarifin tablosunda olmayan beş kontrol (sunucunun tarifi, arama motoru, bekçilerin
// kendisi, haftalık denetim, sahip e-postalarının teslimi) "koruma" türündedir: satış durmaz, bir koruma kaybolur.
export const kontrolunTuru: Record<KontrolKodu, OlayTuru> = {
  "site-acik": "site-erisilemez",
  kutular: "site-erisilemez",
  sertifika: "site-erisilemez",
  yedek: "yedek-prova",
  prova: "yedek-prova",
  zamanlayicilar: "yedek-prova",
  "hata-artisi": "hata-artisi",
  kuyruk: "satis-durdu",
  "hatali-isler": "satis-durdu",
  eposta: "satis-durdu",
  disk: "sunucu-kaynagi",
  bellek: "sunucu-kaynagi",
  islemci: "sunucu-kaynagi",
  tarif: "koruma",
  bekciler: "koruma",
  denetim: "koruma",
  "eposta-teslimi": "koruma",
  // Kapalı sitenin dizine açılması bir korumanın kaybıdır (kart 0473).
  "arama-motoru": "koruma",
};

// Tarifin önem basamakları (planlar/olay-ani.md "Olay türleri ve önem"). Önerilir, altyapı sahibi değiştirebilir.
// Satıştaki mağazada satışı durduran tür kritiktir, korumanın kaybı yüksektir; satışta olmayan sitede erişilemezlik
// yüksek, öteki düşüktür. Sunucunun kendi olayı satıştaki bir mağaza varken yüksek, yokken düşüktür.
const satisiDurduran: readonly OlayTuru[] = ["site-erisilemez", "satis-durdu", "hata-artisi"];
export const onemOnerisi = (tur: OlayTuru, { satista }: { satista: boolean }): OlayOnemi => {
  if (tur === "gizli-bilgi" || tur === "ana-sunucu") return "kritik";
  if (satista) return satisiDurduran.includes(tur) ? "kritik" : "yuksek";
  return tur === "site-erisilemez" ? "yuksek" : "dusuk";
};

export const olayAyari = {
  basligiEnUzun: 200,
  notAlaniEnUzun: 4000,
  // Bir olaya en çok bu kadar site yazılır.
  siteEnCok: 50,
};

// Notun kişisel veri denetimi: e-posta adresi ve telefon numarasına benzeyen yazı reddedilir. Telefon "+" ya da "0"
// ile başlayan, arada boşluk, tire ya da parantez olabilen 10–15 hanedir; tarih ve saat ("2026-12-07 10.12") ve kart
// numarası (0450) sayılmaz. Sipariş içeriği ve müşteri adı yazının kendisinden ayrılamaz, uyarıyla söylenir.
const epostaKalibi = /[\p{L}\d._%+'-]+@(?:[\p{L}\d-]+\.)+\p{L}{2,}/u;
const telefonKalibi = /(?:\+|(?<![\p{L}\d])0)\d[\d\s()-]{7,}\d/gu;
export const kisiselVeriVarMi = (metin: string): boolean => {
  if (epostaKalibi.test(metin)) return true;
  for (const eslesen of metin.matchAll(telefonKalibi)) {
    const haneler = eslesen[0].replace(/\D/g, "").length;
    if (haneler >= 10 && haneler <= 15) return true;
  }
  return false;
};
