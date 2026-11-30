// Müşterinin kayıtta verdiği onayların tek kaydı (kart 0033, karar 0051, .claude/rules/guvenlik.md).
// Satır hangi metnin hangi sürümüne onay verildiğini gösterir. Yasal metne bağlı onay sürümün kimliğini ve onay anında
// gösterilen dolu metnin kopyasını taşır (kart 0368, karar 0217; onayMetniniKaydet,
// cekirdek/moduller/yasal-metinler/servis.ts): metin panelden ya da şablondan yeni sürüm alınca satırlar o sürüme
// bağlanır. Bağlı olmayan onayın sürümü burada artırılır. KVKK aydınlatma metni onay değil bilgilendirmedir
// (karar 0215): satır kayıtta her zaman "verildi" yazılır, müşterinin hangi sürümle bilgilendirildiğini gösterir.
// Pazarlama izninin metni kendi kartında yasal metne bağlanır (kart 0371).
export const musteriOnayTurleri = {
  "uyelik-sozlesmesi": { yasalMetin: "uyelik-sozlesmesi" },
  "kvkk-aydinlatma": { yasalMetin: "kvkk-aydinlatma" },
  pazarlama: { metinSurumu: "taslak-1" },
} as const satisfies Record<string, { yasalMetin: string } | { metinSurumu: string }>;
export type MusteriOnayTuru = keyof typeof musteriOnayTurleri;

// Siparişin onayları (kart 0213, karar 0140): müşteri ödeme adımında ön bilgilendirme formunu ve mesafeli satış
// sözleşmesini onaylar. Onay hesaba değil ödeme oturumuna (sonra siparişe, kart 0214) metin sürümüyle yazılır: üye
// olmayan müşterinin de siparişi vardır. Metinler bugün siparişin bilgileriyle dolan yer tutucu şablondur (kart 0063).
export const siparisOnayTurleri = {
  "on-bilgilendirme": { metinSurumu: "taslak-1" },
  "mesafeli-satis": { metinSurumu: "taslak-1" },
} as const satisfies Record<string, { metinSurumu: string }>;
export type SiparisOnayTuru = keyof typeof siparisOnayTurleri;
