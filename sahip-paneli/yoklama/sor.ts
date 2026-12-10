// Bir siteye durumunu sormak (kart 0399, karar 0239): sitenin geçerli adresinin (asıl adres varsa o, yoksa deneme
// adresi) durum ucuna, bu siteye özel anahtarla. İstek zaman aşımı taşır, gövde sınırla okunur. Sahip panelinin kutusu
// ön kapıyla aynı ağdadır: adresin adı ön kapının kutusuna çözülür (YOKLAMA_ON_KAPI), sertifika adın kendisiyle
// doğrulanır. Değişken yoksa ad olağan yoldan çözülür (yerel, test).
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import type { TLSSocket } from "node:tls";
import { sertifikaOkuyanAjan } from "../../cekirdek/dis-servis/sertifika-okuma.ts";
import { dizineKapali, robotlaraKapali } from "../../cekirdek/moduller/gorunurluk/dizin.ts";
import { type SiteDurumu, siteDurumuSemasi } from "../../cekirdek/moduller/site-durumu/sema.ts";
import { onKapiDegiskeni, type YoklamaSonucu, yoklamaAyari } from "./kayit.ts";

export const durumYolu = "/kapi/sahip/durum";
const govdeSiniri = 1024 * 1024;

export type SoruSonucu = {
  sonuc: YoklamaSonucu;
  ayrinti: string | null;
  cevap: SiteDurumu | null;
  sureMs: number;
  // Bağlantının sertifikasının bitişi (ISO); şifresiz bağlantıda ya da cevap gelmediyse yok (bekçiler, kart 0400).
  sertifikaBitis?: string | null;
};

// robotlar: X-Robots-Tag başlığı (bekçinin arama motoru kontrolü, kart 0473).
type Cevap = {
  durum: number;
  govde: string;
  sertifikaBitis: string | null;
  robotlar: string | string[] | undefined;
};

// TLS bağlantısında karşı tarafın sertifikasının bitişi.
const sertifikaBitisi = (soket: unknown): string | null => {
  const tls = soket as Partial<TLSSocket>;
  if (typeof tls.getPeerCertificate !== "function") return null;
  const bitis = tls.getPeerCertificate()?.valid_to;
  if (!bitis) return null;
  const an = new Date(bitis);
  return Number.isNaN(an.getTime()) ? null : an.toISOString();
};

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

// Şifreli istekler sertifikayı her soruda okuyabilsin diye TLS oturumunu saklamaz (kart 0412).
const sifreliAjan = sertifikaOkuyanAjan();

const iste = (
  adres: URL,
  basliklar: Record<string, string>,
  zamanAsimiMs: number,
  // Verilirse JSON gövdeli POST (olay haberi, kart 0442); yoksa GET.
  govde?: string,
): Promise<Cevap> =>
  new Promise((coz, reddet) => {
    const modul = adres.protocol === "https:" ? https : http;
    const onKapi = process.env[onKapiDegiskeni];
    const istek = modul.request(
      adres,
      {
        method: govde === undefined ? "GET" : "POST",
        ...(modul === https ? { agent: sifreliAjan } : {}),
        headers: {
          accept: "application/json",
          ...(govde === undefined
            ? {}
            : {
                "content-type": "application/json",
                "content-length": String(Buffer.byteLength(govde)),
              }),
          ...basliklar,
        },
        timeout: zamanAsimiMs,
        ...(onKapi ? { lookup: onKapiyaCoz(onKapi) as never } : {}),
      },
      (yanit) => {
        const sertifikaBitis = sertifikaBitisi(yanit.socket);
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
          coz({
            durum: yanit.statusCode ?? 0,
            govde: Buffer.concat(parcalar).toString("utf8"),
            sertifikaBitis,
            robotlar: yanit.headers["x-robots-tag"],
          }),
        );
        yanit.on("error", reddet);
      },
    );
    // Bağlantı ve cevabın tamamı için tek süre: yavaş gövde de zaman aşımına düşer.
    const sure = setTimeout(() => istek.destroy(new Error("zaman aşımı")), zamanAsimiMs);
    istek.on("timeout", () => istek.destroy(new Error("zaman aşımı")));
    istek.on("error", reddet);
    istek.on("close", () => clearTimeout(sure));
    istek.end(govde);
  });

