// "Yeni site kur" komutu (kart 0350, karar 0212). Tarifin adımlarını (kurulus-tarifi.mts) sırayla yürütür; her adım
// var olan komutu çağırır, adımlarını yeniden yazmaz. Kuralları komutlar/yeni-site.mts'tedir.
//
//   pnpm yeni-site-kur --sorular                                   soruları varsayılan ve notlarıyla yazar
//   pnpm yeni-site-kur <cevap dosyası> [--onay=<adım>]... [--bastan]  özeti yazar, sıradaki adımları yürütür
//   pnpm yeni-site-kur <cevap dosyası> --davet-yenile               mağaza sahibinin davetini yeniler (3 gün geçerli)
//   pnpm yeni-site-kur <cevap dosyası> --kuru                      sunucuya ve git'e dokunmadan: cevapları denetler,
//                                                                   site klasörünü sunucu/olusan/yeni-site/<kod>-kuru/
//                                                                   altına kurup doğrular, adımları ve onayları yazar
//
// Komut ana klasörün main dalında çalışır. Cevap dosyası kayda girmez (sunucu/olusan/yeni-site/<kod>.cevaplar.json
// önerilir). Kurulum başlamadan site klasörü geçici bir yerde kurulup doğrulanır. Geri alınamaz ya da başka siteleri
// etkileyen adımın önünde durur; o adımın onayıyla yeniden çalıştırılınca sürer. Yapılan adımlar
// sunucu/olusan/yeni-site/<kod>.durum.json'dadır: aynı cevaplarla yeniden çalıştırılınca kaldığı yerden sürer.
// Cevaplar gönderimden önce değiştiyse --bastan çalışma kopyasını ve durumu silip baştan kurar. Hat beklenirken
// durur; sonra aynı cevaplarla yeniden çalıştırılır. Hat kırmızıysa düzeltme ana dala alınıp gönderilir, komut
// ana dalın yeşil kaydıyla sürer.

