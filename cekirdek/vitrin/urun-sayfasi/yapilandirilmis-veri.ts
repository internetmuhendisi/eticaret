// Ürün sayfasının yapılandırılmış verisi (kart 0379, karar 0268): urunSayfasiVerisi'nin gösterdiği değerlerden kurulur,
// kural cekirdek/moduller/gorunurluk/yapilandirilmis-veri.ts'tedir. Fiyat, stok ve puan yeniden hesaplanmaz.
//
// - Seçeneksiz tek birimli ürün Offer'dır: birimin fiyatı, stok durumu, stok kodu ve barkodu. Varyantlı ürün
//   AggregateOffer'dır: sayfanın genel fiyat aralığı ve genel stok durumu; teklif sayısı satılabilir ve fiyatlı
//   birleşimler (hiçbiri satılamıyorsa fiyatlı birleşimler; aralık da öyle kurulur).
// - Satışa açılmamış mağazada fiyat ve stok iddia edilmez (karar 0223: sipariş alınmaz).
// - Görseller galerinin görselleri, ana görsel önce, en büyük boyutun ürün görseli ucu adresiyle.
import {
  type JsonLd,
  type UrunTeklifi,
  urunVerisi,
} from "../../moduller/gorunurluk/yapilandirilmis-veri.ts";
import type { UrunSayfasiVerisi } from "./veri.ts";

export type UrunVerisiOrtami = {
  kok: string;
  aciklama: string;
  magaza: string;
  siparisAlinir: boolean;
  ondalikSayisi: number;
  saatDilimi: string;
};

const teklif = (veri: UrunSayfasiVerisi): UrunTeklifi | undefined => {
  const [birim] = veri.birimler;
  if (veri.secenekler.length === 0 && veri.birimler.length === 1 && birim !== undefined) {
    if (birim.fiyat === undefined) return undefined;
    const { enDusuk } = birim.fiyat;
    return {
      tur: "tek",
      tutar: enDusuk.tutar,
      paraBirimi: enDusuk.paraBirimi,
      stok: { tur: birim.stok.tur, satilabilir: birim.satilabilir },
      ...(enDusuk.indirimBitisi === undefined ? {} : { indirimBitisi: enDusuk.indirimBitisi }),
    };
  }
  const fiyat = veri.genel.fiyat;
  if (fiyat === undefined) return undefined;
  const fiyatlilar = veri.birimler.filter((aday) => aday.fiyat !== undefined);
  const satilabilirler = fiyatlilar.filter((aday) => aday.satilabilir);
  return {
    tur: "aralik",
    enDusuk: fiyat.enDusuk.tutar,
    enYuksek: fiyat.enYuksek.tutar,
    paraBirimi: fiyat.enDusuk.paraBirimi,
    teklifSayisi: (satilabilirler.length > 0 ? satilabilirler : fiyatlilar).length,
    stok: { tur: veri.genel.stok.tur, satilabilir: veri.genel.satilabilir },
  };
};

const gorseller = (veri: UrunSayfasiVerisi): string[] => {
  const ana = veri.anaGorselSirasi;
  const sirali =
    ana === undefined
      ? veri.galeri
      : [veri.galeri[ana], ...veri.galeri.filter((_oge, sira) => sira !== ana)];
  return sirali.flatMap((oge) => {
    if (oge?.tur !== "gorsel") return [];
    const enBuyuk = oge.kaynaklar.at(-1);
    return enBuyuk === undefined ? [] : [enBuyuk.adres];
  });
};

export const urunSayfasininYapilandirilmisVerisi = (
  veri: UrunSayfasiVerisi,
  adres: string,
  ortam: UrunVerisiOrtami,
): JsonLd | undefined => {
  const basitBirim =
    veri.secenekler.length === 0 && veri.birimler.length === 1 ? veri.birimler[0] : undefined;
  const urununTeklifi = ortam.siparisAlinir ? teklif(veri) : undefined;
  return urunVerisi({
    kok: ortam.kok,
    ad: veri.ad,
    aciklama: ortam.aciklama,
    adres,
    gorseller: gorseller(veri),
    ...(veri.marka === undefined ? {} : { marka: veri.marka.ad }),
    ...(basitBirim?.stokKodu === undefined ? {} : { stokKodu: basitBirim.stokKodu }),
    ...(basitBirim?.barkod === undefined ? {} : { barkod: basitBirim.barkod }),
    ...(urununTeklifi === undefined ? {} : { teklif: urununTeklifi }),
    ...(veri.puan === undefined ? {} : { puan: veri.puan }),
    magaza: ortam.magaza,
    ondalikSayisi: ortam.ondalikSayisi,
    saatDilimi: ortam.saatDilimi,
  });
};
