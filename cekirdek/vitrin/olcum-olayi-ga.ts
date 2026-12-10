// Satış olayının Google Analytics'teki yazılışı (kart 0474, karar 0266): e-ticaret olayının parametreleri. Saf işlev:
// aracın kodu (olcum-araclari.ts) çağırır, testler doğrudan dener. Tutar sitenin ondalık sayısıyla, yapılandırılmış
// verinin işleviyle (makineTutari) çevrilir.
import type { OlcumOlayi } from "../kayitlar/olcum-olaylari";
import { makineTutari } from "../metinler/bicimleyici";

export type OlcumParasi = { kod: string; ondalikSayisi: number };

export const gaOlayi = (
  olay: OlcumOlayi,
  para: OlcumParasi,
): [ad: string, parametreler: Record<string, unknown>] => {
  const tutar = (kucukBirim: number) => Number(makineTutari(kucukBirim, para.ondalikSayisi));
  return [
    olay.ad,
    {
      currency: para.kod,
      value: tutar(olay.deger),
      ...(olay.islem === undefined
        ? {}
        : {
            transaction_id: olay.islem.numara,
            tax: tutar(olay.islem.vergi),
            shipping: tutar(olay.islem.kargo),
          }),
      items: olay.urunler.map((urun) => ({
        item_id: urun.kimlik,
        item_name: urun.ad,
        ...(urun.secim === undefined ? {} : { item_variant: urun.secim }),
        price: tutar(urun.tutar),
        quantity: urun.adet,
      })),
    },
  ];
};
