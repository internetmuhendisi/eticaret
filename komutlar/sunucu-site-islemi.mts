// Yayındaki sitede sitenin klasörünü isteyen yönetici işlemleri (kart 0350, karar 0212): mağaza sahibinin daveti ve
// demo içe aktarma. Sunucudaki yönetici aracını (cekirdek/moduller/ekip/sunucuda-yonetici.ts) geçici kutuda, yayının
// site klasörü ve demo paketleri bağlanarak çalıştırır (sunucu-yonetici.mts, siteliYoneticiBetigi).
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { siteKlasorunuDogrula } from "../cekirdek/ayar-semasi/site-klasoru.ts";
import { siteNumarasiAl } from "./gizli-bilgi.mts";
import { yayindakiSiteleriOku, yayinOrtami } from "./on-kapi.mts";
import { kayitlariOku, sshKomutu } from "./sunucu.mts";
import {
  acilisOlcumunuOku,
  bilinenSonucunuOku,
  davetBaglantisiniOku,
  demoDurumunuOku,
  iceAktarmaKimliginiOku,
  kayitsizDurumunuOku,
  type SiteliIslem,
  siteliYoneticiBetigi,
  surumBildirimiSonucunuOku,
} from "./sunucu-yonetici.mts";
import { sunucuDosyaKlasoru, yayinGoruntusu, yayinKlasoru } from "./yayin.mts";

// Davet bağlantısı ekrana değil buraya yazılır (yalnız bu kullanıcı okur): komutu Claude çalıştırdığında bağlantı
// onun çıktısına düşmesin diye. Altyapı sahibi bağlantıyı mağaza sahibine iletir ve dosyayı siler.
export const davetKlasoru = join(homedir(), ".altyapi", "davet");

const siteliIslem = (klasor: string, girdi: SiteliIslem): { stdout: string; stderr: string } => {
  const sonuc = siteKlasorunuDogrula(klasor);
  if (!sonuc.gecerli) throw new Error(`${klasor} geçersiz:\n  ${sonuc.hatalar.join("\n  ")}`);
  const { kodAdi } = sonuc.site.kimlik;
  const [sunucu] = kayitlariOku();
  if (!sunucu) throw new Error("sunucu/sunucular.json'da sunucu yok.");
  const no = yayindakiSiteleriOku(sunucu.ipv4)[kodAdi];
  if (no === undefined) throw new Error(`${kodAdi} yayında değil. Önce: pnpm yayinla`);
  const betik = siteliYoneticiBetigi(
    girdi,
    yayinOrtami,
    kodAdi,
    siteNumarasiAl(kodAdi),
    yayinGoruntusu(yayinOrtami, kodAdi, no),
    `${yayinKlasoru(yayinOrtami, kodAdi)}/${no}`,
    sunucuDosyaKlasoru(yayinOrtami, kodAdi),
  );
  const kutu = sshKomutu(sunucu.ipv4, betik);
  return { stdout: kutu.stdout, stderr: kutu.stderr };
};

// Mağaza sahibinin davetini hazırlar ya da yeniler; bağlantıyı 0600 yeni dosyaya yazar ve dosyanın yolunu döndürür.
export const sahipDavetiHazirla = (
  klasor: string,
  girdi: { gonderen: string; eposta: string; ad: string },
  dosya: string,
): { dosya: string; yenilendi: boolean } => {
  const kutu = siteliIslem(klasor, { islem: "sahip-davet", ...girdi });
  // Bağlantı çıktıysa davet hazırlanmıştır: bağlantı sonra kopmuş olsa da yazılır, yoksa kaybolurdu.
  const baglanti = davetBaglantisiniOku(kutu.stdout);
  if (baglanti === null) throw new Error(kutu.stderr.trim() || "Davet hazırlanamadı.");
  mkdirSync(dirname(dosya), { recursive: true, mode: 0o700 });
  // "wx": var olan dosyanın üzerine yazılmaz.
  writeFileSync(dosya, `${baglanti}\n`, { mode: 0o600, flag: "wx" });
  return { dosya, yenilendi: /^davet yenilendi$/m.test(kutu.stdout) };
};