// Cevabın sınıfı. Eski çekirdekteki sitede uç yoktur: kapının bulunamadı zarfı ya da sayfanın 404'ü gelir.
export const cevabiSiniflandir = ({
  durum,
  govde,
}: Pick<Cevap, "durum" | "govde">): Omit<SoruSonucu, "sureMs"> => {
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
    const cevap = await iste(adres, { authorization: `Bearer ${anahtar}` }, zamanAsimiMs);
    return { ...cevabiSiniflandir(cevap), sureMs: sure(), sertifikaBitis: cevap.sertifikaBitis };
  } catch (hata) {
    // Hata iletisi anahtar ve kişisel veri taşımaz (bağlantı hatası, zaman aşımı).
    const ileti = hata instanceof Error ? hata.message : String(hata);
    return { sonuc: "ulasilamadi", ayrinti: kisalt(ileti), cevap: null, sureMs: sure() };
  }
};

// Sitenin deneme adresinin sağlık ucu (bekçiler, kart 0400): anahtarsız, aynı yoldan (ön kapı) ve aynı sınırlarla.
export const saglikYolu = "/kapi/herkese-acik/saglik";
export type SaglikSonucu =
  | { durum: number; govde: string; sertifikaBitis: string | null }
  | { hata: string };

export const saglikSor = async (
  siteAdresi: string,
  { zamanAsimiMs = yoklamaAyari.zamanAsimiSaniye * 1000 }: { zamanAsimiMs?: number } = {},
): Promise<SaglikSonucu> => {
  let adres: URL;
  try {
    adres = new URL(saglikYolu, siteAdresi);
  } catch {
    return { hata: "adres geçersiz" };
  }
  try {
    return await iste(adres, {}, zamanAsimiMs);
  } catch (hata) {
    return { hata: kisalt(hata instanceof Error ? hata.message : String(hata)) };
  }
};

// Bir adresin arama motorlarına açıklığı (bekçiler, kart 0473): ana sayfanın X-Robots-Tag başlığı ve robots.txt'nin
// siteyi kapatıp kapatmadığı. Sunucu denetimiyle aynı ölçüm (komutlar/on-kapi-olcumleri.mts asilAdresiOlc); karar
// adresAcikligiHatalari'nda. Yönlendirme izlenmez: asıl adresi olan sitenin deneme adresi 308 ile yönlenir, başlık
// ön kapınındır.
export type AramaSonucu = { noindex: boolean; robotsKapali: boolean } | { hata: string };
export const aramaSor = async (
  siteAdresi: string,
  { zamanAsimiMs = yoklamaAyari.zamanAsimiSaniye * 1000 }: { zamanAsimiMs?: number } = {},
): Promise<AramaSonucu> => {
  let ana: URL;
  let robots: URL;
  try {
    ana = new URL("/", siteAdresi);
    robots = new URL("/robots.txt", siteAdresi);
  } catch {
    return { hata: "adres geçersiz" };
  }
  try {
    const anaCevap = await iste(ana, { accept: "text/html" }, zamanAsimiMs);
    const robotsCevap = await iste(robots, { accept: "text/plain" }, zamanAsimiMs);
    if (robotsCevap.durum !== 200) return { hata: `robots.txt HTTP ${robotsCevap.durum}` };
    return {
      noindex: dizineKapali(anaCevap.robotlar),
      robotsKapali: robotlaraKapali(robotsCevap.govde),
    };
  } catch (hata) {
    return { hata: kisalt(hata instanceof Error ? hata.message : String(hata)) };
  }
};

// Sitenin sahip ucuna anahtarla bir istek (olay haberi, kart 0442): cevabın kendisi ya da bağlantı hatası. Hata
// iletisi anahtar taşımaz.
export type SiteCevabi = { durum: number; govde: string } | { hata: string };
export const siteyeIste = async (
  siteAdresi: string,
  yol: string,
  anahtar: string,
  govde?: unknown,
  { zamanAsimiMs = yoklamaAyari.zamanAsimiSaniye * 1000 }: { zamanAsimiMs?: number } = {},
): Promise<SiteCevabi> => {
  let adres: URL;
  try {
    adres = new URL(yol, siteAdresi);
  } catch {
    return { hata: "adres geçersiz" };
  }
  try {
    const cevap = await iste(
      adres,
      { authorization: `Bearer ${anahtar}` },
      zamanAsimiMs,
      govde === undefined ? undefined : JSON.stringify(govde),
    );
    return { durum: cevap.durum, govde: cevap.govde };
  } catch (hata) {
    return { hata: kisalt(hata instanceof Error ? hata.message : String(hata)) };
  }
};
