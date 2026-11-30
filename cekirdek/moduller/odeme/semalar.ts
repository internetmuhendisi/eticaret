// Ödeme adımının ortak şemaları (kart 0213, karar 0140; .claude/rules/formlar.md). Form ve uç aynı kuralları kullanır.
// Sınırlar ve fatura türleri cekirdek/kayitlar/odeme.ts kaydındadır.
//
// - Teslimat: teslimat-semasi.ts (adres defteriyle ortak, kart 0237).
// - Fatura: bireysel ya da kurumsal; "fatura adresi teslimat adresiyle aynı" işaretli değilse fatura adresi zorunlu.
//   Kurumsalda firma adı, vergi dairesi ve vergi numarası; numaranın biçimi faturanın ülkesinin veri dosyasından
//   (cekirdek/bolgeler/satici.ts), kodda ülkeye özgü biçim yazmaz.
// - Not ve adlar düz metindir (cekirdek/metinler/duz-metin.ts).
// - Ön bilgilendirme ve mesafeli satış onayı zorunludur (true dışında bir değer geçmez). Pazarlama izni işaretsiz
//   gelir, işaretlenmezse verilmez (kayıt formuyla aynı kural, kart 0033).
// - Ödeme yöntemi zorunludur: havale ya da kapıda ödemenin seçeneği (kart 0214).
// - Tutar hiçbir şemada yoktur: tarayıcıdan yalnız sepetin kalemleri gelir, tutar sunucuda hesaplanır.
import { z } from "zod";
import { postaAdresiSemasi } from "../../bolgeler/adres.ts";
import { faturaVergiNumarasiHatasi } from "../../bolgeler/satici.ts";
import { musteriAdresiSinirlari } from "../../kayitlar/musteri-adresleri.ts";
import { faturaTurleri, kapidaOdemeSecenekleri, odemeSinirlari } from "../../kayitlar/odeme.ts";
import { sepetSinirlari } from "../../kayitlar/sepet.ts";
import { duzMetinSemasi } from "../../metinler/duz-metin.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";
import { epostaSemasi, sifreSemasi } from "../oturum/semalar.ts";
import { robotCevabiSemasi } from "../robot-korumasi/semalar.ts";
import { kuponKoduSemasi, sepetKalemiSemasi } from "../sepet/semalar.ts";
import { adSemasi, bosIseYok, type Teslimat, teslimatSemasi } from "./teslimat-semasi.ts";

// Teslimatın şeması adres defteriyle ortaktır; buradan da alınır (ödemenin öteki şemalarıyla birlikte).
export { type Teslimat, teslimatSemasi };

const adresAyniSemasi = z.boolean();

const bireyselFatura = z.strictObject({
  tur: z.literal(faturaTurleri[0]),
  adresAyni: adresAyniSemasi,
  adres: postaAdresiSemasi.optional(),
});

const kurumsalFatura = z.strictObject({
  tur: z.literal(faturaTurleri[1]),
  firma: adSemasi,
  vergiDairesi: duzMetinSemasi(odemeSinirlari.vergiDairesiEnCok),
  vergiNumarasi: z.string().trim().min(1).max(30),
  adresAyni: adresAyniSemasi,
  adres: postaAdresiSemasi.optional(),
});

// "Aynı" işaretliyken fatura adresi saklanmaz (teslimat adresi geçerlidir); değilse zorunludur.
export const faturaSemasi = z
  .discriminatedUnion("tur", [bireyselFatura, kurumsalFatura])
  .transform((fatura, ctx) => {
    if (fatura.adresAyni) return { ...fatura, adres: undefined };
    if (fatura.adres === undefined) {
      ctx.addIssue({ code: "custom", message: "fatura-adresi-gerekli", path: ["adres"] });
      return z.NEVER;
    }
    return fatura;
  });
export type Fatura = z.output<typeof faturaSemasi>;

// Müşterinin seçtiği ödeme yöntemi (kart 0214, karar 0141): havale ya da kapıda ödemenin bir seçeneği. Yöntemin
// sitede açık olup olmadığını servis ayarla denetler.
export const odemeYontemiSecimiSemasi = z.discriminatedUnion("yontem", [
  z.strictObject({ yontem: z.literal("havale") }),
  z.strictObject({ yontem: z.literal("kapida-odeme"), secenek: z.enum(kapidaOdemeSecenekleri) }),
  // Kartla ödeme (eklenti, kart 0215): müşteri ödeme kuruluşunun sayfasına gider, sipariş dönüşte kurulur.
  z.strictObject({ yontem: z.literal("kart") }),
]);
export type OdemeYontemiSecimi = z.output<typeof odemeYontemiSecimiSemasi>;

