// Sitede hangi demo paketlerinin sunulduğu ve yayının sunucuya hangilerini götürdüğü (karar 0204, 0211). Kural tek
// yerdedir: Demolar ekranının servisi, site doğrulaması ve yayın komutu bunu okur. Dosyaya ve veritabanına dokunmaz.
import type { SiteAyarlari } from "../../ayar-semasi/ayarlar.ts";

type DemoAyarlari = Pick<
  SiteAyarlari,
  "demolarEkrani" | "temaDemosu" | "kullanilabilirDemolar" | "baslangicDemosu"
>;

// Demolar ekranı açık mı: altyapı sahibinin ayarı; tema demosunda (ziyaretçi yalnız gezer) her zaman kapalı. Panelin
// menüsü de bununla sorar (kart 0348).
export const demolarAcikMi = (ayarlar: DemoAyarlari): boolean =>
  ayarlar.demolarEkrani && !ayarlar.temaDemosu;

// Ekranın sunduğu paketler: liste verilmezse bütün paketler, verilirse yalnız listedekiler; sıra paketlerin sırasıdır.
// Sitenin diline, para birimine ya da saat dilimine uymayan paketi servis okurken ayrıca düşürür.
export const sunulanDemoKodlari = (
  ayarlar: DemoAyarlari,
  paketler: readonly string[],
): string[] => {
  const liste = ayarlar.kullanilabilirDemolar;
  return paketler.filter((kod) => liste === undefined || liste.includes(kod));
};

// Paket siteye uygun mu: dili, para birimi ve saat dilimi sitenin ayarıyla aynı olmalı (karar 0203); uymayan paket
// sunulmaz.
export const demoSiteyeUygunMu = (
  tanim: { dil?: unknown; paraBirimi?: unknown; saatDilimi?: unknown },
  ayarlar: Pick<SiteAyarlari, "dil" | "paraBirimi" | "saatDilimi">,
): boolean =>
  tanim.dil === ayarlar.dil &&
  tanim.paraBirimi === ayarlar.paraBirimi &&
  tanim.saatDilimi === ayarlar.saatDilimi;

// Yayının sunucuya götürdüğü paketler: başlangıç demosu ve ekranın sunduğu paketler. Site doğrulaması listede yazılı
// her kodun paketini aradığı için ekran kapalıyken de listedekiler gider; ekran kapalı ve liste yoksa yalnız başlangıç
// demosu gider.
export const yayinaGidenDemoKodlari = (
  ayarlar: DemoAyarlari,
  paketler: readonly string[],
): string[] => {
  const sunulabilir =
    demolarAcikMi(ayarlar) || ayarlar.kullanilabilirDemolar !== undefined
      ? sunulanDemoKodlari(ayarlar, paketler)
      : [];
  const baslangic = ayarlar.baslangicDemosu;
  return paketler.filter((kod) => kod === baslangic || sunulabilir.includes(kod));
};
