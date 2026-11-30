// Satışa açılış ayarının değeri (kart 0373, karar 0223). Ayar şeması ve sunucu denetimi aynı şemayla okur.
import { z } from "zod";

export const satisaAcilisSemasi = z.discriminatedUnion("durum", [
  z.strictObject({ durum: z.literal("kapali") }),
  z.strictObject({ durum: z.literal("zamanli"), an: z.iso.datetime({ offset: true }) }),
  z.strictObject({ durum: z.literal("acik") }),
]);
export type SatisaAcilis = z.output<typeof satisaAcilisSemasi>;
