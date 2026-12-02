// Giriş ekranlarının uçları ve sayfaları (kart 0398). Mağaza panelinin girişi bunlarla çalışır; sahip paneli aynı
// formları kendi adresleriyle kullanır (sahip-paneli/giris-yollari.ts): girişin ekranı ikinci kez yazılmaz.
import { girisAdresi, kodAdresi, kurulumAdresi, sifremiUnuttumAdresi } from "./adresler";

export type GirisYollari = {
  girisUcu: string;
  kodUcu: string;
  kurulumUcu: string;
  girisAdresi: string;
  kodAdresi: string;
  kurulumAdresi: string;
  // Sahip panelinde şifremi unuttum yoktur (karar 0236).
  sifremiUnuttumAdresi: string | null;
};

export const yoneticiGirisYollari: GirisYollari = {
  girisUcu: "/kapi/herkese-acik/yonetici-giris",
  kodUcu: "/kapi/herkese-acik/yonetici-kod",
  kurulumUcu: "/kapi/herkese-acik/yonetici-kurulum-onay",
  girisAdresi,
  kodAdresi,
  kurulumAdresi,
  sifremiUnuttumAdresi,
};
