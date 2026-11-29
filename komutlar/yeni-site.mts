// "Yeni site kur" komutunun kuralları (kart 0350, karar 0212): cevapların şeması ve denetimi, soruların listesi,
// özet, site klasörünün dosyaları ve yazımı, durum ve sıradaki adım, sunucu kapasitesinin kuralı. Sunucuya ve git'e
// dokunmaz; komutun kendisi komutlar/yeni-site-kur.mts'tedir. Adımlar tariftedir (kurulus-tarifi.mts).

import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { z } from "zod";
import {
  ayarBilgileri,
  ayarSemasi,
  magazaAyarSemasi,
  onekTuret,
} from "../cekirdek/ayar-semasi/ayarlar.ts";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { siteTurleri } from "../cekirdek/kayitlar/site.ts";
import { adresAdiKalibi, adresAdiUret } from "../cekirdek/metinler/adres-adi.ts";
import { metinOkuyucu } from "../cekirdek/metinler/metin.ts";
import { epostaSemasi } from "../cekirdek/moduller/oturum/semalar.ts";
import {
  type Adim,
  type AdimKodu,
  girdiHatalari,
  type KurulusGirdisi,
  kodAdiKullanimHatalari,
  kuruCalistir,
  kurulusAdimlari,
} from "./kurulus-tarifi.mts";
import { bellekBaytlari, siteKutusuBellegi } from "./kutu-kurali.mts";
import { denemeAdresi } from "./on-kapi.mts";

// --- Cevaplar ---

// Cevapların ayrı alanı olan ayarlar: "ayarlar" içinde verilmez, kendi sorusuyla sorulur.
const ayriSorulanAyarlar = [
  "baslangicDemosu",
  "eklentiler",
  "temalar",
  "temaDegistirilebilir",
  "siparisOneki",
] as const;

// Logo site klasörünün marka/ klasöründen gelir (kendi sorusu); mağaza ayarı olarak yazılmaz.
const ayriSorulanMagazaAyarlari = ["logo"] as const;
// Kayıtta gizli işaretli olmasa da kişisel veri taşıyabilen mağaza ayarları (karar 0212): banka hesabı hesap sahibinin
// adını ve IBAN'ı taşır. Panelden girilir.
const paneldenGirilenMagazaAyarlari = ["bankaHesaplari"] as const;
const kisiselOlabilir = (ad: string, alan: z.ZodType): boolean =>
  ayarBilgileri.get(alan)?.kayittaGizli === true ||
  (paneldenGirilenMagazaAyarlari as readonly string[]).includes(ad);

const kodSemasi = z.string().regex(adresAdiKalibi, "Küçük harf, rakam ve tireden oluşmalı.");

export const cevapSemasi = z.strictObject({
  gorunenAd: z.string().trim().min(1).max(100),
  kodAdi: kodSemasi.max(40).optional(),
  tur: z.enum(siteTurleri),
  asilAdres: z.string().optional(),
  baslangicDemosu: kodSemasi.optional(),
  kategoriler: z
    .array(
      z.strictObject({ ad: z.string().trim().min(1).max(100), adresAdi: kodSemasi.optional() }),
    )
    .max(100)
    .optional(),
  vergi: z.unknown().optional(),
  eklentiler: z.array(kodSemasi).default([]),
  temalar: z.array(kodSemasi).min(1).optional(),
  baslangicTemasi: kodSemasi.optional(),
  temaDegistirilebilir: z.boolean().optional(),
  siparisOneki: z.string().optional(),
  ayarlar: z.record(z.string(), z.unknown()).default({}),
  magazaAyarlari: z.record(z.string(), z.unknown()).default({}),
  logo: z.string().optional(),
  yoneticiEpostasi: epostaSemasi,
});
export type Cevaplar = z.output<typeof cevapSemasi>;

