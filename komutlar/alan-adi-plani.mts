// Altyapının alan adındaki kayıtların planı (kart 0344, kararlar 0032 ve 0202). Cloudflare'e dokunmaz:
// istenen kayıtlarla var olanları karşılaştırıp yapılacak işleri ya da durma nedenlerini döndürür.
// pnpm alan-adi ve pnpm alan-adi-denemesi bu planı uygular.
//
// - Deneme adresleri tek joker kayıtla karşılanır (karar 0032).
// - Asıl adresi alt adres olan her sitenin kendi A ve AAAA kaydı vardır, vekil kapalıdır (karar 0202).
// - Komut kendi kayıtlarını açıklamalarından tanır. Aynı adda açıklaması başka olan kayıt, aynı adda başka
//   türde kayıt ya da aynı türde birden çok kayıt varsa elle bakılır, hiçbir şey yapılmaz.
// - Açıklaması komutunkiyle başlayıp artık istenmeyen kayıt silinir; başka kayda dokunulmaz.
// - Doğrulama TXT kaydı (kart 0477, karar 0271: Search Console) başka kayıtlarla aynı adda durabilir: komut
//   yalnız kendi açıklamasını taşıyan TXT kaydını tanır, aynı adın başka kayıtlarına bakmaz. Dosyadan
//   çıkarılan doğrulama kaydı kendiliğinden silinmez (doğrulamanın sürmesi kaydın kalmasına bağlıdır).

import {
  alanAdiKayitlari,
  altyapiAlanAdi,
  asilAdresAdlari,
  asilAdresiCoz,
  sahipAdresi,
} from "./on-kapi.mts";

export type KayitIstegi =
  | {
      type: "A" | "AAAA";
      name: string;
      content: string;
      proxied: false;
      comment: string;
    }
  | { type: "TXT"; name: string; content: string; comment: string };

export type CloudflareKaydi = {
  id: string;
  type: string;
  name: string;
  content: string;
  proxied: boolean;
  comment?: string | null;
};

export type AlanAdiIsi =
  | { tur: "ekle"; kayit: KayitIstegi; metin: string }
  | { tur: "degistir"; id: string; kayit: KayitIstegi; metin: string }
  | { tur: "sil"; id: string; metin: string };

export const denemeAciklamasi = "altyapi: deneme adresleri (karar 0032)";
export const siteAciklamaOneki = "altyapi: site ";
export const siteAciklamasi = (kodAdi: string): string =>
  `${siteAciklamaOneki}${kodAdi} (karar 0202)`;
// Sahip panelinin adresi (kart 0398, karar 0237). Açıklaması site önekiyle başlamaz: plan onu silmez.
export const sahipAciklamasi = "altyapi: sahip paneli (karar 0237)";

// Joker deneme kayıtları ve alt adresi olan her sitenin kayıtları. Kendi alan adı mağazanın alan adındadır,
// buraya girmez (karar 0202).
export const istenenKayitlar = (
  ipv4: string,
  ipv6: string,
  siteler: { kodAdi: string; adresler: { canli?: string | undefined } }[],
): KayitIstegi[] => [
  ...alanAdiKayitlari(ipv4, ipv6).map(
    (k): KayitIstegi => ({
      ...(k as { type: "A" | "AAAA"; name: string; content: string; proxied: false }),
      comment: denemeAciklamasi,
    }),
  ),
  ...(["A", "AAAA"] as const).map(
    (type): KayitIstegi => ({
      type,
      name: sahipAdresi,
      content: type === "A" ? ipv4 : ipv6,
      proxied: false,
      comment: sahipAciklamasi,
    }),
  ),
  ...siteler.flatMap(({ kodAdi, adresler }) => {
    if (adresler.canli === undefined) return [];
    const asil = asilAdresiCoz(adresler.canli);
    if ("hata" in asil || asil.tur !== "alt") return [];
    return [
      { type: "A", name: asil.ad, content: ipv4, proxied: false, comment: siteAciklamasi(kodAdi) },
      {
        type: "AAAA",
        name: asil.ad,
        content: ipv6,
        proxied: false,
        comment: siteAciklamasi(kodAdi),
      },
    ] satisfies KayitIstegi[];
  }),
];

// Arama motorlarının alan adı doğrulaması (kart 0477, karar 0271): `sunucu/alan-adi-dogrulamalari.json`.
// Değer DNS'te herkese açıktır, gizli bilgi değildir.
export type Dogrulama = { hizmet: string; ad: string; deger: string };
export const dogrulamaAciklamasi = (hizmet: string): string =>
  `altyapi: dogrulama ${hizmet} (karar 0271)`;

export const dogrulamaHatalari = (dogrulamalar: unknown): string[] => {
  if (!Array.isArray(dogrulamalar)) return ["Doğrulama dosyası bir liste olmalı."];
  const hatalar: string[] = [];
  const goruldu = new Set<string>();
  dogrulamalar.forEach((d: unknown, sira) => {
    const yer = `${sira + 1}. doğrulama`;
    if (typeof d !== "object" || d === null || Array.isArray(d)) {
      hatalar.push(`${yer} bir nesne olmalı.`);
      return;
    }
    const { hizmet, ad, deger, ...fazla } = d as Record<string, unknown>;
    if (Object.keys(fazla).length > 0)
      hatalar.push(`${yer}: bilinmeyen alan ${Object.keys(fazla).join(", ")}.`);
    if (typeof hizmet !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(hizmet))
      hatalar.push(`${yer}: hizmet küçük harf, rakam ve tireyle yazılır.`);
    if (typeof ad !== "string" || !(ad === altyapiAlanAdi || ad.endsWith(`.${altyapiAlanAdi}`)))
      hatalar.push(`${yer}: ad ${altyapiAlanAdi} ya da onun alt adı olmalı.`);
    // TXT değerinin tek parçası en çok 255 harftir; tırnak, ters bölü ve görünmeyen harf yazılmaz.
    if (typeof deger !== "string" || !/^[\x21\x23-\x5b\x5d-\x7e]{1,255}$/.test(deger))
      hatalar.push(`${yer}: değer 1–255 görünür harf olmalı, tırnak ve boşluk taşımaz.`);
    const anahtar = `${String(hizmet)} ${String(ad)}`;
    if (goruldu.has(anahtar)) hatalar.push(`${yer}: aynı hizmet ve ad iki kez yazılmış.`);
    goruldu.add(anahtar);
  });
  return hatalar;
};

