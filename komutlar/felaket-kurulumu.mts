// Yedeklerden sunucu kurmanın tarifi (kart 0445, plan planlar/felaket-kurulumu.md, tarif planlar/felaket-provasi.md).
// Bu dosya yalnız tanım ve saf işlev taşır: kipler, hedef sunucu, adımlar, gizli kopyanın süzgeci, durum dosyası ve
// sitelerin çekirdek kaydı. Yürütücü komutlar/felaket-kur.mts'tir.
//
// İki kip:
// - prova: geçici sunucu, geçici adresler (*.felaket.<altyapı alanı>, karar 0253), dış etkiler kapalı;
// - gercek: ana sunucunun yerine geçen sunucu, asıl adresler, onaylı adımlar.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { etkinYigini, type YayinKaydi } from "../sahip-paneli/sunucu-kayitlari.ts";
import { altyapiAlanAdi } from "./on-kapi.mts";
import { sahipAdi } from "./sahip-paneli-adlari.mts";
import {
  felaketKayitDosyasi,
  felaketSunucuAdlari,
  kok,
  type SunucuTanimi,
  sunucuTanimi,
} from "./sunucu.mts";
import { bilgiyiBul } from "./sunucudaki-bilgiler.mts";

export const felaketKipleri = ["prova", "gercek"] as const;
export type FelaketKipi = (typeof felaketKipleri)[number];
export const felaketKipiMi = (deger: string): deger is FelaketKipi =>
  (felaketKipleri as readonly string[]).includes(deger);

// Provanın adresleri: her site <kod adı>.felaket.<alan>, sahip paneli sahip.felaket.<alan>. Joker kayıt provanın
// başında eklenir, sonunda silinir (kullanıcının şartları, kart 0446).
export const felaketAlani = `felaket.${altyapiAlanAdi}`;
export const felaketSiteAdresi = (kodAdi: string): string => `${kodAdi}.${felaketAlani}`;
export const felaketSahipAdresi = `sahip.${felaketAlani}`;

// Sunucunun gizli olmayan kaydı ana sunucununkinden ayrı dosyadadır (kayitDosyasiniSec): prova ana sunucunun kaydına
// hiç yazılmaz.
export { felaketKayitDosyasi };

// Silme koruması provada açılmaz (sunucu prova bitince kaldırılır), gerçek kurulumda açılır.
export type FelaketSunucusuTanimi = SunucuTanimi & { silmeKorumasi: boolean };

// Gerçek felakette yer duruma göredir (kullanıcı kararı, 2026-12-08, karar 0260): ana sunucunun veri merkezi
// ayaktaysa orada, değilse öteki Alman veri merkezinde açılır.
export const gercekKonum = (anaVeriMerkeziAyakta: boolean): string =>
  anaVeriMerkeziAyakta ? sunucuTanimi.konum : sunucuTanimi.konum === "fsn1" ? "nbg1" : "fsn1";

export const felaketSunucusuTanimi = (
  kip: FelaketKipi,
  konum = kip === "prova" ? "nbg1" : sunucuTanimi.konum,
): FelaketSunucusuTanimi => ({
  ...sunucuTanimi,
  ad: felaketSunucuAdlari[kip],
  konum,
  // Provanın duvarı kendisinindir: kaldırılırken ana sunucunun duvarına dokunulmaz.
  duvarAdi: kip === "prova" ? "altyapi-felaket-prova-duvar" : sunucuTanimi.duvarAdi,
  silmeKorumasi: kip === "gercek",
});

// --- Gizli kopyanın süzgeci (karar 0259) ---

// Provada yalnız bunlar kurulur (izin listesi): yeni bir dış hizmet anahtarı kendiliğinden dışarıda kalır. İki aşamalı
// giriş anahtarı kurulu yöneticilerin girişini açar, ana anahtar sahip panelinin sitelere sorusunu, kayıtlar sitelerin
// çekirdek kaydını verir.
const provadaKurulanlar = [
  /^gizli\/[a-z]+\/[^/]+\/iki_asama_anahtari$/,
  /^gizli\/[a-z]+\/[^/]+\/sahip_ana_anahtari$/,
  /^yayin\/[a-z]+\/[^/]+\/kayit\.jsonl$/,
  /^sahip\/kayit\.jsonl$/,
  /^okuma\/guncelleme\/[a-z]+\/[^/]+\.jsonl$/,
];

// "etkin" hiçbir kipte kurulmaz: var olmayan kutuyu gösterir, yayın onu yeniden yazar.
const hicKurulmayanlar = [/(^|\/)etkin$/];

export const gizliKopyadanKurulurMu = (kip: FelaketKipi, yol: string, ortam: string): boolean => {
  if (yol.includes("..") || yol.startsWith("/")) return false;
  // Gizli kopyanın listesinde olmayan dosya (eski ya da bozuk paket) kurulmaz.
  if (bilgiyiBul(yol, ortam)?.kaynak !== "gizli-kopya") return false;
  if (hicKurulmayanlar.some((k) => k.test(yol))) return false;
  if (kip === "gercek") return true;
  return provadaKurulanlar.some((k) => k.test(yol));
};