// Kod adı verilmezse addan önerilir.
export const kodAdiOnerisi = (cevap: Pick<Cevaplar, "gorunenAd" | "kodAdi">): string =>
  cevap.kodAdi ?? adresAdiUret(cevap.gorunenAd).slice(0, 40).replace(/-+$/, "");

export const logoUzantilari = [".png", ".jpg", ".jpeg", ".webp"] as const;

export type CevapOrtami = {
  // Projedeki siteler ve numaralar (projedekiKodAdlari).
  proje: { siteler: string[]; numaralar: Record<string, number> };
  // cekirdek/demolar altındaki paketler.
  demolar: string[];
  // Kodu çekirdekte olan eklentiler (eklentiKodlari) ve tarifi eklentiler/ altında olanlar.
  eklentiKodlari: readonly string[];
  eklentiTarifleri: readonly string[];
  // Logo dosyası var mı (komut diskte bakar).
  logoVar: (yol: string) => boolean;
  cekirdekSurumu: string;
};

const semaAlani = (sema: z.ZodObject, ad: string): z.ZodType | undefined =>
  (sema.shape as Record<string, z.ZodType>)[ad];

const varsayilani = (alan: z.ZodType | undefined): { var: boolean; deger?: unknown } => {
  const sonuc = alan?.safeParse(undefined);
  return sonuc?.success ? { var: true, deger: sonuc.data } : { var: false };
};

// Cevapların denetimi: şemanın ötesindeki kurallar. Boş dizi geçerli demektir; site klasörünün kendisi ayrıca
// site doğrulamasından geçer.
export const cevapHatalari = (cevap: Cevaplar, ortam: CevapOrtami): string[] => {
  const hatalar: string[] = [];
  const kodAdi = kodAdiOnerisi(cevap);
  // Tarifin girdi denetimi (kimlik ve ayar şeması, asıl adres, varsayılan değer) baştan: numara ve çalışma kopyası
  // açılmadan önce.
  // Eklentinin şema hatası komutun yol gösteren hatasıyla aynı şeyi söyler: o yazılmaz.
  hatalar.push(
    ...girdiHatalari(kurulusGirdisi(cevap, ortam.cekirdekSurumu)).filter(
      (h) => !h.startsWith("ayarlar: eklentiler"),
    ),
  );
  hatalar.push(...kodAdiKullanimHatalari(kodAdi, ortam.proje).map((h) => `kodAdi: ${h}`));
  if (cevap.baslangicDemosu !== undefined && !ortam.demolar.includes(cevap.baslangicDemosu)) {
    hatalar.push(`baslangicDemosu: "${cevap.baslangicDemosu}" diye bir demo paketi yok.`);
  }
  // Karar 0212: demoyla kurulan sitede demonun kategorileri kalır.
  if (cevap.baslangicDemosu !== undefined && cevap.kategoriler !== undefined) {
    hatalar.push(
      "kategoriler: demoyla kurulan sitede demonun kategorileri kalır, mağazanın kategorileri panelden eklenir (karar 0212).",
    );
  }
  for (const eklenti of cevap.eklentiler) {
    if (!ortam.eklentiTarifleri.includes(eklenti)) {
      hatalar.push(`eklentiler: "${eklenti}" eklentisinin tarifi yok (eklentiler/${eklenti}.md).`);
    } else if (!ortam.eklentiKodlari.includes(eklenti)) {
      hatalar.push(
        `eklentiler: "${eklenti}" çekirdekte kurulu değil; önce /eklenti-ekle ${eklenti}.`,
      );
    }
  }
  if (new Set(cevap.eklentiler).size !== cevap.eklentiler.length) {
    hatalar.push("eklentiler: aynı eklenti iki kez yazılmış.");
  }
  for (const ad of Object.keys(cevap.ayarlar)) {
    if ((ayriSorulanAyarlar as readonly string[]).includes(ad)) {
      hatalar.push(`ayarlar: ${ad}: kendi sorusuyla verilir, ayarlar içinde değil.`);
    }
  }
  for (const [ad, deger] of Object.entries(cevap.magazaAyarlari)) {
    const alan = semaAlani(magazaAyarSemasi, ad);
    if (alan === undefined) {
      hatalar.push(`magazaAyarlari: ${ad}: mağaza sahibinin ayarı değil.`);
      continue;
    }
    // Karar 0212: kişisel veri taşıyabilen mağaza bilgileri panelden girilir, site klasörüne yazılmaz.
    if (kisiselOlabilir(ad, alan)) {
      hatalar.push(
        `magazaAyarlari: ${ad}: kişisel veri taşıyabilir, panelden girilir (karar 0212).`,
      );
      continue;
    }
    if ((ayriSorulanMagazaAyarlari as readonly string[]).includes(ad)) {
      hatalar.push(`magazaAyarlari: ${ad}: kendi sorusuyla verilir, magazaAyarlari içinde değil.`);
      continue;
    }
    const sonuc = alan.safeParse(deger);
    if (!sonuc.success) hatalar.push(`magazaAyarlari: ${ad}: ${sonuc.error.issues[0]?.message}`);
    const varsayilan = varsayilani(alan);
    if (varsayilan.var && JSON.stringify(varsayilan.deger) === JSON.stringify(deger)) {
      hatalar.push(`magazaAyarlari: ${ad}: varsayılanıyla aynı, yazılmaz.`);
    }
  }
  if (cevap.logo !== undefined) {
    if (!(logoUzantilari as readonly string[]).includes(extname(cevap.logo).toLowerCase())) {
      hatalar.push(`logo: uzantısı ${logoUzantilari.join(", ")} olmalı.`);
    } else if (!ortam.logoVar(cevap.logo)) {
      hatalar.push(`logo: ${cevap.logo} bulunamadı.`);
    }
  }
  if (
    cevap.baslangicTemasi !== undefined &&
    cevap.temalar !== undefined &&
    !cevap.temalar.includes(cevap.baslangicTemasi)
  ) {
    hatalar.push("baslangicTemasi: temalar listesinde olmalı.");
  }
  return hatalar;
};

