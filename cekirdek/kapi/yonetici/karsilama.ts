// Panelin karşılaması (kart 0459, karar 0262; uç belgesi: cekirdek/kapi/uclar.md). Kural
// cekirdek/moduller/ekip/karsilama.ts'tedir. İzin kendi hesabını değiştirmedir: bütün rollerde vardır.
import { z } from "zod";
import { karsilamaGoruldu } from "../../moduller/ekip/karsilama.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";

// POST /kapi/yonetici/karsilama-goruldu: karşılama bu hesaba gösterildi; bir kez yazılır. `yazildi`: bu istek mi yazdı.
export const karsilamaGorulduUcu = ucTanimla({
  giris: "yonetici",
  sema: z.strictObject({}),
  izin: "ekip.kendi-hesabi.degistir",
  sinir: "genel",
  isle: async (_girdi, _istek, _yanit, { hesapKimligi }) => ({
    yazildi: await karsilamaGoruldu(siteninVeritabani(), hesapKimligi),
  }),
});
