// Sayfanın satış ölçümü olayı (kart 0474, karar 0272): sayfa yalnız kuyruğa yazar. Kuyruğu aracın kodu
// (olcum-araclari.ts) okur; o kod yalnız ziyaretçi ölçüme izin verince yüklenir. İzin yoksa olay pencerede kalır,
// hiçbir istek gitmez. Olayın kodu bandı olmayan sayfaya gitmez: burada yalnız kuyruğa yazmak vardır.
import { type OlcumOlayi, olcumKuyruguAdi, olcumOlayiOlayi } from "../kayitlar/olcum-olaylari";

type KuyrukluPencere = Window & { [olcumKuyruguAdi]?: OlcumOlayi[] };

export const olcumOlayiBildir = (olay: OlcumOlayi): void => {
  const pencere = window as KuyrukluPencere;
  pencere[olcumKuyruguAdi] = [...(pencere[olcumKuyruguAdi] ?? []), olay];
  window.dispatchEvent(new Event(olcumOlayiOlayi));
};

// Aracın kodu: kuyruktaki olayları alır ve kuyruğu boşaltır.
export const olcumKuyrugunuBosalt = (): OlcumOlayi[] => {
  const pencere = window as KuyrukluPencere;
  const olaylar = pencere[olcumKuyruguAdi] ?? [];
  pencere[olcumKuyruguAdi] = [];
  return olaylar;
};

// Birleşimin seçim yazısı ("Renk: Mavi · Beden: M"); seçimsiz birimde yok. Yazılış sepetin satırınınkiyle aynıdır.
export const olcumSecimi = (
  secim: readonly { secenek: string; deger: string }[],
  yaz: (secim: { secenek: string; deger: string }) => string,
): string | undefined => (secim.length === 0 ? undefined : secim.map(yaz).join(" · "));

// Sepete ekleme (kart 0474): birimin gösterilen fiyatı ve eklenen adet.
export const sepeteEklemeOlayi = (
  birim: string,
  ad: string,
  tutar: number,
  adet: number,
): OlcumOlayi => ({
  ad: "add_to_cart",
  deger: tutar * adet,
  urunler: [{ kimlik: birim, ad, tutar, adet }],
});

// Sepeti görme ve ödemeye geçme (kart 0474): sepetin sunucuda hesaplanmış satırları, satılabilenler; değer sepetin
// toplamı. Tarayıcıda hesap yapılmaz.
export const sepetOlayi = (
  ad: "view_cart" | "begin_checkout",
  gorunum: {
    toplam: number;
    satirlar: readonly {
      birim: string;
      adet: number;
      satilabilir: boolean;
      urun?: { ad: string };
      secim: readonly { secenek: string; deger: string }[];
      birimTutari?: number;
    }[];
  },
  yaz: (secim: { secenek: string; deger: string }) => string,
): OlcumOlayi => ({
  ad,
  deger: gorunum.toplam,
  urunler: gorunum.satirlar.flatMap((satir) => {
    if (!satir.satilabilir || satir.urun === undefined || satir.birimTutari === undefined)
      return [];
    const secim = olcumSecimi(satir.secim, yaz);
    return [
      {
        kimlik: satir.birim,
        ad: satir.urun.ad,
        ...(secim === undefined ? {} : { secim }),
        tutar: satir.birimTutari,
        adet: satir.adet,
      },
    ];
  }),
});
