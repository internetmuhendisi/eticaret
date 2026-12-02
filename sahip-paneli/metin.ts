// Sahip panelinin sunucudaki metin okuyucusu (kart 0398). Metinler çekirdeğin metin dosyasındadır (sahip.*, yonetim.*).
// Sahip paneli altyapı sahibinin aracıdır, bir sitenin dili yoktur: dili burada tek yerde yazar.
import type { Dil } from "../cekirdek/metinler/dil";
import { metinOkuyucu } from "../cekirdek/metinler/metin";

export const sahipDili: Dil = "tr";
export const metin = metinOkuyucu(sahipDili);
