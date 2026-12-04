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
import {
  demoKlasoru,
  demoTaniminiOku,
  type Site,
  siteKlasorunuDogrula,
} from "../cekirdek/ayar-semasi/site-klasoru.ts";
import type { EpostaHizmeti } from "../cekirdek/kayitlar/eposta.ts";
import { siteTurleri } from "../cekirdek/kayitlar/site.ts";
import { adresAdiKalibi, adresAdiUret } from "../cekirdek/metinler/adres-adi.ts";
import { metinOkuyucu } from "../cekirdek/metinler/metin.ts";
import { demoPaketiniOku } from "../cekirdek/moduller/demo/paket.ts";
import { demolarAcikMi, sunulanDemoKodlari } from "../cekirdek/moduller/demo/sunulan.ts";
import { yoneticiAdiSemasi } from "../cekirdek/moduller/ekip/semalar.ts";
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
import { denemeAdresi, postaAlanAdi } from "./on-kapi.mts";

// --- Cevaplar ---

// Cevapların ayrı alanı olan ayarlar: "ayarlar" içinde verilmez, kendi sorusuyla sorulur.
const ayriSorulanAyarlar = [
  "baslangicDemosu",
  "eklentiler",
  "temalar",
  "temaDegistirilebilir",
  "siparisOneki",
  // Tarif yazar (kart 0060): gerçek mağazada hizmet ve gönderen adresi, demo sitede yok.
  "epostaHizmeti",
  "epostaGonderenAdresi",
] as const;

