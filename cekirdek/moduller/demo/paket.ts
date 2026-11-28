// Demo paketinin içe aktarma için okunması (kart 0347, karar 0203, 0204). Paket cekirdek/demolar/<kod>/'dadır; her
// parçası site doğrulamasının aynı doğrulayıcısından, içe aktaran sitenin kurallarıyla (saat dilimi, vergi sınıfları,
// video siteleri, seçilen tema) geçer. Paketin biçimi kart 0345'tedir, burada değişmez.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  blogBaslangiciniDogrula,
  type DemoTanimi,
  demoKlasoru,
  demoTaniminiOku,
  duzenBaslangiciniDogrula,
  katalogBaslangiciniDogrula,
  katalogGorselleriniDogrula,
  kuponBaslangiciniDogrula,
  menuBaslangiciniDogrula,
  type Site,
  sayfaBaslangiciniDogrula,
} from "../../ayar-semasi/site-klasoru.ts";
import {
  type DemoGorseli,
  type DemoIcerikTuru,
  demoParcalari,
} from "../../kayitlar/demo-paketi.ts";
import { dosyaTurleri } from "../../kayitlar/dosya.ts";
import type { BaslangicDuzeni } from "../../vitrin/bolum-kutuphanesi/duzen.ts";
import { icerikTuru } from "../dosya/tur.ts";
import type { BlogBaslangici } from "../icerik/baslangic-semasi.ts";
import type { SayfaBaslangici } from "../icerik/sayfa-baslangici.ts";
import type { KuponBaslangici } from "../kampanya/baslangic-semasi.ts";
import type { MenuBaslangici } from "../menu/semalar.ts";
import type { KatalogBaslangici } from "../urun/baslangic-semasi.ts";

export type DemoPaketi = {
  tanim: DemoTanimi;
  katalog: KatalogBaslangici;
  // Görselin dosya adından diskteki yoluna (katalog, düzen ve blog kapakları).
  gorseller: Record<string, string>;
  sayfalar: SayfaBaslangici;
  menuler: MenuBaslangici;
  duzen: BaslangicDuzeni;
  blog: BlogBaslangici;
  kuponlar: KuponBaslangici;
};

// Sitenin klasörünün yanındaki paketlerin kodları (klasör adları), sıralı. Klasör yoksa boş.
export const demoKodlari = (siteKlasoru: string): string[] => {
  const kok = join(siteKlasoru, "..", "..", "cekirdek", "demolar");
  if (!existsSync(kok)) return [];
  return readdirSync(kok, { withFileTypes: true })
    .filter((girdi) => girdi.isDirectory() && !girdi.name.startsWith("."))
    .map((girdi) => girdi.name)
    .sort();
};

// Paketi içe aktaran sitenin kurallarıyla okur. tema: içe aktarmadan sonra geçerli olacak temanın kodu (düzen onunla
// denetlenir). Paket geçersizse hatalar döner; içe aktarma o zaman hiçbir şey yazmaz.
export const demoPaketiniOku = (
  siteKlasoru: string,
  kod: string,
  site: Site,
  tema: string,
): { gecerli: true; paket: DemoPaketi } | { gecerli: false; hatalar: string[] } => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(kod)) return { gecerli: false, hatalar: ["kod geçersiz."] };
  const klasor = demoKlasoru(siteKlasoru, kod);
  const tanim = demoTaniminiOku(klasor);
  if (!tanim.gecerli) return tanim;
  const hatalar: string[] = [];
  // Paket sitenin dilinde, para biriminde ve saat diliminde olmalı (karar 0203).
  for (const alan of ["dil", "paraBirimi", "saatDilimi"] as const) {
    if (tanim.deger[alan] !== site.ayarlar[alan]) {
      hatalar.push(`${alan}: paketin ${tanim.deger[alan]}, sitenin ${site.ayarlar[alan]}.`);
    }
  }
  const temaTanimi = site.temalar.find((t) => t.kod === tema);
  if (temaTanimi === undefined)
    hatalar.push(`tema: sitenin kullanabileceği temalarda yok: ${tema}.`);
  const katalog = katalogBaslangiciniDogrula(klasor, {
    saatDilimi: site.ayarlar.saatDilimi,
    vergi: site.vergiBaslangici,
    videoSiteleri: site.ayarlar.videoSiteleri,
  });
  const sayfalar = sayfaBaslangiciniDogrula(klasor);
  const blog = blogBaslangiciniDogrula(klasor, site.ayarlar.saatDilimi);
  if (!katalog.gecerli) hatalar.push(...katalog.hatalar);
  if (!sayfalar.gecerli) hatalar.push(...sayfalar.hatalar);
  if (!blog.gecerli) hatalar.push(...blog.hatalar);
  if (!katalog.gecerli || !sayfalar.gecerli || !blog.gecerli || temaTanimi === undefined) {
    return { gecerli: false, hatalar };
  }
  const menuler = menuBaslangiciniDogrula(klasor, katalog.deger, sayfalar.deger);
  const kuponlar = kuponBaslangiciniDogrula(klasor, katalog.deger, site.ayarlar.saatDilimi);
  const duzen = duzenBaslangiciniDogrula(klasor, temaTanimi, katalog.deger);
  if (!menuler.gecerli) hatalar.push(...menuler.hatalar);
  if (!kuponlar.gecerli) hatalar.push(...kuponlar.hatalar);
  if (!duzen.gecerli) hatalar.push(...duzen.hatalar);
  if (!menuler.gecerli || !kuponlar.gecerli || !duzen.gecerli) return { gecerli: false, hatalar };
  const gorseller = katalogGorselleriniDogrula(klasor, katalog.deger, duzen.deger, blog.deger);
  if (!gorseller.gecerli) return { gecerli: false, hatalar: [...hatalar, ...gorseller.hatalar] };
  if (hatalar.length > 0) return { gecerli: false, hatalar };
  return {
    gecerli: true,
    paket: {
      tanim: tanim.deger,
      katalog: katalog.deger,
      gorseller: gorseller.gorseller,
      sayfalar: sayfalar.deger,
      menuler: menuler.deger,
      duzen: duzen.deger,
      blog: blog.deger,
      kuponlar: kuponlar.deger,
    },
  };
};

