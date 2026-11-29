// Çalışan kutuda Demolar ekranının hangi paketleri sunacağının ölçümü (kart 0359, karar 0211). Yayın denemesi ve yerel
// ortam denemesi kullanır. Kutunun içinde paketlerin klasörü okunur (kutuda yalnız Node var, çekirdeğin kaynağı yok);
// sunulanlar burada ekranın servisiyle aynı kurallarla hesaplanır (sunulan.ts): ayar, liste, paketin dili, para birimi
// ve saat dilimi. Tanımın bütün şeması ve görselleri burada denetlenmez, yalnız kodu: onları site doğrulaması ölçer.
import type { SiteAyarlari } from "../cekirdek/ayar-semasi/ayarlar.ts";
import { kutudakiDemoKlasoru } from "../cekirdek/kayitlar/demo-paketi.ts";
import {
  demolarAcikMi,
  demoSiteyeUygunMu,
  sunulanDemoKodlari,
} from "../cekirdek/moduller/demo/sunulan.ts";

// Kutudaki paketler: klasör adından paket.json'un okunan alanlarına; okunamayan tanım null. Klasör yoksa boş nesne.
export type KutudakiDemolar = Record<
  string,
  { kod?: unknown; dil?: unknown; paraBirimi?: unknown; saatDilimi?: unknown } | null
>;

// Kutunun içinde `node -e` ile çalışan betik; çıktısı tek satır JSON (KutudakiDemolar). Klasör testte değişir.
export const kutudakiDemolarBetigi = (klasor: string = kutudakiDemoKlasoru): string =>
  `const fs=require("node:fs"),p=require("node:path");const k=${JSON.stringify(klasor)};const o={};if(fs.existsSync(k))for(const d of fs.readdirSync(k,{withFileTypes:true}))if(d.isDirectory()&&!d.name.startsWith(".")){try{o[d.name]=JSON.parse(fs.readFileSync(p.join(k,d.name,"paket.json"),"utf8"))}catch{o[d.name]=null}}process.stdout.write(JSON.stringify(o));`;

// Sunucuda ssh üzerinden çalışacak satır: betik tırnak sorununa düşmesin diye base64 ile gider.
export const kutudakiDemolarSatiri = (kutu: string): string =>
  `docker exec ${kutu} node -e "$(printf %s ${Buffer.from(kutudakiDemolarBetigi()).toString("base64")} | base64 -d)"`;

export const kutudakiDemolariCoz = (cikti: string): KutudakiDemolar => {
  const deger: unknown = JSON.parse(cikti);
  if (typeof deger !== "object" || deger === null || Array.isArray(deger)) {
    throw new Error(`Kutudaki paketler okunamadı: ${cikti.slice(0, 200)}`);
  }
  return deger as KutudakiDemolar;
};

// Ekranın sunduğu paketler, sıralı.
export const ekraninSunduklari = (
  ayarlar: Pick<
    SiteAyarlari,
    | "demolarEkrani"
    | "temaDemosu"
    | "kullanilabilirDemolar"
    | "baslangicDemosu"
    | "dil"
    | "paraBirimi"
    | "saatDilimi"
  >,
  kutudaki: KutudakiDemolar,
): string[] => {
  if (!demolarAcikMi(ayarlar)) return [];
  return sunulanDemoKodlari(ayarlar, Object.keys(kutudaki).sort()).filter((kod) => {
    const tanim = kutudaki[kod];
    return (
      tanim !== null &&
      tanim !== undefined &&
      tanim.kod === kod &&
      demoSiteyeUygunMu(tanim, ayarlar)
    );
  });
};