// Altyapı sahibinin ayarlar.json'u: cevabın ayarları ve ayrı sorulan ayarlar. Ayrı sorulanlar varsayılanıyla
// aynıysa yazılmaz (tarif: varsayılanla aynı değer yazılmaz); "ayarlar"ın içindeki varsayılan değer ise tarifin
// girdi denetiminde hata olur.
const ayarlarDosyasi = (cevap: Cevaplar): Record<string, unknown> => {
  const ayrilar: Record<string, unknown> = {
    baslangicDemosu: cevap.baslangicDemosu,
    eklentiler: cevap.eklentiler,
    temalar: cevap.temalar,
    temaDegistirilebilir: cevap.temaDegistirilebilir,
    siparisOneki: cevap.siparisOneki,
  };
  const yazilacaklar = Object.entries(ayrilar).filter(([ad, deger]) => {
    if (deger === undefined) return false;
    const varsayilan = varsayilani(semaAlani(ayarSemasi, ad));
    return !(varsayilan.var && JSON.stringify(varsayilan.deger) === JSON.stringify(deger));
  });
  return { ...cevap.ayarlar, ...Object.fromEntries(yazilacaklar) };
};

export const kurulusGirdisi = (cevap: Cevaplar, cekirdekSurumu: string): KurulusGirdisi => ({
  kodAdi: kodAdiOnerisi(cevap),
  gorunenAd: cevap.gorunenAd,
  tur: cevap.tur,
  cekirdekSurumu,
  ayarlar: ayarlarDosyasi(cevap),
  ...(cevap.asilAdres === undefined ? {} : { asilAdres: cevap.asilAdres }),
});

// --- Site klasörü ---

