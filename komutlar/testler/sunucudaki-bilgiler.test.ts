// Kart 0444, karar 0259: sunucuda duran her bilginin felakette nereden geldiği listesi.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { disaridanGizliBilgiler } from "../../cekirdek/kayitlar/disaridan-gizli-bilgiler.ts";
import {
  gizliBilgiler,
  sahipAnaAnahtari,
  sahipDurumAnahtari,
} from "../../cekirdek/kayitlar/gizli-bilgiler.ts";
import {
  hataIzlemeGizliBilgisi,
  yedekDeposuGizliBilgisi,
  yoneticiGizliBilgisi,
} from "../gizli-bilgi.mts";
import { sunucuKayitlari } from "../kurulus-tarifi.mts";
import { sahipAdi } from "../sahip-paneli-adlari.mts";
import {
  bilgiyiBul,
  gizliKopyaKaliplari,
  listeHatalari,
  type SunucudakiBilgi,
  sunucudakiBilgiler,
} from "../sunucudaki-bilgiler.mts";

const kok = join(import.meta.dirname, "..", "..");

describe("sunucudaki bilgiler", () => {
  it("projedeki liste kurallara uyuyor", () => {
    expect(listeHatalari(sunucudakiBilgiler)).toEqual([]);
  });

  it("kuruluş tarifinin her sunucu kaydı listede", () => {
    const yollar = sunucuKayitlari("deneme", "ornek-magaza", 1).flatMap((k) =>
      "yol" in k ? [k.yol] : [],
    );
    expect(yollar.length).toBeGreaterThan(5);
    const eksik = yollar.filter(
      (yol) => !yol.startsWith("/srv/altyapi/") || !bilgiyiBul(yol, "deneme"),
    );
    // Ön kapının site satırı on-kapi/caddy altındadır.
    expect(eksik).toEqual([]);
  });

  it("her gizli bilgi dosyası listede, kaynağı kurala uygun", () => {
    const dosyalar = [
      ...Object.values(gizliBilgiler).map((b) => `ornek-magaza/${b.dosya}`),
      `ornek-magaza/${sahipDurumAnahtari.dosya}`,
      `${sahipAdi}/${sahipAnaAnahtari.dosya}`,
      ...Object.values(disaridanGizliBilgiler).map((b) => `toprak-atolye/${b.dosya}`),
      `${yoneticiGizliBilgisi.klasor}/${yoneticiGizliBilgisi.dosya}`,
      ...Object.keys(hataIzlemeGizliBilgisi.dosyalar).map(
        (d) => `${hataIzlemeGizliBilgisi.klasor}/${d}`,
      ),
      `${yedekDeposuGizliBilgisi.klasor}/${yedekDeposuGizliBilgisi.dosya}`,
    ];
    const bulunan = dosyalar.map((d) => [d, bilgiyiBul(`gizli/deneme/${d}`, "deneme")?.kaynak]);
    expect(bulunan.filter(([, kaynak]) => kaynak === undefined)).toEqual([]);
    // Yeniden üretilemeyenler gizli kopyadan gelir.
    for (const d of [
      `ornek-magaza/${gizliBilgiler.IKI_ASAMA_ANAHTARI.dosya}`,
      `${sahipAdi}/${sahipAnaAnahtari.dosya}`,
      ...Object.values(disaridanGizliBilgiler).map((b) => `toprak-atolye/${b.dosya}`),
    ]) {
      expect(bilgiyiBul(`gizli/deneme/${d}`, "deneme")?.kaynak, d).toBe("gizli-kopya");
    }
  });

  // Komutların, betiklerin ve sahip panelinin yazdığı her /srv/altyapi kökü listede olmalı: yeni bir sunucu kaydı
  // listeye girmeden yazılamaz. prova/ prova sunucusundadır (kart 0411), ana sunucuda değil.
  it("koddaki her /srv/altyapi kökü listede", () => {
    const tara = (klasor: string): string[] =>
      readdirSync(klasor).flatMap((ad) => {
        const yol = join(klasor, ad);
        if (ad === "node_modules" || ad === "testler" || ad.startsWith(".")) return [];
        if (statSync(yol).isDirectory()) return tara(yol);
        return /\.(mts|ts|sh|json|service|timer)$/.test(ad) ? [readFileSync(yol, "utf8")] : [];
      });
    const kokler = new Set(
      ["komutlar", "sahip-paneli", "sunucu", "cekirdek"]
        .flatMap((k) => tara(join(kok, k)))
        .flatMap((metin) => [...metin.matchAll(/\/srv\/altyapi\/([a-z0-9-]+)/g)].map((m) => m[1])),
    );
    kokler.delete("prova");
    expect(kokler.size).toBeGreaterThan(5);
    const eksik = [...kokler].filter(
      (k) => !sunucudakiBilgiler.some((b) => b.yol === k || b.yol.startsWith(`${k}/`)),
    );
    expect(eksik).toEqual([]);
  });

  // 2026-12-08'de ana sunucuda ölçülen yollar (yalnız adlar): her biri listede bir bilgiye düşer.
  it("sunucuda ölçülen her yol listede", () => {
    const olculen = [
      "bekci/topla.sh",
      "dosyalar/deneme/ornek-magaza",
      "gizli/deneme/altyapi--hata-izleme/gizli_anahtar",
      "gizli/deneme/altyapi--hata-izleme/okuma_anahtari",
      "gizli/deneme/altyapi--sahip/denetim_rapor_anahtari",
      "gizli/deneme/altyapi--sahip/eposta_olay_anahtari",
      "gizli/deneme/altyapi--sahip/sahip_ana_anahtari",
      "gizli/deneme/altyapi--veritabani/yonetici_sifresi",
      "gizli/deneme/altyapi--yedek-deposu/rclone.conf",
      "gizli/deneme/ornek-magaza/sahip_durum_anahtari",
      "gizli/deneme/toprak-atolye/eposta_anahtari",
      "hata-izleme/deneme/compose.json",
      "hata-izleme/deneme/veri/db.sqlite3",
      "okuma/acilis/deneme/toprak-atolye.json",
      "okuma/bekci/olcumler.txt",
      "okuma/guncelleme/deneme/ornek-magaza.jsonl",
      "okuma/yedek-kaydi.jsonl",
      "on-kapi/ayar/caddy/autosave.json",
      "on-kapi/bakim-acik",
      "on-kapi/bakim-kaydi.jsonl",
      "on-kapi/caddy/siteler/toprak-atolye.caddy",
      "on-kapi/compose.json",
      "on-kapi/veri/caddy/certificates",
      "on-kapi/yoklama/Caddyfile",
      "sahip/14/compose.json",
      "sahip/etkin",
      "sahip/kayit.jsonl",
      "veritabani/deneme/ayar/pg_hba.conf",
      "veritabani/deneme/compose.json",
      "veritabani/deneme/veri/18",
      "yayin/deneme/ornek-magaza/25",
      "yayin/deneme/ornek-magaza/etkin",
      "yayin/deneme/toprak-atolye/kayit.jsonl",
      "yedek/ayar",
      "yedek/gece.sh",
      "yedek/kayit.jsonl",
      "yedek/siteler/deneme/altyapi--sahip",
      "/etc/systemd/system/altyapi-yedek.timer",
      "/etc/systemd/system/altyapi-bekci.service",
    ];
    expect(olculen.filter((yol) => !bilgiyiBul(yol, "deneme"))).toEqual([]);
    expect(bilgiyiBul("yayin/deneme/ornek-magaza/kayit.jsonl", "deneme")?.kaynak).toBe(
      "gizli-kopya",
    );
    expect(bilgiyiBul("yayin/deneme/ornek-magaza/25", "deneme")?.kaynak).toBe("yeniden-uretilir");
    expect(bilgiyiBul("sahip/kayit.jsonl", "deneme")?.kaynak).toBe("gizli-kopya");
    expect(bilgiyiBul("sahip/14/compose.json", "deneme")?.kaynak).toBe("yeniden-uretilir");
  });

  it("gizli kopyanın kalıpları ortama göre açılır, sahip panelininkiler yalnız onun ortamında", () => {
    const deneme = gizliKopyaKaliplari("deneme", true);
    expect(deneme).toContain("gizli/deneme/*/iki_asama_anahtari");
    expect(deneme).toContain("yayin/deneme/*/kayit.jsonl");
    expect(deneme).toContain("sahip/kayit.jsonl");
    expect(deneme).not.toContain("gizli/deneme/*/veritabani_adresi");
    const canli = gizliKopyaKaliplari("canli", false);
    expect(canli).toContain("gizli/canli/*/iki_asama_anahtari");
    expect(canli).not.toContain("sahip/kayit.jsonl");
    expect(canli.join(" ")).not.toContain("{ortam}");
  });
});

