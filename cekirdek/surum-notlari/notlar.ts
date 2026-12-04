// Sürüm notlarının metni ve değişikliklerin geri dönüş notları, dosyadan (kart 0402, karar 0243). Klasörler
// verilir: sahip panelinin kutusunda notlar ve değişiklikler görüntünün içindedir, yerelde depodadır.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { geriDonusNotu } from "../veritabani/geri-donus-notu.ts";
import type { GeriDonus } from "./bilgi.ts";
import { surumBicimi } from "./bilgi.ts";

export type SurumNotu = {
  surum: string;
  tarih: string | null;
  // Değişenler bölümünün ilk kalın başlığı ("Ürün kartı (kart 0109)"), yoksa ilk satırı.
  baslica: string | null;
  // Notun bölümleri, başlıksız (Güvenlik, Değişenler, Sitelere etkisi, Veritabanı değişiklikleri).
  bolumler: { baslik: string; metin: string }[];
};

const bolumAyir = (metin: string) =>
  [...metin.matchAll(/^## (.+)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm)].map((m) => ({
    baslik: (m[1] ?? "").trim(),
    metin: (m[2] ?? "").trim(),
  }));

export const notuCoz = (surum: string, metin: string): SurumNotu => {
  const bolumler = bolumAyir(metin);
  const tarih = bolumler.find((b) => b.baslik === "Tarih")?.metin ?? null;
  const degisenler = bolumler.find((b) => b.baslik === "Değişenler")?.metin ?? "";
  const kalin = degisenler
    .match(/\*\*(.+?)\*\*/)?.[1]
    ?.replace(/:$/, "")
    .trim();
  const ilkSatir = degisenler
    .split("\n")
    .find((s) => s.trim())
    ?.replace(/^[-*]\s*/, "")
    .trim();
  return {
    surum,
    tarih: tarih && /^\d{4}-\d{2}-\d{2}$/.test(tarih) ? tarih : null,
    baslica: kalin || ilkSatir || null,
    bolumler: bolumler.filter((b) => b.baslik !== "Tarih"),
  };
};

export const notOku = (klasor: string, surum: string): SurumNotu | null => {
  if (!surumBicimi.test(surum)) return null;
  const yol = join(klasor, `${surum}.md`);
  return existsSync(yol) ? notuCoz(surum, readFileSync(yol, "utf8")) : null;
};

export const notlariOku = (klasor: string): SurumNotu[] =>
  readdirSync(klasor)
    .filter((ad) => ad.endsWith(".md") && surumBicimi.test(ad.slice(0, -3)))
    .map((ad) => notuCoz(ad.slice(0, -3), readFileSync(join(klasor, ad), "utf8")));

// Değişikliğin ilk satırındaki geri dönüş notu (güncelleme komutunun kuralıyla, karar 0022).
export const geriDonusOkuyucu =
  (klasor: string) =>
  (ad: string): GeriDonus => {
    const yol = join(klasor, `${ad}.sql`);
    if (!/^\d{4}_[a-z0-9-]+$/.test(ad) || !existsSync(yol)) return "notsuz";
    const [ilk = ""] = readFileSync(yol, "utf8").split("\n");
    const not = ilk.trim().match(geriDonusNotu)?.[1];
    return not === "geri alınabilir" || not === "yedekten" ? not : "notsuz";
  };
