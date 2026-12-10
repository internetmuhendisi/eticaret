// Arama motorlarına kapalı site kapalı kalır (kart 0473, karar 0222). Hangi sayfa türünün dizine girebileceğinin ve
// bir adresin açıklığının ölçüldüğü tek kural. Ölçenler: tarayıcı testleri (kapalı site, gerçek uygulama), yerel ortam
// denemesi (açık ve kapalı site, kutu ve Caddy), sunucu denetimi ve bekçinin "arama-motoru" kontrolü (deneme ve asıl
// adres, ön kapı). Bu dosya başka bir şey içe aktarmaz: komutlar ve sahip paneli de okur.

// Asıl adres arama motorlarına açık mı: altyapı sahibinin ayarı (karar 0202). Tema demosu her zaman kapalıdır
// (kart 0116). Deneme adresini ön kapı ayardan bağımsız kapatır. Ara katman ve bekçi de bu kuralı okur.
export const aramaMotorunaAcikMi = (site: {
  ayarlar: { aramaMotorlarinaAcik?: boolean | undefined; temaDemosu?: boolean | undefined };
}): boolean => site.ayarlar.aramaMotorlarinaAcik === true && site.ayarlar.temaDemosu !== true;

// Vitrinin her sayfa türünün beklentisi. "ayara-bagli": site açıksa dizine girer, kapalıysa noindex. "kapali": her zaman
// noindex (filtreli liste, arama, hesap, sepet, ödeme ve sipariş sayfaları; robots.txt da taramayı keser). Ekran ve hız
// ölçümünün sayfa listesi (cekirdek/testler/uctan-uca/vitrin-sayfa-adresleri.ts) aynı adları taşır: beklentisi
// yazılmamış tür dizinHatalari'nda hatadır.
export const dizinBeklentisi = {
  "ana sayfa": "ayara-bagli",
  kategori: "ayara-bagli",
  marka: "ayara-bagli",
  etiket: "ayara-bagli",
  urun: "ayara-bagli",
  "yasal metin": "ayara-bagli",
  blog: "ayara-bagli",
  "blog yazisi": "ayara-bagli",
  "sabit sayfa": "ayara-bagli",
  "filtreli liste": "kapali",
  arama: "kapali",
  favoriler: "kapali",
  sepet: "kapali",
  odeme: "kapali",
  "havale bildirimi": "kapali",
  "siparis takibi": "kapali",
  giris: "kapali",
  kayit: "kapali",
  bulunamadi: "kapali",
} as const satisfies Record<string, "ayara-bagli" | "kapali">;
export type VitrinSayfaTuru = keyof typeof dizinBeklentisi;

const parcalar = (deger: string): string[] => deger.split(",").map((p) => p.trim().toLowerCase());

// X-Robots-Tag başlığı dizine almayı yasaklıyor mu (bir ya da birden çok başlık, virgüllü değerler).
export const dizineKapali = (baslik: string | string[] | null | undefined): boolean =>
  (Array.isArray(baslik) ? baslik : [baslik ?? ""]).flatMap(parcalar).includes("noindex");

// Sayfanın kendi robots etiketi (Next.js'in yazdığı <meta name="robots" content="...">), öznitelik sırası fark etmez.
const robotsEtiketleri = (html: string): string[] =>
  [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((etiket) => /\bname\s*=\s*["']robots["']/i.test(etiket))
    .map((etiket) => /\bcontent\s*=\s*["']([^"']*)["']/i.exec(etiket)?.[1] ?? "");

// Sayfa dizine kapalı mı: başlık ya da sayfanın robots etiketi noindex diyor.
export const sayfaDizineKapali = (baslik: string | string[] | null | undefined, html: string) =>
  dizineKapali(baslik) || robotsEtiketleri(html).flatMap(parcalar).includes("noindex");

// robots.txt bütün siteyi kapatıyor mu: herkese "Disallow: /".
export const robotlaraKapali = (govde: string): boolean => {
  const satirlar = govde.split("\n").map((s) => s.trim().toLowerCase());
  return satirlar.includes("user-agent: *") && satirlar.includes("disallow: /");
};

export type DizinOlcumu = { tur: string; adres: string; noindex: boolean };

// Ölçülen sayfaların beklentiyle farkları; boşsa tamam. Kapalı sitede her sayfa noindex taşır; açık sitede yalnız
// "kapali" türler taşır. Beklentisi olmayan tür hatadır (yeni sayfa türü kararsız kalmaz).
export const dizinHatalari = (acik: boolean, olcumler: readonly DizinOlcumu[]): string[] =>
  olcumler.flatMap(({ tur, adres, noindex }) => {
    const beklenti = (dizinBeklentisi as Record<string, string>)[tur];
    if (beklenti === undefined) return [`${tur} (${adres}): dizin beklentisi yazılmamış`];
    const kapaliOlmali = !acik || beklenti === "kapali";
    if (kapaliOlmali === noindex) return [];
    return [
      kapaliOlmali
        ? `${tur} (${adres}): noindex yok, ${acik ? "bu sayfa her zaman kapalı" : "site kapalı"}`
        : `${tur} (${adres}): noindex var, site açık`,
    ];
  });

// Bir adresin dışarıdan ölçülen açıklığı (bekçi ve sunucu denetimi). Deneme adresi her zaman kapalıdır (ön kapı,
// karar 0032); asıl adres sitenin ayarıyla aynıdır: kapalıyken ana sayfa noindex ve robots.txt bütün siteyi kapatır,
// açıkken ikisi de açık.
export type AdresAcikligi = { tur: "deneme" | "asil"; noindex: boolean; robotsKapali: boolean };
export const adresAcikligiHatalari = (acik: boolean, olcum: AdresAcikligi): string[] => {
  const kapaliOlmali = olcum.tur === "deneme" || !acik;
  const neden =
    olcum.tur === "deneme" ? "deneme adresi her zaman kapalı" : `ayar ${acik ? "açık" : "kapalı"}`;
  return [
    ...(olcum.noindex === kapaliOlmali
      ? []
      : [`ana sayfa ${olcum.noindex ? "noindex diyor" : "noindex demiyor"} (${neden})`]),
    ...(olcum.robotsKapali === kapaliOlmali
      ? []
      : [`robots.txt ${olcum.robotsKapali ? "siteyi kapatıyor" : "siteyi kapatmıyor"} (${neden})`]),
  ];
};
