// Çekirdeğin sürüm notları (kart 0023, cekirdek/surum-notlari/README.md). Çalışan sürümün ve
// sitelerin kimliklerindeki her sürümün notu olmalı; her not aynı başlıkları aynı sırayla taşır.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { siteKlasorunuOku } from "../ayar-semasi/site-klasoru.ts";
import { cekirdekSurumu } from "../surum.ts";
import {
  type GeriDonus,
  type SurumBilgileri,
  surumBilgileri,
  surumBilgileriSemasi,
} from "../surum-notlari/bilgi.ts";
import { geriDonusOkuyucu } from "../surum-notlari/notlar.ts";

const kok = join(import.meta.dirname, "..", "..");
const notKlasoru = join(kok, "cekirdek", "surum-notlari");
const surumBicimi = /^\d+\.\d+\.\d+$/;

const notlar = readdirSync(notKlasoru)
  .filter((ad) => ad.endsWith(".md") && ad !== "README.md")
  .map((ad) => ad.slice(0, -".md".length));

const siteSurumleri = readdirSync(join(kok, "siteler"), { withFileTypes: true })
  .filter((girdi) => girdi.isDirectory())
  .map((girdi) => siteKlasorunuOku(join(kok, "siteler", girdi.name)).kimlik)
  .map((kimlik) => [kimlik.kodAdi, kimlik.cekirdekSurumu] as const);