// --- Adımlar ---

export type FelaketAdimi = {
  kod: string;
  ad: string;
  kipler: readonly FelaketKipi[];
  // Gerçek kipte onay ister (dışarıyı değiştirir).
  onayli?: true;
};

// Sıra tarifinkidir, bir farkla: adresler yayından önce gelir (yayının dışarıdan sağlık denetimi ve asıl adres kilidi
// adresin yeni sunucuya çözülmesini ister). Gizli kopya sahip panelinden ve gizli bilgi üretiminden önce gelir: yoksa
// yeni anahtar üretilirdi (kart 0054).
export const felaketAdimlari: readonly FelaketAdimi[] = [
  { kod: "sunucu", ad: "Sunucu açılır ve temel kurulum", kipler: felaketKipleri },
  { kod: "gizli-kopya", ad: "Gizli kopya açılır, süzülür, kurulur", kipler: felaketKipleri },
  { kod: "veritabani", ad: "Veritabanı ortamı ve üretilen gizli bilgiler", kipler: felaketKipleri },
  { kod: "adresler", ad: "Ön kapı ve adresler", kipler: felaketKipleri, onayli: true },
  { kod: "hata-izleme", ad: "Hata izleme (boş)", kipler: felaketKipleri },
  { kod: "sahip-paneli", ad: "Sahip panelinin veritabanı ve yayını", kipler: felaketKipleri },
  { kod: "siteler", ad: "Sitelerin veritabanı ve dosyaları", kipler: felaketKipleri },
  { kod: "cekirdekler", ad: "Sitelerin çekirdeği ve yayını", kipler: felaketKipleri },
  { kod: "dogrulama", ad: "Doğrulama ve denetim", kipler: felaketKipleri },
  {
    kod: "baglama",
    ad: "Bekçiler, gece yedeği ve prova sunucusu yeni sunucuya",
    kipler: ["gercek"],
    onayli: true,
  },
];

export const kipinAdimlari = (kip: FelaketKipi): FelaketAdimi[] =>
  felaketAdimlari.filter((a) => a.kipler.includes(kip));

// --- Durum dosyası (kesilmeye dayanıklılık) ---

export type AdimSonucu = { bitti: string; sureMs: number };
export type FelaketDurumu = {
  kip: FelaketKipi;
  baslangic: string;
  adimlar: Record<string, AdimSonucu>;
  // Adımın içinde bitmiş siteler (site adımları site site sürer).
  siteler: Record<string, Record<string, AdimSonucu>>;
};

export const felaketDurumDosyasi = (kip: FelaketKipi, klasor = join(kok, "sunucu", "olusan")) =>
  join(klasor, `felaket-${kip}.json`);

export const yeniDurum = (kip: FelaketKipi, simdi: Date): FelaketDurumu => ({
  kip,
  baslangic: simdi.toISOString(),
  adimlar: {},
  siteler: {},
});

export const durumuOku = (
  kip: FelaketKipi,
  dosya = felaketDurumDosyasi(kip),
): FelaketDurumu | null => {
  if (!existsSync(dosya)) return null;
  const durum = JSON.parse(readFileSync(dosya, "utf8")) as FelaketDurumu;
  if (durum.kip !== kip) throw new Error(`${dosya} başka kipin durumu (${durum.kip}).`);
  return durum;
};

export const durumuYaz = (durum: FelaketDurumu, dosya = felaketDurumDosyasi(durum.kip)): void =>
  writeFileSync(dosya, `${JSON.stringify(durum, null, 2)}\n`);

// Sıradaki adım: kipin adımlarından bitmemiş ilki; hepsi bittiyse undefined.
export const siradakiAdim = (durum: FelaketDurumu): FelaketAdimi | undefined =>
  kipinAdimlari(durum.kip).find((a) => !durum.adimlar[a.kod]);

export const adimiBitir = (
  durum: FelaketDurumu,
  kod: string,
  baslangic: number,
  simdi: number,
): FelaketDurumu => ({
  ...durum,
  adimlar: {
    ...durum.adimlar,
    [kod]: { bitti: new Date(simdi).toISOString(), sureMs: simdi - baslangic },
  },
});

export const siteyiBitir = (
  durum: FelaketDurumu,
  adim: string,
  site: string,
  baslangic: number,
  simdi: number,
): FelaketDurumu => ({
  ...durum,
  siteler: {
    ...durum.siteler,
    [adim]: {
      ...(durum.siteler[adim] ?? {}),
      [site]: { bitti: new Date(simdi).toISOString(), sureMs: simdi - baslangic },
    },
  },
});

// --- Sitelerin çekirdek kaydı ---