// Site klasörünün tarifin "elle" parçaları (kimlik ve ayarlar tariftedir, kuruCalistir): mağazanın kendi başlangıç
// dosyaları, logo ve KURALLAR.md iskeleti. Dönen yollar site klasörüne görelidir; logo diskten kopyalanır.
export const siteEkDosyalari = (
  cevap: Cevaplar,
  tarih: string,
): { dosyalar: Record<string, unknown>; logo?: { kaynak: string; hedef: string } } => {
  const dosyalar: Record<string, unknown> = {};
  if (Object.keys(cevap.magazaAyarlari).length > 0) {
    dosyalar["baslangic/ayarlar.json"] = cevap.magazaAyarlari;
  }
  if (cevap.vergi !== undefined) dosyalar["baslangic/vergi.json"] = cevap.vergi;
  if (cevap.baslangicTemasi !== undefined) {
    dosyalar["baslangic/tema.json"] = { tema: cevap.baslangicTemasi };
  }
  if (cevap.kategoriler !== undefined) {
    dosyalar["baslangic/katalog.json"] = {
      kategoriler: cevap.kategoriler.map((k) => ({
        ad: k.ad,
        adresAdi: k.adresAdi ?? adresAdiUret(k.ad),
      })),
      markalar: [],
      etiketler: [],
      urunler: [],
    };
  }
  const tur = cevap.tur === "demo" ? "Demo site" : "Gerçek mağaza";
  const icerik =
    cevap.baslangicDemosu !== undefined
      ? `Başlangıç içeriği \`${cevap.baslangicDemosu}\` paketindedir (\`cekirdek/demolar/${cevap.baslangicDemosu}/\`, karar 0203).`
      : "Başlangıç demosu yoktur (karar 0212): ürünler ve görünüş panelden ya da Demolar ekranından gelir.";
  dosyalar["KURALLAR.md"] =
    `# ${cevap.gorunenAd}\n\n${tur}. ${tarih} tarihinde \`pnpm yeni-site-kur\` ile kuruldu (kart 0350, karar 0212).\n\n${icerik}\n\nMağaza sahibinin bilgileri (unvan, adres, iletişim, vergi bilgileri) site klasöründe değil, panelin Mağaza bilgileri ekranındadır.\n`;
  return {
    dosyalar,
    ...(cevap.logo === undefined
      ? {}
      : {
          logo: {
            kaynak: cevap.logo,
            hedef: `marka/logo${extname(cevap.logo).toLowerCase().replace(".jpeg", ".jpg")}`,
          },
        }),
  };
};

// Site klasörünü yazar: tarifin dosyaları (kimlik, ayarlar) ve ek dosyalar. Klasör var olmamalı. Dönen değer sitenin
// numarasıdır (numaralar dosyasına çağıran yazar).
export const siteKlasorunuYaz = (
  klasor: string,
  cevap: Cevaplar,
  cekirdekSurumu: string,
  numaralar: Record<string, number>,
  tarih: string,
): number => {
  if (existsSync(klasor)) throw new Error(`${klasor} zaten var.`);
  const kuru = kuruCalistir(kurulusGirdisi(cevap, cekirdekSurumu), "deneme", numaralar);
  const ek = siteEkDosyalari(cevap, tarih);
  // Önce yanındaki geçici klasöre yazılır, bitince adı verilir: yarıda kalan yazım klasörü yarım bırakmaz.
  const gecici = `${klasor}.yaziliyor`;
  rmSync(gecici, { recursive: true, force: true });
  for (const [yol, icerik] of Object.entries({ ...kuru.dosyalar, ...ek.dosyalar })) {
    const hedef = join(gecici, yol);
    mkdirSync(dirname(hedef), { recursive: true });
    writeFileSync(
      hedef,
      typeof icerik === "string" ? icerik : `${JSON.stringify(icerik, null, 2)}\n`,
    );
  }
  if (ek.logo !== undefined) {
    const hedef = join(gecici, ek.logo.hedef);
    mkdirSync(dirname(hedef), { recursive: true });
    copyFileSync(ek.logo.kaynak, hedef);
  }
  renameSync(gecici, klasor);
  return kuru.numara;
};

