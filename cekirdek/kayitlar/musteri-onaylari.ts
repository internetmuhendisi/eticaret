// Müşterinin kayıtta verdiği onayların tek kaydı (kart 0033, karar 0051, .claude/rules/guvenlik.md).
// Satır hangi metnin hangi sürümüne onay verildiğini gösterir. Yasal metne bağlı onay sürümün kimliğini ve onay anında
// gösterilen dolu metnin kopyasını taşır (kart 0368, karar 0217; onayMetniniKaydet,
// cekirdek/moduller/yasal-metinler/servis.ts): metin panelden ya da şablondan yeni sürüm alınca satırlar o sürüme
// bağlanır. KVKK aydınlatma metni onay değil bilgilendirmedir
// (karar 0215): satır kayıtta her zaman "verildi" yazılır, müşterinin hangi sürümle bilgilendirildiğini gösterir.
// Pazarlama izni (ticari ileti) kart 0371'den beri "ticari-ileti" metnine bağlıdır (karar 0220); ondan önceki satırların
// sürümü "taslak-1"dir, kopyası yoktur.
export const musteriOnayTurleri = {
  "uyelik-sozlesmesi": { yasalMetin: "uyelik-sozlesmesi" },
  "kvkk-aydinlatma": { yasalMetin: "kvkk-aydinlatma" },
  pazarlama: { yasalMetin: "ticari-ileti" },
} as const satisfies Record<string, { yasalMetin: string }>;
export type MusteriOnayTuru = keyof typeof musteriOnayTurleri;

// Onayın verildiği ya da geri alındığı yer (kart 0371, karar 0220): kayıt formu, ödeme adımı (hesap açılan ya da
// giriş yapmış üyenin ödemesi; satır ödeme oturumuna bağlanır, sipariş numarası oradan bulunur), Hesabım. Kart
// 0371'den önceki satırlarda yer yoktur. Veritabanındaki denetim bu listeyle aynıdır (test).
export const musteriOnayKaynaklari = ["kayit", "odeme", "hesabim"] as const;
export type MusteriOnayKaynagi = (typeof musteriOnayKaynaklari)[number];

// Siparişin onayları (kart 0213, karar 0140; kart 0369): müşteri ödeme adımında ön bilgilendirme formunu ve mesafeli
// satış sözleşmesini onaylar. Onay hesaba değil ödeme oturumuna (sonra siparişe, kart 0214) yazılır: üye olmayan
// müşterinin de siparişi vardır. Satır yasal metnin sürümünün kimliğini ve onay anında gösterilen, mağaza bilgileriyle
// dolu metnin kopyasını taşır (onayMetniniKaydet ile aynı yol); siparişe özgü bilgiler (alıcı, ürünler, tutarlar)
// kopyaya girmez, siparişin saklanan verisinden okunur. Kart 0369'dan önceki siparişlerde sürüm "taslak-1"dir, kopya
// yoktur.
export const siparisOnayTurleri = {
  "on-bilgilendirme": { yasalMetin: "on-bilgilendirme" },
  "mesafeli-satis": { yasalMetin: "mesafeli-satis" },
} as const satisfies Record<string, { yasalMetin: string }>;
export type SiparisOnayTuru = keyof typeof siparisOnayTurleri;
export const siparisOnayTurKodlari = Object.keys(siparisOnayTurleri) as SiparisOnayTuru[];
