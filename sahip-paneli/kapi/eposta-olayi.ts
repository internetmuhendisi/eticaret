// E-posta hizmetinin olay bildirimi (kart 0430, karar 0254; uç belgesi sahip-paneli/kapi/uclar.md). Resend sunucudan
// sunucuya gönderir: dış kuruluş ucudur, çerez okumaz, doğruluğu Svix imzasından kurar (imza.ts). Gövde çözülmeden
// alınır: imza baytlar üzerindendir. İmza anahtarı sunucuda yoksa, başlık eksikse, imza tutmazsa ya da zamanı
// toleransın dışındaysa "oturum-yok" ve hiçbir şey yazılmaz; imza gövdeden önce denetlenir.
// Geçerli imzalı her olay 200 alır (tanınmayan tür ve satırı henüz olmayan ileti de; ikincisi bekletilir): Resend
// yeniden göndermez.
import { z } from "zod";
import { disaridanGizliBilgi } from "../../cekirdek/ayar-semasi/disaridan-gizli-bilgi";
import { ucTanimla } from "../../cekirdek/kapi/uc";
import { BilinenHata } from "../../cekirdek/kapi/zarf";
import { herkeseAcik } from "../../cekirdek/kayitlar/izinler";
import { imzaDenetle } from "../eposta-teslimi/imza";
import { olayiIsle } from "../eposta-teslimi/servis";
import { sahipVeritabani } from "../oturum";

// POST /kapi/herkese-acik/eposta-olayi
export const epostaOlayiUcu = ucTanimla({
  giris: "herkese-acik",
  disKurulus: true,
  temaDemosunda: "acik",
  govde: "metin",
  sema: z.strictObject({ metin: z.string() }),
  izin: herkeseAcik,
  sinir: "bildirim",
  isle: async ({ metin }, istek) => {
    const basliklar = {
      kimlik: istek.headers.get("svix-id"),
      zaman: istek.headers.get("svix-timestamp"),
      imza: istek.headers.get("svix-signature"),
    };
    const imza = imzaDenetle(
      metin,
      basliklar,
      disaridanGizliBilgi("EPOSTA_OLAY_ANAHTARI"),
      new Date(),
    );
    if (imza !== "gecerli" || basliklar.kimlik === null) throw new BilinenHata("oturum-yok");
    const sonuc = await olayiIsle(sahipVeritabani(), basliklar.kimlik.slice(0, 200), metin);
    return { durum: sonuc.durum };
  },
});
