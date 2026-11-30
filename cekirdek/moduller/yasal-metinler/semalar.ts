// Panelin yasal metinler uçlarının şemaları (kart 0368, karar 0217). Metnin kuralları (temizlik, işaretler, sınır)
// serviste uygulanır, hata alanın adı ve koduyla döner; burada yalnız biçim ve üst sınır vardır.
import { z } from "zod";
import {
  type YasalMetinKodu,
  yasalMetinKodlari,
  yasalMetinSiniri,
  yasalSurumNotuSiniri,
} from "../../kayitlar/yasal-metinler.ts";
import { kimlikSemasi } from "../../veritabani/kimlik.ts";

const metinKodu = z.enum(yasalMetinKodlari as [YasalMetinKodu, ...YasalMetinKodu[]]);
const not = z
  .string()
  .max(yasalSurumNotuSiniri * 4)
  .optional();

export const yasalMetinYayinSemasi = z.strictObject({
  kod: metinKodu,
  // Ekranın gördüğü son sürümün kimliği.
  gorulen: kimlikSemasi,
  // Bilgi işaretli biçimli metin ({bilgi}, {?bilgi}...{/}).
  sablon: z.string().max(yasalMetinSiniri * 2),
  not,
});

export const yasalMetinSablonaDonusSemasi = z.strictObject({
  kod: metinKodu,
  gorulen: kimlikSemasi,
  not,
});

export const yasalSurumOkumaSemasi = z.strictObject({ kod: metinKodu, kimlik: kimlikSemasi });
