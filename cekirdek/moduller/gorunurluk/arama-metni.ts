// Kaydın ve ana sayfanın arama motorunda görünen başlığı ve açıklaması (kart 0135, 0470; karar 0103, 0266). Kural
// yalnız buradadır: vitrinin sayfa bilgisi (sayfa-bilgisi.ts) ve panelin önizlemesi bunu çağırır. Kalıplar metin
// dosyasındadır, çağıran verir: bu dosya tarayıcıda da yüklenir, sunucu modülü almaz.
//
// - Başlık: kaydın arama motoru başlığı, yoksa adı. Sekme başlığı kalıba dökülür ("<başlık> | <mağaza>").
// - Açıklama: kaydın arama motoru açıklaması (kısaltılmaz, sınırı 320 harf kayıttadır), yoksa kaydın kendi açıklaması
//   (kısaltılır), yoksa türün kalıbı (kısaltılır).
// - Ana sayfa: başlık mağaza sahibinin yazdığıdır (mağaza adı eklenmez), yoksa mağaza adı; açıklama yazdığı, yoksa
//   varsayılan kalıp.
import type { AdresliKayitTuru } from "../../kayitlar/adres.ts";
import { doldur } from "../../metinler/doldur.ts";
import { sekmeBasligi } from "./sekme-basligi.ts";

// Arama motorlarının sonuç sayfasında gösterdiği açıklama yaklaşık bu uzunluktadır; uzun metin sözcük sonunda
// kesilir.
export const aciklamaUzunlugu = 160;

// Uzunluk harf (kod noktası) sayısıdır: emoji gibi iki birimlik harf ortadan bölünmez.
export const aciklamaKisalt = (metni: string): string => {
  const duz = metni.replace(/\s+/g, " ").trim();
  const harfler = Array.from(duz);
  if (harfler.length <= aciklamaUzunlugu) return duz;
  const kesik = harfler.slice(0, aciklamaUzunlugu - 1).join("");
  const bosluk = kesik.lastIndexOf(" ");
  return `${(bosluk > aciklamaUzunlugu / 2 ? kesik.slice(0, bosluk) : kesik).replace(/[\s,.;:]+$/, "")}…`;
};

export type AramaSonucuMetni = { baslik: string; aciklama: string };

// Kalıplar: sekme başlığının kalıbı (vitrin.sayfaBilgisi.kalip) ve türün açıklama kalıbı
// (vitrin.sayfaBilgisi.aciklama.<tür>); ana sayfada varsayılan açıklama kalıbı.
export type AramaKaliplari = { sekme: string; aciklama: string };

export type AramaKaydi = {
  ad: string;
  aciklama: string | null | undefined;
  aramaBasligi: string | null | undefined;
  aramaAciklamasi: string | null | undefined;
};

const dolu = (deger: string | null | undefined): string | undefined => {
  const temiz = deger?.replace(/\s+/g, " ").trim();
  return temiz === undefined || temiz === "" ? undefined : temiz;
};

// baslik: sekmede ve arama sonucunda görünen tam başlık (kalıba dökülmüş); sayfaBasligi kayıttaki başlıktır.
export const kaydinAramaMetni = (
  kayit: AramaKaydi,
  magaza: string,
  kaliplar: AramaKaliplari,
): AramaSonucuMetni & { sayfaBasligi: string } => {
  const sayfaBasligi = dolu(kayit.aramaBasligi) ?? kayit.ad;
  return {
    sayfaBasligi,
    baslik: sekmeBasligi(kaliplar.sekme, sayfaBasligi, magaza),
    aciklama:
      dolu(kayit.aramaAciklamasi) ??
      aciklamaKisalt(dolu(kayit.aciklama) ?? doldur(kaliplar.aciklama, { ad: kayit.ad, magaza })),
  };
};

export const anaSayfaAramaMetni = (
  ayar: { aramaBasligi?: string | null; aramaAciklamasi?: string | null } | undefined,
  magaza: string,
  aciklamaKalibi: string,
): AramaSonucuMetni => ({
  baslik: dolu(ayar?.aramaBasligi) ?? magaza,
  aciklama: dolu(ayar?.aramaAciklamasi) ?? doldur(aciklamaKalibi, { magaza }),
});

// Türün açıklama kalıbının metin anahtarı.
export const aciklamaKalibiAnahtari = (tur: AdresliKayitTuru) =>
  `vitrin.sayfaBilgisi.aciklama.${tur}` as const;
