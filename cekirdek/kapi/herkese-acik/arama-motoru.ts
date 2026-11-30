// GET /kapi/herkese-acik/robots ve GET /kapi/herkese-acik/site-haritasi (uç belgesi: cekirdek/kapi/uclar.md, kart 0372,
// karar 0222). Arama motorlarının bildiği adresler (/robots.txt, /sitemap.xml, /site-haritasi/<parça>.xml) Next.js'in
// yönlendirmesiyle bu uçlara gelir (cekirdek/uygulama/next.config.ts): kapının dışında adres dosyası yazılmaz.
// Kural cekirdek/moduller/gorunurluk/arama-motoru.ts'tedir; site haritası yalnız asıl adres arama motorlarına açıkken
// verilir, değilse bulunamadı.
import { createHash } from "node:crypto";
import { z } from "zod";
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { siteAdresi } from "../../ayar-semasi/site-adresi.ts";
import { siteHaritasiParcasiniCoz, siteHaritasiParcaYolu } from "../../kayitlar/arama-motoru.ts";
import { herkeseAcik } from "../../kayitlar/izinler.ts";
import { aramaMotorunaAcikMi, robotsMetni } from "../../moduller/gorunurluk/arama-motoru.ts";
import {
  siteHaritasiDizini,
  siteHaritasiParcasi,
} from "../../moduller/gorunurluk/site-haritasi.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";
import { BilinenHata, DosyaYaniti } from "../zarf.ts";

// Açık sitenin kökü (sitenin adresi); kapalıysa undefined.
const acikKok = (): string | undefined => {
  const site = calisanSite();
  return aramaMotorunaAcikMi(site) ? siteAdresi(site.kimlik) : undefined;
};

// Next.js'in yönlendirmesi sorgu eklemez, uç isteği özgün adresiyle alır: /site-haritasi/<parça>.xml (ölçüldü).
export const yoldakiParca = (yol: string): string | undefined =>
  yol.startsWith(`${siteHaritasiParcaYolu}/`)
    ? yol.slice(siteHaritasiParcaYolu.length + 1)
    : undefined;

const metinDosyasi = (metin: string, tur: string): DosyaYaniti => {
  const icerik = Buffer.from(metin);
  return new DosyaYaniti(
    icerik,
    tur,
    createHash("sha256").update(icerik).digest("hex").slice(0, 32),
  );
};

export const robotsUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  sema: z.strictObject({}),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async () => {
    const kok = acikKok();
    return metinDosyasi(robotsMetni(kok !== undefined, kok ?? ""), "text/plain; charset=utf-8");
  },
});

export const siteHaritasiUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "acik",
  // Parçanın adı ("urunler-2.xml"); yoksa dizin.
  sema: z.strictObject({ parca: z.string().max(40).optional() }),
  izin: herkeseAcik,
  sinir: "genel",
  isle: async ({ parca: sorgudaki }, istek) => {
    const kok = acikKok();
    const parca = sorgudaki ?? yoldakiParca(new URL(istek.url).pathname);
    if (kok === undefined) throw new BilinenHata("bulunamadi");
    const tur = "application/xml; charset=utf-8";
    if (parca === undefined) {
      return metinDosyasi(
        await siteHaritasiDizini(siteninVeritabani(), calisanSite(), { kok }),
        tur,
      );
    }
    const cozulen = siteHaritasiParcasiniCoz(parca);
    if (cozulen === null) throw new BilinenHata("bulunamadi");
    const xml = await siteHaritasiParcasi(
      siteninVeritabani(),
      calisanSite(),
      cozulen.tur,
      cozulen.sira,
      { kok },
    );
    if (xml === null) throw new BilinenHata("bulunamadi");
    return metinDosyasi(xml, tur);
  },
});
