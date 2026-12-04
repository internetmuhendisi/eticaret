// Güncelleme saati (kart 0403, karar 0236): satıştaki mağaza yalnız güncelleme saatinde güncellenir; satışta olmayan
// site (demo, açılmamış gerçek mağaza) her saat. Hafif dosya: güncelleme komutu da kullanır.
import { z } from "zod";
import { yerelSaat } from "../metinler/bicimleyici.ts";
import { type SatisSitesi, satistaMi } from "./satis.ts";

// Başlangıç dahil, bitiş hariç; bitiş başlangıçtan küçükse gece yarısını aşar. Aynı saat (boş pencere) geçmez.
export const guncellemeSaatiSemasi = z
  .strictObject({ baslangic: z.int().min(0).max(23), bitis: z.int().min(0).max(23) })
  .refine((s) => s.baslangic !== s.bitis, { message: "Başlangıç ve bitiş aynı olamaz." });
export type GuncellemeSaati = z.infer<typeof guncellemeSaatiSemasi>;

export const saatAraligindaMi = (saat: number, aralik: GuncellemeSaati): boolean =>
  aralik.baslangic < aralik.bitis
    ? saat >= aralik.baslangic && saat < aralik.bitis
    : saat >= aralik.baslangic || saat < aralik.bitis;

export type GuncellemeSitesi = SatisSitesi & {
  ayarlar: { saatDilimi: string; guncellemeSaati: GuncellemeSaati };
};

// Şu an güncellenebilir mi; değilse nedeni.
export const guncellenebilirMi = (
  site: GuncellemeSitesi,
  an: Date = new Date(),
): { evet: true } | { evet: false; neden: string } => {
  if (!satistaMi(site, an)) return { evet: true };
  const { baslangic, bitis } = site.ayarlar.guncellemeSaati;
  const saat = yerelSaat(an, site.ayarlar.saatDilimi);
  return saatAraligindaMi(saat, site.ayarlar.guncellemeSaati)
    ? { evet: true }
    : {
        evet: false,
        neden: `satıştaki mağaza yalnız ${baslangic}.00–${bitis}.00 arasında güncellenir (sitenin saatiyle şimdi ${saat}.00)`,
      };
};
