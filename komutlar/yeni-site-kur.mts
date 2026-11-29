// "Yeni site kur" komutu (kart 0350, karar 0212). Tarifin adımlarını (kurulus-tarifi.mts) sırayla yürütür; her adım
// var olan komutu çağırır, adımlarını yeniden yazmaz. Kuralları komutlar/yeni-site.mts'tedir.
//
//   pnpm yeni-site-kur --sorular                         soruları varsayılan ve notlarıyla yazar
//   pnpm yeni-site-kur <cevap dosyası> [--onay=<adım>]   özeti yazar, sıradaki adımları yürütür
//
// Cevap dosyası kayda girmez (sunucu/olusan/yeni-site/<kod>.cevaplar.json önerilir). Geri alınamaz ya da başka
// siteleri etkileyen adımın önünde durur; o adımın onayıyla yeniden çalıştırılınca sürer. Yapılan adımlar
// sunucu/olusan/yeni-site/<kod>.durum.json'dadır: aynı cevaplarla yeniden çalıştırılınca kaldığı yerden sürer.
// Hat beklenirken durur; sonra aynı cevaplarla yeniden çalıştırılır.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { eklentiKodlari } from "../cekirdek/kayitlar/eklentiler.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { siteNumaralariHatalari, yeniSiteNumarasi } from "./gizli-bilgi.mts";
import { hatSonucunuOku } from "./hat-sonucu.mts";
import { type AdimKodu, kurulusAdimlari, projedekiKodAdlari } from "./kurulus-tarifi.mts";
import { denemeAdresi, yayinOrtami } from "./on-kapi.mts";
import { kayitlariOku, kok, sshKomutu } from "./sunucu.mts";
import {
  adimiYapildiYaz,
  type Cevaplar,
  cevapHatalari,
  cevapOzeti,
  cevapSemasi,
  type Durum,
  durumSemasi,
  kapasiteBetigi,
  kapasiteHatalari,
  kapasiteyiCoz,
  kodAdiOnerisi,
  kurulusGirdisi,
  ozetMetni,
  siradakiAdim,
  siteKlasorunuYaz,
  sorular,
} from "./yeni-site.mts";

export const durumKlasoru = join(kok, "sunucu", "olusan", "yeni-site");

// Kurulumda siteye değen testler: kimlikteki adres ön kapınınkiyle aynı, çekirdekte site adı geçmez, numaralar
// dosyası ve tarif tutarlı.
export const siteTestleri = [
  "komutlar/testler/on-kapi.test.ts",
  "cekirdek/testler/site-adi-yok.test.ts",
  "komutlar/testler/kurulus-tarifi.test.ts",
  "komutlar/testler/gizli-bilgi.test.ts",
] as const;

type Baglam = {
  cevap: Cevaplar;
  kodAdi: string;
  // Site klasörünün yazıldığı çalışma kopyası.
  kopya: string;
  durum: Durum;
  durumuYaz: () => void;
};

// Adımın sonucu: bitti ya da beklemede (hat sürüyor). Başarısız adım hata fırlatır; durum yazılmaz.
type Sonuc = { tur: "bitti" } | { tur: "bekle"; neden: string };
const bitti: Sonuc = { tur: "bitti" };

const calistir = (komut: string, argumanlar: string[], cwd = kok): void => {
  const sonuc = spawnSync(komut, argumanlar, { cwd, stdio: "inherit" });
  if (sonuc.status !== 0) {
    throw new Error(`${komut} ${argumanlar.join(" ")} geçmedi (çıkış ${sonuc.status ?? "yok"}).`);
  }
};
const git = (argumanlar: string[], cwd = kok): string => {
  const sonuc = spawnSync("git", argumanlar, { cwd, encoding: "utf8" });
  if (sonuc.status !== 0) throw new Error(`git ${argumanlar.join(" ")}: ${sonuc.stderr.trim()}`);
  return sonuc.stdout.trim();
};
const sunucu = () => {
  const [kayit] = kayitlariOku();
  if (!kayit) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  return kayit;
};
const siteYolu = (b: Baglam) => `siteler/${b.kodAdi}`;
const dal = (b: Baglam) => `site-${b.kodAdi}`;