// Demolar ekranının içe aktarmasını ister; içe aktarmanın kimliğini döndürür. İşi sitenin arka plan kutusu yapar.
export const demoIceAktarmaIste = (
  klasor: string,
  girdi: { isteyen: string; demo: string; ornekVeri: boolean; temaDegissin: boolean },
): string => {
  const kutu = siteliIslem(klasor, { islem: "demo-iste", ...girdi });
  const kimlik = iceAktarmaKimliginiOku(kutu.stdout);
  if (kimlik === null) throw new Error(kutu.stderr.trim() || "Demo içe aktarma istenemedi.");
  return kimlik;
};

export const demoIceAktarmaDurumu = (
  klasor: string,
  kimlik: string,
): { durum: string; hata?: string } => {
  const kutu = siteliIslem(klasor, { islem: "demo-durum", kimlik });
  const durum = demoDurumunuOku(kutu.stdout);
  if (durum === null)
    throw new Error(kutu.stderr.trim() || "Demo içe aktarmanın durumu okunamadı.");
  return durum;
};

// Güncellemeden sonra mağaza sahibine sürüm bildirimi (kart 0403, karar 0246): yazıldıysa "yazildi", aradaki
// sürümlerin hiçbiri görünür değilse "gorunur-degil" döner.
export const surumBildirimiGonder = (klasor: string, eski: string): string => {
  const kutu = siteliIslem(klasor, { islem: "surum-bildirimi", eski });
  const sonuc = surumBildirimiSonucunuOku(kutu.stdout);
  if (sonuc === null) throw new Error(kutu.stderr.trim() || "Sürüm bildirimi yazılamadı.");
  return sonuc;
};

// Açılış kontrolünün sitedeki ölçümü (kart 0374): salt okunur. Ölçülemezse nedeni döner.
export const acilisOlcumuIste = (klasor: string): { olcum: unknown } | { hata: string } => {
  let kutu: { stdout: string; stderr: string };
  try {
    kutu = siteliIslem(klasor, { islem: "acilis-durumu" });
  } catch (hata) {
    // Yayında olmayan site ya da bağlanamayan sunucu: öteki maddeler yine ölçülür.
    return { hata: (hata as Error).message };
  }
  const olcum = acilisOlcumunuOku(kutu.stdout);
  return olcum === null ? { hata: kutu.stderr.trim() || "ölçüm okunamadı" } : { olcum };
};

// Sitenin kayıtsız dosyaları (kart 0416, karar 0247): yeni ve bilinen sayısı. Hiçbir şey yazmaz.
export const kayitsizDurumu = (klasor: string): { yeni: number; bilinen: number } => {
  const kutu = siteliIslem(klasor, { islem: "kayitsiz-durum" });
  const durum = kayitsizDurumunuOku(kutu.stdout);
  if (durum === null) throw new Error(kutu.stderr.trim() || "Kayıtsız dosyalar okunamadı.");
  return durum;
};

// O anki yeni kayıtsız dosyaların hepsini nedeniyle bilinen sayar; sayı görülenle tutmazsa hiçbir şey yazılmaz.
export const kayitsizlariBilinenYapIste = (
  klasor: string,
  girdi: { sayi: number; neden: string },
): { tamam: true; eklenen: number } | { tamam: false; kayitsiz: number } => {
  const kutu = siteliIslem(klasor, { islem: "kayitsiz-bilinen", ...girdi });
  const sonuc = bilinenSonucunuOku(kutu.stdout);
  if (sonuc === null)
    throw new Error(kutu.stderr.trim() || "Kayıtsız dosyalar bilinen yapılamadı.");
  return sonuc;
};