export const dogrulamaKayitlari = (dogrulamalar: Dogrulama[]): KayitIstegi[] =>
  dogrulamalar.map(({ hizmet, ad, deger }) => ({
    type: "TXT",
    name: ad,
    content: deger,
    comment: dogrulamaAciklamasi(hizmet),
  }));

// Cloudflare TXT değerini tırnaklı da döndürebilir; karşılaştırma tırnaksız yapılır.
const txtDegeri = (deger: string): string =>
  deger.length >= 2 && deger.startsWith('"') && deger.endsWith('"') ? deger.slice(1, -1) : deger;

const kayitYazisi = (k: KayitIstegi): string =>
  `${k.type} ${k.name} → ${k.content}${k.type === "TXT" ? "" : " (vekil kapalı)"}`;

export const alanAdiPlani = (
  istenenler: KayitIstegi[],
  mevcut: CloudflareKaydi[],
  sahipOneki: string,
): { isler: AlanAdiIsi[]; hatalar: string[] } => {
  const isler: AlanAdiIsi[] = [];
  const hatalar: string[] = [];
  const tekil = [...new Map(mevcut.map((k) => [k.id, k])).values()];
  const adresIstekleri = istenenler.filter((k) => k.type !== "TXT");
  for (const ad of new Set(adresIstekleri.map((k) => k.name))) {
    const turler = new Set<string>(istenenler.filter((k) => k.name === ad).map((k) => k.type));
    const yabanci = tekil.filter((k) => k.name === ad && !turler.has(k.type));
    if (yabanci.length > 0) {
      hatalar.push(
        `Aynı adda başka kayıt var, elle bakılmalı: ${yabanci.map((k) => `${k.type} ${k.name} ${k.content}`).join(", ")}`,
      );
    }
  }
  for (const istenen of istenenler) {
    const ayniTur = tekil.filter(
      (k) =>
        k.type === istenen.type &&
        k.name === istenen.name &&
        (istenen.type !== "TXT" || (k.comment ?? "") === istenen.comment),
    );
    if (ayniTur.length > 1) {
      hatalar.push(
        `${istenen.type} ${istenen.name} için ${ayniTur.length} kayıt var, elle bakılmalı.`,
      );
      continue;
    }
    const var_ = ayniTur[0];
    if (!var_) {
      isler.push({
        tur: "ekle",
        kayit: istenen,
        metin: `eklenecek   ${kayitYazisi(istenen)}`,
      });
      continue;
    }
    if ((var_.comment ?? "") !== istenen.comment) {
      hatalar.push(
        `${istenen.type} ${istenen.name} kaydı başka bir açıklama taşıyor ("${var_.comment ?? ""}"), elle bakılmalı.`,
      );
      continue;
    }
    const farkli =
      istenen.type === "TXT"
        ? txtDegeri(var_.content) !== istenen.content
        : var_.content !== istenen.content || var_.proxied !== istenen.proxied;
    if (farkli) {
      isler.push({
        tur: "degistir",
        id: var_.id,
        kayit: istenen,
        metin: `değişecek   ${istenen.type} ${istenen.name}: ${var_.content}${var_.proxied ? " (vekil açık)" : ""} → ${kayitYazisi(istenen).split(" → ")[1]}`,
      });
    }
  }
  for (const kayit of tekil) {
    const istenir = istenenler.some((i) => i.type === kayit.type && i.name === kayit.name);
    if (!istenir && (kayit.comment ?? "").startsWith(sahipOneki)) {
      isler.push({
        tur: "sil",
        id: kayit.id,
        metin: `silinecek   ${kayit.type} ${kayit.name} → ${kayit.content} (${kayit.comment ?? ""})`,
      });
    }
  }
  return { isler, hatalar };
};

// Kendi alan adı olan sitelerde mağaza sahibinin kendi sağlayıcısında açacağı kayıtlar: www'suz ve www'lu ad için
// A ve AAAA, vekilsiz (karar 0202). Komut bunları yalnız yazar.
export const kendiAlanAdiKayitlari = (
  ipv4: string,
  ipv6: string,
  siteler: { kodAdi: string; adresler: { canli?: string | undefined } }[],
): { kodAdi: string; type: "A" | "AAAA"; name: string; content: string }[] =>
  siteler.flatMap(({ kodAdi, adresler }) => {
    if (adresler.canli === undefined) return [];
    const asil = asilAdresiCoz(adresler.canli);
    if ("hata" in asil || asil.tur !== "kendi") return [];
    return asilAdresAdlari(asil).flatMap((name) => [
      { kodAdi, type: "A" as const, name, content: ipv4 },
      { kodAdi, type: "AAAA" as const, name, content: ipv6 },
    ]);
  });
