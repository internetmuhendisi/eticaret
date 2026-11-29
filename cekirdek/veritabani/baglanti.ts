// Sitenin veritabanı bağlantısı (karar 0022). Adres gizli bilgidir ve yalnız gizliBilgi() ile
// okunur: bilgisayarda .env'deki VERITABANI_ADRESI, sunucuda gizli bilgi dosyası (karar 0031).
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { gizliBilgi } from "../ayar-semasi/gizli-bilgi.ts";
import { hatayiKaydet } from "../izleme/hata-katmani.ts";
import { VeritabaniSoketi } from "./soket.ts";

export type Veritabani = NodePgDatabase & { $client: import("pg").Pool };
// Bir veritabanı işleminin içi. Birlikte olması gereken yazmalar bunu ister.
export type VeritabaniIslemi = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];

let veritabani: Veritabani | undefined;

export const veritabaniAdresi = (): string => gizliBilgi("VERITABANI_ADRESI");

// Komutların güvencesi: adres verilen siteye ait değilse null döner, başka sitenin veritabanına dokunulmaz.
// Bozuk adres de null döner: URL hatası adresi, yani şifreyi iletisinde taşır.
export const siteninAdresi = (kodAdi: string): string | null => {
  const ad = siteVeritabaniAdi(kodAdi);
  let adres: URL;
  try {
    adres = new URL(veritabaniAdresi());
  } catch {
    return null;
  }
  const uyuyor =
    decodeURIComponent(adres.username) === ad && decodeURIComponent(adres.pathname.slice(1)) === ad;
  return uyuyor ? adres.href : null;
};

// Veritabanına ulaşılamazsa istek bu süreden sonra hatayla biter, uygulama beklemede kalmaz.
const baglantiZamanAsimi = 5_000;

// Veritabanı kesilince havuzun her boş bağlantısı aynı anda ayrı hata verir (sunucuda ölçüldü: 20).
// Hepsi günlüğe yazılır; hata izleme aracına bu süre içinde yalnız ilki gider (kart 0361).
export const havuzHatasiPenceresi = 60_000;

export const baglan = (adres: string): Veritabani => {
  const veritabani = drizzle({
    connection: {
      connectionString: adres,
      connectionTimeoutMillis: baglantiZamanAsimi,
      // Ad ortak işçi havuzunu kullanmadan çözülür (soket.ts, karar 0213).
      stream: () => new VeritabaniSoketi(),
    },
  });
  // Veritabanı kapanınca boştaki bağlantılar hata verir. Dinleyici olmazsa bu hata uygulamayı
  // düşürür; dinleyiciyle bağlantı atılır, sonraki istek yeniden bağlanmayı dener.
  let sonGonderim = Number.NEGATIVE_INFINITY;
  veritabani.$client.on("error", (hata) => {
    const simdi = Date.now();
    const izlemeAracina = simdi - sonGonderim >= havuzHatasiPenceresi;
    if (izlemeAracina) sonGonderim = simdi;
    hatayiKaydet(hata, { kaynak: "veritabani-havuzu" }, "hata", { izlemeAracina });
  });
  return veritabani;
};

// Bağlantı havuzu. İlk kullanımda açılır. Next.js ara katmanı ayrı pakettir, kendi havuzunu açar
// (karar 0042).
export const siteninVeritabani = (): Veritabani => {
  veritabani ??= baglan(veritabaniAdresi());
  return veritabani;
};

export const baglantiyiKapat = async (): Promise<void> => {
  await veritabani?.$client.end();
  veritabani = undefined;
};

// Sitenin veritabanının ve veritabanı kullanıcısının adı: site_<kod adı>, tire alt çizgi olur.
export const siteVeritabaniAdi = (kodAdi: string): string => `site_${kodAdi.replaceAll("-", "_")}`;
