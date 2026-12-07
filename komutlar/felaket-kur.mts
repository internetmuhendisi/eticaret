// Yedeklerden sunucu kurmak (kart 0445; tarif komutlar/felaket-kurulumu.mts, plan planlar/felaket-kurulumu.md).
//
//   pnpm felaket-kur --prova              Kuru: hiçbir sunucuya dokunmaz. İkinci kopyadan (R2) yedekleri ve gizli
//                                         kopyayı yalnız okuyan anahtarla okur, her adımın ve her sitenin planını yazar.
//   pnpm felaket-kur --gercek [--ana-dustu]
//                                         Aynısı, gerçek felaketin planı. --ana-dustu: ana sunucunun veri merkezi
//                                         düştü, sunucu öteki Alman veri merkezinde açılır (karar 0260).
//   ... --onayli                          Çalıştırır. Yarıda kalırsa aynı komut kaldığı adımdan sürer.
//
// Prova geçici sunucuda, geçici adreslerle (*.felaket.<alan>) ve dış etkiler kapalı çalışır; korumaları tarifte.

import { yayinKayitlariniCoz } from "../sahip-paneli/sunucu-kayitlari.ts";
import { depodakiler, depodanOku } from "./depo-okuma.mts";
import {
  durumuOku,
  type FelaketKipi,
  felaketSunucusuTanimi,
  gercekKonum,
  planHatalari,
  planSatirlari,
  type SitePlani,
  sitePlani,
} from "./felaket-kurulumu.mts";
import { gizliKopyadanKayit } from "./gizli-kopya-acma.mts";
import { sahipAdi } from "./sahip-paneli-adlari.mts";
import { ayariOku, gizliKopyaAdi } from "./yedek.mts";

export type FelaketGirdisi = { kip: FelaketKipi; anaDustu: boolean; onayli: boolean };

export const girdiyiOku = (argumanlar: string[]): FelaketGirdisi => {
  const bilinen = ["--prova", "--gercek", "--ana-dustu", "--onayli"];
  const bilinmeyen = argumanlar.filter((a) => !bilinen.includes(a));
  if (bilinmeyen.length > 0) throw new Error(`Bilinmeyen seçenek: ${bilinmeyen.join(" ")}`);
  const prova = argumanlar.includes("--prova");
  const gercek = argumanlar.includes("--gercek");
  if (prova === gercek) throw new Error("Kip seçin: --prova ya da --gercek.");
  if (prova && argumanlar.includes("--ana-dustu"))
    throw new Error("--ana-dustu yalnız --gercek ile verilir.");
  return {
    kip: prova ? "prova" : "gercek",
    anaDustu: argumanlar.includes("--ana-dustu"),
    onayli: argumanlar.includes("--onayli"),
  };
};

// Her ortamın en yeni gizli kopyası ve her sitenin planı, ikinci kopyadan okunarak. Hiçbir sunucuya bağlanmaz.
export const planiOku = (): { gizliKopyalar: Record<string, string>; planlar: SitePlani[] } => {
  const ayar = ayariOku();
  const gizliKopyalar: Record<string, string> = {};
  const planlar: SitePlani[] = [];
  for (const [ortam, siteler] of Object.entries(ayar.siteler)) {
    const kodlar = Object.keys(siteler ?? {});
    if (kodlar.length === 0) continue;
    const son = depodakiler(`${ortam}/${gizliKopyaAdi}`).at(-1);
    if (!son) throw new Error(`${ortam}: ikinci kopyada gizli kopya yok (karar 0259).`);
    gizliKopyalar[ortam] = son.ad;
    const paket = depodanOku(`${ortam}/${gizliKopyaAdi}/${son.ad}`);
    for (const kodAdi of kodlar) {
      const kayitYolu =
        kodAdi === sahipAdi ? "sahip/kayit.jsonl" : `yayin/${ortam}/${kodAdi}/kayit.jsonl`;
      let kayitlar: ReturnType<typeof yayinKayitlariniCoz> = [];
      try {
        kayitlar = yayinKayitlariniCoz(gizliKopyadanKayit(paket, kayitYolu));
      } catch {
        // Kayıt pakette yoksa site yayınlanmamıştır; planın hatası söyler.
      }
      planlar.push(
        sitePlani({
          ortam,
          kodAdi,
          dosyalar: depodakiler(`${ortam}/${kodAdi}`),
          ozetler: depodakiler(`${ortam}/${kodAdi}/ozetler`).map((d) => d.ad),
          kayitlar,
        }),
      );
    }
  }
  return { gizliKopyalar, planlar };
};

const calistir = (girdi: FelaketGirdisi): void => {
  const tanim = felaketSunucusuTanimi(
    girdi.kip,
    girdi.kip === "prova" ? undefined : gercekKonum(!girdi.anaDustu),
  );
  const { gizliKopyalar, planlar } = planiOku();
  for (const satir of planSatirlari(
    girdi.kip,
    tanim,
    Object.entries(gizliKopyalar)
      .map(([o, ad]) => `${o}/${ad}`)
      .join(", "),
    planlar,
  ))
    console.log(satir);
  const hatalar = planHatalari(planlar);
  for (const h of hatalar) console.log(`UYARI       ${h}`);
  const durum = durumuOku(girdi.kip);
  if (durum) {
    const biten = Object.keys(durum.adimlar);
    console.log(
      `Yarıda kalan kurulum (${durum.baslangic}): biten adımlar ${biten.join(", ") || "yok"}.`,
    );
  }
  if (!girdi.onayli) {
    console.log(`Hiçbir şey açılmadı. Çalıştırmak için: pnpm felaket-kur --${girdi.kip} --onayli`);
    return;
  }
  throw new Error("Çalıştırma henüz yazılmadı (kart 0445).");
};

if (import.meta.main) {
  try {
    calistir(girdiyiOku(process.argv.slice(2)));
  } catch (hata) {
    console.error((hata as Error).message);
    process.exitCode = 1;
  }
}
