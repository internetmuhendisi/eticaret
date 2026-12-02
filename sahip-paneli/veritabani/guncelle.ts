// Sahip panelinin veritabanını güncelleyen tek yol (kart 0398). Sitelerin güncellemesiyle aynı kurallar: notsuz,
// sırası bozuk ya da içeriği değişmiş değişiklik varsa hiçbiri uygulanmaz; veritabanı bir siteninse hiçbir şey
// uygulanmaz.
import { join } from "node:path";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { siteVeritabaniniGuncelle } from "../../cekirdek/veritabani/guncelle.ts";

// drizzle.config.ts aynı klasörü gösterir; bunu bir test denetler.
export const sahipDegisiklikKlasoru = join(import.meta.dirname, "degisiklikler");

// Veritabanı kimliğinde yazan ad. İki tireli adı hiçbir site alamaz (komutlar/on-kapi.mts).
export const sahipPaneliAdi = "sahip--paneli";

// Veritabanının ve veritabanı kullanıcısının adı. Sitelerinki site_ ile başlar (siteVeritabaniAdi): çakışmaz.
export const sahipVeritabaniAdi = "sahip_paneli";

export const sahipVeritabaniniGuncelle = (
  veritabani: Veritabani,
): Promise<{ once: number; sonra: number }> =>
  siteVeritabaniniGuncelle(veritabani, sahipPaneliAdi, sahipDegisiklikKlasoru);