describe("listenin kuralları bozuk örneklerle", () => {
  const degistir = (yol: string, degisiklik: Partial<SunucudakiBilgi>): SunucudakiBilgi[] =>
    sunucudakiBilgiler.map((b) => (b.yol === yol ? { ...b, ...degisiklik } : b));

  it.each([
    [
      "iki aşamalı giriş anahtarı yeniden üretilir sayılırsa",
      degistir("gizli/{ortam}/*/iki_asama_anahtari", { kaynak: "yeniden-uretilir" }),
      "iki_asama_anahtari: yeniden üretilemez",
    ],
    [
      "ana anahtar kaybolur sayılırsa",
      degistir("gizli/{ortam}/*/sahip_ana_anahtari", { kaynak: "kaybolur" }),
      "sahip_ana_anahtari: yeniden üretilemez",
    ],
    [
      "dışarıdan gelen anahtar listeden çıkarsa",
      sunucudakiBilgiler.filter((b) => b.yol !== "gizli/{ortam}/*/eposta_anahtari"),
      "eposta_anahtari: yeniden üretilemez",
    ],
    [
      "aynı kalıp iki kez",
      [...sunucudakiBilgiler, sunucudakiBilgiler[0] as SunucudakiBilgi],
      "iki kez yazılı",
    ],
    [
      "bilinmeyen kaynak",
      degistir("bekci", { kaynak: "bulut" as SunucudakiBilgi["kaynak"] }),
      "bilinmeyen kaynak",
    ],
    [
      "gizli kopyaya veri",
      degistir("dosyalar/{ortam}/*", { kaynak: "gizli-kopya" }),
      "yalnız gizli bilgi ve kayıtlar",
    ],
    [
      "gizli kopyaya bütün bir gizli klasör",
      degistir("gizli/{ortam}/altyapi--hata-izleme/*", { kaynak: "gizli-kopya" }),
      "bütün bir gizli klasör",
    ],
  ])("%s kırmızı", (_ad, liste, beklenen) => {
    expect(listeHatalari(liste).join(" ")).toContain(beklenen);
  });
});