// Kurulum başlamadan sitenin klasörünü geçici bir yerde (deponun düzeninde, paketler projedeki klasöre bağlı) kurar ve
// site doğrulamasından geçirir: hata numara ve çalışma kopyası açılmadan çıkar. Geçici klasör silinir.
export const onDogrulama = (
  cevap: Cevaplar,
  cekirdekSurumu: string,
  numaralar: Record<string, number>,
  demolarKlasoru: string,
): string[] => {
  const kok = mkdtempSync(join(tmpdir(), "yeni-site-on-"));
  try {
    mkdirSync(join(kok, "cekirdek"));
    symlinkSync(demolarKlasoru, join(kok, "cekirdek", "demolar"));
    const klasor = join(kok, "siteler", kodAdiOnerisi(cevap));
    siteKlasorunuYaz(klasor, cevap, cekirdekSurumu, numaralar, "0000-00-00");
    const sonuc = siteKlasorunuDogrula(klasor);
    return sonuc.gecerli ? [] : sonuc.hatalar;
  } catch (hata) {
    return [(hata as Error).message];
  } finally {
    rmSync(kok, { recursive: true, force: true });
  }
};

// --- Sorular ---

export type Soru = { kod: string; soru: string; varsayilan?: unknown; not?: string };

const okuyucu = metinOkuyucu("tr");

// Şemadaki ayarların soruları: açıklaması ve varsayılanıyla. Ayrı sorulanlar ve kişisel veri taşıyabilenler
// listede yoktur.
const ayarSorulari = (sema: z.ZodObject, onek: string, ayrilar: readonly string[]): Soru[] =>
  Object.entries(sema.shape as Record<string, z.ZodType>).flatMap(([ad, alan]) => {
    if (ayrilar.includes(ad)) return [];
    const bilgi = ayarBilgileri.get(alan);
    if (kisiselOlabilir(ad, alan)) return [];
    const varsayilan = varsayilani(alan);
    return [
      {
        kod: `${onek}.${ad}`,
        soru: bilgi ? okuyucu(bilgi.aciklama) : ad,
        ...(!varsayilan.var
          ? { not: "varsayılanı yok" }
          : varsayilan.deger === undefined
            ? { not: "varsayılan boş" }
            : { varsayilan: varsayilan.deger }),
      },
    ];
  });

export const sorular = (demolar: string[], eklentiler: readonly string[]): Soru[] => [
  { kod: "gorunenAd", soru: "Mağazanın adı (vitrinde ve panelde)." },
  {
    kod: "kodAdi",
    soru: "Kod adı.",
    not: "verilmezse addan önerilir; sipariş öneki de addan türer",
  },
  { kod: "tur", soru: "Gerçek mağaza mı, demo mu?", not: siteTurleri.join(" ya da ") },
  {
    kod: "asilAdres",
    soru: "Asıl adres: alt adres (https://<ad>.eticaretmagazasi.com) ya da mağazanın kendi alan adı.",
    not: "verilmezse yalnız deneme adresi (karar 0202)",
  },
  {
    kod: "baslangicDemosu",
    soru: "Başlanacak demo.",
    not: `paketler: ${demolar.join(", ") || "yok"}; uygun sektör demosu yoksa boş başlar (karar 0212)`,
  },
  {
    kod: "kategoriler",
    soru: "Ne satıyor, kategorileri neler?",
    not: "yalnız demosuz sitede; demoyla kurulan sitede demonun kategorileri kalır (karar 0212)",
  },
  { kod: "vergi", soru: "Vergi sınıfları ve oranları (baslangic/vergi.json)." },
  {
    kod: "eklentiler",
    soru: "Kurulacak eklentiler.",
    varsayilan: [],
    not: `çekirdekte kurulu: ${eklentiler.join(", ")}; katalogdaki öteki eklenti önce /eklenti-ekle ile`,
  },
  {
    kod: "temalar",
    soru: "Kullanılabilecek temalar ve başlangıç teması (baslangicTemasi).",
    not: "verilmezse bütün hazır temalar",
  },
  {
    kod: "temaDegistirilebilir",
    soru: "Mağaza sahibi temayı değiştirebilsin mi?",
    varsayilan: varsayilani(semaAlani(ayarSemasi, "temaDegistirilebilir")).deger,
  },
  {
    kod: "siparisOneki",
    soru: "Sipariş numarası öneki.",
    not: "verilmezse addan üç harf; satış başlayınca değişmez",
  },
  { kod: "logo", soru: "Logo dosyası.", not: "verilmezse mağaza sahibi panelden yükler" },
  {
    kod: "yoneticiEpostasi",
    soru: "Altyapı sahibinin yönetici hesabının e-postası.",
    not: "kayda girmez; mağaza sahibinin hesabı teslimde açılır (karar 0212)",
  },
  ...ayarSorulari(ayarSemasi, "ayarlar", ayriSorulanAyarlar),
  ...ayarSorulari(magazaAyarSemasi, "magazaAyarlari", ayriSorulanMagazaAyarlari),
];

