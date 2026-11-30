// Ölçüm kodları ve çerez bandı (kart 0370, karar 0215, karar 0219). Ölçüm aracının hangi sayfada yüklenebileceği ve
// bandın görünüp görünmeyeceği yalnız buradaki kurallarla bulunur; vitrin, panel ve çerez politikası bunları kullanır.
//
// - Ölçüm aracı yalnız sitenin kendi adresinde yüklenebilir: tema demosunda ve deneme adresinde (sitenin asıl adresi
//   yokken ya da kutu deneme adresinden sunarken) hiç yüklenmez.
// - Bant site ayarına bağlıdır (cerezBandi): "olcum-varken" yüklenebilen bir araç varken, "acik" her zaman, "kapali"
//   hiçbir zaman. Bant görünmeyen sitede ziyaretçi izin veremez: araç hiç yüklenmez.
// - Mağaza sahibi yalnız aracın kimliğini girer; kalıbı kayıttadır (cekirdek/kayitlar/cerezler.ts). Kimlik boşsa
//   araç yoktur.

import type { MagazaAyarlari } from "../../ayar-semasi/ayarlar.ts";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import {
  type OlcumAraci,
  olcumAraciKodlari,
  olcumAraclari,
  type SecimliCerezGrubu,
  secimliCerezGruplari,
} from "../../kayitlar/cerezler.ts";
import type { DegisikligiYapan } from "../../kayitlar/degisiklik-islemleri.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { siteninServisi } from "../magaza-ayarlari/servis.ts";
import type { OlcumKodlariGirdisi } from "./olcum-semalari.ts";

export type OlcumKodlari = MagazaAyarlari["olcumKodlari"];

// Ölçüm aracı bu sitede yüklenebilir mi: tema demosu değil ve sitenin adresi deneme adresi değil.
export const olcumYuklenebilirMi = (site: Pick<Site, "ayarlar" | "kimlik">): boolean => {
  if (site.ayarlar.temaDemosu) return false;
  const adres = siteAdresi(site.kimlik);
  const deneme = site.kimlik.adresler.deneme?.replace(/\/+$/, "");
  return adres !== undefined && adres !== deneme;
};

export type OlcumDurumu = {
  // Bu sayfada yüklenebilecek araçlar (kimliği girilmiş ve site uygun).
  araclar: { arac: OlcumAraci; kimlik: string; grup: SecimliCerezGrubu }[];
  // Bandın ayarlar penceresinde sorulan gruplar: aracı olan gruplar.
  gruplar: SecimliCerezGrubu[];
  bantGorunur: boolean;
  // Kimliği girilmiş araçlar (site uygun olmasa da): panel ne girildiğini gösterir.
  girilenler: OlcumAraci[];
};

export const olcumDurumu = (
  site: Pick<Site, "ayarlar" | "kimlik">,
  kodlar: OlcumKodlari,
): OlcumDurumu => {
  const girilenler = olcumAraciKodlari.filter(
    (arac) => (kodlar[olcumAraclari[arac].alan] ?? "") !== "",
  );
  const bantAyari = site.ayarlar.cerezBandi;
  const uygun = olcumYuklenebilirMi(site) && bantAyari !== "kapali";
  const araclar = uygun
    ? girilenler.map((arac) => ({
        arac,
        kimlik: kodlar[olcumAraclari[arac].alan] ?? "",
        grup: olcumAraclari[arac].grup,
      }))
    : [];
  return {
    araclar,
    gruplar: secimliCerezGruplari.filter((grup) => araclar.some((a) => a.grup === grup)),
    bantGorunur: bantAyari === "acik" || (bantAyari === "olcum-varken" && araclar.length > 0),
    girilenler,
  };
};

// Panelin ölçüm kodları formu: boş alan aracı kaldırır; Google Analytics kimliği büyük harfe çevrilir. Kalıba
// uymayan kimlik alanın koduyla ("olcum-kimligi-bicimi") döner, hiçbir şey yazılmaz.
export const olcumKodlariniDegistir = async (
  vt: Veritabani,
  site: Site,
  kim: DegisikligiYapan,
  girdi: OlcumKodlariGirdisi,
): Promise<OlcumKodlari> => {
  const yeni: Record<string, string> = {};
  const hatalar: { alan: string; kod: string }[] = [];
  for (const arac of olcumAraciKodlari) {
    const { alan, kalip } = olcumAraclari[arac];
    const yazi = girdi[alan].trim().replace(/\s+/g, "");
    const deger = arac === "google-analytics" ? yazi.toUpperCase() : yazi;
    if (deger === "") continue;
    if (!kalip.test(deger)) hatalar.push({ alan, kod: "olcum-kimligi-bicimi" });
    else yeni[alan] = deger;
  }
  if (hatalar.length > 0) throw new BilinenHata("dogrulama", hatalar);
  const ayarlar = await siteninServisi(site).degistir(vt, kim, { olcumKodlari: yeni });
  return ayarlar.olcumKodlari;
};
