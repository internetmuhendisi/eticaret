// Sahip panelinin adresleri (kart 0398). Panelin kökü "/"dur; giriş ekranları çekirdeğin formlarını bu adreslerle
// kullanır (cekirdek/yonetim-paneli/giris-yollari.ts).
import type { GirisYollari } from "../cekirdek/yonetim-paneli/giris-yollari";

export const panelAdresi = "/";
export const girisAdresi = "/giris";
export const kodAdresi = `${girisAdresi}/kod`;
export const kurulumAdresi = `${girisAdresi}/kurulum`;
export const hesabimAdresi = "/hesabim";
// Bekçilerin uyarıları (kart 0400); e-postadaki bağlantı da buraya gider.
export const uyarilarAdresi = "/uyarilar";
// Site ayrıntısı (kart 0401): /site/<ortam>/<kod adı>.
export const siteAyrintisiAdresi = (ortam: string, kodAdi: string): string =>
  `/site/${encodeURIComponent(ortam)}/${encodeURIComponent(kodAdi)}`;
// Sürümler (kart 0402, karar 0243): liste, bir sürümün notu ve iki sürüm arasındaki notların özeti.
export const surumlerAdresi = "/surumler";
export const surumNotuAdresi = (surum: string): string =>
  `${surumlerAdresi}/${encodeURIComponent(surum)}`;
export const aradakiSurumlerAdresi = (eski: string, yeni: string): string =>
  `${surumlerAdresi}/aralik?${new URLSearchParams({ eski, yeni })}`;
// Haftalık denetimin raporları (kart 0425): liste ve bir raporun sayfası (/denetim/<kimlik>); e-posta da buraya gider.
export const denetimAdresi = "/denetim";
export const denetimRaporuAdresi = (kimlik: string): string =>
  `${denetimAdresi}/${encodeURIComponent(kimlik)}`;
// Raporun JSON'u: kartları dala yazan komut okur (komutlar/denetim-dali.mts --rapor).
export const denetimRaporuIndirmeUcu = (kimlik: string): string =>
  `/kapi/herkese-acik/denetim-raporu-indir?kimlik=${encodeURIComponent(kimlik)}`;
export const donusParametresi = "donus";

export const sahipGirisYollari: GirisYollari = {
  girisUcu: "/kapi/herkese-acik/giris",
  kodUcu: "/kapi/herkese-acik/kod",
  kurulumUcu: "/kapi/herkese-acik/kurulum-onay",
  girisAdresi,
  kodAdresi,
  kurulumAdresi,
  // Şifremi unuttum yoktur (karar 0236): hesap sunucudaki komutla yenilenir.
  sifremiUnuttumAdresi: null,
};

export const sahipCikisYolu = { uc: "/kapi/herkese-acik/cikis", giris: girisAdresi };

export const sahipAdresleri = { panel: panelAdresi, giris: girisAdresi };

// Hesabım ekranının şifre değiştirme ucu (kart 0408).
export const sahipSifreDegistirUcu = "/kapi/herkese-acik/sifre-degistir";
// Olay notları (kart 0441, karar 0257): liste, bir olay (/olaylar/<kimlik>) ve kapanış notu; uçları.
export const olaylarAdresi = "/olaylar";
export const olayAdresi = (kimlik: string): string =>
  `${olaylarAdresi}/${encodeURIComponent(kimlik)}`;
export const olayKapanisAdresi = (kimlik: string): string => `${olayAdresi(kimlik)}/kapanis`;
export const olayAcUcu = "/kapi/herkese-acik/olay-ac";
// Destek girişi (kart 0461).
export const destekGirisiUcu = "/kapi/herkese-acik/destek-girisi";
export const olayDegistirUcu = "/kapi/herkese-acik/olay-degistir";
export const olayKapatUcu = "/kapi/herkese-acik/olay-kapat";
// Mağaza sahibine olay haberi (kart 0442).
export const olayHaberiUcu = "/kapi/herkese-acik/olay-haberi";
export const olayHaberiAlicilariUcu = "/kapi/herkese-acik/olay-haberi-alicilari";