// --- Özet ve durum ---

// Cevapların özeti: aynı cevaplarla yeniden çalıştırılınca kaldığı yerden sürülür, değişince durulur.
export const cevapOzeti = (cevap: Cevaplar): string => {
  const sirala = (deger: unknown): unknown =>
    Array.isArray(deger)
      ? deger.map(sirala)
      : deger !== null && typeof deger === "object"
        ? Object.fromEntries(
            Object.keys(deger)
              .sort()
              .map((k) => [k, sirala((deger as Record<string, unknown>)[k])]),
          )
        : deger;
  return createHash("sha256")
    .update(JSON.stringify(sirala(cevap)))
    .digest("hex");
};

export const durumSemasi = z.strictObject({
  ozet: z.string(),
  yapilan: z.array(z.string()),
  // Gönderilen kayıt (kayit-ve-hat): yayın ve hat bu kayıtla.
  kayit: z.string().optional(),
});
export type Durum = z.output<typeof durumSemasi>;

// Adım bu sitede var mı: asıl adresi olmayan sitede alan adı adımı yoktur.
export const adimGerekli = (adim: Adim, cevap: Cevaplar): boolean =>
  adim.kod !== "alan-adi" || cevap.asilAdres !== undefined;

export const onayGerekir = (adim: Adim): boolean => adim.geriAlinamaz || adim.etkiler !== undefined;

export type Siradaki =
  | { tur: "bitti" }
  // Cevaplar değişti. Henüz gönderilmediyse çalışma kopyası ve durum silinip baştan kurulabilir (--bastan).
  | { tur: "ozet-tutmuyor"; gonderildi: boolean }
  | { tur: "onay-gerekli"; adim: Adim }
  | { tur: "calistir"; adim: Adim };

// Sıradaki adım: durumda yapılmış adımlar atlanır, onay isteyen adım onaysız çalışmaz.
export const siradakiAdim = (
  cevap: Cevaplar,
  durum: Durum | undefined,
  onaylar: readonly string[],
  adimlar: readonly Adim[] = kurulusAdimlari,
): Siradaki => {
  if (durum !== undefined && durum.ozet !== cevapOzeti(cevap)) {
    return { tur: "ozet-tutmuyor", gonderildi: durum.kayit !== undefined };
  }
  const yapilan = new Set(durum?.yapilan ?? []);
  const adim = adimlar.find((a) => adimGerekli(a, cevap) && !yapilan.has(a.kod));
  if (adim === undefined) return { tur: "bitti" };
  // Gönderilmiş kaydın hattını beklemek yeni onay istemez: geri alınamaz iş (gönderme) yapıldı.
  const gonderilmis = adim.kod === "kayit-ve-hat" && durum?.kayit !== undefined;
  if (onayGerekir(adim) && !gonderilmis && !onaylar.includes(adim.kod)) {
    return { tur: "onay-gerekli", adim };
  }
  return { tur: "calistir", adim };
};