import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { setTimeout as bekle } from "node:timers/promises";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { disaridanEnvAdi } from "../cekirdek/kayitlar/disaridan-gizli-bilgiler.ts";
import { eklentiKodlari } from "../cekirdek/kayitlar/eklentiler.ts";
import { takvimGunu } from "../cekirdek/metinler/bicimleyici.ts";
import { cekirdekSurumu } from "../cekirdek/surum.ts";
import { siteNumaralariHatalari, yeniSiteNumarasi } from "./gizli-bilgi.mts";
import { hatSonucunuOku } from "./hat-sonucu.mts";
import { type AdimKodu, kurulusAdimlari, projedekiKodAdlari } from "./kurulus-tarifi.mts";
import { denemeAdresi, postaAlanAdi, yayinOrtami } from "./on-kapi.mts";
import { kayitlariOku, kok, sshKomutu } from "./sunucu.mts";
import {
  davetKlasoru,
  demoIceAktarmaDurumu,
  demoIceAktarmaIste,
  sahipDavetiHazirla,
} from "./sunucu-site-islemi.mts";
import {
  adimiYapildiYaz,
  adimPlani,
  type Cevaplar,
  cevapHatalari,
  cevapOzeti,
  cevapSemasi,
  type Durum,
  durumSemasi,
  kapasiteBetigi,
  kapasiteHatalari,
  kapasiteyiCoz,
  kayitIslemleri,
  kodAdiOnerisi,
  kurulusGirdisi,
  onDogrulama,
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

// İlk yöneticinin şifresi ekrana değil buraya yazılır (yalnız bu kullanıcı okur): komutu Claude çalıştırdığında
// şifre onun çıktısına düşmesin diye (bağımsız kontrolün bulgusu).
export const sifreKlasoru = join(homedir(), ".altyapi", "ilk-yonetici");

// Demo içe aktarmanın beklenmesi: en çok 10 dakika, 5 saniyede bir sorulur (demo2 yerelde ~30 sn, kart 0347).
const demoBeklemeMs = 5000;
const demoBeklemeDenemesi = 120;

type Baglam = {
  cevap: Cevaplar;
  kodAdi: string;
  // Site klasörünün yazıldığı çalışma kopyası ve dalı.
  kopya: string;
  dal: string;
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
const gitGecti = (argumanlar: string[], cwd = kok): boolean =>
  spawnSync("git", argumanlar, { cwd, encoding: "utf8" }).status === 0;
const sunucu = () => {
  const [kayit] = kayitlariOku();
  if (!kayit) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  return kayit;
};
const siteYolu = (b: Baglam) => `siteler/${b.kodAdi}`;
const anaTemiz = () => git(["status", "--porcelain"]) === "";
const dalVar = (dal: string) => gitGecti(["rev-parse", "--verify", "--quiet", `refs/heads/${dal}`]);
const iceriyor = (ata: string, uc: string) => gitGecti(["merge-base", "--is-ancestor", ata, uc]);

// Sitenin saat dilimindeki bugün (tarihçe ve KURALLAR.md).
const bugun = (cevap: Cevaplar): string =>
  takvimGunu(
    new Date(),
    typeof cevap.ayarlar["saatDilimi"] === "string"
      ? cevap.ayarlar["saatDilimi"]
      : "Europe/Istanbul",
  );

// Komutun yazdığı JSON dosyaları projenin biçimleyicisinden geçer (kart 0350'nin sunucu denemesi: JSON.stringify'ın
// çok satırlı kısa dizileri kayıt öncesi kontrolde duruyordu).
const bicimlenecekler = (b: Baglam): string[] => [siteYolu(b), "sunucu/site-kullanicilari.json"];
const siteyiBicimle = (b: Baglam): void => {
  calistir("pnpm", ["exec", "biome", "format", "--write", ...bicimlenecekler(b)], b.kopya);
};

// Kayıt, ana dala alma ve gönderme; her alt adım git'in hâli ölçülerek yapılır ya da atlanır (kayitIslemleri).
const kaydetVeGonder = (b: Baglam): string => {
  const var_ = dalVar(b.dal);
  // Dal ana dala alınmadıysa işler kopyada yapılır (yeniden temele alma ana klasörün dalını değiştirmesin): kopya
  // kaldırılmışsa dalıyla yeniden açılır.
  if (var_ && !existsSync(b.kopya) && !iceriyor(b.dal, "HEAD")) {
    git(["worktree", "add", b.kopya, b.dal]);
  }
  const kopyaVar = existsSync(b.kopya);
  const islemler = kayitIslemleri({
    anaDalAdi: git(["rev-parse", "--abbrev-ref", "HEAD"]),
    anaTemiz: anaTemiz(),
    kopyaVar,
    kopyadaDegisiklik: kopyaVar && git(["status", "--porcelain"], b.kopya) !== "",
    dalVar: var_,
    anaDalDalinAtasi: var_ && iceriyor("HEAD", b.dal),
    anaDalDaliIceriyor: var_ ? iceriyor(b.dal, "HEAD") : true,
    uzakAnaDaliIceriyor:
      gitGecti(["fetch", "--quiet", "origin", "main"]) && iceriyor("HEAD", "origin/main"),
  });
  if ("hata" in islemler) throw new Error(islemler.hata);
  for (const islem of islemler) {
    console.log(`git         ${islem}`);
    if (islem === "kaydet") {
      // Kayıt öncesi kontrol biçimi denetler: dosyalar önce projenin biçimleyicisinden geçer.
      siteyiBicimle(b);
      git(["add", siteYolu(b), "sunucu/site-kullanicilari.json"], b.kopya);
      git(["commit", "-m", `Yeni site: ${b.cevap.gorunenAd} (${b.kodAdi})`], b.kopya);
    } else if (islem === "yeniden-temele-al") {
      git(["rebase", "main"], b.kopya);
    } else if (islem === "ana-dala-al") {
      git(["merge", "--ff-only", b.dal]);
    } else if (islem === "gonder") {
      git(["push", "origin", "main"]);
    } else if (islem === "kopyayi-kaldir") {
      git(["worktree", "remove", b.kopya]);
    } else {
      git(["branch", "-d", b.dal]);
    }
  }
  return git(["rev-parse", "HEAD"]);
};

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
      if (!anaTemiz())
        throw new Error("Ana klasörde kaydedilmemiş değişiklik var: önce kaydedilmeli.");
      git(
        dalVar(b.dal)
          ? ["worktree", "add", b.kopya, b.dal]
          : ["worktree", "add", b.kopya, "-b", b.dal],
      );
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
      siteKlasorunuYaz(klasor, b.cevap, cekirdekSurumu, numaralar, bugun(b.cevap));
    }
    siteyiBicimle(b);
    return bitti;
  },
  dogrulama: (b) => {
    const sonuc = siteKlasorunuDogrula(join(b.kopya, siteYolu(b)));
    if (!sonuc.gecerli) throw new Error(`Site klasörü geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
    calistir("pnpm", ["install", "--frozen-lockfile", "--offline"], b.kopya);
    // Kayıt öncesi kontrolün biçim ve denetimi: hata gönderme onayından önce çıkar.
    calistir(
      "pnpm",
      ["exec", "biome", "check", "--error-on-warnings", ...bicimlenecekler(b)],
      b.kopya,
    );
    calistir("pnpm", ["exec", "vitest", "run", ...siteTestleri], b.kopya);
    return bitti;
  },
  // Gönderilen kaydın hattı yeşil olana kadar adım bitmez. Hat kırmızıysa düzeltme ana dala alınıp gönderilir:
  // ana dal kaydı içeriyorsa komut onun hattıyla sürer (yayın HEAD'den yapılır).
  "kayit-ve-hat": (b) => {
    if (b.durum.kayit === undefined) {
      b.durum = { ...b.durum, kayit: kaydetVeGonder(b) };
      b.durumuYaz();
    }
    const kayit = b.durum.kayit ?? "";
    const hat = hatSonucunuOku(kayit);
    if (hat.yesil) return bitti;
    if (hat.bekleniyor) return { tur: "bekle", neden: hat.neden };
    const bas = git(["rev-parse", "HEAD"]);
    if (bas !== kayit && iceriyor(kayit, bas)) {
      const yeni = hatSonucunuOku(bas);
      if (yeni.yesil) {
        b.durum = { ...b.durum, kayit: bas };
        b.durumuYaz();
        return bitti;
      }
      if (yeni.bekleniyor) return { tur: "bekle", neden: yeni.neden };
    }
    throw new Error(
      `${hat.neden}\nDüzeltme ana dala alınıp gönderildikten sonra komut ana dalın hattıyla sürer.`,
    );
  },
  "alan-adi": () => {
    calistir("pnpm", ["alan-adi", "--onayli"]);
    return bitti;
  },
  // Kart 0060, karar 0225: anahtarı altyapı sahibi hizmette açar ve .env'ye yazar; komut onu sunucuya kurar. Satır
  // yoksa durur ("bekle"): yeniden çalıştırılınca buradan sürer.
  "eposta-anahtari": (b) => {
    const satir = disaridanEnvAdi("EPOSTA_ANAHTARI", b.kodAdi);
    if (!process.env[satir]?.trim()) {
      return {
        tur: "bekle",
        neden: `Resend'de "${b.kodAdi}" adlı, yalnız gönderim izinli, ${postaAlanAdi} alan adına sınırlı bir anahtar açın ve .env'ye ${satir}=... satırıyla yazın.`,
      };
    }
    calistir("pnpm", ["sunucu-disaridan-gizli", siteYolu(b), yayinOrtami, "EPOSTA_ANAHTARI"]);
    return bitti;
  },
  // Yayın HEAD'den yapılır (yayın komutu hattı ve kaydedilmemiş değişikliği kendisi denetler); HEAD sitenin
  // kaydını içermeli.
  yayin: (b) => {
    if (b.durum.kayit === undefined || !iceriyor(b.durum.kayit, "HEAD")) {
      throw new Error(`Ana dal sitenin kaydını (${b.durum.kayit?.slice(0, 12)}) içermiyor.`);
    }
    calistir("pnpm", ["yayinla", siteYolu(b), yayinOrtami]);
    return bitti;
  },
  "ilk-yonetici": (b) => {
    const dosya = join(sifreKlasoru, `${b.kodAdi}-${Date.now()}.txt`);
    calistir("pnpm", [
      "sunucu-yonetici-ac",
      siteYolu(b),
      yayinOrtami,
      b.cevap.yoneticiEpostasi,
      `--sifre-dosyasi=${dosya}`,
    ]);
    return bitti;
  },
  // Demolar ekranının içe aktarması (karar 0212): bir kez istenir, kimliği durumdadır; işi arka plan kutusu yapar,
  // komut bitmesini bekler. Süre dolarsa durur ("bekle"), yeniden çalıştırılınca aynı içe aktarmayı sorar.
  "demo-ice-aktarma": async (b) => {
    const demo = b.cevap.demo;
    if (demo === undefined) return bitti;
    const klasor = join(kok, siteYolu(b));
    if (b.durum.demoIceAktarma === undefined) {
      const kimlik = demoIceAktarmaIste(klasor, {
        isteyen: b.cevap.yoneticiEpostasi,
        demo: demo.kod,
        ornekVeri: demo.ornekUrunler === true,
        temaDegissin: b.cevap.baslangicTemasi === undefined,
      });
      b.durum = { ...b.durum, demoIceAktarma: kimlik };
      b.durumuYaz();
      console.log(`demo        ${demo.kod} istendi (${kimlik})`);
    }
    const kimlik = b.durum.demoIceAktarma ?? "";
    for (let deneme = 0; deneme < demoBeklemeDenemesi; deneme++) {
      const durum = demoIceAktarmaDurumu(klasor, kimlik);
      if (durum.durum === "tamamlandi") return bitti;
      if (durum.durum === "basarisiz" || durum.durum === "yok") {
        // Başarısız içe aktarma yeniden istenebilir: kimlik silinir, sonraki çalıştırma yeniden ister.
        const { demoIceAktarma: _, ...kalan } = b.durum;
        b.durum = kalan;
        b.durumuYaz();
        throw new Error(
          `Demo içe aktarma ${durum.durum === "yok" ? "bulunamadı" : `başarısız (${durum.hata ?? "nedeni yok"})`}; yeniden çalıştırılınca yeniden istenir.`,
        );
      }
      await bekle(demoBeklemeMs);
    }
    return { tur: "bekle", neden: "demo içe aktarma sürüyor" };
  },
  // Mağaza sahibinin daveti (karar 0212): bağlantı altyapı sahibinin okuyabildiği dosyaya yazılır.
  "sahip-daveti": (b) => {
    const sahip = b.cevap.magazaSahibi;
    if (sahip === undefined) return bitti;
    const sonuc = sahipDavetiHazirla(
      join(kok, siteYolu(b)),
      { gonderen: b.cevap.yoneticiEpostasi, eposta: sahip.eposta, ad: sahip.ad },
      join(davetKlasoru, `${b.kodAdi}-${Date.now()}.txt`),
    );
    console.log(`davet       ${sahip.eposta}: bağlantı ${sonuc.dosya} dosyasında`);
    console.log(
      "            mağaza sahibine iletin, dosyayı silin; 3 gün geçerli, yenilemek için --davet-yenile",
    );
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
  // Kalan kayıtlar (yedek kurulumunun ayar dosyası) ve tarihçe girişi kaydedilip gönderilir. Başka bir hazırlanmış
  // değişiklik varsa durur: site kaydına karışmasın.
  "ana-dal": (b) => {
    if (git(["rev-parse", "--abbrev-ref", "HEAD"]) !== "main") {
      throw new Error("Ana klasör main dalında değil.");
    }
    if (git(["diff", "--cached", "--name-only"]) !== "") {
      throw new Error(
        "Ana klasörde hazırlanmış (staged) değişiklik var: site kaydına karışmasın diye durdu.",
      );
    }
    const tarih = bugun(b.cevap);
    const ay = tarih.slice(0, 7);
    const dosya = join(kok, "tarihce", `${ay}.md`);
    const baslik = `Yeni site: ${b.cevap.gorunenAd} (${b.kodAdi})`;
    const giris = `## ${tarih} — ${baslik}\n\n\`pnpm yeni-site-kur\` ile https://${denemeAdresi(b.kodAdi)} adresinde kuruldu (${b.cevap.tur === "demo" ? "demo" : "gerçek mağaza, satışa kapalı"}).\n\n`;
    const ust = `# ${ay}\n\n`;
    const eski = existsSync(dosya) ? readFileSync(dosya, "utf8") : ust;
    if (!eski.includes(`— ${baslik}`)) {
      writeFileSync(
        dosya,
        eski.startsWith(ust) ? ust + giris + eski.slice(ust.length) : giris + eski,
      );
    }
    git(["add", join("tarihce", `${ay}.md`), "sunucu/yedek/ayar.json"]);
    if (git(["diff", "--cached", "--name-only"]) !== "") {
      git(["commit", "-m", `${baslik} kuruldu`]);
    }
    git(["push", "origin", "main"]);
    return bitti;
  },
};

