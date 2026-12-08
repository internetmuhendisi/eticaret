// Destek erişimi ekranının uç şemaları (kart 0461, karar 0261).
import { z } from "zod";

export const destekErisimiDurumuSemasi = z.strictObject({});
export const destekErisimiSemasi = z.strictObject({ acik: z.boolean() });
