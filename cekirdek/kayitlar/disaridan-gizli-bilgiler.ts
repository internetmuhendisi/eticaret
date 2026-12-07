// Dışarıdan gelen gizli bilgiler (kart 0215, karar 0142). Sunucuda üretilen gizli bilgilerden (gizli-bilgiler.ts)
// ayrıdır: değer bir hizmetin (ödeme kuruluşu, e-posta hizmeti) verdiği anahtardır, yalnız o hizmeti kullanan sitede
// bulunur ve yoksa hata değildir (hizmet o sitede kullanılamaz). Burada değer durmaz; okuma
// cekirdek/ayar-semasi/disaridan-gizli-bilgi.ts.
// Sunucuda değer sitenin gizli bilgi klasöründeki `dosya`dadır (dosyaDegiskeni kutudaki yolunu verir), bilgisayarda
// .env'deki ortam değişkenidir. Sunucuya kurulması: pnpm sunucu-disaridan-gizli (kart 0060); değer .env'deki
// `<AD>_<KOD ADI>` satırından okunur, ekrana basılmaz.
export const disaridanGizliBilgiler = {
  // Kartla ödeme eklentisinin ödeme kuruluşu anahtarları (iyzico'nun API anahtarı ve gizli anahtarı).
  KARTLA_ODEME_ANAHTARI: {
    dosyaDegiskeni: "KARTLA_ODEME_ANAHTARI_DOSYASI",
    dosya: "kartla_odeme_anahtari",
  },
  KARTLA_ODEME_GIZLI_ANAHTARI: {
    dosyaDegiskeni: "KARTLA_ODEME_GIZLI_ANAHTARI_DOSYASI",
    dosya: "kartla_odeme_gizli_anahtari",
  },
  // Trendyol bağlantısı eklentisinin satıcı bilgileri (kart 0385, karar 0228): satıcı panelinde Hesap Bilgilerim ›
  // Entegrasyon Bilgileri. Deneme ve gerçek ortamın bilgileri ayrıdır; sitenin ortamı trendyolOrtami ayarıdır.
  TRENDYOL_SATICI_NUMARASI: {
    dosyaDegiskeni: "TRENDYOL_SATICI_NUMARASI_DOSYASI",
    dosya: "trendyol_satici_numarasi",
  },
  TRENDYOL_API_ANAHTARI: {
    dosyaDegiskeni: "TRENDYOL_API_ANAHTARI_DOSYASI",
    dosya: "trendyol_api_anahtari",
  },
  TRENDYOL_API_GIZLI_ANAHTARI: {
    dosyaDegiskeni: "TRENDYOL_API_GIZLI_ANAHTARI_DOSYASI",
    dosya: "trendyol_api_gizli_anahtari",
  },
  // E-posta hizmetinin sitenin kendi anahtarı (kart 0060, karar 0225). Her sitenin ayrı anahtarı vardır.
  EPOSTA_ANAHTARI: { dosyaDegiskeni: "EPOSTA_ANAHTARI_DOSYASI", dosya: "eposta_anahtari" },
  // Haftalık denetimin raporunu sahip paneline gönderen anahtar (kart 0425, karar 0249). Yalnız sahip panelindedir;
  // değer .env'deki DENETIM_RAPOR_ANAHTARI ile GitHub'daki aynı adlı gizli bilgidir. Rapor ucundan başka hiçbir
  // yere erişmez.
  DENETIM_RAPOR_ANAHTARI: {
    dosyaDegiskeni: "DENETIM_RAPOR_ANAHTARI_DOSYASI",
    dosya: "denetim_rapor_anahtari",
  },
  // E-posta hizmetinin olay bildiriminin imza anahtarı (kart 0430, karar 0254): Resend'de bildirimi açınca verilen
  // "whsec_..." değeri. Yalnız sahip panelindedir; değer .env'deki EPOSTA_OLAY_ANAHTARI'dır, sunucuya
  // pnpm sunucu-sahip-eposta-olay-anahtari kurar. Yalnız olay ucunun imzasını doğrular.
  EPOSTA_OLAY_ANAHTARI: {
    dosyaDegiskeni: "EPOSTA_OLAY_ANAHTARI_DOSYASI",
    dosya: "eposta_olay_anahtari",
  },
} as const satisfies Record<string, { dosyaDegiskeni: string; dosya: string }>;
export type DisaridanGizliBilgi = keyof typeof disaridanGizliBilgiler;

export const disaridanGizliBilgiMi = (ad: string): ad is DisaridanGizliBilgi =>
  Object.hasOwn(disaridanGizliBilgiler, ad);

// .env'de bir sitenin değerinin satırı: EPOSTA_ANAHTARI_TOPRAK_ATOLYE.
export const disaridanEnvAdi = (ad: DisaridanGizliBilgi, kodAdi: string): string =>
  `${ad}_${kodAdi.toUpperCase().replaceAll("-", "_")}`;
