// Ölçüm kodları ucunun ve panel formunun ortak girdisi (kart 0370). Alanlar yazı olarak gelir; kalıp serviste
// denetlenir (olcum.ts), hatası alanın koduyla döner.
import { z } from "zod";

const kimlikYazisi = z.string().max(40);

export const olcumKodlariSemasi = z.strictObject({
  googleAnalytics: kimlikYazisi,
  metaPiksel: kimlikYazisi,
});
export type OlcumKodlariGirdisi = z.output<typeof olcumKodlariSemasi>;