// Kurumsal faturanın vergi numarası faturanın ülkesinin kuralıyla (ödeme adımı ve panelin elle siparişi, kart 0236).
export const faturaVergiDenetimi = (
  bilgiler: { fatura: Fatura; teslimat: Teslimat },
  ctx: z.RefinementCtx,
) => {
  const { fatura, teslimat } = bilgiler;
  if (fatura.tur !== "kurumsal") return;
  // Numaranın kuralı faturanın ülkesinden: ayrı fatura adresi yoksa teslimatın ülkesi.
  const ulke = (fatura.adres ?? teslimat.adres).ulke;
  const hata = faturaVergiNumarasiHatasi(ulke, fatura.vergiNumarasi);
  if (hata !== undefined) {
    ctx.addIssue({ code: "custom", message: hata, path: ["fatura", "vergiNumarasi"] });
  }
};

// Ödemenin bilgileri; notun şeması panelin elle siparişiyle ortaktır.
export const odemeNotuSemasi = z.preprocess(
  bosIseYok,
  duzMetinSemasi(odemeSinirlari.notEnCok).optional(),
);

export const odemeBilgileriSemasi = z
  .strictObject({
    odemeYontemi: odemeYontemiSecimiSemasi,
    teslimat: teslimatSemasi,
    fatura: faturaSemasi,
    not: odemeNotuSemasi,
    onBilgilendirmeOnayi: z.literal(true),
    mesafeliSatisOnayi: z.literal(true),
    pazarlamaIzni: z.boolean(),
  })
  .superRefine(faturaVergiDenetimi);
export type OdemeBilgileri = z.output<typeof odemeBilgileriSemasi>;

// Üye olmayan müşteri e-postasını verir, isterse hesap açar (müşteri kaydının kuralıyla, karar 0051).
export const hesapAcmaSemasi = z.discriminatedUnion("ac", [
  z.strictObject({ ac: z.literal(false) }),
  z.strictObject({
    ac: z.literal(true),
    sifre: sifreSemasi,
    uyelikOnayi: z.literal(true),
  }),
]);

export const misafirOdemeFormuSemasi = z.strictObject({
  eposta: epostaSemasi,
  hesap: hesapAcmaSemasi,
  bilgiler: odemeBilgileriSemasi,
});
export type MisafirOdemeFormu = z.output<typeof misafirOdemeFormuSemasi>;

// Giriş yapmış müşterinin e-postası hesabındandır, girdiden alınmaz. "Adreslerime kaydet" işaretliyse teslimat adresi
// verilen adla adres defterine yazılır (kart 0237, karar 0149).
export const uyeOdemeFormuSemasi = z.strictObject({
  bilgiler: odemeBilgileriSemasi,
  adresiKaydet: z
    .strictObject({ baslik: duzMetinSemasi(musteriAdresiSinirlari.baslikEnCok) })
    .optional(),
});

const metinOzetiSemasi = z.string().regex(/^[0-9a-f]{64}$/);
export const gorulenMetinlerSemasi = z.strictObject({
  "on-bilgilendirme": metinOzetiSemasi.optional(),
  "mesafeli-satis": metinOzetiSemasi.optional(),
});
export type GorulenMetinler = z.output<typeof gorulenMetinlerSemasi>;

// Uçların girdisi: formun üstüne sepetin kalemleri, robot cevabı ve müşterinin bir önceki onayının oturumu (aynı
// müşteri yeniden basınca kendi ayırması kendisine engel olmasın; o oturum serbest bırakılır).
const ucEkleri = {
  kalemler: z.array(sepetKalemiSemasi).min(1).max(sepetSinirlari.kalemEnCok),
  robotCevabi: robotCevabiSemasi,
  onceki: kimlikSemasi.optional(),
  // Müşterinin özette gördüğü toplam (kuruş): sunucunun toplamından farklıysa onay durur ("sepet-degisti"). Tutar
  // olarak kullanılmaz.
  gorulenToplam: z.int().min(0).optional(),
  // Sepette uygulanan kupon (kart 0312): sunucu yeniden doğrular, geçmiyorsa onay durur.
  kupon: kuponKoduSemasi.optional(),
  // Müşterinin pencerede gördüğü ön bilgilendirme formunun ve mesafeli satış sözleşmesinin özeti (kart 0369; dolu
  // metnin SHA-256'sı, sayfanın verisinden): sunucunun yazacağı kopyanın özetinden farklıysa onay durur
  // ("metin-degisti"). Ödeme formu her zaman gönderir; şablonu olmayan ülkede metin yoktur, alan gönderilmez.
  gorulenMetinler: gorulenMetinlerSemasi.optional(),
};

export const misafirOdemeGirdisi = misafirOdemeFormuSemasi.extend(ucEkleri);
export const uyeOdemeGirdisi = uyeOdemeFormuSemasi.extend(ucEkleri);
