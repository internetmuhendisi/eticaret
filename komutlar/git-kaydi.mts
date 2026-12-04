// Komutların git işleri (kart 0350'den ayrıldı, kart 0403): bir dalın çalışma kopyasında yapılan değişikliği kaydedip
// ana dala almak, göndermek ve kaydın kontrol hattını beklemek. Yeni site kurma ve site güncelleme komutları kullanır.
// Her alt adım git'in hâli ölçülerek yapılır ya da atlanır (kayitIslemleri): yarıda kalan iş kaldığı yerden sürer.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { hatSonucunuOku } from "./hat-sonucu.mts";
import { kok } from "./sunucu.mts";
import { kayitIslemleri } from "./yeni-site.mts";

export const calistir = (komut: string, argumanlar: string[], cwd = kok): void => {
  const sonuc = spawnSync(komut, argumanlar, { cwd, stdio: "inherit" });
  if (sonuc.status !== 0) {
    throw new Error(`${komut} ${argumanlar.join(" ")} geçmedi (çıkış ${sonuc.status ?? "yok"}).`);
  }
};
export const git = (argumanlar: string[], cwd = kok): string => {
  const sonuc = spawnSync("git", argumanlar, { cwd, encoding: "utf8" });
  if (sonuc.status !== 0) throw new Error(`git ${argumanlar.join(" ")}: ${sonuc.stderr.trim()}`);
  return sonuc.stdout.trim();
};
export const gitGecti = (argumanlar: string[], cwd = kok): boolean =>
  spawnSync("git", argumanlar, { cwd, encoding: "utf8" }).status === 0;
export const anaTemiz = () => git(["status", "--porcelain"]) === "";
export const dalVar = (dal: string) =>
  gitGecti(["rev-parse", "--verify", "--quiet", `refs/heads/${dal}`]);
export const iceriyor = (ata: string, uc: string) =>
  gitGecti(["merge-base", "--is-ancestor", ata, uc]);

export type KayitHedefi = {
  // Değişikliğin yazıldığı çalışma kopyası ve dalı.
  kopya: string;
  dal: string;
  // Kayda eklenen yollar (kopyaya göre); kayıttan önce projenin biçimleyicisinden geçer (kayıt öncesi kontrol
  // biçimi denetler).
  dosyalar: string[];
  mesaj: string;
};

// Kayıt, ana dala alma ve gönderme; gönderilen kaydın kimliğini döndürür.
export const kaydetVeGonder = (h: KayitHedefi): string => {
  const var_ = dalVar(h.dal);
  // Dal ana dala alınmadıysa işler kopyada yapılır (yeniden temele alma ana klasörün dalını değiştirmesin): kopya
  // kaldırılmışsa dalıyla yeniden açılır.
  if (var_ && !existsSync(h.kopya) && !iceriyor(h.dal, "HEAD")) {
    git(["worktree", "add", h.kopya, h.dal]);
  }
  const kopyaVar = existsSync(h.kopya);
  const islemler = kayitIslemleri({
    anaDalAdi: git(["rev-parse", "--abbrev-ref", "HEAD"]),
    anaTemiz: anaTemiz(),
    kopyaVar,
    kopyadaDegisiklik: kopyaVar && git(["status", "--porcelain"], h.kopya) !== "",
    dalVar: var_,
    anaDalDalinAtasi: var_ && iceriyor("HEAD", h.dal),
    anaDalDaliIceriyor: var_ ? iceriyor(h.dal, "HEAD") : true,
    uzakAnaDaliIceriyor:
      gitGecti(["fetch", "--quiet", "origin", "main"]) && iceriyor("HEAD", "origin/main"),
  });
  if ("hata" in islemler) throw new Error(islemler.hata);
  for (const islem of islemler) {
    console.log(`git         ${islem}`);
    if (islem === "kaydet") {
      calistir("pnpm", ["exec", "biome", "format", "--write", ...h.dosyalar], h.kopya);
      git(["add", ...h.dosyalar], h.kopya);
      git(["commit", "-m", h.mesaj], h.kopya);
    } else if (islem === "yeniden-temele-al") {
      git(["rebase", "main"], h.kopya);
    } else if (islem === "ana-dala-al") {
      git(["merge", "--ff-only", h.dal]);
    } else if (islem === "gonder") {
      git(["push", "origin", "main"]);
    } else if (islem === "kopyayi-kaldir") {
      git(["worktree", "remove", h.kopya]);
    } else {
      git(["branch", "-d", h.dal]);
    }
  }
  return git(["rev-parse", "HEAD"]);
};

// Gönderilen kaydın hattı: yeşilse biter. Kırmızıysa ve ana dal kaydı içeriyorsa ana dalın hattıyla sürer (düzeltme
// ana dala alınıp gönderilmiştir; yayın HEAD'den yapılır): sürülen kayıt döner.
export type HatAdimi = { tur: "bitti"; kayit: string } | { tur: "bekle"; neden: string };
export const hattiBekle = (kayit: string): HatAdimi => {
  const hat = hatSonucunuOku(kayit);
  if (hat.yesil) return { tur: "bitti", kayit };
  if (hat.bekleniyor) return { tur: "bekle", neden: hat.neden };
  const bas = git(["rev-parse", "HEAD"]);
  if (bas !== kayit && iceriyor(kayit, bas)) {
    const yeni = hatSonucunuOku(bas);
    if (yeni.yesil) return { tur: "bitti", kayit: bas };
    if (yeni.bekleniyor) return { tur: "bekle", neden: yeni.neden };
  }
  throw new Error(
    `${hat.neden}\nDüzeltme ana dala alınıp gönderildikten sonra komut ana dalın hattıyla sürer.`,
  );
};
