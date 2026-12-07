// Panelin bildirim listesi ekran için, sunucuda (kart 0280, karar 0198): satırın başlığı, alt yazısı, ikonu,
// zamanı ve ilgili ekranın adresi sitenin biçimi ve metinleriyle burada kurulur. Kişisel bilgi satırda saklanmaz,
// okunurken kayıttan gelir: siparişte müşterinin adı kısaltılır (kişisel bilgisi silinmişse yoktur).
import type { PanelIkonAdi } from "../../../bilesenler/ikonlar/panel-sozlugu";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import type { Site } from "../../ayar-semasi/site-klasoru";
import type { PanelBildirimTuru } from "../../kayitlar/yonetici-bildirimi";
import { goreliZaman, takvimGunuYazisi } from "../../metinler/bicimleyici";
import { doldur } from "../../metinler/doldur";
import { type MetinAnahtari, metinOkuyucu } from "../../metinler/metin";
import { siteninBicimleyicisi } from "../../metinler/site-metni";
import { yoneticininYetkileri } from "../../moduller/ekip/servis";
import {
  type PanelBildirimSatiri,
  panelBildirimleriniOku,
} from "../../moduller/yonetici-bildirimi/panel";
import type { Veritabani } from "../../veritabani/baglanti";
import {
  demolarAdresi,
  demoSonucuAdresi,
  hataliIslerAdresi,
  panelAdresi,
  siparisAyrintisiAdresi,
  siparislerAdresi,
  urunEkraniAdresi,
  urunlerAdresi,
  yorumlarAdresi,
} from "../adresler";
import { isTuruAdi } from "../hatali-isler/is-turu";
import { kaynakMetni, odemeYazisi } from "../siparisler/metinler";

export type PanelBildirimi = {
  kimlik: string;
  baslik: string;
  alt: string;
  ikon: PanelIkonAdi;
  // ISO yazısı (makine) ve göreli yazısı (ekran).
  an: string;
  zaman: string;
  okundu: boolean;
  adres: string;
  // Kart 0403: satırın altında tam yazılan maddeler (sürüm bildiriminin yenilikleri); alt yazı tek satırda kesilir.
  maddeler?: string[];
};
export type PanelBildirimListesi = { okunmamis: number; bildirimler: PanelBildirimi[] };

export const bildirimIkonlari: Record<PanelBildirimTuru, PanelIkonAdi> = {
  "yeni-siparis": "paket",
  "havale-bildirimi": "havale",
  "iade-talebi": "iade",
  iptal: "iptal",
  stok: "urunler",
  yorum: "yorumlar",
  "kartla-odeme-uyusmazligi": "kart",
  "bekleyen-iade": "iade",
  demo: "demolar",
  "hatali-is": "uyari",
  "trendyol-ret": "uyari",
  "trendyol-siparis-ret": "uyari",
  surum: "bildirim",
  "olay-haberi": "uyari",
};

const anahtar = (yol: string) => `yonetim.bildirimler.${yol}` as MetinAnahtari;

