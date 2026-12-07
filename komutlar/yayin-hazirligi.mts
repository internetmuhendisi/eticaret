// Yayından önceki kilitler ve hazırlık (kart 0021, karar 0035). Yayın komutu ve yayın denemesi
// kullanır; ikisi de aynı kilitlerden geçer.
//
// - Kontrol hattı bu kayıt için yeşil olmalı, çalışma kopyasında kaydedilmemiş değişiklik
//   olmamalı (pnpm hat-sonucu, karar 0029).
// - Kayıttaki hat dosyası, hattın çağırdığı betiklerin tanımları ve denetim ile test ayarları
//   ana daldakiyle (origin/main) aynı olmalı: hattı zayıflatan bir kaydın kendi hattı yeşil biter
//   (karar 0029, Sonuçları).
// - Site klasörü çalışma klasöründen değil kayıttan alınır; görüntü bu kayıttan üretilmiş olmalı.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { ayarSemasi } from "../cekirdek/ayar-semasi/ayarlar.ts";
import { demoTanimDosyasi } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { type DemoTanimOzeti, yayinaGidenDemoKodlari } from "../cekirdek/moduller/demo/sunulan.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { surumKarsilastir } from "../cekirdek/surum-notlari/bilgi.ts";
import type { YayinKaydi } from "../sahip-paneli/sunucu-kayitlari.ts";
import { cekirdekIzi } from "./cekirdek-izi.mts";
import { denemeSitesiKodu } from "./guncelleme.mts";
import { hatDosyasi, hatSonucunuOku } from "./hat-sonucu.mts";
import { asilAdresiCoz } from "./on-kapi.mts";
import { herkeseAcikCozulme } from "./on-kapi-olcumleri.mts";
import { kok } from "./sunucu.mts";
import { goruntununKaydi, surumEtiketi } from "./sunucu-veritabani.mts";

const git = (argumanlar: string[]) => {
  const sonuc = spawnSync("git", argumanlar, { cwd: kok, encoding: "utf8" });
  return {
    tamam: sonuc.status === 0,
    cikti: (sonuc.stdout ?? "").trim(),
    hata: (sonuc.stderr ?? "").trim(),
  };
};

// Hattın kendisi, hattın çağırdığı betiklerin tanımları, alt paketlerin betikleri ve projedeki
// bütün denetim ve test ayarları: bir kayıt bunları zayıflatırsa kendi hattı yeşil biter. Test ve
// komut dosyalarının kendisi bu korumanın dışındadır (yalnız disiplin, karar 0035). Hız ölçümünün ayarı
// (playwright.hiz.config.ts, kart 0146) da test ayarıdır.
export const hatAyarKalibi =
  /^(\.github\/workflows\/kontrol-hatti\.yml|pnpm-workspace\.yaml|(.+\/)?\.npmrc|denetim\/.+|(.+\/)?(biome\.jsonc?|tsconfig[^/]*\.json|vitest\.config\.[cm]?[jt]s|playwright(\.[^/.]+)?\.config\.[cm]?[jt]s|vitest\.workspace\.[cm]?[jt]s))$/;
const altPaketKalibi = /^.+\/package\.json$/;

// Bir kayıttaki hat korumasının özeti; hat dosyası ya da kök paket okunamazsa undefined.
export const hatKorumasi = (kayit: string): string | undefined => {
  const agac = git(["ls-tree", "-r", kayit]);
  if (!agac.tamam) return undefined;
  const nesneler = agac.cikti
    .split("\n")
    .map((satir) => satir.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/))
    .filter((e): e is RegExpMatchArray => e !== null)
    .map((e) => [e[2] ?? "", e[1] ?? ""] as [string, string]);
  if (!nesneler.some(([yol]) => yol === hatDosyasi)) return undefined;
  const hat = git(["show", `${kayit}:${hatDosyasi}`]).cikti;
  const paket = git(["show", `${kayit}:package.json`]);
  if (!paket.tamam) return undefined;
  const altPaketler = Object.fromEntries(
    nesneler
      .filter(([yol]) => altPaketKalibi.test(yol))
      .map(([yol]) => [yol, git(["show", `${kayit}:${yol}`]).cikti]),
  );
  return korumaOzeti(
    hat,
    paket.cikti,
    altPaketler,
    nesneler.filter(([yol]) => hatAyarKalibi.test(yol)),
  );
};

