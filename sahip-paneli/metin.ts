// Sahip panelinin sunucudaki metin okuyucusu (kart 0398). Metinler çekirdeğin metin dosyasındadır (sahip.*, yonetim.*).
// Sahip paneli altyapı sahibinin aracıdır, bir sitenin dili ve saat dilimi yoktur: ikisini burada tek yerde yazar.
import type { Dil } from "../cekirdek/metinler/dil.ts";
import { metinOkuyucu } from "../cekirdek/metinler/metin.ts";

export const sahipDili: Dil = "tr";
// Ekranda ve uyarı e-postasında anların saat dilimi (bekçiler, kart 0400): altyapı sahibinin saati.
export const sahipSaatDilimi = "Europe/Istanbul";
export const metin = metinOkuyucu(sahipDili);
