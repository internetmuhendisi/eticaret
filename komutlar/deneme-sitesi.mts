// Sunucudaki denemelerin geçici sitesinin klasörü (yayın denemesi, güncelleme denemesi). Klasör bilgisayarda üretilir ve
// şemadan geçer. Klasör deponun düzenindedir (<kök>/siteler/<kod adı>): yayına giden demo paketleri yayın komutundaki
// gibi kayıttan <kök>/cekirdek/demolar altına çıkarılır (kart 0359).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  markaKlasoru,
  type Site,
  siteKlasorunuDogrula,
} from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { denemeSitesiAyarDosyasi } from "./deneme-sitesi-ayarlari.mts";
import { denemeAdresi } from "./on-kapi.mts";
import { kayittanDemolariCikar } from "./yayin-hazirligi.mts";

export const denemeSiteKlasoru = (girdi: {
  klasorKoku: string;
  kayit: string;
  kodAdi: string;
  gorunenAd: string;
  logo: Buffer;
  // Satıştaki gerçek mağaza (olay haberi denemesi, kart 0442): haber yalnız ona gider (karar 0253). Yazılmamışsa demo.
  satistakiGercek?: boolean;
}): { klasor: string; site: Site } => {
  const { klasorKoku, kayit, kodAdi, gorunenAd, logo, satistakiGercek = false } = girdi;
  const siteKoku = join(klasorKoku, kodAdi);
  rmSync(siteKoku, { recursive: true, force: true });
  const klasor = join(siteKoku, "siteler", kodAdi);
  mkdirSync(klasor, { recursive: true });
  const kimlik = {
    kodAdi,
    gorunenAd,
    tur: satistakiGercek ? "gercek" : "demo",
    // Gerçek mağazanın yoklaması ve haberi kimlikteki deneme adresine gider (kart 0442).
    adresler: satistakiGercek ? { deneme: `https://${denemeAdresi(kodAdi)}` } : {},
    cekirdekSurumu,
    teslimDurumu: {
      magazaSahibiHesabi: "gerekmez",
      yurtDisiAktarimBelgeleri: "gerekmez",
      hukukcuOnayi: "gerekmez",
    },
  };
  writeFileSync(join(klasor, "kimlik.json"), `${JSON.stringify(kimlik, null, 2)}\n`);
  const ayarlar = denemeSitesiAyarDosyasi();
  writeFileSync(
    join(klasor, "ayarlar.json"),
    satistakiGercek
      ? `${JSON.stringify({ ...JSON.parse(ayarlar), satisaAcilis: { durum: "acik" } }, null, 2)}\n`
      : ayarlar,
  );
  mkdirSync(join(klasor, markaKlasoru));
  writeFileSync(join(klasor, markaKlasoru, "logo.webp"), logo);
  kayittanDemolariCikar(kayit, klasor);
  const sonuc = siteKlasorunuDogrula(klasor);
  if (!sonuc.gecerli) throw new Error(`Deneme sitesi geçersiz: ${sonuc.hatalar.join("; ")}`);
  return { klasor, site: sonuc.site };
};
