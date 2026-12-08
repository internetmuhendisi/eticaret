// E-posta kayıtlarının durumları ve şablonlarının tek kaydı (kart 0032, karar 0050).
export const epostaDurumu = {
  bekliyor: "bekliyor",
  gonderildi: "gonderildi",
  // Gönderici bağlı değil ya da sitenin gönderen adresi yok: e-posta kimseye gitmedi, denenmez.
  gonderilmedi: "gonderilmedi",
  basarisiz: "basarisiz",
} as const;
export type EpostaDurumu = (typeof epostaDurumu)[keyof typeof epostaDurumu];

// Yeni e-posta: buraya ad, tr.json'a metinler, moduller/eposta/sablon.ts'e tanım.
export const epostaSablonlari = [
  "deneme",
  "hos-geldin",
  "sifre-sifirlama",
  "sifre-degisti",
  // Ekibe davet (kart 0275).
  "yonetici-daveti",
  // Yöneticinin şifre yenileme ve şifre değişti e-postası (kart 0279): müşterininkiyle aynı metin, ama mağaza
  // sahibinin müşteriler için yazdığı metni ve alt bilgiye eki almaz (adı "yonetici" ile başlar).
  "yonetici-sifre-sifirlama",
  "yonetici-sifre-degisti",
  // Stoğa gelince haber ver eklentisi (kart 0144, karar 0117).
  "stok-bildirimi",
  // Müşteriye giden sipariş e-postaları (kart 0240, karar 0153). Hangi olayın hangisini gönderdiği
  // cekirdek/kayitlar/siparis.ts: siparisGecmisiEpostalari.
  "siparis-alindi",
  "havale-onaylandi",
  "kargoya-verildi",
  "teslim-edildi",
  "siparis-iptali",
  "siparis-iadesi",
  "siparis-kismi-iadesi",
  "musteriye-not",
  "iade-talebi-alindi",
  "iade-talebi-onaylandi",
  "iade-talebi-reddedildi",
  // Kart 0268: mağaza siparişin faturasını ekledi ya da değiştirdi (panelde kutu işaretliyse).
  "fatura-hazir",
  // Kart 0269: mağaza teslimat ya da fatura bilgilerini düzeltti (panelde kutu işaretliyse).
  "adres-guncellendi",
  // Yönetici bildirimleri (kart 0241, karar 0154); hangi bildirimin hangisi olduğu
  // cekirdek/kayitlar/yonetici-bildirimi.ts: yoneticiBildirimTanimlari.
  "yonetici-yeni-siparis",
  "yonetici-havale-bildirimi",
  "yonetici-iade-talebi",
  "yonetici-iptal",
  "yonetici-stok",
  "yonetici-yorum",
  "yonetici-kartla-odeme-uyusmazligi",
  "yonetici-bekleyen-iade",
  "yonetici-hatali-is",
  // Kart 0442 (karar 0253): altyapı sahibinin onayladığı olay haberi, tam yetkili yöneticilere.
  "yonetici-olay-haberi",
  // Kart 0461 (karar 0261): altyapının desteği panele girdi, tam yetkili yöneticilere (destek hesabı hariç).
  "yonetici-destek-girisi",
] as const;
export type EpostaSablonu = (typeof epostaSablonlari)[number];

// Mağaza sahibinin gönderen bilgilerinin sınırları (kart 0279): ayar şeması ve ekranın hata metni okur.
export const epostaGondereniSinirlari = {
  gonderenAdi: 100,
  yanitAdresi: 254,
  altBilgiEki: 500,
} as const;

// Gerçek e-posta hizmetleri (kart 0060, karar 0225). Site hizmeti `epostaHizmeti` ayarıyla seçer; anahtarı dışarıdan gelen
// gizli bilgidir (EPOSTA_ANAHTARI). Gönderici (cekirdek/moduller/eposta/gonderici.ts) yalnız bu tablodaki sunuculara bağlanır.
// - port 587 ve STARTTLS zorunlu: sunucudan 587 açık, 25 cevapsız (2026-11-30 ölçüldü, karar 0225).
// - dkimSecicisi: açılış kontrolü `<seçici>._domainkey.<gönderen alan adı>` kaydını arar (kart 0374).
// - geriDonusAltAdi: hizmetin zarf adresinin (Return-Path) alt adı; SPF orada durur, açılış kontrolü orada ölçer.
// - veriUlkesi: hizmetin e-postaları ve kayıtları sakladığı ülkenin kodu; aydınlatma metnine yazılır.
// - iletiKimligiKalibi: SMTP'nin kabul cevabında hizmetin iletiye verdiği kimlik (kart 0430). Hizmetin teslim olayları bu
//   kimliği taşır. Resend "250 <uuid>" yazar (2026-12-07 ölçüldü).
export const epostaHizmetleri = {
  resend: {
    sunucu: "smtp.resend.com",
    port: 587,
    kullanici: "resend",
    dkimSecicisi: "resend",
    geriDonusAltAdi: "send",
    // E-postaların içeriğini ve kayıtlarını sakladığı ülke (karar 0225): aydınlatma metni bunu yazar.
    veriUlkesi: "US",
    iletiKimligiKalibi: /^250 ([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i,
  },
} as const satisfies Record<
  string,
  {
    sunucu: string;
    port: number;
    kullanici: string;
    dkimSecicisi: string;
    geriDonusAltAdi: string;
    veriUlkesi: string;
    iletiKimligiKalibi: RegExp;
  }
>;
export type EpostaHizmeti = keyof typeof epostaHizmetleri;
export const epostaHizmetKodlari = Object.keys(epostaHizmetleri) as [
  EpostaHizmeti,
  ...EpostaHizmeti[],
];
// Kutuya hizmeti söyleyen ortam değişkeni (yayın yazar, gönderici okur). Değer gizli değildir.
export const epostaHizmetiDegiskeni = "EPOSTA_HIZMETI";

export const epostaAyari = {
  // Kayıt alıcı adresi taşır, bu süreden sonra silinir. İçerik hiç tutulmaz.
  kayitSaklamaGun: 365,
  // Gönderim sunucusu bağlantıda, selamlamada ya da gönderim sırasında bu kadar susarsa deneme başarısız
  // sayılır. Kuyruğun iş süresinden çok kısadır: iş sınırı dolup gönderim arkada sürmez.
  sunucuZamanAsimiMs: 10_000,
  logoYuksekligi: 48,
} as const;
