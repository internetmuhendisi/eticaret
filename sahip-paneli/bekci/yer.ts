// Raporun ve uyarının "yer"inin okunur adı (kart 0400): site ise görünen adı, sunucu ve sahip paneli metinden. E-posta
// ve Uyarılar ekranı aynı adı yazar.
import { sahipSunucuAdi } from "../ad";
import { metin } from "../metin";
import { sunucuYeri } from "./kontroller";
import { sahipOrtami } from "./sunucu-kurallari";

// Sahip panelinin kendi yedeği de ölçülür (kart 0398): yeri sunucudaki adıdır.
export const sahipYeri = `${sahipOrtami}/${sahipSunucuAdi}`;

export const yerAdi =
  (siteler: { anahtar: string; kimlik: { gorunenAd: string | null } | null }[]) =>
  (yer: string): string => {
    if (yer === sunucuYeri) return metin("sahip.bekci.sunucu");
    if (yer === sahipYeri) return metin("sahip.ad");
    return siteler.find((s) => s.anahtar === yer)?.kimlik?.gorunenAd ?? yer;
  };
