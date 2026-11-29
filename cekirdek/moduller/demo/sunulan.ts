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

// Paketin tanımından kuralın okuduğu alanlar; okunamayan tanım null.
export type DemoTanimOzeti = {
  kod?: unknown;
  dil?: unknown;
  paraBirimi?: unknown;
  saatDilimi?: unknown;
} | null;

// Listeye göre sunulan ve tanımı okunup siteye uyan paketler, sıralı. Anahtar paketin klasör adıdır; tanımın kodu
// klasörün adıyla aynı olmalı.
const sunulanUygunlar = (
  ayarlar: DemoAyarlari & Pick<SiteAyarlari, "dil" | "paraBirimi" | "saatDilimi">,
  tanimlar: Readonly<Record<string, DemoTanimOzeti>>,
): string[] =>
  sunulanDemoKodlari(ayarlar, Object.keys(tanimlar).sort()).filter((kod) => {
    const tanim = tanimlar[kod];
    return (
      tanim !== null &&
      tanim !== undefined &&
      tanim.kod === kod &&
      demoSiteyeUygunMu(tanim, ayarlar)
    );
  });

// Ekranın sunduğu paketler: ekran açıkken listeye göre sunulan ve siteye uyanlar (servisin sunulanTanimlar'ıyla aynı
// kural; servis tanımın bütün şemasını da okur).
export const ekraninSunduklari = (
  ayarlar: DemoAyarlari & Pick<SiteAyarlari, "dil" | "paraBirimi" | "saatDilimi">,
  tanimlar: Readonly<Record<string, DemoTanimOzeti>>,
): string[] => (demolarAcikMi(ayarlar) ? sunulanUygunlar(ayarlar, tanimlar) : []);

// Yayının sunucuya götürdüğü paketler (karar 0211), sıralı: başlangıç demosu ve
// - liste yazılmışsa listedekiler (ekran kapalıyken de: site doğrulaması listedeki her paketin varlığını ve siteye
//   uyduğunu denetler);
// - liste yoksa ekran açıkken siteye uyan bütün paketler, ekran kapalıyken hiçbiri.
// Başlangıç demosunun uyumunu site doğrulaması denetler, burada süzülmez.
export const yayinaGidenDemoKodlari = (
  ayarlar: DemoAyarlari & Pick<SiteAyarlari, "dil" | "paraBirimi" | "saatDilimi">,
  tanimlar: Readonly<Record<string, DemoTanimOzeti>>,
): string[] => {
  const paketler = Object.keys(tanimlar).sort();
  const sunulabilir =
    ayarlar.kullanilabilirDemolar !== undefined
      ? sunulanDemoKodlari(ayarlar, paketler)
      : demolarAcikMi(ayarlar)
        ? sunulanUygunlar(ayarlar, tanimlar)
        : [];
  return paketler.filter((kod) => kod === ayarlar.baslangicDemosu || sunulabilir.includes(kod));
};