// Demonun kartındaki içerik sayıları (kart 0348): paketin parçalarındaki kayıt sayıları. Ekran sık okur (iş sürerken
// sayfa yenilenir): paket doğrulanmadan sayılır, süreç başına bir kez (paketler yayınla değişir). Okunamayan ya da
// olmayan parça 0 sayılır; içe aktarma paketi ayrıca doğrular. Var olup okunamayan parçanın sayısı önbelleğe girmez:
// bir sonraki okumada yeniden denenir.
const sayimlar = new Map<string, Record<DemoIcerikTuru, number>>();
const okunamadi = Symbol("okunamadi");
const parcayiOku = (klasor: string, yol: string): unknown => {
  const tam = join(klasor, yol);
  if (!existsSync(tam)) return undefined;
  try {
    return JSON.parse(readFileSync(tam, "utf8"));
  } catch {
    return okunamadi;
  }
};
const uzunluk = (deger: unknown): number => (Array.isArray(deger) ? deger.length : 0);
const alan = (deger: unknown, ad: string): unknown =>
  typeof deger === "object" && deger !== null && Object.hasOwn(deger, ad)
    ? (deger as Record<string, unknown>)[ad]
    : undefined;

export const demoIcerikSayilari = (paketKlasoru: string): Record<DemoIcerikTuru, number> => {
  const bilinen = sayimlar.get(paketKlasoru);
  if (bilinen !== undefined) return bilinen;
  const parcalar = [
    demoParcalari.katalog,
    demoParcalari.blog,
    demoParcalari.sayfalar,
    demoParcalari.kuponlar,
  ].map((yol) => parcayiOku(paketKlasoru, yol));
  const [katalog, blog, sayfalar, kuponlar] = parcalar;
  const sayilar = {
    urun: uzunluk(alan(katalog, "urunler")),
    kategori: uzunluk(alan(katalog, "kategoriler")),
    blogYazisi: uzunluk(alan(blog, "yazilar")),
    sayfa: uzunluk(sayfalar),
    kupon: uzunluk(kuponlar),
  };
  if (!parcalar.includes(okunamadi)) sayimlar.set(paketKlasoru, sayilar);
  return sayilar;
};

// Paketin panelde gösterilen görseli (kart 0348): adı tanımdan, türü içeriğinden. Yalnız tanımın adlandırdığı dört görsel
// verilir; paketin öteki dosyaları bu yolla açılmaz. Türü tanınmıyorsa ya da okunamazsa undefined.
export const demoGorseliniOku = (
  paketKlasoru: string,
  tanim: DemoTanimi,
  gorsel: DemoGorseli,
): { icerik: Uint8Array; mime: string; etiket: string } | undefined => {
  const ad = gorsel === "onizleme" ? tanim.onizleme : tanim.gezinti[gorsel];
  let icerik: Uint8Array;
  try {
    icerik = readFileSync(join(paketKlasoru, demoParcalari.gorseller, ad));
  } catch {
    return undefined;
  }
  const tur = icerikTuru(icerik);
  if (tur === undefined) return undefined;
  return {
    icerik,
    mime: dosyaTurleri[tur].mime,
    etiket: createHash("sha256").update(icerik).digest("hex"),
  };
};
