// Güncellemeden sonra mağaza sahibine yeni sürümün bildirimi (kart 0403, karar 0246). Site güncellendikten sonra
// güncelleme komutu sunucudaki yönetici aracıyla çağırır (`surum-bildirimi <eski sürüm>`). Notlar bu çekirdeğin
// sürüm bilgisinden (`surumler.json`) okunur: aradaki sürümlerin hiçbiri mağaza sahibine görünür değilse
// bildirim yazılmaz. Yalnız panelde görünür, e-postası yoktur. Aynı sürüm için ikinci kez yazılmaz (anahtar sürüm).

import { count, eq } from "drizzle-orm";
import { panelBildirimIzni } from "../../kayitlar/yonetici-bildirimi.ts";
import { cekirdekSurumu } from "../../surum.ts";
import {
  aradakiSurumler,
  type SurumBilgileri,
  surumKarsilastir,
} from "../../surum-notlari/bilgi.ts";
import type { Veritabani } from "../../veritabani/baglanti.ts";
import { izniOlanYoneticiler } from "../ekip/servis.ts";
import { panelBildirimleri } from "./model.ts";
import { panelBildirimiYaz } from "./panel.ts";

// zaten-yazildi: bu sürümün bildirimi her alıcıda vardı; alici-yok: izni olan yönetici yok.
export type SurumBildirimiSonucu =
  | "yazildi"
  | "zaten-yazildi"
  | "alici-yok"
  | "gorunur-degil"
  | "surum-eski-degil";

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
  if ((await izniOlanYoneticiler(vt, panelBildirimIzni("surum"))).length === 0) return "alici-yok";
  const anahtar = `surum:${yeni}`;
  const sayi = async () =>
    (
      await vt
        .select({ sayi: count() })
        .from(panelBildirimleri)
        .where(eq(panelBildirimleri.anahtar, anahtar))
    )[0]?.sayi ?? 0;
  const once = await sayi();
  await panelBildirimiYaz(vt, {
    bildirim: "surum",
    anahtar,
    kayit: null,
    // notsuz: aradaki görünür sürümlerden birinin notu yazılmamış; ekran genel cümleyi de ekler.
    ozet: {
      surum: yeni,
      notlar: ozet.magazaSahibineNotlari,
      ...(ozet.notsuzGorunur ? { notsuz: true } : {}),
    },
  });
  return (await sayi()) > once ? "yazildi" : "zaten-yazildi";
};