// Yeni gerçek mağazanın e-posta hizmeti (karar 0225).
const varsayilanEpostaHizmeti: EpostaHizmeti = "resend";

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
  // Başlanacak demo (karar 0212): gerçek mağazada Demolar ekranının içe aktarmasıyla, örnek ürünlü ya da ürünsüz;
  // demo sitede başlangıç demosu (baslangicDemosu ayarı), örnekUrunler verilmez.
  demo: z.strictObject({ kod: kodSemasi, ornekUrunler: z.boolean().optional() }).optional(),
  // Mağaza sahibi (karar 0212): gerçek mağazada zorunlu, panele davet hazırlanır. Kayda girmez.
  magazaSahibi: z.strictObject({ ad: yoneticiAdiSemasi, eposta: epostaSemasi }).optional(),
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
  const gercek = cevap.tur === "gercek";
  if (cevap.demo !== undefined && !ortam.demolar.includes(cevap.demo.kod)) {
    hatalar.push(`demo: "${cevap.demo.kod}" diye bir demo paketi yok.`);
  }
  // Karar 0212: gerçek mağazada demo içe aktarılır (örnek ürünler sorulur), demo sitede başlangıç demosudur.
  if (gercek && cevap.demo !== undefined && cevap.demo.ornekUrunler === undefined) {
    hatalar.push("demo.ornekUrunler: örnek ürünlerin gelip gelmeyeceği yazılmalı.");
  }
  if (!gercek && cevap.demo?.ornekUrunler !== undefined) {
    hatalar.push(
      "demo.ornekUrunler: demo sitede sorulmaz, demonun içeriği sitenin kendisidir (karar 0212).",
    );
  }
  if (gercek && cevap.demo !== undefined) {
    if (cevap.ayarlar["demolarEkrani"] === false) {
      hatalar.push("demo: Demolar ekranı kapalı sitede demo içe aktarılamaz.");
    }
    const liste = cevap.ayarlar["kullanilabilirDemolar"];
    if (Array.isArray(liste) && !liste.includes(cevap.demo.kod)) {
      hatalar.push(`demo: "${cevap.demo.kod}" kullanilabilirDemolar listesinde olmalı.`);
    }
  }
  // Demo sitenin içeriği tek parçadır (karar 0203): kategorileri demonundur.
  if (!gercek && cevap.demo !== undefined && cevap.kategoriler !== undefined) {
    hatalar.push(
      "kategoriler: demo sitede demonun kategorileri kalır, kategori verilmez (karar 0203, 0212).",
    );
  }
  if (gercek && cevap.magazaSahibi === undefined) {
    hatalar.push(
      "magazaSahibi: gerçek mağazada mağaza sahibinin adı ve e-postası yazılmalı (karar 0212).",
    );
  }
  if (!gercek && cevap.magazaSahibi !== undefined) {
    hatalar.push("magazaSahibi: demo sitede mağaza sahibi yoktur.");
  }
  if (cevap.magazaSahibi !== undefined && cevap.magazaSahibi.eposta === cevap.yoneticiEpostasi) {
    hatalar.push("magazaSahibi.eposta: altyapı sahibinin yönetici e-postasından farklı olmalı.");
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
  // Vergi sınıfı olan sitenin vergi adı olur (fiyatın yanındaki "... dahil"; çekirdeğin vergi testi her vergili
  // sitede arar). Kart 0350'nin sunucu denemesi bulduğu eksik.
  if (cevap.vergi !== undefined && cevap.magazaAyarlari["vergiAdi"] === undefined) {
    hatalar.push("magazaAyarlari.vergiAdi: vergi sınıfı verilince vergi adı da yazılmalı.");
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
    // Gerçek mağazada demo içe aktarılır, başlangıç demosu yazılmaz (karar 0212).
    baslangicDemosu: cevap.tur === "demo" ? cevap.demo?.kod : undefined,
    eklentiler: cevap.eklentiler,
    temalar: cevap.temalar,
    temaDegistirilebilir: cevap.temaDegistirilebilir,
    siparisOneki: cevap.siparisOneki,
    // Gerçek mağazanın e-postası gider (kart 0060, karar 0225): hizmet ve altyapının posta alan adındaki adresi.
    epostaHizmeti: cevap.tur === "gercek" ? varsayilanEpostaHizmeti : undefined,
    epostaGonderenAdresi:
      cevap.tur === "gercek" ? `${kodAdiOnerisi(cevap)}@${postaAlanAdi}` : undefined,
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
    cevap.demo === undefined
      ? "Demo yoktur (karar 0212): ürünler ve görünüş panelden ya da Demolar ekranından gelir."
      : cevap.tur === "demo"
        ? `Başlangıç içeriği \`${cevap.demo.kod}\` paketindedir (\`cekirdek/demolar/${cevap.demo.kod}/\`, karar 0203).`
        : `Kurulumda \`${cevap.demo.kod}\` demosu Demolar ekranının içe aktarmasıyla ${cevap.demo.ornekUrunler ? "örnek ürünleriyle" : "örnek ürünsüz"} uygulandı (karar 0212); örnekler işaretlidir.`;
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

// Gerçek mağazada içe aktarılacak demo, Demolar ekranının içe aktarmasının paket okuyucusundan (demoPaketiniOku) sitenin
// kurallarıyla geçmeli: dil, para birimi, saat dilimi, vergi sınıfları, tema (karar 0204, 0208). Başlangıç teması
// verilmediyse demonun önerdiği tema uygulanır: tema değiştirilebilir olmalı. Paket Demolar ekranında sunulmalı.
export const demoIceAktarmaHatalari = (cevap: Cevaplar, klasor: string, site: Site): string[] => {
  if (cevap.tur !== "gercek" || cevap.demo === undefined) return [];
  const { kod } = cevap.demo;
  const tanim = demoTaniminiOku(demoKlasoru(klasor, kod));
  if (!tanim.gecerli) return tanim.hatalar.map((h) => `demo: ${h}`);
  const hatalar: string[] = [];
  if (!demolarAcikMi(site.ayarlar) || !sunulanDemoKodlari(site.ayarlar, [kod]).includes(kod)) {
    hatalar.push(`demo: "${kod}" sitenin Demolar ekranında sunulmuyor.`);
  }
  if (cevap.baslangicTemasi === undefined && !site.ayarlar.temaDegistirilebilir) {
    hatalar.push(
      "demo: tema değiştirilemeyen sitede demonun önerdiği tema uygulanamaz; baslangicTemasi verilmeli.",
    );
  }
  const paket = demoPaketiniOku(
    klasor,
    kod,
    site,
    cevap.baslangicTemasi ?? tanim.deger.onerilenTema,
  );
  if (!paket.gecerli) hatalar.push(...paket.hatalar.map((h) => `demo: ${h}`));
  return hatalar;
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
    if (!sonuc.gecerli) return sonuc.hatalar;
    return demoIceAktarmaHatalari(cevap, klasor, sonuc.site);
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
    kod: "magazaSahibi",
    soru: "Mağaza sahibinin adı ve e-postası ({ ad, eposta }).",
    not: "gerçek mağazada zorunlu; panele davet hazırlanır, bağlantı ~/.altyapi/davet/ dosyasına yazılır; kayda girmez (karar 0212)",
  },
  {
    kod: "demo",
    soru: "Başlanacak demo ve örnek ürünler gelsin mi ({ kod, ornekUrunler }).",
    not: `paketler: ${demolar.join(", ") || "yok"}; gerçek mağazada Demolar ekranının içe aktarmasıyla, örnekler işaretli; verilmezse boş başlar (karar 0212)`,
  },
  {
    kod: "kategoriler",
    soru: "Ne satıyor, kategorileri neler?",
    not: "gerçek mağazada demoyla birlikte de; demonun aynı adlı kategorisi mağazanınkine bağlanır (karar 0208, 0212)",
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
    not: "kayda girmez; daveti gönderen bu hesaptır (karar 0212)",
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
  // İstenen demo içe aktarmanın kimliği (demo-ice-aktarma): yeniden çalıştırılınca yeniden istenmez, durumu sorulur.
  demoIceAktarma: z.string().optional(),
});
export type Durum = z.output<typeof durumSemasi>;

// Adım bu sitede var mı: asıl adresi olmayan sitede alan adı adımı yoktur.
// Gerçek mağazada demo seçilmediyse demo içe aktarma, demo sitede ikisi de yoktur (karar 0212).
export const adimGerekli = (adim: Adim, cevap: Cevaplar): boolean => {
  if (adim.kod === "alan-adi") return cevap.asilAdres !== undefined;
  if (adim.kod === "demo-ice-aktarma") return cevap.tur === "gercek" && cevap.demo !== undefined;
  if (adim.kod === "sahip-daveti") return cevap.tur === "gercek";
  // Kart 0060: e-posta hizmeti yalnız gerçek mağazada yazılır (ayarlarDosyasi).
  if (adim.kod === "eposta-anahtari") return cevap.tur === "gercek";
  return true;
};

const adimYokNedeni = (adim: Adim, cevap: Cevaplar): string =>
  adim.kod === "alan-adi"
    ? "asıl adres yok"
    : cevap.tur === "demo"
      ? "demo site"
      : "demo seçilmedi";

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
    cevap.demo === undefined
      ? "demo yok, boş başlar"
      : cevap.tur === "demo"
        ? `${cevap.demo.kod} paketi (başlangıç demosu)`
        : `${cevap.demo.kod} içe aktarılır, ${cevap.demo.ornekUrunler ? "örnek ürünlerle" : "örnek ürünsüz"}`
  }; ${cevap.kategoriler?.length ?? 0} kategori`,
  `sahip       ${cevap.magazaSahibi ? `${cevap.magazaSahibi.ad} <${cevap.magazaSahibi.eposta}>, panel daveti` : "yok"}`,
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
  // Kopyada kaydedilmemiş değişiklik varsa dal ana dalda görünse de kaydedilir: ilk çalışmada dalın kaydı yoktur, ucu
  // ana dalınkiyle aynıdır (kart 0350'nin sunucu denemesi: kaydedilmeden gönderiliyordu).
  const kaydedilecek = g.kopyaVar && g.kopyadaDegisiklik;
  if (!g.anaDalDaliIceriyor || kaydedilecek) {
    if (!g.dalVar) return { hata: "Sitenin dalı yok ve ana dalda değil: site klasörü kaybolmuş." };
    if (!g.anaTemiz)
      return { hata: "Ana klasörde kaydedilmemiş değişiklik var: ana dala alınmadı." };
    if (!g.kopyaVar) return { hata: "Sitenin dalı ana dala alınmadı ve çalışma kopyası yok." };
    if (kaydedilecek) islemler.push("kaydet");
    if (!g.anaDalDalinAtasi) islemler.push("yeniden-temele-al");
    islemler.push("ana-dala-al");
  }
  // Ana dala alınan kayıt her zaman gönderilir: gözlem kayıttan önce yapıldığı için uzak dal "içeriyor" görünebilir
  // (yeni dalın ucu gönderilmiş ana dalınkiyle aynıdır).
  if (!g.uzakAnaDaliIceriyor || !g.anaDalDaliIceriyor || islemler.includes("ana-dala-al")) {
    islemler.push("gonder");
  }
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
      ? {
          kod: adim.kod,
          ad: adim.ad,
          yer: adim.yer,
          durum: "yok",
          neden: adimYokNedeni(adim, cevap),
        }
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