// Kuru çalıştırma: site klasörü kayda girmeyen bir klasöre deponun düzeninde kurulur (paketler projedeki klasöre
// bağlı) ve doğrulanır; adımlar yazılır. Sunucuya bağlanılmaz, git'e dokunulmaz, durum dosyası yazılmaz.
const kuruCalis = (cevap: Cevaplar, kodAdi: string, numaralar: Record<string, number>): void => {
  const kokKlasoru = join(durumKlasoru, `${kodAdi}-kuru`);
  rmSync(kokKlasoru, { recursive: true, force: true });
  mkdirSync(join(kokKlasoru, "cekirdek"), { recursive: true });
  symlinkSync(demolarKlasoru, join(kokKlasoru, "cekirdek", "demolar"));
  const klasor = join(kokKlasoru, "siteler", kodAdi);
  const numara = siteKlasorunuYaz(klasor, cevap, cekirdekSurumu, numaralar, bugun(cevap));
  const sonuc = siteKlasorunuDogrula(klasor);
  console.log("");
  console.log(`klasör      ${klasor} (numara ${numara}, kayda girmez)`);
  for (const dosya of dosyalariListele(klasor)) console.log(`            ${dosya}`);
  console.log(
    `doğrulama   ${sonuc.gecerli ? "geçti" : `GEÇMEDİ\n            ${sonuc.hatalar.join("\n            ")}`}`,
  );
  console.log("");
  for (const adim of adimPlani(cevap)) {
    const durum = { yapilir: "yapılır", yok: "yok    ", onay: "DURUR  " }[adim.durum];
    console.log(
      `${durum}     ${adim.kod.padEnd(17)} ${adim.yer.padEnd(10)} ${adim.ad}${adim.neden ? `\n                                          ${adim.neden}` : ""}`,
    );
  }
  console.log("");
  console.log(
    "Kuru çalıştırma: sunucuya bağlanılmadı, git'e dokunulmadı, durum dosyası yazılmadı.",
  );
};

