// Sahip panelinin yoklaması (kart 0399, karar 0012 ve 0239): yayındaki her siteye durumunu sorar, sonucu saklar.
// - Siteler aynı anda en çok yoklamaAyari.eszamanli kadar sorulur; her soru zaman aşımı taşır: yavaş ya da kapalı site
//   ötekileri bekletmez.
// - Aynı anda tek yoklama çalışır (veritabanı danışma kilidi): ikinci çağrı beklemeden "suruyor" döner.
// - Son geçerli cevap ve anı saklanır; site cevap vermezse yerinde kalır (son bilinen durum).
import { createHmac } from "node:crypto";
import { sql } from "drizzle-orm";
import { gizliBilgi } from "../../cekirdek/ayar-semasi/gizli-bilgi.ts";
import { siteninSahipAnahtari } from "../../cekirdek/kapi/sahip-anahtari.ts";
import { sahipAnaAnahtari } from "../../cekirdek/kayitlar/gizli-bilgiler.ts";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { yoklamaAyari } from "./kayit.ts";
import { type SunucudakiSite, sunucudakiSiteler } from "./kaynaklar.ts";
import { siteDurumlari } from "./model.ts";
import { type SoruSonucu, siteyeSor } from "./sor.ts";

// Sahip panelinin ana anahtarı (gizli bilgi dosyası); yoksa yoklama siteye soramaz.
export const anaAnahtar = (): string | null => {
  try {
    return gizliBilgi(sahipAnaAnahtari.ad);
  } catch {
    return null;
  }
};

// Sitenin sorulacak adresi: asıl adres varsa o (deneme adresi oraya yönlenir), yoksa deneme adresi.
export const sorulacakAdres = (site: SunucudakiSite): string | null =>
  site.kimlik?.adresler.canli ?? site.kimlik?.adresler.deneme ?? null;

type Sor = (adres: string, anahtar: string) => Promise<SoruSonucu>;

// En çok `sinir` iş aynı anda.
const sinirla = async <T, S>(ogeler: T[], sinir: number, is: (oge: T) => Promise<S>) => {
  const sonuclar: S[] = new Array(ogeler.length);
  let sira = 0;
  const isci = async () => {
    while (sira < ogeler.length) {
      const benim = sira++;
      sonuclar[benim] = await is(ogeler[benim] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(sinir, ogeler.length) }, isci));
  return sonuclar;
};

const kilitAnahtari = Number.parseInt(
  createHmac("sha256", "kilit").update("sahip-yoklama").digest("hex").slice(0, 8),
  16,
);

export type YoklamaOzeti =
  | { durum: "suruyor" }
  | {
      durum: "bitti";
      siteler: number;
      sureMs: number;
      sonuclar: Record<string, number>;
      // Her sitenin sorusu (bekçiler aynı çalışmada okur, kart 0400).
      sorular: { site: SunucudakiSite; soru: SoruSonucu }[];
    };

export const yoklamaYap = async (
  vt: Veritabani,
  {
    siteler = sunucudakiSiteler(),
    ana = anaAnahtar(),
    sor = (adres, anahtar) => siteyeSor(adres, anahtar),
    eszamanli = yoklamaAyari.eszamanli,
    simdi = () => new Date(),
  }: {
    siteler?: SunucudakiSite[];
    ana?: string | null;
    sor?: Sor;
    eszamanli?: number;
    simdi?: () => Date;
  } = {},
): Promise<YoklamaOzeti> =>
  vt.transaction(async (islem) => {
    const { rows } = await islem.execute<{ alindi: boolean }>(
      sql`select pg_try_advisory_xact_lock(${kilitAnahtari}) as alindi`,
    );
    if (rows[0]?.alindi !== true) return { durum: "suruyor" };
    const bas = performance.now();
    const sonuclar = await sinirla(
      siteler,
      eszamanli,
      async (site): Promise<{ site: SunucudakiSite; soru: SoruSonucu }> => {
        const adres = sorulacakAdres(site);
        if (adres === null) {
          return {
            site,
            soru: { sonuc: "ulasilamadi", ayrinti: "adres yok", cevap: null, sureMs: 0 },
          };
        }
        if (ana === null) {
          return {
            site,
            soru: {
              sonuc: "reddedildi",
              ayrinti: "sahip panelinin ana anahtarı yok",
              cevap: null,
              sureMs: 0,
            },
          };
        }
        const soru = await sor(adres, siteninSahipAnahtari(ana, site.ortam, site.kodAdi));
        return { site, soru };
      },
    );
    const an = simdi();
    for (const { site, soru } of sonuclar) {
      const ortak = {
        sonuc: soru.sonuc,
        ayrinti: soru.ayrinti,
        deneme_zamani: an,
        sure_ms: soru.sureMs,
      };
      const cevapli = soru.cevap === null ? {} : { cevap: soru.cevap, cevap_zamani: an };
      await islem
        .insert(siteDurumlari)
        .values({ site: site.anahtar, ...ortak, ...cevapli })
        .onConflictDoUpdate({ target: siteDurumlari.site, set: { ...ortak, ...cevapli } });
    }
    const sayilar: Record<string, number> = {};
    for (const { soru } of sonuclar) sayilar[soru.sonuc] = (sayilar[soru.sonuc] ?? 0) + 1;
    return {
      durum: "bitti",
      siteler: sonuclar.length,
      sureMs: Math.round(performance.now() - bas),
      sonuclar: sayilar,
      sorular: sonuclar,
    };
  });