export const adimiYapildiYaz = (durum: Durum, kod: AdimKodu): Durum => ({
  ...durum,
  yapilan: durum.yapilan.includes(kod) ? durum.yapilan : [...durum.yapilan, kod],
});

export const ozetMetni = (cevap: Cevaplar, girdi: KurulusGirdisi, numara: number): string[] => [
  `mağaza      ${cevap.gorunenAd} (${cevap.tur === "demo" ? "demo" : "gerçek mağaza"})`,
  `kod adı     ${girdi.kodAdi}, numara ${numara}`,
  `sipariş     öneki ${cevap.siparisOneki ?? onekTuret(cevap.gorunenAd)}`,
  `adres       https://${denemeAdresi(girdi.kodAdi)}${cevap.asilAdres ? `, asıl adres ${cevap.asilAdres}` : ""}`,
  `içerik      ${
    cevap.baslangicDemosu
      ? `${cevap.baslangicDemosu} paketi`
      : `boş başlar, ${cevap.kategoriler?.length ?? 0} kategori`
  }`,
  `eklentiler  ${cevap.eklentiler.join(", ") || "yok"}`,
  `temalar     ${cevap.temalar?.join(", ") ?? "bütün hazır temalar"}${cevap.baslangicTemasi ? `, başlangıç ${cevap.baslangicTemasi}` : ""}`,
  `ayarlar     ${Object.keys(girdi.ayarlar).join(", ") || "varsayılanlar"}`,
  `mağaza      ${Object.keys(cevap.magazaAyarlari).join(", ") || "varsayılanlar"}`,
  `logo        ${cevap.logo ?? "yok (panelden)"}`,
];

// --- Kapasite ---

export type Kapasite = { bellekKullanilabilir: number; diskYuzde: number; diskBos: number };

// Sunucuda ölçen betik: üç satır, bayt ve yüzde.
export const kapasiteBetigi = (klasor: string): string =>
  `awk '/^MemAvailable:/{printf "bellek=%d\\n", $2*1024}' /proc/meminfo; df -B1 --output=pcent,avail ${klasor} | tail -1 | awk '{gsub("%","",$1); printf "disk=%s\\nbos=%s\\n", $1, $2}'`;

export const kapasiteyiCoz = (cikti: string): Kapasite | undefined => {
  const oku = (ad: string) => {
    const deger = new RegExp(`^${ad}=(\\d+)$`, "m").exec(cikti)?.[1];
    return deger === undefined ? undefined : Number(deger);
  };
  const [bellekKullanilabilir, diskYuzde, diskBos] = [oku("bellek"), oku("disk"), oku("bos")];
  if (bellekKullanilabilir === undefined || diskYuzde === undefined || diskBos === undefined) {
    return undefined;
  }
  return { bellekKullanilabilir, diskYuzde, diskBos };
};

export const kapasiteSinirlari = {
  // Yeni sitenin iki kutusu (site ve arka plan) için sınırlarının yarısı: yerel ölçümde zirve sınırın yarısının
  // altında (kart 0094).
  bellek: bellekBaytlari(siteKutusuBellegi),
  diskYuzde: 80,
  diskBos: 5 * 1024 ** 3,
} as const;

export const kapasiteHatalari = (olcum: Kapasite | undefined): string[] => {
  if (olcum === undefined) return ["kapasite ölçülemedi"];
  const mb = (bayt: number) => `${Math.round(bayt / 1024 ** 2)} MB`;
  return [
    ...(olcum.bellekKullanilabilir < kapasiteSinirlari.bellek
      ? [
          `kullanılabilir bellek ${mb(olcum.bellekKullanilabilir)}, en az ${mb(kapasiteSinirlari.bellek)} gerekir`,
        ]
      : []),
    ...(olcum.diskYuzde >= kapasiteSinirlari.diskYuzde
      ? [`disk %${olcum.diskYuzde} dolu, %${kapasiteSinirlari.diskYuzde}'in altında olmalı`]
      : []),
    ...(olcum.diskBos < kapasiteSinirlari.diskBos
      ? [`diskte ${mb(olcum.diskBos)} boş, en az ${mb(kapasiteSinirlari.diskBos)} gerekir`]
      : []),
  ];
};