// Sitenin felaketten önce trafiği alan yayını: gizli kopyadaki yayın kaydının etkin yığınının üstü (karar 0252'nin
// eski sürüm yolu bu kaydı üretir). Kayıt yoksa ya da hiç başarılı yayın yoksa undefined: site yayınlanmamıştır.
export const etkinYayin = (kayitlar: YayinKaydi[]): YayinKaydi | undefined => {
  const no = etkinYigini(kayitlar).at(-1);
  if (no === undefined) return undefined;
  return kayitlar.find((k) => k.no === no && k.tur === "yayin" && k.sonuc === "basarili");
};

// --- Sitelerin planı ---

export type DepoDosyasi = { ad: string; boyut: number };

// En yeni sağlam yedek: adı gece işinin biçiminde, boyutu sıfırdan büyük; yedeğin anının özeti olan (karar 0240)
// özetsizden önce gelir. Sağlamlığı geri yükleme özetle karşılaştırarak ölçer; burada yalnız seçilir.
const yedekAdi = /^\d{8}T\d{6}Z-[a-z-]+\.dump\.age$/;
export const yedegiSec = (
  dosyalar: DepoDosyasi[],
  ozetler: string[],
): { ad: string; ozetli: boolean } | undefined => {
  const yedekler = dosyalar
    .filter((d) => yedekAdi.test(d.ad) && d.boyut > 0)
    .map((d) => d.ad)
    .sort();
  const ozetli = yedekler.findLast((ad) => ozetler.includes(ad));
  if (ozetli) return { ad: ozetli, ozetli: true };
  const son = yedekler.at(-1);
  return son ? { ad: son, ozetli: false } : undefined;
};

export type SitePlani = {
  ortam: string;
  kodAdi: string;
  yedek: { ad: string; ozetli: boolean } | undefined;
  // Sahip panelinin çekirdeği yayını kendi kaydındandır; site hiç yayınlanmadıysa undefined.
  // kayit çekirdeğin, siteKaydi site klasörünün kaydıdır (eski sürümün yayınında ayrıdır, karar 0252).
  cekirdek: { no: number; kayit: string; siteKaydi: string; surum: string } | undefined;
};

export const sitePlani = (g: {
  ortam: string;
  kodAdi: string;
  dosyalar: DepoDosyasi[];
  ozetler: string[];
  kayitlar: YayinKaydi[];
}): SitePlani => {
  const yayin = etkinYayin(g.kayitlar);
  return {
    ortam: g.ortam,
    kodAdi: g.kodAdi,
    yedek: yedegiSec(g.dosyalar, g.ozetler),
    cekirdek: yayin
      ? {
          no: yayin.no,
          kayit: yayin.kayit,
          siteKaydi: (yayin as YayinKaydi & { siteKaydi?: string }).siteKaydi ?? yayin.kayit,
          surum: yayin.surum,
        }
      : undefined,
  };
};

// Sitenin planındaki eksik: yedeği yoksa kurulamaz; yedeği var ama yayın kaydı yoksa veritabanı açılır, çekirdeği
// yayınlanamaz (hiç yayınlanmamış site, kurulumdan sonra elle yayınlanır).
export const planHatalari = (planlar: SitePlani[]): string[] =>
  planlar.flatMap((p) => {
    const ad = `${p.ortam}/${p.kodAdi}`;
    if (!p.yedek) return [`${ad}: ikinci kopyada yedeği yok`];
    return p.cekirdek ? [] : [`${ad}: gizli kopyada yayın kaydı yok, çekirdeği yayınlanamaz`];
  });

export const planSatirlari = (
  kip: FelaketKipi,
  tanim: FelaketSunucusuTanimi,
  gizliKopya: string,
  planlar: SitePlani[],
): string[] => [
  `Kip         ${kip === "prova" ? "prova (dış etkiler kapalı)" : "gerçek felaket"}`,
  `Sunucu      ${tanim.ad}, ${tanim.tip}, ${tanim.konum}, silme koruması ${tanim.silmeKorumasi ? "açık" : "kapalı"}`,
  `Gizli kopya ${gizliKopya}`,
  "Adımlar",
  ...kipinAdimlari(kip).map(
    (a, i) => `  ${i + 1}. ${a.ad}${a.onayli && kip === "gercek" ? " (onaylı)" : ""}`,
  ),
  "Siteler",
  ...planlar.map((p) => {
    const adres =
      kip === "prova"
        ? ` → https://${p.kodAdi === sahipAdi ? felaketSahipAdresi : felaketSiteAdresi(p.kodAdi)}`
        : "";
    const yedek = p.yedek ? `${p.yedek.ad}${p.yedek.ozetli ? "" : " (özetsiz)"}` : "YEDEK YOK";
    const cekirdek = p.cekirdek
      ? `${p.cekirdek.surum} (${p.cekirdek.kayit.slice(0, 8)}, yayın ${p.cekirdek.no})`
      : "yayın kaydı yok";
    return `  ${p.ortam}/${p.kodAdi}: yedek ${yedek}, çekirdek ${cekirdek}${adres}`;
  }),
];
