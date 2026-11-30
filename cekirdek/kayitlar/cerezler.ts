// Çerezler ve ölçüm araçları (kart 0370, karar 0215, karar 0219). Komutlar ve tarayıcı kodu da okur: yalnız sabitler.
//
// - Gruplar: zorunlu (her zaman açık), ölçüm, pazarlama. Ölçüm araçlarının her biri bir gruba bağlıdır; aracın betiği
//   yalnız ziyaretçi o gruba izin verince istenir.
// - Ölçüm aracı mağaza sahibinin girdiği kimlikle çalışır (serbest betik yapıştırılmaz); kimliğin kalıbı ve betiğin
//   adresi burada tek yerdedir.
// - Ziyaretçinin seçimi zorunlu bir çerezdedir (cerezTercihi): 12 ay saklanır, çerez politikasının sürümü değişince
//   yeniden sorulur.
// - Sitenin zorunlu çerezleri ve tarayıcı depoları zorunlu-cerezler.ts kaydındadır (tarayıcı koduna gitmez).
// Bu dosya yalnız tercih çerezinin tanımını içe aktarır (cerez-tercihi.ts: bandın parçası yalnız onu taşır).

export const cerezGruplari = ["zorunlu", "olcum", "pazarlama"] as const;
export type CerezGrubu = (typeof cerezGruplari)[number];
// Ziyaretçinin açıp kapatabildiği gruplar.
export const secimliCerezGruplari = ["olcum", "pazarlama"] as const satisfies readonly CerezGrubu[];
export type SecimliCerezGrubu = (typeof secimliCerezGruplari)[number];

// Ölçüm araçları: mağaza ayarındaki alanı (olcumKodlari), grubu, kimliğin kalıbı ve betiğin adresi.
export const olcumAraclari = {
  "google-analytics": {
    alan: "googleAnalytics",
    grup: "olcum",
    // Google Analytics 4 ölçüm kimliği: "G-" ve 6 ile 12 büyük harf ya da rakam.
    kalip: /^G-[A-Z0-9]{6,12}$/,
    betik: (kimlik: string) =>
      `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(kimlik)}`,
    // Ağ isteğinin tanınması (tarayıcı testi): betik ve ölçüm istekleri bu adreslere gider.
    adresler: ["https://www.googletagmanager.com/", "https://www.google-analytics.com/"],
    // Aracın sitenin alanına yazdığı çerezlerin adları (önek): izin geri alınınca silinir.
    cerezOnekleri: ["_ga", "_gid", "_gat"],
  },
  "meta-piksel": {
    alan: "metaPiksel",
    grup: "pazarlama",
    // Meta piksel kimliği: 15 ya da 16 rakam.
    kalip: /^\d{15,16}$/,
    betik: () => "https://connect.facebook.net/en_US/fbevents.js",
    adresler: ["https://connect.facebook.net/", "https://www.facebook.com/tr"],
    cerezOnekleri: ["_fbp", "_fbc"],
  },
} as const satisfies Record<
  string,
  {
    alan: string;
    grup: SecimliCerezGrubu;
    kalip: RegExp;
    betik: (kimlik: string) => string;
    adresler: readonly string[];
    cerezOnekleri: readonly string[];
  }
>;
export type OlcumAraci = keyof typeof olcumAraclari;
export const olcumAraciKodlari = Object.keys(olcumAraclari) as OlcumAraci[];
export type OlcumAlani = (typeof olcumAraclari)[OlcumAraci]["alan"];

// Çerez bandının site ayarı (altyapı sahibinin, karar 0215): ölçüm kimliği varken açık, her zaman açık, kapalı.
export const cerezBandiSecenekleri = ["olcum-varken", "acik", "kapali"] as const;
export type CerezBandiSecenegi = (typeof cerezBandiSecenekleri)[number];

export { cerezTercihi } from "./cerez-tercihi.ts";