// --- Kayıt ve gönderme (kayit-ve-hat) ---

// Git'in o anki hâli: komut ölçer, karar buradadır. Her alt adım yapılmışsa atlanır: yarıda kalan adım yeniden
// çalıştırılınca kaldığı yerden sürer (bağımsız kontrolün bulgusu, kart 0350).
export type KayitGozlemi = {
  anaDalAdi: string;
  anaTemiz: boolean;
  kopyaVar: boolean;
  kopyadaDegisiklik: boolean;
  dalVar: boolean;
  // Dalın ucu ana daldan ileride mi (ana dal dalın atası mı); ana dal ilerlediyse dal yeniden temele alınır.
  anaDalDalinAtasi: boolean;
  // Ana dal dalın ucunu içeriyor mu (ana dala alınmış).
  anaDalDaliIceriyor: boolean;
  // origin'deki ana dal ana daldaki ucu içeriyor mu (gönderilmiş).
  uzakAnaDaliIceriyor: boolean;
};

export type KayitIslemi =
  | "kaydet"
  | "yeniden-temele-al"
  | "ana-dala-al"
  | "gonder"
  | "kopyayi-kaldir"
  | "dali-sil";

export const kayitIslemleri = (g: KayitGozlemi): KayitIslemi[] | { hata: string } => {
  if (g.anaDalAdi !== "main") return { hata: `Ana klasör main dalında değil (${g.anaDalAdi}).` };
  const islemler: KayitIslemi[] = [];
  if (!g.anaDalDaliIceriyor) {
    if (!g.dalVar) return { hata: "Sitenin dalı yok ve ana dalda değil: site klasörü kaybolmuş." };
    if (!g.anaTemiz)
      return { hata: "Ana klasörde kaydedilmemiş değişiklik var: ana dala alınmadı." };
    if (!g.kopyaVar) return { hata: "Sitenin dalı ana dala alınmadı ve çalışma kopyası yok." };
    if (g.kopyadaDegisiklik) islemler.push("kaydet");
    if (!g.anaDalDalinAtasi) islemler.push("yeniden-temele-al");
    islemler.push("ana-dala-al");
  }
  if (!g.uzakAnaDaliIceriyor || !g.anaDalDaliIceriyor) islemler.push("gonder");
  if (g.kopyaVar) islemler.push("kopyayi-kaldir");
  if (g.dalVar) islemler.push("dali-sil");
  return islemler;
};

// --- Kuru çalıştırma ---

// Bu sitenin adımları: her biri yapılır mı, onay ister mi (nedeniyle). --kuru bunu yazar; sunucuya ve git'e dokunmaz.
export const adimPlani = (
  cevap: Cevaplar,
  adimlar: readonly Adim[] = kurulusAdimlari,
): {
  kod: AdimKodu;
  ad: string;
  yer: Adim["yer"];
  durum: "yapilir" | "yok" | "onay";
  neden?: string;
}[] =>
  adimlar.map((adim) =>
    !adimGerekli(adim, cevap)
      ? { kod: adim.kod, ad: adim.ad, yer: adim.yer, durum: "yok", neden: "asıl adres yok" }
      : onayGerekir(adim)
        ? {
            kod: adim.kod,
            ad: adim.ad,
            yer: adim.yer,
            durum: "onay",
            neden: adim.geriAlinamaz ? `geri alınamaz: ${adim.geriAlis}` : (adim.etkiler ?? ""),
          }
        : { kod: adim.kod, ad: adim.ad, yer: adim.yer, durum: "yapilir" },
  );
