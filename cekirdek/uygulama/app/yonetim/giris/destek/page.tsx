// Destek girişi sayfası (kart 0461, karar 0261). Panel giriş sayfasının düzenindedir; ara katman hesap ve adım
// gözetmeden açar (anahtar adresin # sonrasındadır, yönlendirme onu kaybederdi). Sayfa arama motorlarına kapalıdır
// (panelin giriş düzeni).
import type { Metadata } from "next";
import { metin } from "../../../../../metinler/site-metni";
import { DestekGirisi } from "../../../../../yonetim-paneli/destek-girisi";

export const generateMetadata = (): Metadata => ({ title: metin("yonetim.destekGirisi.baslik") });

export default function DestekGirisiSayfasi() {
  return <DestekGirisi />;
}
