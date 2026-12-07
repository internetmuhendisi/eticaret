// Sahip panelinin e-postalarının teslim durumu (kart 0430, karar 0254): türler, durumlar ve Resend'in olay adları tek
// kayıtta. Başka hiçbir şeyi içe aktarmaz: model, servis, kural ve ekranlar okur.

// Sahip panelinin gönderdiği e-postaların türü: bekçinin uyarısının açılış ve kapanış e-postası, denetimin raporu.
// olay-haberi: site kapalıyken mağaza sahibine olay haberi (kart 0442, karar 0258).
export const sahipEpostaTurleri = [
  "uyari-acilis",
  "uyari-kapanis",
  "denetim",
  "olay-haberi",
] as const;
export type SahipEpostaTuru = (typeof sahipEpostaTurleri)[number];

// Teslim durumları. Satırda durum boşsa yalnız "hizmet kabul etti"dir (gönderildi), teslim bilinmiyor.
// Sıra önceliktir: daha sonra gelen ama önceliği düşük olay durumu değiştirmez (gecikti teslimi ezmez, şikâyet
// teslimden sonra gelir ve onu ezer). Olayların geliş sırası bu yüzden sonucu değiştirmez.
export const teslimDurumlari = [
  "gecikti",
  "teslim-edildi",
  "basarisiz",
  "engellendi",
  "geri-dondu",
  "sikayet",
] as const;
export type TeslimDurumu = (typeof teslimDurumlari)[number];

export const teslimOnceligi = (durum: TeslimDurumu | null): number =>
  durum === null ? -1 : teslimDurumlari.indexOf(durum);

// Alıcıya ulaşılamadığını gösteren durumlar: bekçinin "E-posta teslimi" kontrolü bunlarda kırmızıdır.
export const ulasilamayanDurumlar: readonly TeslimDurumu[] = [
  "basarisiz",
  "engellendi",
  "geri-dondu",
  "sikayet",
];

// Resend'in olay türü → durum (resend.com/docs/dashboard/webhooks/event-types). Gönderildi, açıldı, tıklandı gibi
// teslimle ilgisi olmayan olaylar tanınır ama yazılmaz; listede olmayan tür de yok sayılır (200 döner, Resend yeniden
// göndermez).
export const resendOlaylari: Readonly<Record<string, TeslimDurumu>> = {
  "email.delivered": "teslim-edildi",
  "email.delivery_delayed": "gecikti",
  "email.bounced": "geri-dondu",
  "email.complained": "sikayet",
  "email.suppressed": "engellendi",
  "email.failed": "basarisiz",
};

export const epostaTeslimiAyari = {
  // İmzanın zamanı bu kadar eski ya da ileri olan olay kabul edilmez (Svix'in önerisi: 5 dakika).
  imzaToleransiSaniye: 5 * 60,
  // E-postaların ve olaylarının saklama süresi (bekçinin kapanan uyarılarıyla aynı).
  saklamaGun: 90,
  // Satırından önce gelen olay bu kadar bekler; sonra satırı hiç gelmeyecek sayılır (sitelerin iletisi).
  bekleyenSaat: 24,
} as const;
