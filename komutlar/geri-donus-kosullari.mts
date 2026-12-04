// Koşullu geri dönüş (kart 0415, karar 0245). Bazı değişiklikler "geri alınabilir" notuyla uygulanmıştır ama eski kod
// yalnız bir koşulda doğru çalışır. Uygulanmış dosyanın metni değişmez (sağlaması tutmaz, veritabanı güncellemesi durur),
// bu yüzden koşul burada yazılır. Geri dönüş (`pnpm geri-don`) dönülecek yayından sonra uygulanmış değişikliklerden bu
// listede olanların sorgusunu sitenin veritabanında, sitenin kendi kullanıcısıyla çalıştırır (karar 0206). Sorgu tek
// satır "t" ya da "f" döner: "t" geri dönüşü durdurur, başka her cevap (hata, boş, beklenmeyen) da durdurur ("ölçülemedi").
//
// Sorgu bugünkü ve sonraki düzende çalışmalıdır: geri dönüş yeni veritabanında sorar. Sonraki bir değişiklik sorgunun
// okuduğu alanı kaldırırsa sorgu hata verir ve geri dönüş güvenli yönde durur; sorgu o zaman güncellenir.

import { siteVeritabaniAdi } from "../cekirdek/veritabani/baglanti.ts";

export type GeriDonusKosulu = {
  // Koşul tutunca geri dönüşün söylediği neden (yayın kaydına ve ekrana yazılır).
  engel: string;
  sorgu: string;
};

export const geriDonusKosullari: Readonly<Record<string, GeriDonusKosulu>> = {
  // Dış satış kanalının (Trendyol) siparişi e-postasız ve oturumsuzdur, ödeme yöntemi "kanal"dır. 0084'ten önceki kod
  // (0.85.0) bu siparişi açar ama sıradan sipariş sanır: ödeme yöntemi ve e-posta boş görünür, stok yetmedi işareti
  // görünmez, panelden kanalın haberi olmadan iptal edilip kargoya verilir (kart 0415'te gerçek veritabanıyla ölçüldü).
  // Kanalda iptal edilmiş sipariş de sayılır: eski panel onu da yanlış gösterir.
  "0084_dis-kanal-siparisi": {
    engel:
      "Sitede dış satış kanalının (Trendyol) siparişi var. 0084'ten önceki kod bu siparişi sıradan sipariş sanır: panelden kanalın haberi olmadan iptal edilip kargoya verilebilir.",
    sorgu:
      "select exists (select 1 from public.siparisler where kaynak not in ('vitrin', 'panel'));",
  },
};

// Dönülecek yayından sonra uygulanmış değişikliklerden koşullu olanlar. aralik kayıttaki değişiklik sırasıdır
// (geriDonusHedefi), adlar depodaki değişiklik dosyalarının sırasıdır: uygulanmış dosya ne silinir ne yer değiştirir.
// Üst uç kullanılmaz: kayda düşmemiş bir yayın (yarıda öldürülen komut) değişiklik uygulamış olabilir; hedeften sonraki
// bütün koşullu değişiklikler sorulur, fazlası yalnız bir okuma sorgusudur. Depo kayıttan kısa ise (eski çalışma kopyası)
// aradaki adlar bilinemez: hata, geri dönüş durur.
export const kosulluDegisiklikler = (
  aralik: readonly [number, number],
  adlar: readonly string[],
): string[] => {
  const [bas, son] = aralik;
  if (adlar.length < son) {
    throw new Error(
      `Yayın kaydında ${son} değişiklik var, bu çalışma kopyasında ${adlar.length}; aradaki değişikliklerin koşulu bilinemez. Ana dalı güncelleyip yeniden deneyin; hiçbir şeye dokunulmadı.`,
    );
  }
  return adlar.slice(bas).filter((ad) => Object.hasOwn(geriDonusKosullari, ad));
};

// Sorgu sitenin kullanıcısıyla, veritabanı kutusunun yerel soketinden çalışır (karar 0206): sitenin tablosuna dokunan
// sorgu yönetici olarak çalışmaz. kutu sunucuda ortamın veritabanı kutusudur (veritabaniKutusu), testte yerel kutu.
export const kosulOlcumBetigi = (kutu: string, kodAdi: string, sorgu: string): string => {
  const ad = siteVeritabaniAdi(kodAdi);
  if (!/^site_[a-z0-9_]+$/.test(ad)) throw new Error(`Geçersiz site veritabanı: ${ad}`);
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(kutu)) throw new Error(`Geçersiz kutu adı: ${kutu}`);
  return `docker exec -i ${kutu} psql -U ${ad} -d ${ad} -At -v ON_ERROR_STOP=1 -f - <<'KOSUL_SONU'
${sorgu}
KOSUL_SONU`;
};

export type KosulSonucu = "engel" | "serbest" | "olculemedi";

// Sorgunun sunucudaki cevabının kararı. Yalnız başarıyla biten tek "f" geri dönüşü serbest bırakır.
export const kosulSonucu = (status: number | null, stdout: string): KosulSonucu => {
  if (status !== 0) return "olculemedi";
  const cevap = stdout.trim();
  if (cevap === "t") return "engel";
  if (cevap === "f") return "serbest";
  return "olculemedi";
};