// Notun başlıkları, sırasıyla. Biçimi README.md anlatır.
const notBasliklariHatalari = (surum: string, metin: string): string[] => {
  const basliklar = metin.split("\n").filter((satir) => /^#{1,2} /.test(satir));
  const beklenen = [
    `# ${surum}`,
    "## Tarih",
    "## Güvenlik",
    "## Değişenler",
    "## Sitelere etkisi",
    "## Veritabanı değişiklikleri",
  ];
  const hatalar: string[] = [];
  if (JSON.stringify(basliklar) !== JSON.stringify(beklenen)) {
    hatalar.push(`başlıklar ${basliklar.join(" | ")}, beklenen ${beklenen.join(" | ")}`);
  }
  // Her başlığın altı dolu olmalı.
  const bolumler = metin.split(/^## .*$/m).slice(1);
  bolumler.forEach((bolum, sira) => {
    if (!bolum.trim()) hatalar.push(`${beklenen[sira + 1] ?? "bölüm"} boş`);
  });
  const tarih = metin.match(/^## Tarih\s+(\S+)/m)?.[1] ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarih)) hatalar.push(`tarih ${tarih || "yok"}`);
  return hatalar;
};

describe("sürüm notları", () => {
  it("çalışan sürüm büyük.orta.küçük biçiminde ve satışa hazır olana kadar 0. ile başlar", () => {
    expect(cekirdekSurumu).toMatch(surumBicimi);
    expect(cekirdekSurumu.startsWith("0.")).toBe(true);
  });

  it("çalışan sürümün notu var", () => {
    expect(existsSync(join(notKlasoru, `${cekirdekSurumu}.md`))).toBe(true);
  });

  it.each(siteSurumleri)("%s sitesinin kimliğindeki sürümün (%s) notu var", (_site, surum) => {
    expect(notlar).toContain(surum);
  });

  it.each(notlar)("%s notu biçime uyuyor", (surum) => {
    expect(surum).toMatch(surumBicimi);
    expect(
      notBasliklariHatalari(surum, readFileSync(join(notKlasoru, `${surum}.md`), "utf8")),
    ).toEqual([]);
  });

  it.each([
    ["başlık eksik", "# 0.1.0\n\n## Tarih\n\n2026-11-05\n\n## Değişenler\n\nx\n"],
    [
      "başlık sırası bozuk",
      "# 0.1.0\n\n## Tarih\n\n2026-11-05\n\n## Değişenler\n\nx\n\n## Güvenlik\n\nx\n\n## Sitelere etkisi\n\nx\n\n## Veritabanı değişiklikleri\n\nx\n",
    ],
    [
      "boş bölüm",
      "# 0.1.0\n\n## Tarih\n\n2026-11-05\n\n## Güvenlik\n\n## Değişenler\n\nx\n\n## Sitelere etkisi\n\nx\n\n## Veritabanı değişiklikleri\n\nx\n",
    ],
    [
      "başka sürümün başlığı",
      "# 0.2.0\n\n## Tarih\n\n2026-11-05\n\n## Güvenlik\n\nx\n\n## Değişenler\n\nx\n\n## Sitelere etkisi\n\nx\n\n## Veritabanı değişiklikleri\n\nx\n",
    ],
    [
      "tarihsiz",
      "# 0.1.0\n\n## Tarih\n\nyakında\n\n## Güvenlik\n\nx\n\n## Değişenler\n\nx\n\n## Sitelere etkisi\n\nx\n\n## Veritabanı değişiklikleri\n\nx\n",
    ],
  ])("bozuk not yakalanır: %s", (_ad, metin) => {
    expect(notBasliklariHatalari("0.1.0", metin)).not.toEqual([]);
  });
});

// Okunur bilginin (surumler.json, kart 0402, karar 0243) notlarla ve değişiklik dosyalarıyla tutarlılığı.
const degisiklikKlasoru = join(kok, "cekirdek", "veritabani", "degisiklikler");
const guvensizCumle = "Güvenlik açığı kapatmaz.";
const bolumu = (metin: string, baslik: string): string =>
  metin.match(new RegExp(`^## ${baslik}\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"))?.[1]?.trim() ??
  "";

const bilgiHatalari = (
  notMetinleri: Record<string, string>,
  bilgiler: SurumBilgileri,
  degisiklikler: { ad: string; geriDonus: GeriDonus }[],
): string[] => {
  const hatalar: string[] = [];
  const notSurumleri = Object.keys(notMetinleri);
  for (const s of notSurumleri) if (!bilgiler[s]) hatalar.push(`${s}: okunur bilgisi yok`);
  for (const s of Object.keys(bilgiler)) if (!(s in notMetinleri)) hatalar.push(`${s}: notu yok`);
  const sahibi = new Map<string, string[]>();
  for (const [surum, bilgi] of Object.entries(bilgiler)) {
    const metin = notMetinleri[surum];
    if (metin === undefined) continue;
    const guvenlik = bolumu(metin, "Güvenlik");
    // Açık kapatmayan sürümün bölümü "kapatmaz" der (0.7.0: "Bir açık kapatmaz, yeni bir koruma ekler.").
    if (bilgi.guvenlik === /kapatmaz[.,]/.test(guvenlik)) {
      hatalar.push(
        `${surum}: güvenlik ${bilgi.guvenlik}, notun Güvenlik bölümü "${guvenlik.slice(0, 40)}"`,
      );
    }
    const veritabani = bolumu(metin, "Veritabanı değişiklikleri");
    for (const ad of bilgi.degisiklikler) {
      sahibi.set(ad, [...(sahibi.get(ad) ?? []), surum]);
      const no = ad.slice(0, 4);
      if (!new RegExp(`(?<![\\d.])${no}(?!\\d)`).test(veritabani)) {
        hatalar.push(`${surum}: ${ad} notun Veritabanı bölümünde yok`);
      }
      const dosya = degisiklikler.find((d) => d.ad === ad);
      if (dosya?.geriDonus === "yedekten" && !veritabani.includes("yedekten")) {
        hatalar.push(`${surum}: ${ad} yedekten, notta yazmıyor`);
      }
    }
    // Notun Veritabanı bölümünde adı geçen her değişiklik bilgide de vardır ("kart 0213" gibi numaralar sayılmaz).
    for (const d of degisiklikler) {
      const no = d.ad.slice(0, 4);
      // Başka bir veritabanının aynı numaralı değişikliği (sahip paneli "0002_bekciler") sayılmaz.
      const gecer = new RegExp(
        `(?<!(?:kart|karar|kartlar|kararlar) )(?<![\\d.])${no}(?:_${d.ad.slice(5)})?(?![\\w-])`,
        "i",
      ).test(veritabani);
      if (gecer && !bilgi.degisiklikler.includes(d.ad))
        hatalar.push(`${surum}: notta ${d.ad} var, bilgide yok`);
    }
  }
  for (const d of degisiklikler) {
    const surumler = sahibi.get(d.ad) ?? [];
    if (surumler.length !== 1) hatalar.push(`${d.ad}: ${surumler.length} sürümde`);
  }
  for (const ad of sahibi.keys()) {
    if (!degisiklikler.some((d) => d.ad === ad)) hatalar.push(`${ad}: değişiklik dosyası yok`);
  }
  return hatalar;
};

const notMetinleri = Object.fromEntries(
  notlar.map((s) => [s, readFileSync(join(notKlasoru, `${s}.md`), "utf8")]),
);
const degisiklikDosyalari = readdirSync(degisiklikKlasoru)
  .filter((ad) => ad.endsWith(".sql"))
  .map((ad) => ad.slice(0, -".sql".length))
  .map((ad) => ({ ad, geriDonus: geriDonusOkuyucu(degisiklikKlasoru)(ad) }));

describe("sürümlerin okunur bilgisi", () => {
  it("dosya şemadan geçer", () => {
    expect(surumBilgileriSemasi.safeParse(surumBilgileri).success).toBe(true);
  });

  it("her notun bilgisi var, bilgiler notlarla ve değişiklik dosyalarıyla tutarlı", () => {
    expect(bilgiHatalari(notMetinleri, surumBilgileri, degisiklikDosyalari)).toEqual([]);
  });

  const not = (surum: string, guvenlik: string, veritabani: string) =>
    `# ${surum}\n\n## Tarih\n\n2026-11-05\n\n## Güvenlik\n\n${guvenlik}\n\n## Değişenler\n\nx\n\n## Sitelere etkisi\n\nx\n\n## Veritabanı değişiklikleri\n\n${veritabani}\n`;
  const bilgi = (ek: Partial<SurumBilgileri[string]> = {}) => ({
    guvenlik: false,
    magazaSahibineGorunur: false,
    degisiklikler: [],
    istekler: [],
    ...ek,
  });
  const dosyalar: { ad: string; geriDonus: GeriDonus }[] = [
    { ad: "0001_bir", geriDonus: "geri alınabilir" },
    { ad: "0002_iki", geriDonus: "yedekten" },
    { ad: "0003_uc", geriDonus: "geri alınabilir" },
  ];
  const saglam = {
    "0.1.0": not("0.1.0", guvensizCumle, "- `0001_bir`: geri alınabilir. Kart 0002 ile geldi."),
    "0.2.0": not(
      "0.2.0",
      "Bir açığı kapatır.",
      "- `0002_iki`: yedekten. `0003_uc`: geri alınabilir.",
    ),
  };
  const saglamBilgi = {
    "0.1.0": bilgi({ degisiklikler: ["0001_bir"] }),
    "0.2.0": bilgi({ guvenlik: true, degisiklikler: ["0002_iki", "0003_uc"] }),
  };

  it("sağlam örnek geçer", () => {
    expect(bilgiHatalari(saglam, saglamBilgi, dosyalar)).toEqual([]);
  });

  it.each([
    [
      "bilgisi olmayan not",
      { ...saglam, "0.3.0": not("0.3.0", guvensizCumle, "Yok.") },
      saglamBilgi,
    ],
    ["notu olmayan bilgi", saglam, { ...saglamBilgi, "0.3.0": bilgi() }],
    [
      "güvenlik sürümü işaretsiz",
      saglam,
      { ...saglamBilgi, "0.2.0": bilgi({ degisiklikler: ["0002_iki", "0003_uc"] }) },
    ],
    [
      "olağan sürüm güvenlik işaretli",
      saglam,
      { ...saglamBilgi, "0.1.0": bilgi({ guvenlik: true, degisiklikler: ["0001_bir"] }) },
    ],
    ["değişiklik bilgide yok", saglam, { ...saglamBilgi, "0.1.0": bilgi() }],
    [
      "değişiklik notta yok",
      { ...saglam, "0.1.0": not("0.1.0", guvensizCumle, "Yok.") },
      saglamBilgi,
    ],
    [
      "değişiklik iki sürümde",
      saglam,
      {
        ...saglamBilgi,
        "0.2.0": bilgi({ guvenlik: true, degisiklikler: ["0001_bir", "0002_iki"] }),
      },
    ],
    [
      "olmayan değişiklik",
      { ...saglam, "0.1.0": not("0.1.0", guvensizCumle, "- `0001_bir` ve `0009_yok`.") },
      { ...saglamBilgi, "0.1.0": bilgi({ degisiklikler: ["0001_bir", "0009_yok"] }) },
    ],
    [
      "değişiklik ne notta ne bilgide",
      { ...saglam, "0.2.0": not("0.2.0", "Kapatır.", "- `0002_iki`: yedekten.") },
      { ...saglamBilgi, "0.2.0": bilgi({ guvenlik: true, degisiklikler: ["0002_iki"] }) },
    ],
    [
      "notta başka sürümün değişikliği",
      { ...saglam, "0.1.0": not("0.1.0", guvensizCumle, "- `0001_bir`. `0003_uc` sonra gelir.") },
      saglamBilgi,
    ],
    [
      "yedekten notta yazmıyor",
      {
        ...saglam,
        "0.2.0": not("0.2.0", "Kapatır.", "- `0002_iki` ve `0003_uc`: geri alınabilir."),
      },
      saglamBilgi,
    ],
  ])("bozuk örnek yakalanır: %s", (_ad, notlar_, bilgiler) => {
    expect(bilgiHatalari(notlar_, bilgiler as SurumBilgileri, dosyalar)).not.toEqual([]);
  });
});