// Her tarif adımının yürütücüsü. Tarifte olup burada olmayan adım birim testinde kırmızıdır.
export const yurutuculer: Record<AdimKodu, (b: Baglam) => Promise<Sonuc> | Sonuc> = {
  // Kod adının kullanımı cevapların denetiminde ölçülür (bu adım yapılana kadar).
  "kod-adi": () => bitti,
  kapasite: () => {
    const sonuc = sshKomutu(sunucu().ipv4, kapasiteBetigi("/srv/altyapi"));
    const hatalar = kapasiteHatalari(sonuc.status === 0 ? kapasiteyiCoz(sonuc.stdout) : undefined);
    if (hatalar.length > 0) throw new Error(`Sunucuda yer yok:\n  ${hatalar.join("\n  ")}`);
    return bitti;
  },
  // Çalışma kopyası açılır, numara onun numaralar dosyasına yazılır (site klasörüyle aynı kayıtta).
  numara: (b) => {
    if (!existsSync(b.kopya)) {
      if (git(["status", "--porcelain"]) !== "") {
        throw new Error("Ana klasörde kaydedilmemiş değişiklik var: önce kaydedilmeli.");
      }
      git(["worktree", "add", b.kopya, "-b", dal(b)]);
    }
    const dosya = join(b.kopya, "sunucu", "site-kullanicilari.json");
    const numaralar = JSON.parse(readFileSync(dosya, "utf8")) as Record<string, number>;
    if (numaralar[b.kodAdi] === undefined) {
      const yeni = { ...numaralar, [b.kodAdi]: yeniSiteNumarasi(numaralar) };
      const hatalar = siteNumaralariHatalari(yeni);
      if (hatalar.length > 0) throw new Error(hatalar.join("\n"));
      writeFileSync(dosya, `${JSON.stringify(yeni, null, 2)}\n`);
    }
    return bitti;
  },
  "site-klasoru": (b) => {
    const numaralar = JSON.parse(
      readFileSync(join(b.kopya, "sunucu", "site-kullanicilari.json"), "utf8"),
    ) as Record<string, number>;
    const klasor = join(b.kopya, siteYolu(b));
    if (!existsSync(klasor)) {
      siteKlasorunuYaz(klasor, b.cevap, cekirdekSurumu, numaralar, bugun());
    }
    return bitti;
  },
  dogrulama: (b) => {
    const sonuc = siteKlasorunuDogrula(join(b.kopya, siteYolu(b)));
    if (!sonuc.gecerli) throw new Error(`Site klasörü geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
    calistir("pnpm", ["install", "--frozen-lockfile", "--offline"], b.kopya);
    calistir("pnpm", ["exec", "vitest", "run", ...siteTestleri], b.kopya);
    return bitti;
  },
  // Kaydedilir, ana dala ileri sarılır, gönderilir; hat yeşil olana kadar adım bitmez.
  "kayit-ve-hat": (b) => {
    if (b.durum.kayit === undefined) {
      git(["add", siteYolu(b), "sunucu/site-kullanicilari.json"], b.kopya);
      git(["commit", "-m", `Yeni site: ${b.cevap.gorunenAd} (${b.kodAdi})`], b.kopya);
      if (git(["status", "--porcelain"]) !== "") {
        throw new Error("Ana klasörde kaydedilmemiş değişiklik var: ana dala alınmadı.");
      }
      git(["merge", "--ff-only", dal(b)]);
      git(["push", "origin", "HEAD"]);
      b.durum = { ...b.durum, kayit: git(["rev-parse", "HEAD"]) };
      b.durumuYaz();
      git(["worktree", "remove", b.kopya]);
      git(["branch", "-d", dal(b)]);
    }
    const hat = hatSonucunuOku(b.durum.kayit);
    if (hat.yesil) return bitti;
    if (hat.bekleniyor) return { tur: "bekle", neden: hat.neden };
    throw new Error(hat.neden);
  },
  "alan-adi": () => {
    calistir("pnpm", ["alan-adi", "--onayli"]);
    return bitti;
  },
  yayin: (b) => {
    if (git(["rev-parse", "HEAD"]) !== b.durum.kayit) {
      throw new Error(
        `Ana dal ${b.durum.kayit?.slice(0, 12)} kaydında değil: yayın o kayıtla yapılır.`,
      );
    }
    calistir("pnpm", ["yayinla", siteYolu(b), yayinOrtami]);
    return bitti;
  },
  // Şifre bir kez ekranda görünür (komutun kendi çıktısı); durum dosyasına yazılmaz.
  "ilk-yonetici": (b) => {
    calistir("pnpm", ["sunucu-yonetici-ac", siteYolu(b), yayinOrtami, b.cevap.yoneticiEpostasi]);
    return bitti;
  },
  yedek: () => {
    calistir("pnpm", ["yedek-kur"]);
    return bitti;
  },
  "hata-izleme": (b) => {
    calistir("pnpm", ["hata-izleme-denemesi", siteYolu(b)]);
    return bitti;
  },
  denetim: (b) => {
    calistir("pnpm", ["sunucu-denetle"]);
    calistir("pnpm", ["panel-denemesi", siteYolu(b)]);
    return bitti;
  },
  "yedek-prova": (b) => {
    calistir("pnpm", ["yedek-prova", siteYolu(b), yayinOrtami, "--yeni"]);
    return bitti;
  },
  // Kalan kayıtlar (yedek kurulumunun ayar dosyası) ve tarihçe girişi kaydedilip gönderilir.
  "ana-dal": (b) => {
    const tarih = bugun();
    const dosya = join(kok, "tarihce", `${tarih.slice(0, 7)}.md`);
    const giris = `## ${tarih} — Yeni site: ${b.cevap.gorunenAd} (${b.kodAdi})\n\n\`pnpm yeni-site-kur\` ile https://${denemeAdresi(b.kodAdi)} adresinde kuruldu (${b.cevap.tur === "demo" ? "demo" : "gerçek mağaza, satışa kapalı"}).\n\n`;
    const eski = existsSync(dosya) ? readFileSync(dosya, "utf8") : `# ${tarih.slice(0, 7)}\n\n`;
    if (!eski.includes(`Yeni site: ${b.cevap.gorunenAd} (${b.kodAdi})`)) {
      const baslik = `# ${tarih.slice(0, 7)}\n\n`;
      writeFileSync(
        dosya,
        eski.startsWith(baslik) ? baslik + giris + eski.slice(baslik.length) : giris + eski,
      );
    }
    git(["add", "tarihce", "sunucu/yedek/ayar.json"]);
    if (git(["diff", "--cached", "--name-only"]) !== "") {
      git(["commit", "-m", `Yeni site: ${b.cevap.gorunenAd} (${b.kodAdi}) kuruldu`]);
    }
    git(["push", "origin", "HEAD"]);
    return bitti;
  },
};

const bugun = (): string => new Date().toISOString().slice(0, 10);

const durumDosyasi = (kodAdi: string) => join(durumKlasoru, `${kodAdi}.durum.json`);

const durumuOku = (kodAdi: string): Durum | undefined => {
  const dosya = durumDosyasi(kodAdi);
  return existsSync(dosya) ? durumSemasi.parse(JSON.parse(readFileSync(dosya, "utf8"))) : undefined;
};

const cevaplariOku = (dosya: string): Cevaplar => {
  const sonuc = cevapSemasi.safeParse(JSON.parse(readFileSync(dosya, "utf8")));
  if (!sonuc.success) {
    throw new Error(
      `Cevap dosyası şemaya uymuyor:\n  ${sonuc.error.issues.map((s) => `${s.path.join(".")}: ${s.message}`).join("\n  ")}`,
    );
  }
  return sonuc.data;
};

const demolar = () =>
  readdirSync(join(kok, "cekirdek", "demolar"), { withFileTypes: true })
    .filter((g) => g.isDirectory() && !g.name.startsWith("."))
    .map((g) => g.name)
    .sort();
const eklentiTarifleri = () =>
  readdirSync(join(kok, "eklentiler"))
    .filter((ad) => ad.endsWith(".md") && ad !== "README.md")
    .map((ad) => ad.slice(0, -3));

const calis = async (argumanlar: string[]): Promise<void> => {
  if (argumanlar.includes("--sorular")) {
    for (const soru of sorular(demolar(), eklentiKodlari)) {
      const ek = [
        "varsayilan" in soru ? `varsayılan ${JSON.stringify(soru.varsayilan)}` : "",
        soru.not ?? "",
      ].filter(Boolean);
      console.log(`${soru.kod.padEnd(40)} ${soru.soru}${ek.length ? `  (${ek.join("; ")})` : ""}`);
    }
    return;
  }
  const dosya = argumanlar.find((a) => !a.startsWith("--"));
  if (!dosya) throw new Error("Kullanım: pnpm yeni-site-kur <cevap dosyası> [--onay=<adım>]");
  const onaylar = argumanlar.filter((a) => a.startsWith("--onay=")).map((a) => a.slice(7));
  for (const onay of onaylar) {
    if (!kurulusAdimlari.some((a) => a.kod === onay))
      throw new Error(`Tarifte böyle adım yok: ${onay}`);
  }
  const cevap = cevaplariOku(dosya);
  const kodAdi = kodAdiOnerisi(cevap);
  const onceki = durumuOku(kodAdi);
  const hatalar = cevapHatalari(cevap, {
    // Kod adı kendi adımı yapılana kadar denetlenir: sonra klasör ve numara bu sitenindir.
    proje: onceki?.yapilan.includes("kod-adi")
      ? { siteler: [], numaralar: {} }
      : projedekiKodAdlari(),
    demolar: demolar(),
    eklentiKodlari,
    eklentiTarifleri: eklentiTarifleri(),
    logoVar: existsSync,
  });
  if (hatalar.length > 0) throw new Error(`Cevaplar geçersiz:\n  ${hatalar.join("\n  ")}`);
  const girdi = kurulusGirdisi(cevap, cekirdekSurumu);
  const numaralar = projedekiKodAdlari().numaralar;
  for (const satir of ozetMetni(cevap, girdi, numaralar[kodAdi] ?? yeniSiteNumarasi(numaralar))) {
    console.log(satir);
  }
  const b: Baglam = {
    cevap,
    kodAdi,
    kopya: join(kok, ".claude", "worktrees", `site-${kodAdi}`),
    durum: onceki ?? { ozet: cevapOzeti(cevap), yapilan: [] },
    durumuYaz: () => {
      mkdirSync(durumKlasoru, { recursive: true });
      writeFileSync(durumDosyasi(kodAdi), `${JSON.stringify(b.durum, null, 2)}\n`);
    },
  };
  for (;;) {
    const siradaki = siradakiAdim(cevap, b.durum, onaylar);
    if (siradaki.tur === "ozet-tutmuyor") {
      throw new Error(
        `Cevaplar ${durumDosyasi(kodAdi)} yazıldığından beri değişti: aynı cevaplarla sürülür.`,
      );
    }
    if (siradaki.tur === "bitti") {
      console.log(`bitti       ${kodAdi}: bütün adımlar yapıldı (https://${denemeAdresi(kodAdi)})`);
      return;
    }
    const { adim } = siradaki;
    if (siradaki.tur === "onay-gerekli") {
      console.log(`DURDU       ${adim.kod}: ${adim.ad}`);
      console.log(
        `            ${adim.geriAlinamaz ? `geri alınamaz: ${adim.geriAlis}` : adim.etkiler}`,
      );
      console.log(`            onaydan sonra: pnpm yeni-site-kur ${dosya} --onay=${adim.kod}`);
      return;
    }
    console.log(`adım        ${adim.kod}: ${adim.ad}`);
    const sonuc = await yurutuculer[adim.kod](b);
    if (sonuc.tur === "bekle") {
      console.log(`BEKLİYOR    ${adim.kod}: ${sonuc.neden}`);
      console.log(`            sonra: pnpm yeni-site-kur ${dosya}`);
      return;
    }
    b.durum = adimiYapildiYaz(b.durum, adim.kod);
    b.durumuYaz();
    console.log(`tamam       ${adim.kod}`);
  }
};

if (import.meta.main) {
  try {
    await calis(process.argv.slice(2));
  } catch (hata) {
    console.error((hata as Error).message);
    console.error(
      "Yapılan adımlar durum dosyasında; düzeltmeden sonra aynı cevaplarla yeniden çalıştırılır.",
    );
    process.exitCode = 1;
  }
}
