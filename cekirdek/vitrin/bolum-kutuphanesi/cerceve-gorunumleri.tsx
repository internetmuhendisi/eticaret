// Üst ve alt kısma konabilen bölüm türlerinin görünüşleri (kart 0392). Vitrin sayfalarının çerçevesi
// (app/(vitrin)/layout.tsx) yalnız bu kaydı içe aktarır: derleyici çerçevenin içe aktardığı her bölümün tarayıcı
// kodunu her vitrin sayfasına koyar. Bütün kayıt (gorunumler.tsx) bu kaydı ana sayfa türleriyle birleştirir.
// Buradaki türler kütüphanede üst ya da alt kısma konabilen türlerle aynıdır; testte denetlenir
// (testler/kutuphane.test.ts), çerçevenin ana sayfa bölümüne varmaması cekirdek/testler/vitrin-kodu.test.ts'te.
import type { ComponentType } from "react";
import { BaglantiSutunlariGorunumu } from "../bolumler/baglanti-sutunlari/gorunum";
import { DuyuruSeridiGorunumu } from "../bolumler/duyuru-seridi/gorunum";
import { IletisimBilgileriGorunumu } from "../bolumler/iletisim-bilgileri/gorunum";
import { MenuSatiriGorunumu } from "../bolumler/menu-satiri/gorunum";
import { OdemeIsaretleriGorunumu } from "../bolumler/odeme-isaretleri/gorunum";
import { SosyalHesaplarGorunumu } from "../bolumler/sosyal-hesaplar/gorunum";
import { TelifSatiriGorunumu } from "../bolumler/telif-satiri/gorunum";
import { UstSatirGorunumu } from "../bolumler/ust-satir/gorunum";
import type { VitrinBaglami } from "./baglam.ts";
import type { BolumDegerleri } from "./tarif.ts";

// baglam: mağaza adı, logo, iletişim, menüler gibi alan değerleri dışındaki veri (kart 0108).
export type BolumGorunumuOzellikleri = {
  gorunum: string;
  degerler: BolumDegerleri;
  baglam: VitrinBaglami;
};
export type BolumGorunumleri = Readonly<Record<string, ComponentType<BolumGorunumuOzellikleri>>>;

export const cerceveGorunumleri: BolumGorunumleri = {
  "duyuru-seridi": DuyuruSeridiGorunumu,
  "ust-satir": UstSatirGorunumu,
  "menu-satiri": MenuSatiriGorunumu,
  "baglanti-sutunlari": BaglantiSutunlariGorunumu,
  "iletisim-bilgileri": IletisimBilgileriGorunumu,
  "sosyal-hesaplar": SosyalHesaplarGorunumu,
  "odeme-isaretleri": OdemeIsaretleriGorunumu,
  "telif-satiri": TelifSatiriGorunumu,
};