// Hattın çağırdığı kök betiklerin (pnpm <ad>) tanımları, alt paketlerin bütün betikleri ve ayar
// dosyalarının içerik özetleri. Hattın çağırmadığı bir kök betiğin değişmesi özeti değiştirmez.
export const korumaOzeti = (
  hat: string,
  paket: string,
  altPaketler: Record<string, string>,
  dosyalar: [string, string][],
): string => {
  const betikler = (metin: string) =>
    (JSON.parse(metin) as { scripts?: Record<string, string> }).scripts ?? {};
  const kok = betikler(paket);
  const cagrilanlar = [...new Set([...hat.matchAll(/pnpm ([a-z0-9-]+)/g)].map((e) => e[1] ?? ""))]
    .sort()
    .map((ad) => [ad, kok[ad] ?? "yok"]);
  const alt = Object.keys(altPaketler)
    .sort()
    .map((yol) => [yol, betikler(altPaketler[yol] ?? "{}")]);
  const sirali = [...dosyalar].sort(([a], [b]) => a.localeCompare(b));
  return JSON.stringify({ cagrilanlar, alt, dosyalar: sirali });
};

// Hat koruması iki kayıtta aynı mı.
export const hatDosyasiAyniMi = (kayit: string, anaDal: string): boolean => {
  const bu = hatKorumasi(kayit);
  return bu !== undefined && bu === hatKorumasi(anaDal);
};

// Kilitler geçerse yayınlanacak kaydı döndürür; geçmezse hiçbir şeye dokunmadan hata verir.
export const yayinKilitleri = (): string => {
  const hat = hatSonucunuOku("HEAD");
  if (!hat.yesil) throw new Error(`Kontrol hattı yeşil değil, yayın yapılmaz: ${hat.neden}`);
  const kayit = git(["rev-parse", "HEAD"]).cikti;
  const getir = git(["fetch", "--quiet", "origin", "main"]);
  if (!getir.tamam) throw new Error(`Ana dal GitHub'dan okunamadı: ${getir.hata}`);
  if (!hatDosyasiAyniMi(kayit, "origin/main")) {
    throw new Error(
      "Bu kayıttaki hat dosyası, hattın çağırdığı betikler, alt paketlerin betikleri ya da denetim ve test ayarları ana daldakiyle aynı değil, yayın yapılmaz.",
    );
  }
  return kayit;
};

// Kayıttaki demo paketleri (cekirdek/demolar altındaki klasörler) ve tanımları; okunamayan tanım null. Gizli klasör
// ayrıca süzülmez: kutudaki ekran onu saymaz (demoKodlari).
const kayittakiDemolar = (kayit: string): Record<string, DemoTanimOzeti> => {
  const liste = spawnSync(
    "git",
    ["-C", kok, "ls-tree", "-d", "--name-only", "-z", `${kayit}:cekirdek/demolar`],
    { encoding: "utf8" },
  );
  if (liste.status !== 0) return {};
  const tanimlar: Record<string, DemoTanimOzeti> = {};
  for (const kod of liste.stdout.split("\0").filter((ad) => ad !== "")) {
    const tanim = spawnSync(
      "git",
      ["-C", kok, "show", `${kayit}:cekirdek/demolar/${kod}/${demoTanimDosyasi}`],
      { encoding: "utf8" },
    );
    try {
      tanimlar[kod] = tanim.status === 0 ? (JSON.parse(tanim.stdout) as DemoTanimOzeti) : null;
    } catch {
      tanimlar[kod] = null;
    }
  }
  return tanimlar;
};

