// Ekran ve hız ölçümünün vitrin sayfaları (kart 0146): çalışan sitenin her sayfa türü bir adres
// (vitrin-sayfa-adresleri.ts).
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { type VitrinSayfasi, vitrinSayfaAdresleri } from "./vitrin-sayfa-adresleri";

export const ekranGenislikleri = [320, 390, 768, 1280] as const;

// menu: false olan sayfanın üst kısmında menü düğmesi yoktur (ödeme adımının sade çerçevesi, karar 0132): hız ölçümü
// orada menüye basmaz, tepkiyi ölçmez.
export const ekranSayfalari: Record<string, VitrinSayfasi> = vitrinSayfaAdresleri(calisanSite());