const dosyalariListele = (klasor: string, onek = ""): string[] =>
  readdirSync(join(klasor, onek), { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((g) =>
      g.isDirectory() ? dosyalariListele(klasor, join(onek, g.name)) : [join(onek, g.name)],
    );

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

const demolarKlasoru = join(kok, "cekirdek", "demolar");
const demolar = () =>
  readdirSync(demolarKlasoru, { withFileTypes: true })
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
  if (!dosya)
    throw new Error("Kullanım: pnpm yeni-site-kur <cevap dosyası> [--onay=<adım>] [--bastan]");
  const kuru = argumanlar.includes("--kuru");
  if (!kuru && git(["rev-parse", "--abbrev-ref", "HEAD"]) !== "main") {
    throw new Error("Komut ana klasörün main dalında çalışır.");
  }
  const onaylar = argumanlar.filter((a) => a.startsWith("--onay=")).map((a) => a.slice(7));
  for (const onay of onaylar) {
    if (!kurulusAdimlari.some((a) => a.kod === onay))
      throw new Error(`Tarifte böyle adım yok: ${onay}`);
  }
  const cevap = cevaplariOku(dosya);
  const kodAdi = kodAdiOnerisi(cevap);
  const b: Baglam = {
    cevap,
    kodAdi,
    kopya: join(kok, ".claude", "worktrees", `site-${kodAdi}`),
    dal: `site-${kodAdi}`,
    durum: { ozet: cevapOzeti(cevap), yapilan: [] },
    durumuYaz: () => {
      mkdirSync(durumKlasoru, { recursive: true });
      writeFileSync(durumDosyasi(kodAdi), `${JSON.stringify(b.durum, null, 2)}\n`);
    },
  };
  let onceki = durumuOku(kodAdi);
  // Cevaplar gönderimden önce değiştiyse istenirse baştan: komutun kendi çalışma kopyası, dalı ve durumu silinir.
  if (argumanlar.includes("--bastan") && !kuru) {
    if (onceki?.kayit !== undefined) {
      throw new Error("Site gönderildi: baştan kurulmaz. Kaldırmak için pnpm site-kaldir.");
    }
    if (existsSync(b.kopya)) git(["worktree", "remove", "--force", b.kopya]);
    if (dalVar(b.dal)) git(["branch", "-D", b.dal]);
    rmSync(durumDosyasi(kodAdi), { force: true });
    onceki = undefined;
    console.log(`baştan      ${kodAdi}: çalışma kopyası, dal ve durum silindi`);
  }
  if (onceki !== undefined) b.durum = onceki;
  const numaralar = projedekiKodAdlari().numaralar;
  const hatalar = cevapHatalari(cevap, {
    // Kod adı kendi adımı yapılana kadar denetlenir: sonra klasör ve numara bu sitenindir.
    proje: onceki?.yapilan.includes("kod-adi")
      ? { siteler: [], numaralar: {} }
      : projedekiKodAdlari(),
    demolar: demolar(),
    eklentiKodlari,
    eklentiTarifleri: eklentiTarifleri(),
    logoVar: existsSync,
    cekirdekSurumu,
  });
  // Site klasörü yazılmadan önce bütün doğrulama geçici bir yerde: hata numara ve çalışma kopyasından önce çıkar.
  if (hatalar.length === 0 && !onceki?.yapilan.includes("site-klasoru")) {
    hatalar.push(...onDogrulama(cevap, cekirdekSurumu, numaralar, demolarKlasoru));
  }
  if (hatalar.length > 0) throw new Error(`Cevaplar geçersiz:\n  ${hatalar.join("\n  ")}`);
  const girdi = kurulusGirdisi(cevap, cekirdekSurumu);
  for (const satir of ozetMetni(cevap, girdi, numaralar[kodAdi] ?? yeniSiteNumarasi(numaralar))) {
    console.log(satir);
  }
  if (kuru) {
    kuruCalis(cevap, kodAdi, numaralar);
    return;
  }
  // Davetin süresi dolunca (3 gün) yenilenir: bekleyen davet geri alınır, yenisi hazırlanır (karar 0212).
  if (argumanlar.includes("--davet-yenile")) {
    if (!b.durum.yapilan.includes("sahip-daveti")) {
      throw new Error(
        "Davet henüz hazırlanmadı: komut kurulumla sürer, davet-yenile kurulumdan sonradır.",
      );
    }
    await yurutuculer["sahip-daveti"](b);
    return;
  }
  for (;;) {
    const siradaki = siradakiAdim(cevap, b.durum, onaylar);
    if (siradaki.tur === "ozet-tutmuyor") {
      throw new Error(
        siradaki.gonderildi
          ? `Cevaplar ${durumDosyasi(kodAdi)} yazıldığından beri değişti ve site gönderildi: aynı cevaplarla sürülür.`
          : `Cevaplar değişti, site henüz gönderilmedi: baştan kurmak için --bastan ile çalıştırın.`,
      );
    }
    if (siradaki.tur === "bitti") {
      console.log(`bitti       ${kodAdi}: bütün adımlar yapıldı (https://${denemeAdresi(kodAdi)})`);
      return;
    }
    const { adim } = siradaki;
    if (siradaki.tur === "onay-gerekli") {
      console.log(`DURDU       ${adim.kod}: ${adim.ad}`);
      if (adim.geriAlinamaz) console.log(`            geri alınamaz: ${adim.geriAlis}`);
      if (adim.etkiler) console.log(`            başka siteleri etkiler: ${adim.etkiler}`);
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
      "Düzeltmeden sonra yeniden çalıştırılır; yapılmış adımlar durum dosyasındadır, yeniden yapılmaz.",
    );
    process.exitCode = 1;
  }
}
