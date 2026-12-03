// Sürüm notlarının ve sitelerin veritabanı değişikliklerinin klasörü (kart 0402, karar 0243). Sahip panelinin
// kutusunda ikisi görüntünün `cekirdek/` klasöründedir (sunucu/cekirdek/Dockerfile); Next.js'in sunucusu çalışma
// klasörünü `sahip-paneli/`'ne alır. Yerelde (geliştirme, testler) depodaki klasörlerdir.
import { existsSync } from "node:fs";
import { join } from "node:path";

// Next.js'in derlemesi bu yolu izleyip çekirdeğin klasörünün tamamını kendi başına çalışan pakete alıyordu (testleri
// ve demo paketleriyle 79 MB; kart 0402'de ölçüldü): Sürümler sayfalarının izinden çıkarılır (next.config.ts).
export const cekirdekKlasoru = (calisma: string = process.cwd()): string => {
  const adaylar = [join(calisma, "cekirdek"), join(calisma, "..", "cekirdek")];
  return adaylar.find((k) => existsSync(join(k, "surum-notlari"))) ?? (adaylar[0] as string);
};

export const surumKlasorleri = (kok: string = cekirdekKlasoru()) => ({
  notlar: join(kok, "surum-notlari"),
  degisiklikler: join(kok, "veritabani", "degisiklikler"),
});
