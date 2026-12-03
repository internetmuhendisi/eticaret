// Bir görüntünün değişiklikleri yayındaki bir sitenin veritabanına uygulanabilir mi (kart 0058, 0355). Yayındaki
// çekirdekten başka bir görüntü, yayın yapılmadan çalışan sitenin veritabanını değiştirirdi. Karar kuralı
// yayindakiCekirdekMi'dir (sunucu-veritabani.mts); bu dosya sitenin sunucudaki yayın kaydını okuyup onu çağırır.
// Sunucu veritabanı denemesi ve pnpm sunucu-veritabani aynı yolu kullanır.

import { cekirdekIzi } from "./cekirdek-izi.mts";
import type { Ortam } from "./gizli-bilgi.mts";
import { kok } from "./sunucu.mts";
import { goruntununKaydi, yayindakiCekirdekMi } from "./sunucu-veritabani.mts";
import { etkinYigini, kayitlariOku as yayinKayitlariOku } from "./yayin.mts";

export const sitedeKullanilirMi = (
  ipv4: string,
  ortam: Ortam,
  kodAdi: string,
  goruntu: { surum: string; etiket: string },
): ReturnType<typeof yayindakiCekirdekMi> => {
  const yayinKayitlari = yayinKayitlariOku(ipv4, ortam, kodAdi);
  const etkin = etkinYigini(yayinKayitlari).at(-1);
  const yayin = yayinKayitlari.find(
    (k) => k.tur === "yayin" && k.sonuc === "basarili" && k.no === etkin,
  );
  return yayindakiCekirdekMi(
    {
      surum: goruntu.surum,
      goruntuKaydi: goruntununKaydi(goruntu.etiket),
      // Etkin yayının kaydı bulunamazsa site yayında sayılır ve kullanılmaz.
      yayin: etkin === undefined ? undefined : (yayin ?? { surum: "bilinmiyor", kayit: "" }),
    },
    (kayit) => cekirdekIzi(kok, kayit),
  );
};