// Sitenin klasöründeki ayarlarla yayına giden paketler (sunulan.ts). Ayar dosyası okunamazsa ya da başlangıç demosunun
// kodu kalıba uymazsa durur; ayarlar şemadan geçmezse yalnız başlangıç demosu gider (hatayı site doğrulaması söyler).
export const yayinaGidenDemolar = (kayit: string, siteKlasoru: string): string[] => {
  const ayarlarYolu = join(siteKlasoru, "ayarlar.json");
  let ham: unknown = {};
  if (existsSync(ayarlarYolu)) {
    try {
      ham = JSON.parse(readFileSync(ayarlarYolu, "utf8"));
    } catch (hata) {
      throw new Error(
        `ayarlar.json okunamadı: ${hata instanceof Error ? hata.message : String(hata)}`,
      );
    }
  }
  if (typeof ham !== "object" || ham === null || Array.isArray(ham)) {
    throw new Error("ayarlar.json bir nesne olmalı.");
  }
  const baslangic = (ham as { baslangicDemosu?: unknown }).baslangicDemosu;
  if (
    baslangic !== undefined &&
    (typeof baslangic !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(baslangic))
  ) {
    throw new Error(`ayarlar.json: baslangicDemosu geçersiz: ${String(baslangic)}`);
  }
  const ayarlar = ayarSemasi.safeParse(ham);
  if (!ayarlar.success) return typeof baslangic === "string" ? [baslangic] : [];
  const kodlar = yayinaGidenDemoKodlari(ayarlar.data, kayittakiDemolar(kayit));
  // Kayıtta olmayan başlangıç demosu da istenir: çıkarma onu "kayıtta paket yok" diye durdurur.
  return typeof baslangic === "string" && !kodlar.includes(baslangic)
    ? [baslangic, ...kodlar]
    : kodlar;
};

// Sitenin yayına giden demo paketleri (karar 0203, 0211: başlangıç demosu ve Demolar ekranının sunduğu paketler)
// aynı kayıttan, site klasörünün iki üstündeki cekirdek/demolar altına çıkarılır: site doğrulaması, Demolar ekranı
// ve yayının yüklemesi onları orada bulur. Ayarlar şemadan geçmezse yalnız başlangıç demosu çıkar; doğrulama hatayı
// söyler.
export const kayittanDemolariCikar = (kayit: string, siteKlasoru: string): void => {
  for (const demo of yayinaGidenDemolar(kayit, siteKlasoru)) {
    // pipefail: git'in hatası (kayıtta paket yok) tar'ın başarısıyla gizlenmesin.
    const paket = spawnSync(
      "bash",
      [
        "-c",
        'set -o pipefail; git -C "$0" archive "$1" "$2" | tar -x -C "$3"',
        kok,
        kayit,
        `cekirdek/demolar/${demo}`,
        dirname(dirname(siteKlasoru)),
      ],
      { encoding: "utf8" },
    );
    if (paket.status !== 0) {
      throw new Error(`Demo paketi ${demo} kayıttan çıkarılamadı: ${paket.stderr.trim()}`);
    }
  }
};

// Sitenin klasörü kayıttan geçici bir klasöre çıkarılır; dönen yol site klasörüdür. Demo paketleri çekirdeğin
// parçasıdır: eski sürümün yayınında (kart 0436) çekirdeğin kaydından gelir.
export const kayittanSiteKlasoru = (kayit: string, klasor: string, demoKaydi = kayit): string => {
  const yol = klasor.replace(/\/+$/, "");
  if (!/^siteler\/[a-z0-9-]+$/.test(yol)) {
    throw new Error(`Site klasörü siteler/<kod adı> biçiminde verilmeli: ${klasor}`);
  }
  const gecici = mkdtempSync(join(tmpdir(), "yayin-"));
  const sonuc = spawnSync(
    "sh",
    ["-c", 'git -C "$0" archive "$1" "$2" | tar -x -C "$3"', kok, kayit, yol, gecici],
    {
      encoding: "utf8",
    },
  );
  if (sonuc.status !== 0)
    throw new Error(`Site klasörü kayıttan çıkarılamadı: ${sonuc.stderr.trim()}`);
  kayittanDemolariCikar(demoKaydi, join(gecici, yol));
  return join(gecici, yol);
};

