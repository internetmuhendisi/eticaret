// Sürümler ekranının verisi (kart 0402, karar 0243): gerçek notlar ve okunur bilgiyle, sunucunun kayıtları geçici
// klasörde (Tema Galerisi 0.76.0, Toprak Atölye 0.85.0, Örnek Mağaza 0.89.0). Veritabanısız.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { listeDurumunuOku } from "../../../cekirdek/yonetim-paneli/liste/tanim";
import { sahteSiteKur } from "../../testler/sahte-sunucu-kayitlari";
import { cekirdekKlasoru } from "../klasorler";
import { surumListesiAyari, surumListesiTanimi } from "../liste-tanimi";
import { aralikVerisi, surumlerEkraniVerisi, surumNotuVerisi } from "../veri";

const kok = mkdtempSync(join(tmpdir(), "sahip-surumler-"));
const kaynaklar = { kok, sonSurum: "0.91.1" };
const durum = (sorgu: Record<string, string> = {}) => listeDurumunuOku(surumListesiTanimi, sorgu);

beforeAll(() => {
  sahteSiteKur(kok, "tema-galerisi", {
    tur: "demo",
    gorunenAd: "Tema Galerisi",
    kimlikte: "0.76.0",
  });
  sahteSiteKur(kok, "toprak-atolye", { gorunenAd: "Toprak Atölye", kimlikte: "0.85.0" });
  sahteSiteKur(kok, "ornek-magaza", { tur: "demo", gorunenAd: "Örnek Mağaza", kimlikte: "0.89.0" });
});
afterAll(() => rmSync(kok, { recursive: true, force: true }));

describe("sürümler listesi", () => {
  it("en yeni önce, sahip panelinin sürümünden yenisi yok; tarih, başlıca değişiklik ve siteler", () => {
    const v = surumlerEkraniVerisi(durum(), kaynaklar);
    expect(v.liste.satirlar[0]?.surum).toBe("0.91.1");
    expect(v.liste.satirlar).toHaveLength(surumListesiAyari.sayfaBoyu);
    const satir = (s: string) =>
      surumlerEkraniVerisi(durum(), { ...kaynaklar, sonSurum: s }).liste.satirlar[0];
    expect(satir("0.89.0")).toMatchObject({
      surum: "0.89.0",
      guvenlik: false,
      siteler: [{ ad: "Örnek Mağaza", ortam: "deneme", kodAdi: "ornek-magaza" }],
    });
    expect(satir("0.86.0")?.baslica).toBe(
      "Trendyol bağlantısı eklentisinin iskeleti (kart 0385, karar 0228, 0229)",
    );
    expect(satir("0.86.0")?.tarih).toBe("1 Ara");
  });

  it("güvenlik süzgeci yalnız güvenlik sürümlerini verir", () => {
    const v = surumlerEkraniVerisi(durum({ guvenlik: "guvenlik" }), kaynaklar);
    expect(v.liste.satirlar.map((s) => s.surum)).toEqual(["0.78.0", "0.8.1", "0.5.1"]);
  });

  it("son sayfa ve sınır dışı sayfa son sayfaya çekilir", () => {
    const v = surumlerEkraniVerisi(durum({ sayfa: "99" }), kaynaklar);
    expect(v.liste.sayfa).toBe(v.liste.sayfaSayisi);
    expect(v.liste.satirlar.at(-1)?.surum).toBe("0.1.0");
  });

  it("güvenlik güncellemesi bekleyen yalnız Tema Galerisi (0.78.0)", () => {
    const v = surumlerEkraniVerisi(durum(), kaynaklar);
    expect(v.guvenlikBekleyenler.map((s) => [s.ad, s.surum, s.guvenlik])).toEqual([
      ["Tema Galerisi", "0.76.0", ["0.78.0"]],
    ]);
  });
});

describe("sürüm notu", () => {
  it("0.78.0: güvenlik sürümü, bu güncellemeyi Tema Galerisi bekliyor", () => {
    const v = surumNotuVerisi("0.78.0", kaynaklar);
    expect(v?.bilgi.guvenlik).toBe(true);
    expect(v?.tarih).toMatch(/2026$/);
    expect(v?.siteler).toEqual([]);
    expect(v?.bekleyenler.map((s) => s.ad)).toEqual(["Tema Galerisi"]);
  });

  it("0.7.0'ın değişikliği yedekten", () => {
    expect(surumNotuVerisi("0.7.0", kaynaklar)?.degisiklikler).toEqual([
      { ad: "0004_iki-asamali-giris", geriDonus: "yedekten" },
    ]);
  });

  it("bilinmeyen, biçimsiz ve sahip panelinden yeni sürüm bulunamadı", () => {
    expect(surumNotuVerisi("9.9.9", kaynaklar)).toBeNull();
    expect(surumNotuVerisi("../README", kaynaklar)).toBeNull();
    expect(surumNotuVerisi("0.91.1", { ...kaynaklar, sonSurum: "0.91.0" })).toBeNull();
  });
});

describe("aradaki sürümler", () => {
  it("Toprak Atölye 0.85.0 → 0.91.1: başlıkta site, güvenlik yok, yeni önce", () => {
    const v = aralikVerisi("0.85.0", "0.91.1", kaynaklar);
    expect(v?.siteler.map((s) => [s.ad, s.demo])).toEqual([["Toprak Atölye", false]]);
    expect(aralikVerisi("0.76.0", "0.91.1", kaynaklar)?.siteler.map((s) => s.demo)).toEqual([true]);
    expect(v?.ozet.guvenlik).toEqual([]);
    expect(v?.surumler[0]?.surum).toBe("0.91.1");
    expect(v?.surumler.at(-1)?.surum).toBe("0.86.0");
  });

  it("ters, aynı, bilinmeyen ve sahip panelinden yeni sürüm reddedilir", () => {
    expect(aralikVerisi("0.91.1", "0.85.0", kaynaklar)).toBeNull();
    expect(aralikVerisi("0.85.0", "0.85.0", kaynaklar)).toBeNull();
    expect(aralikVerisi("0.85.0", "9.9.9", kaynaklar)).toBeNull();
    expect(aralikVerisi("0.85.0", "0.91.1", { ...kaynaklar, sonSurum: "0.91.0" })).toBeNull();
  });
});

describe("klasör", () => {
  it("çalışma klasörü depo da sahip paneli de olsa çekirdeğin klasörü bulunur", () => {
    const depo = join(import.meta.dirname, "..", "..", "..");
    expect(cekirdekKlasoru(depo)).toBe(join(depo, "cekirdek"));
    expect(cekirdekKlasoru(join(depo, "sahip-paneli"))).toBe(
      join(depo, "sahip-paneli", "..", "cekirdek"),
    );
  });
});