export const panelBildiriminiKur = (
  satir: PanelBildirimSatiri,
  simdi: Date,
  site: Site = calisanSite(),
): PanelBildirimi => {
  const b = siteninBicimleyicisi(site.ayarlar);
  const metin = metinOkuyucu(site.ayarlar.dil);
  const ayrac = metin("yonetim.bildirimler.ayrac");
  const katil = (parcalar: (string | undefined)[]) =>
    parcalar.filter((p): p is string => p !== undefined && p !== "").join(ayrac);
  const siparis = satir.kayit?.tur === "siparis" ? satir.kayit : undefined;
  const numara = siparis?.numara ?? "";
  // Kişisel bilgisi silinmiş siparişte ad boştur: alt yazıda yer almaz.
  const ad = siparis === undefined ? "" : b.kisaAd(`${siparis.ad} ${siparis.soyad}`.trim());
  const tutar = (kurus: number) =>
    siparis === undefined || siparis.paraBirimi === site.ayarlar.paraBirimi ? b.para(kurus) : "";
  const ortak = {
    kimlik: satir.kimlik,
    ikon: bildirimIkonlari[satir.bildirim],
    an: satir.an.toISOString(),
    zaman: goreliZaman(satir.an, simdi, site.ayarlar),
    okundu: satir.okundu,
  };
  const siparisAdresi = numara === "" ? siparislerAdresi : siparisAyrintisiAdresi(numara);
  const baslik = (yol: string, degerler: Record<string, string> = {}) =>
    doldur(metin(anahtar(`baslik.${yol}`)), degerler);
  switch (satir.bildirim) {
    case "yeni-siparis":
      return {
        ...ortak,
        baslik: baslik("yeni-siparis", { numara }),
        alt: katil([
          ad,
          siparis === undefined ? undefined : tutar(siparis.toplam),
          siparis === undefined ? undefined : odemeYazisi(metin, siparis.odemeYontemi, null),
          // Kart 0389: dış satış kanalının siparişi kanalıyla, stoğu yetmediyse bunu da söyler.
          satir.ozet.kanal === undefined ? undefined : metin(kaynakMetni(satir.ozet.kanal)),
          satir.ozet.stokYetmedi === true ? metin("yonetim.bildirimler.stokYetmedi") : undefined,
        ]),
        adres: siparisAdresi,
      };
    case "havale-bildirimi":
      return {
        ...ortak,
        baslik: baslik("havale-bildirimi", { numara }),
        alt: katil([ad, tutar(satir.ozet.tutar)]),
        adres: siparisAdresi,
      };
    case "iade-talebi":
      return {
        ...ortak,
        baslik: baslik("iade-talebi", { numara }),
        alt: katil([
          ad,
          doldur(metin("yonetim.bildirimler.urunSayisi"), { sayi: b.sayi(satir.ozet.adet) }),
        ]),
        adres: siparisAdresi,
      };
    case "iptal":
      return {
        ...ortak,
        baslik: baslik("iptal", { numara }),
        alt: katil([ad, metin(anahtar(`iptalNedeni.${satir.ozet.neden}`))]),
        adres: siparisAdresi,
      };
    case "stok": {
      const birim = satir.kayit?.tur === "birim" ? satir.kayit : undefined;
      const urun =
        birim === undefined
          ? ""
          : birim.secim.length === 0
            ? birim.urunAdi
            : doldur(metin("yonetim.bildirimler.secimli"), {
                urun: birim.urunAdi,
                secim: birim.secim.join(metin("yonetim.bildirimler.secimAyiraci")),
              });
      return {
        ...ortak,
        baslik: baslik(`stok.${satir.ozet.tur}`, { urun }),
        alt: doldur(metin(anahtar(`stokAlt.${satir.ozet.tur}`)), {
          miktar: b.sayi(satir.ozet.miktar),
        }),
        adres: birim === undefined ? urunlerAdresi : urunEkraniAdresi(birim.urun),
      };
    }
    case "yorum":
      return {
        ...ortak,
        baslik: baslik("yorum"),
        alt: katil([
          satir.kayit?.tur === "yorum" ? satir.kayit.urunAdi : undefined,
          doldur(metin("yonetim.bildirimler.puan"), { puan: b.sayi(satir.ozet.puan) }),
        ]),
        adres: yorumlarAdresi,
      };
    case "kartla-odeme-uyusmazligi":
      return {
        ...ortak,
        baslik: baslik("kartla-odeme-uyusmazligi"),
        alt: katil([
          takvimGunuYazisi(site.ayarlar.dil, satir.ozet.gun, "kisa"),
          doldur(metin("yonetim.bildirimler.odemeSayisi"), { sayi: b.sayi(satir.ozet.sayi) }),
        ]),
        adres: siparislerAdresi,
      };
    case "bekleyen-iade":
      return {
        ...ortak,
        baslik: baslik("bekleyen-iade", { numara }),
        alt: metin(anahtar(`bekleyenIadeNedeni.${satir.ozet.neden}`)),
        adres: siparisAdresi,
      };
    case "demo":
      return {
        ...ortak,
        baslik: baslik(`demo.${satir.ozet.durum}`, { ad: satir.ozet.ad }),
        alt: metin(anahtar(`demoAlt.${satir.ozet.durum}`)),
        adres: satir.kayit?.tur === "demo" ? demoSonucuAdresi(satir.kayit.kimlik) : demolarAdresi,
      };
    case "trendyol-ret":
      return {
        ...ortak,
        baslik: baslik("trendyol-ret", { urun: satir.ozet.urun }),
        alt: metin("yonetim.bildirimler.trendyolRetAlt"),
        adres: satir.kayit?.tur === "urun" ? urunEkraniAdresi(satir.kayit.kimlik) : urunlerAdresi,
      };
    case "trendyol-siparis-ret":
      return {
        ...ortak,
        baslik: baslik("trendyol-siparis-ret", { numara }),
        alt: metin(anahtar(`trendyolSiparisRetAlt.${satir.ozet.tur}`)),
        adres: siparisAdresi,
      };
    case "surum":
      // Notu yazılmamış eski sürümlerde genel cümle (karar 0246).
      return {
        ...ortak,
        baslik: baslik("surum"),
        alt: "",
        // Aynı not iki sürümde yazılmışsa bir kez (zilde maddenin anahtarı metnidir).
        maddeler: [
          ...new Set(satir.ozet.notlar),
          ...(satir.ozet.notlar.length === 0 || satir.ozet.notsuz === true
            ? [metin("yonetim.bildirimler.surumGenel")]
            : []),
        ],
        adres: panelAdresi,
      };
    case "olay-haberi":
      // Kart 0442: konu başlıktır, metin satırın altında tam yazılır (paragraflar madde olur); etiket altyapının.
      return {
        ...ortak,
        baslik: satir.ozet.konu,
        alt: metin("yonetim.bildirimler.olayHaberiAlt"),
        maddeler: satir.ozet.metin
          .split(/\n\s*\n/)
          .map((p) => p.trim())
          .filter((p) => p !== ""),
        adres: panelAdresi,
      };
    case "hatali-is":
      return {
        ...ortak,
        baslik: baslik("hatali-is"),
        alt: isTuruAdi(metin, satir.ozet.tur),
        adres: hataliIslerAdresi,
      };
  }
};

export const panelBildirimListesi = async (
  vt: Veritabani,
  yonetici: string,
  site: Site = calisanSite(),
): Promise<PanelBildirimListesi> => {
  const yetkili = await yoneticininYetkileri(vt, yonetici);
  const { okunmamis, satirlar } = await panelBildirimleriniOku(vt, yonetici, yetkili);
  const simdi = new Date();
  return { okunmamis, bildirimler: satirlar.map((s) => panelBildiriminiKur(s, simdi, site)) };
};
