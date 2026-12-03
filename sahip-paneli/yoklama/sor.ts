// Bir siteye durumunu sormak (kart 0399, karar 0239): sitenin geçerli adresinin (asıl adres varsa o, yoksa deneme
// adresi) durum ucuna, bu siteye özel anahtarla. İstek zaman aşımı taşır, gövde sınırla okunur. Sahip panelinin kutusu
// ön kapıyla aynı ağdadır: adresin adı ön kapının kutusuna çözülür (YOKLAMA_ON_KAPI), sertifika adın kendisiyle
// doğrulanır. Değişken yoksa ad olağan yoldan çözülür (yerel, test).
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { type SiteDurumu, siteDurumuSemasi } from "../../cekirdek/moduller/site-durumu/sema";
import { onKapiDegiskeni, type YoklamaSonucu, yoklamaAyari } from "./kayit";

export const durumYolu = "/kapi/sahip/durum";
const govdeSiniri = 1024 * 1024;

export type SoruSonucu = {
  sonuc: YoklamaSonucu;
  ayrinti: string | null;
  cevap: SiteDurumu | null;
  sureMs: number;
};

type Cevap = { durum: number; govde: string };

const kisalt = (metin: string): string =>
  metin.replace(/\s+/g, " ").trim().slice(0, yoklamaAyari.ayrintiSiniri);

// Ön kapının kutusuna çözen arama: her ad aynı kutuya gider.
const onKapiyaCoz =
  (onKapi: string) =>
  (
    _ad: string,
    secenekler: object,
    geri: (hata: Error | null, adres: string | LookupAddress[], aile?: number) => void,
  ) =>
    dnsLookup(onKapi, secenekler, geri as never);

const iste = (adres: URL, anahtar: string, zamanAsimiMs: number): Promise<Cevap> =>
  new Promise((coz, reddet) => {
    const modul = adres.protocol === "https:" ? https : http;
    const onKapi = process.env[onKapiDegiskeni];
    const istek = modul.request(
      adres,
      {
        method: "GET",
        headers: { authorization: `Bearer ${anahtar}`, accept: "application/json" },
        timeout: zamanAsimiMs,
        ...(onKapi ? { lookup: onKapiyaCoz(onKapi) as never } : {}),
      },
      (yanit) => {
        const parcalar: Buffer[] = [];
        let boyut = 0;
        yanit.on("data", (parca: Buffer) => {
          boyut += parca.length;
          if (boyut > govdeSiniri) {
            istek.destroy(new Error("cevap çok büyük"));
            return;
          }
          parcalar.push(parca);
        });
        yanit.on("end", () =>
          coz({ durum: yanit.statusCode ?? 0, govde: Buffer.concat(parcalar).toString("utf8") }),
        );
        yanit.on("error", reddet);
      },
    );
    // Bağlantı ve cevabın tamamı için tek süre: yavaş gövde de zaman aşımına düşer.
    const sure = setTimeout(() => istek.destroy(new Error("zaman aşımı")), zamanAsimiMs);
    istek.on("timeout", () => istek.destroy(new Error("zaman aşımı")));
    istek.on("error", reddet);
    istek.on("close", () => clearTimeout(sure));
    istek.end();
  });

// Cevabın sınıfı. Eski çekirdekteki sitede uç yoktur: kapının bulunamadı zarfı ya da sayfanın 404'ü gelir.
export const cevabiSiniflandir = ({ durum, govde }: Cevap): Omit<SoruSonucu, "sureMs"> => {
  if (durum === 404) return { sonuc: "durum-ucu-yok", ayrinti: null, cevap: null };
  if (durum === 401) return { sonuc: "reddedildi", ayrinti: null, cevap: null };
  if (durum === 503) return { sonuc: "bakimda", ayrinti: null, cevap: null };
  if (durum !== 200) {
    return { sonuc: "gecersiz-cevap", ayrinti: `HTTP ${durum}`, cevap: null };
  }
  let zarf: unknown;
  try {
    zarf = JSON.parse(govde);
  } catch {
    return { sonuc: "gecersiz-cevap", ayrinti: "gövde JSON değil", cevap: null };
  }
  const veri = (zarf as { basarili?: unknown; veri?: unknown }) ?? {};
  const okunan = siteDurumuSemasi.safeParse(veri.basarili === true ? veri.veri : undefined);
  if (!okunan.success) {
    const alanlar = okunan.error.issues.map((sorun) => sorun.path.join(".") || "(kök)");
    return {
      sonuc: "gecersiz-cevap",
      ayrinti: kisalt(`biçime uymuyor: ${[...new Set(alanlar)].join(", ")}`),
      cevap: null,
    };
  }
  return { sonuc: "tamam", ayrinti: null, cevap: okunan.data };
};

export const siteyeSor = async (
  siteAdresi: string,
  anahtar: string,
  { zamanAsimiMs = yoklamaAyari.zamanAsimiSaniye * 1000 }: { zamanAsimiMs?: number } = {},
): Promise<SoruSonucu> => {
  const bas = performance.now();
  const sure = () => Math.round(performance.now() - bas);
  let adres: URL;
  try {
    adres = new URL(durumYolu, siteAdresi);
  } catch {
    return { sonuc: "ulasilamadi", ayrinti: "adres geçersiz", cevap: null, sureMs: 0 };
  }
  try {
    const cevap = await iste(adres, anahtar, zamanAsimiMs);
    return { ...cevabiSiniflandir(cevap), sureMs: sure() };
  } catch (hata) {
    // Hata iletisi anahtar ve kişisel veri taşımaz (bağlantı hatası, zaman aşımı).
    const ileti = hata instanceof Error ? hata.message : String(hata);
    return { sonuc: "ulasilamadi", ayrinti: kisalt(ileti), cevap: null, sureMs: sure() };
  }
};
