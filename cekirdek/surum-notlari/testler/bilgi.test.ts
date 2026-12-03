// İki sürüm arasındaki notların özeti (kart 0402, karar 0243): gerçek notlar ve değişiklik dosyalarıyla, iki
// projenin sitesinin bekleyen güncellemesi elle okunmuş notlarla karşılaştırılır.
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cekirdekSurumu } from "../../surum";
import { aradakiSurumler, surumBilgileri, surumKarsilastir } from "../bilgi";
import { geriDonusOkuyucu, notOku, notuCoz } from "../notlar";

const geriDonus = geriDonusOkuyucu(
  join(import.meta.dirname, "..", "..", "veritabani", "degisiklikler"),
);

describe("aradaki sürümler", () => {
  it("0.85.0'daki site 0.91.1'e: güvenlik yok, Trendyol'un sekiz değişikliği, sahip panelinin anahtarı", () => {
    const o = aradakiSurumler("0.85.0", "0.91.1", { geriDonus });
    expect(o.surumler).toEqual([
      "0.86.0",
      "0.87.0",
      "0.88.0",
      "0.89.0",
      "0.90.0",
      "0.91.0",
      "0.91.1",
    ]);
    expect(o.guvenlik).toEqual([]);
    expect(o.magazaSahibineGorunur).toEqual(["0.86.0"]);
    expect(o.istekler.map((i) => [i.surum, i.tur])).toEqual([["0.89.0", "gizli-bilgi"]]);
    expect(o.degisiklikler.map((d) => d.ad)).toEqual([
      "0079_trendyol-baglanti-durumu",
      "0080_hatali-isler",
      "0081_trendyol-eslestirme",
      "0082_trendyol-urunleri",
      "0084_dis-kanal-siparisi",
      "0085_trendyol-siparisleri",
      "0086_trendyol-siparis-isleme",
      "0083_trendyol-stok-fiyat",
    ]);
    expect(o.degisiklikler.every((d) => d.geriDonus === "geri alınabilir")).toBe(true);
    expect(o.yedektenDonus).toBe(false);
  });

  it("0.76.0'daki site 0.91.1'e: Next.js açığı 0.78.0'da, ayar ve gizli bilgi istekleri", () => {
    const o = aradakiSurumler("0.76.0", "0.91.1", { geriDonus });
    expect(o.surumler[0]).toBe("0.77.0");
    expect(o.surumler.at(-1)).toBe("0.91.1");
    expect(o.guvenlik).toEqual(["0.78.0"]);
    expect(o.istekler.map((i) => [i.surum, i.tur])).toEqual([
      ["0.81.0", "ayar"],
      ["0.84.0", "ayar"],
      ["0.84.0", "ayar"],
      ["0.84.0", "gizli-bilgi"],
      ["0.89.0", "gizli-bilgi"],
    ]);
    expect(o.degisiklikler[0]?.ad).toBe("0037_odeme-oturumlari");
    expect(o.degisiklikler).toHaveLength(50);
    expect(o.yedektenDonus).toBe(false);
  });

  it("iki aşamalı girişin değişikliği yedekten dönüş ister", () => {
    const o = aradakiSurumler("0.6.1", "0.8.1", { geriDonus });
    expect(o.degisiklikler.find((d) => d.ad === "0004_iki-asamali-giris")?.geriDonus).toBe(
      "yedekten",
    );
    expect(o.yedektenDonus).toBe(true);
    expect(o.guvenlik).toEqual(["0.8.1"]);
  });

  it("aynı ya da yeni sürümden özet boştur; eski sürüm dahil değil, yeni dahil", () => {
    expect(aradakiSurumler("0.91.1", "0.91.1", { geriDonus }).surumler).toEqual([]);
    expect(aradakiSurumler("0.91.1", "0.90.0", { geriDonus }).surumler).toEqual([]);
    expect(aradakiSurumler("0.5.0", "0.5.1", { geriDonus }).guvenlik).toEqual(["0.5.1"]);
  });

  it("çalışan sürümün bilgisi var ve en yenisidir", () => {
    const surumler = Object.keys(surumBilgileri).sort(surumKarsilastir);
    expect(surumler.at(-1)).toBe(cekirdekSurumu);
  });

  it("sürüm sayıyla karşılaştırılır", () => {
    expect(surumKarsilastir("0.9.0", "0.10.0")).toBeLessThan(0);
    expect(surumKarsilastir("0.73.5", "0.73.10")).toBeLessThan(0);
  });
});

describe("notun okunması", () => {
  it("tarih, başlıca değişiklik ve bölümler", () => {
    const not = notOku(join(import.meta.dirname, ".."), "0.86.0");
    expect(not?.tarih).toBe("2026-12-01");
    expect(not?.baslica).toBe(
      "Trendyol bağlantısı eklentisinin iskeleti (kart 0385, karar 0228, 0229)",
    );
    expect(not?.bolumler.map((b) => b.baslik)).toEqual([
      "Güvenlik",
      "Değişenler",
      "Sitelere etkisi",
      "Veritabanı değişiklikleri",
    ]);
  });

  it("kalın başlığı olmayan notta ilk satır, bozuk tarih yok sayılır", () => {
    const not = notuCoz("0.1.0", "# 0.1.0\n\n## Tarih\n\nyakında\n\n## Değişenler\n\n- İlk iş.\n");
    expect(not.tarih).toBeNull();
    expect(not.baslica).toBe("İlk iş.");
  });

  it("olmayan ve biçimsiz sürümün notu yoktur", () => {
    const klasor = join(import.meta.dirname, "..");
    expect(notOku(klasor, "9.9.9")).toBeNull();
    expect(notOku(klasor, "../README")).toBeNull();
  });

  it("değişikliğin geri dönüş notu dosyasından; olmayan ve biçimsiz ad notsuz", () => {
    expect(geriDonus("0004_iki-asamali-giris")).toBe("yedekten");
    expect(geriDonus("0001_sifre-ve-oturum")).toBe("geri alınabilir");
    expect(geriDonus("9999_yok")).toBe("notsuz");
    expect(geriDonus("../meta/_journal")).toBe("notsuz");
  });
});
