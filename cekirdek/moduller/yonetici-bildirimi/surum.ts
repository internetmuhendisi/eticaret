// Güncellemeden sonra mağaza sahibine yeni sürümün bildirimi (kart 0403, karar 0246). Site güncellendikten sonra
// güncelleme komutu sunucudaki yönetici aracıyla çağırır (`surum-bildirimi <eski sürüm>`). Notlar bu çekirdeğin
// sürüm bilgisinden (`surumler.json`) okunur: aradaki sürümlerin hiçbiri mağaza sahibine görünür değilse
// bildirim yazılmaz. Yalnız panelde görünür, e-postası yoktur. Aynı sürüm için ikinci kez yazılmaz (anahtar sürüm).

import { cekirdekSurumu } from "../../surum.ts";
import {
  aradakiSurumler,
  type SurumBilgileri,
  surumKarsilastir,
} from "../../surum-notlari/bilgi.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { panelBildirimiYaz } from "./panel.ts";

export type SurumBildirimiSonucu = "yazildi" | "gorunur-degil" | "surum-eski-degil";

export const surumBildirimiYaz = async (
  vt: Veritabani,
  g: { eski: string; yeni?: string; bilgiler?: SurumBilgileri },
): Promise<SurumBildirimiSonucu> => {
  const yeni = g.yeni ?? cekirdekSurumu;
  if (surumKarsilastir(g.eski, yeni) >= 0) return "surum-eski-degil";
  // Geri dönüş notu burada gerekmez: yalnız mağaza sahibinin notları okunur.
  const ozet = aradakiSurumler(g.eski, yeni, {
    geriDonus: () => "notsuz",
    ...(g.bilgiler ? { bilgiler: g.bilgiler } : {}),
  });
  if (ozet.magazaSahibineGorunur.length === 0) return "gorunur-degil";
  await panelBildirimiYaz(vt, {
    bildirim: "surum",
    anahtar: `surum:${yeni}`,
    kayit: null,
    ozet: { surum: yeni, notlar: ozet.magazaSahibineNotlari },
  });
  return "yazildi";
};
