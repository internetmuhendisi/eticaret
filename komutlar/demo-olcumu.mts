// Çalışan kutuda Demolar ekranının hangi paketleri sunacağının ölçümü (kart 0359, karar 0211). Yayın denemesi ve yerel
// ortam denemesi kullanır. Kutunun içinde paketlerin klasörü okunur (kutuda yalnız Node var, çekirdeğin kaynağı yok);
// sunulanlar ekranın servisiyle aynı kuralla hesaplanır (sunulan.ts, ekraninSunduklari): ayar, liste, paketin kodu,
// dili, para birimi ve saat dilimi. Tanımın bütün şeması ve görselleri burada denetlenmez: onları site doğrulaması ölçer.
import { kutudakiDemoKlasoru } from "../cekirdek/kayitlar/demo-paketi.ts";
import type { DemoTanimOzeti } from "../cekirdek/moduller/demo/sunulan.ts";

// Kutudaki paketler: klasör adından paket.json'un okunan alanlarına; okunamayan tanım null. Klasör yoksa boş nesne.
export type KutudakiDemolar = Record<string, DemoTanimOzeti>;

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

export { ekraninSunduklari } from "../cekirdek/moduller/demo/sunulan.ts";