// Kimlikteki sürümün görüntüsü bu kayıttan üretilmiş olmalı; değilse yeniden üretilir.
// Bu kayıttan yalnız kaydın kendi çekirdek sürümü üretilebilir.
export const yayinGoruntusunuHazirla = (surum: string, kayit: string): string => {
  if (surum !== cekirdekSurumu) {
    throw new Error(
      `Kimlikteki sürüm ${surum}, bu kayıttaki çekirdek ${cekirdekSurumu}. Başka bir sürümün görüntüsü bu kayıttan üretilemez.`,
    );
  }
  const etiket = surumEtiketi(surum);
  if (goruntununKaydi(etiket) !== kayit) {
    const uretim = spawnSync("node", [join(kok, "komutlar", "cekirdek-goruntusu.mts")], {
      stdio: "inherit",
    });
    if (uretim.status !== 0) throw new Error("Görüntü üretilemedi.");
  }
  const sonra = goruntununKaydi(etiket);
  if (sonra !== kayit) {
    throw new Error(`${etiket} bu kayıttan üretilmemiş (görüntüdeki kayıt: ${sonra || "yok"}).`);
  }
  return etiket;
};

// Kimlikteki asıl adres (karar 0202) herkese açık ad sunucularında sunucuyu göstermeden yayın yapılmaz: uygulama
// e-postalardaki bağlantıları bu adresle kurar, açılmamış adrese bağlantı gitmez. Asıl adres yoksa geçer.
export const asilAdresKilidi = async (
  canli: string | undefined,
  sunucu: { ipv4: string; ipv6: string },
  coz: typeof herkeseAcikCozulme = herkeseAcikCozulme,
): Promise<string | undefined> => {
  if (canli === undefined) return undefined;
  const asil = asilAdresiCoz(canli);
  if ("hata" in asil) throw new Error(`Kimlikteki asıl adres: ${asil.hata}`);
  const hatalar = (await coz(asil, sunucu)).filter(([, hata]) => hata !== undefined);
  if (hatalar.length > 0) {
    throw new Error(
      `Asıl adres sunucuya çözülmüyor, yayın yapılmaz: ${hatalar.map(([ad, hata]) => `${ad} (${hata})`).join(", ")}. ${
        asil.tur === "alt"
          ? "Önce: pnpm alan-adi --onayli"
          : "Mağaza sahibi kayıtları açmalı (pnpm alan-adi gereken kayıtları yazar)"
      }`,
    );
  }
  return asil.ad;
};

// --- Eski sürümün yayını (kart 0436, karar 0252) ---
//
// Kimlikteki sürüm bu çekirdekten eskiyse çekirdek, deneme sitesinde o sürümü kuran yayının git kaydından alınır:
// görüntü o kayıttan üretilir (o kaydın kendi görüntü komutuyla), veritabanı değişiklikleri görüntünün içinden
// uygulanır, notları ve demo paketleri o kayıttan okunur. Böylece giden çekirdek deneme sitesinde çalışmış olanın
// aynısıdır (sürüm ve parmak izi, karar 0205). Komut, kilitler, kutu tanımı ve site klasörü bu kayıttandır.

// Deneme sitesinde bu sürümü kuran son başarılı yayın.
export const denemedekiSurumYayini = (
  kayitlar: YayinKaydi[],
  surum: string,
): YayinKaydi | undefined =>
  kayitlar.findLast((k) => k.sonuc === "basarili" && k.tur === "yayin" && k.surum === surum);

// Site klasörünün iki hâli arasındaki farklı dosyalar (göreli yol). kimlik.json'da yalnız cekirdekSurumu farkı yok
// sayılır: eski çekirdek bu sitenin o kayıttaki klasörüyle denenmiştir, başka bir fark o çekirdekte denenmemiştir.
export const siteKlasoruFarklari = (yeni: string, eski: string): string[] => {
  const dosyalar = (kok: string): string[] =>
    existsSync(kok)
      ? readdirSync(kok, { recursive: true, encoding: "utf8" })
          .filter((ad) => statSync(join(kok, ad)).isFile())
          .map((ad) => relative(kok, join(kok, ad)))
      : [];
  const adlar = [...new Set([...dosyalar(yeni), ...dosyalar(eski)])].sort();
  const surumsuz = (yol: string): string => {
    const { cekirdekSurumu: _, ...kalan } = JSON.parse(readFileSync(yol, "utf8")) as Record<
      string,
      unknown
    >;
    return JSON.stringify(kalan);
  };
  return adlar.filter((ad) => {
    const a = join(yeni, ad);
    const b = join(eski, ad);
    if (!existsSync(a) || !existsSync(b)) return true;
    if (ad === "kimlik.json") {
      try {
        return surumsuz(a) !== surumsuz(b);
      } catch {
        return true;
      }
    }
    return !readFileSync(a).equals(readFileSync(b));
  });
};

