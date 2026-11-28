// Demo içe aktarma uçlarının ekranla ortak girdi şemaları (kart 0347, .claude/rules/sunucu-arayuzu.md).
import { z } from "zod";
import { demoGorselleri } from "../../kayitlar/demo-paketi.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";

const demoKodu = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

// Demolar ekranının verisi: girdi yok.
export const demoDurumuSemasi = z.strictObject({});

// İçe aktarma isteği. ornekVeri: ürünler, kategoriler, sayfalar, blog ve kuponlar da gelir. temaDegissin: paketin
// önerdiği temaya geçilir (düzen yolu "koru").
export const demoIceAktarmaSemasi = z.strictObject({
  demo: demoKodu,
  ornekVeri: z.boolean(),
  temaDegissin: z.boolean(),
});

// Geri dönüş: ekranın gördüğü son içe aktarma. Arada başka içe aktarma ya da düzen değişikliği geldiyse hiçbir şey
// yazılmaz (cakisma).
export const demoGeriAlmaSemasi = z.strictObject({ iceAktarma: kimlikSemasi });

// Paketin panelde gösterilen görseli (kart 0348): demonun kodu ve görselin adı (kartın önizlemesi ya da "Önizlemeye
// bak"ın üç görselinden biri).
export const demoGorseliSemasi = z.strictObject({
  demo: demoKodu,
  gorsel: z.enum(demoGorselleri),
});
