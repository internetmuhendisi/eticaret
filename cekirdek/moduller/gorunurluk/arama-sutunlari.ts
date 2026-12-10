// Arama motoru başlığı ve açıklamasının sütunları (kart 0470, değişiklik 0093): ürün, kategori, marka, etiket ve blog
// yazısı ikisini de, sabit sayfa yalnız başlığı taşır (açıklaması kendi "aciklama" alanıdır). Boşsa vitrin kalıptan
// üretir. Veritabanı en çok sınırını denetler; öteki kurallar şemadadır (arama-alanlari.ts). Sınır SQL'de sayıyla
// yazılıdır (sorgu parametre almaz); aramaMotoruSinirlari ile aynı olduğunu servis testi ölçer.
import { sql } from "drizzle-orm";
import { type AnyPgColumn, check, text } from "drizzle-orm/pg-core";

export const aramaSutunlari = () => ({ arama_basligi: text(), arama_aciklamasi: text() });

export const aramaBasligiDenetimi = (tablo: string, sutun: AnyPgColumn) =>
  check(`${tablo}_arama_basligi`, sql`${sutun} is null or char_length(${sutun}) <= 120`);

export const aramaAciklamasiDenetimi = (tablo: string, sutun: AnyPgColumn) =>
  check(`${tablo}_arama_aciklamasi`, sql`${sutun} is null or char_length(${sutun}) <= 320`);

export const aramaDenetimleri = (
  tablo: string,
  sutunlar: { arama_basligi: AnyPgColumn; arama_aciklamasi: AnyPgColumn },
) => [
  aramaBasligiDenetimi(tablo, sutunlar.arama_basligi),
  aramaAciklamasiDenetimi(tablo, sutunlar.arama_aciklamasi),
];