export type EskiSurumGirdisi = {
  surum: string;
  cekirdek: string;
  kodAdi: string;
  denemeSitesi: string;
  // Deneme sitesinde bu sürümü kuran yayın (denemedekiSurumYayini).
  denemeYayini: YayinKaydi | undefined;
  // Çekirdeğin kaydı bu bilgisayarda var mı, bu kaydın atası mı; kaydın parmak izi (hesaplanamadıysa undefined).
  kayitVar: boolean;
  ataMi: boolean;
  iz: string | undefined;
  // Site klasörünün bu kayıttaki ve çekirdeğin kaydındaki hâli arasındaki farklar.
  farklar: string[];
};

export const eskiSurumHatalari = (g: EskiSurumGirdisi): string[] => {
  if (surumKarsilastir(g.surum, g.cekirdek) >= 0) {
    return [`kimlikteki sürüm ${g.surum} bu çekirdekten (${g.cekirdek}) eski değil`];
  }
  if (g.kodAdi === g.denemeSitesi) {
    return [
      `deneme sitesi (${g.denemeSitesi}) eski sürüme yayınlanmaz: her sürüm önce onda yayınlanır`,
    ];
  }
  if (g.denemeYayini === undefined) {
    return [`${g.surum} deneme sitesinde (${g.denemeSitesi}) başarıyla yayınlanmamış`];
  }
  const hatalar: string[] = [];
  const kayit = g.denemeYayini.kayit.slice(0, 12);
  if (!g.kayitVar) return [`çekirdeğin kaydı ${kayit} bu bilgisayarda yok (git fetch)`];
  if (!g.ataMi) hatalar.push(`çekirdeğin kaydı ${kayit} ana dalın geçmişinde değil`);
  const kayittaki = g.denemeYayini.cekirdekIzi;
  const bicim = (iz: string) => iz.split(":")[0];
  if (g.iz === undefined) {
    hatalar.push(`çekirdeğin kaydının (${kayit}) parmak izi hesaplanamadı`);
  } else if (kayittaki !== undefined && bicim(kayittaki) !== bicim(g.iz)) {
    hatalar.push(
      `deneme sitesindeki yayının parmak izi başka biçimde (${bicim(kayittaki)}, bugünkü ${bicim(g.iz)}): karşılaştırılamaz`,
    );
  } else if (kayittaki !== undefined && kayittaki !== g.iz) {
    hatalar.push(
      `çekirdeğin kaydının (${kayit}) parmak izi deneme sitesindeki yayınınkiyle aynı değil (karar 0205)`,
    );
  }
  if (g.farklar.length > 0) {
    hatalar.push(
      `site klasörü ${kayit} kaydındakinden farklı (yalnız kimlikteki sürüm farklı olabilir): ${g.farklar.join(", ")}`,
    );
  }
  return hatalar;
};

// Her çalıştırmanın kendi kopyası (süreç numarasıyla): aynı sürüme iki yayın birbirinin kopyasını silmez.
export const eskiCekirdekKlasoru = (surum: string, no: number = process.pid): string =>
  join(kok, ".claude", "worktrees", `cekirdek-${surum}-${no}`);

// Yayın komutu ve güncellemenin önkoşulu aynı ölçümü yapar (kimlik gönderilmeden önce de). Site klasörü bu kayıttan,
// demo paketleri çekirdeğin kaydından çıkarılır; temizle geçici klasörleri siler.
export const eskiSurumuOlc = (g: {
  kayit: string;
  klasor: string;
  kodAdi: string;
  surum: string;
  denemeKayitlari: YayinKaydi[];
}): {
  hatalar: string[];
  denemeYayini: YayinKaydi | undefined;
  siteKlasoru: string | undefined;
  temizle: () => void;
} => {
  const denemeYayini = denemedekiSurumYayini(g.denemeKayitlari, g.surum);
  const geciciler: string[] = [];
  const temizle = () => {
    for (const k of geciciler.splice(0)) rmSync(k, { recursive: true, force: true });
  };
  let kayitVar = false;
  let ataMi = false;
  let iz: string | undefined;
  let farklar: string[] = [];
  let siteKlasoru: string | undefined;
  try {
    if (denemeYayini !== undefined) {
      const k = denemeYayini.kayit;
      kayitVar = git(["cat-file", "-e", `${k}^{commit}`]).tamam;
      if (kayitVar) {
        ataMi = git(["merge-base", "--is-ancestor", k, g.kayit]).tamam;
        try {
          iz = cekirdekIzi(kok, k);
        } catch {
          iz = undefined;
        }
        siteKlasoru = kayittanSiteKlasoru(g.kayit, g.klasor, k);
        geciciler.push(dirname(dirname(siteKlasoru)));
        const eski = kayittanSiteKlasoru(k, g.klasor, k);
        geciciler.push(dirname(dirname(eski)));
        farklar = siteKlasoruFarklari(siteKlasoru, eski);
      }
    }
  } catch (hata) {
    temizle();
    throw hata;
  }
  const hatalar = eskiSurumHatalari({
    surum: g.surum,
    cekirdek: cekirdekSurumu,
    kodAdi: g.kodAdi,
    denemeSitesi: denemeSitesiKodu,
    denemeYayini,
    kayitVar,
    ataMi,
    iz,
    farklar,
  });
  return { hatalar, denemeYayini, siteKlasoru, temizle };
};

// Eski çekirdeğin çalışma kopyası ve görüntüsü. Görüntü bilgisayarda o kayıttan üretilmiş duruyorsa yeniden
// üretilmez. Çalışma kopyası yayından sonra kaldırılır (kaldir); kaldırılamazsa söylenir, yayını değiştirmez. Hazırlık
// yarıda kalırsa kopya hemen kaldırılır.
export const eskiCekirdegiHazirla = (
  surum: string,
  kayit: string,
): { etiket: string; klasor: string; kaldir: () => string | undefined } => {
  const klasor = eskiCekirdekKlasoru(surum);
  if (!existsSync(klasor)) {
    const ekle = git(["worktree", "add", "--detach", klasor, kayit]);
    if (!ekle.tamam) throw new Error(`Eski çekirdeğin kopyası açılamadı: ${ekle.hata}`);
  }
  const kaldir = (): string | undefined => {
    const sonuc = git(["worktree", "remove", klasor]);
    return sonuc.tamam ? undefined : sonuc.hata;
  };
  try {
    return { etiket: eskiGoruntuyuHazirla(klasor, surum, kayit), klasor, kaldir };
  } catch (hata) {
    const kalan = kaldir();
    throw kalan ? new Error(`${(hata as Error).message} (kopya kaldırılamadı: ${kalan})`) : hata;
  }
};

const eskiGoruntuyuHazirla = (klasor: string, surum: string, kayit: string): string => {
  const kopyada = (argumanlar: string[]) => git(["-C", klasor, ...argumanlar]);
  const bas = kopyada(["rev-parse", "HEAD"]);
  if (bas.cikti !== kayit) {
    throw new Error(`${klasor} başka bir kayıtta (${bas.cikti.slice(0, 12)}).`);
  }
  if (kopyada(["status", "--porcelain"]).cikti !== "") throw new Error(`${klasor} kirli.`);
  const surumDosyasi = readFileSync(join(klasor, "cekirdek", "surum.ts"), "utf8");
  if (!surumDosyasi.includes(`"${surum}"`)) {
    throw new Error(`${kayit.slice(0, 12)} kaydının çekirdeği ${surum} değil.`);
  }
  const etiket = surumEtiketi(surum);
  if (goruntununKaydi(etiket) !== kayit) {
    for (const [komut, argumanlar] of [
      ["pnpm", ["install", "--frozen-lockfile", "--offline"]],
      ["node", [join("komutlar", "cekirdek-goruntusu.mts")]],
    ] as const) {
      const sonuc = spawnSync(komut, [...argumanlar], { cwd: klasor, stdio: "inherit" });
      if (sonuc.status !== 0) throw new Error(`Eski çekirdeğin görüntüsü üretilemedi (${komut}).`);
    }
  }
  const sonra = goruntununKaydi(etiket);
  if (sonra !== kayit) {
    throw new Error(
      `${etiket} ${kayit.slice(0, 12)} kaydından üretilmemiş (görüntüdeki: ${sonra || "yok"}).`,
    );
  }
  return etiket;
};
