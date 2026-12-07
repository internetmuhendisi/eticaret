// Sunucunun kurulması ve denetlenmesi (kart 0018, karar 0030). Kurma (sunucu-kur.mts) ve denetleme
// (sunucu-denetle.mts) komutları bu dosyayı kullanır.
//
// - Sunucunun boyutu, yeri ve açık kapıları yalnız burada tanımlıdır.
// - Hetzner anahtarı yalnız .env'deki HETZNER_ANAHTARI'ndan okunur, ekrana ve dosyaya yazılmaz.
// - Giriş anahtarı bilgisayarda ~/.ssh altında durur, proje klasörüne girmez.
// - Kurulan sunucunun gizli olmayan bilgileri sunucu/sunucular.json dosyasına yazılır.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

export const kok = join(import.meta.dirname, "..");
const envYolu = join(kok, ".env");
export const ilkAcilisDosyasi = join(kok, "sunucu", "kurulum", "ilk-acilis.yaml");
export const kayitDosyasi = join(kok, "sunucu", "sunucular.json");

// Sunucunun tanımı. Boyut: site başına yarım GB tahminiyle 8 GB, yaklaşık 10 site (karar 0030).
export type SunucuTanimi = {
  ad: string;
  tip: string;
  konum: string;
  ulke: string;
  imaj: string;
  duvarAdi: string;
  anahtarAdi: string;
  kullanici: string;
  // Dışarıya açık kapılar: dıştaki duvar ve içerideki duvar (ufw) yalnız bunlara izin verir.
  kapilar: readonly number[];
  // Silme koruması varsayılan açıktır; yalnız prova bitince kaldırılan geçici sunucu kapatır (kart 0445).
  silmeKorumasi?: boolean;
};

export const sunucuTanimi = {
  ad: "altyapi-1",
  tip: "cx33",
  konum: "fsn1",
  ulke: "DE",
  imaj: "ubuntu-24.04",
  duvarAdi: "altyapi-duvar",
  anahtarAdi: "altyapi-giris",
  kullanici: "yonetici",
  kapilar: [22, 80, 443],
} as const satisfies SunucuTanimi;

// Prova sunucusu (kart 0411, karar 0248): sitelerin açma anahtarlarını tutar, yedekleri açıp sınar. Ana sunucudan ayrı
// veri merkezinde, en küçük boyutta (kullanıcı onayı: cx23, aylık 6,49 €). Dışarıdan yalnız ssh; hiçbir hizmet
// dinlemez. Giriş anahtarı ana sunucununkiyle aynıdır (bilgisayardadır, sunucularda değil).
export const provaSunucusuTanimi = {
  ad: "altyapi-prova-1",
  tip: "cx23",
  konum: "nbg1",
  ulke: "DE",
  imaj: "ubuntu-24.04",
  duvarAdi: "altyapi-prova-duvar",
  anahtarAdi: "altyapi-giris",
  kullanici: "yonetici",
  kapilar: [22],
} as const satisfies SunucuTanimi;

// Prova sunucusunun denetim ölçümlerinin öneki: yayın komutları bu satırlarda durmaz (on-kapi.mts,
// yayiniDurdurmayanSatir; sahip-paneli-yayinla.mts).
export const provaOlcumOneki = "prova sunucusu";

// Dışarıya açık olan kapılar. Bunlar dışında her kapı dıştaki duvarda yanıtsız kalmalıdır.
export const acikKapilar = sunucuTanimi.kapilar;
export const yonetimKapisi = 22;

// Dıştaki duvarın kuralları: yalnız gereken kapılar, her yerden. Kurma komutu duvarı her
// çalışmada bu kurallara eşitler (elle eklenmiş kural silinir), denetim de bunlarla karşılaştırır.
export const duvarKurallariniKur = (kapilar: readonly number[]) =>
  kapilar.map((kapi) => ({
    direction: "in",
    protocol: "tcp",
    port: String(kapi),
    source_ips: ["0.0.0.0/0", "::/0"],
  }));
export const duvarKurallari = duvarKurallariniKur(acikKapilar);

export type DuvarKurali = {
  direction: string;
  protocol: string;
  port?: string | null;
  source_ips?: string[];
};

// Bir duvarın kuralları yalnız gereken kurallardan oluşuyorsa boş liste döner.
export const fazlaKurallar = (
  kurallar: DuvarKurali[],
  kapilar: readonly number[] = acikKapilar,
): string[] => {
  const izinli = new Set(
    duvarKurallariniKur(kapilar).map((k) => `${k.direction} ${k.protocol} ${k.port}`),
  );
  return kurallar
    .map((k) => `${k.direction} ${k.protocol} ${k.port ?? "hepsi"}`)
    .filter((k) => !izinli.has(k));
};

// Bekleyen yeniden başlatma gece kendiliğinden yapılır (karar 0030); iki günden eskisi kırmızıdır.
export const yenidenBaslatmaSiniri = 2 * 24 * 60 * 60;

export const girisAnahtari = join(homedir(), ".ssh", "altyapi_sunucu");

// --- Hetzner ---

const hetznerAnahtarAdi = "HETZNER_ANAHTARI";

const hetznerAnahtari = (): string => {
  const deger = existsSync(envYolu)
    ? (parseEnv(readFileSync(envYolu, "utf8")) as Record<string, string | undefined>)[
        hetznerAnahtarAdi
      ]
    : undefined;
  if (!deger) {
    throw new Error(
      `.env dosyasında ${hetznerAnahtarAdi} yok. Biçimi .env.example dosyasında yazar.`,
    );
  }
  return deger;
};

// Hetzner'in geçici hataları (502, 503, 504) okuma isteklerinde birkaç kez yeniden denenir.
// Değiştiren istek yeniden gönderilmez: iki kez uygulanabilir.
const geciciHatalar = new Set([502, 503, 504]);
const yenidenDenemeSureleri = [2000, 5000, 10_000];

// --- Test sürecinin koruması (kart 0454) ---
// 2026-12-07'de bir birim testi ana sunucunun ön kapısını sitesiz kurdu, iki site 4 dakika açılmadı. Test sürecinde
// (Vitest ya da Playwright; alt süreçler ortamı devralır) sunucuya giden her yol durur:
// - ssh yalnız PATH'in başındaki "ssh" testin bildirdiği, geçici klasörün altındaki sahte klasördeyse
//   (ALTYAPI_SAHTE_SSH) açılır;
// - Hetzner ve Cloudflare'e hiç istek gitmez.
// Komutların kendi davranışı değişmez: test dışında iki işlev de hiçbir şey yapmaz.
export const sahteSshDegiskeni = "ALTYAPI_SAHTE_SSH";
export const testSureciMi = (ortam: Record<string, string | undefined> = process.env): boolean =>
  ortam["VITEST"] !== undefined || ortam["TEST_WORKER_INDEX"] !== undefined;

export const sunucuyaBaglantiEngeli = (
  ortam: Record<string, string | undefined> = process.env,
): string | undefined => {
  if (!testSureciMi(ortam)) return undefined;
  const sahte = ortam[sahteSshDegiskeni];
  const ilk = (ortam["PATH"] ?? "")
    .split(":")
    .find((klasor) => klasor !== "" && existsSync(join(klasor, "ssh")));
  // Sahte klasör geçici klasörün altındadır: gerçek ssh'ın klasörü (/usr/bin) sahte diye bildirilemez.
  const gecici = `${realpathSync(tmpdir())}/`;
  const sahteGecici =
    sahte !== undefined &&
    sahte !== "" &&
    existsSync(sahte) &&
    realpathSync(sahte).startsWith(gecici);
  if (sahteGecici && ilk === sahte) return undefined;
  return `Test sürecinde sunucuya bağlanılmaz (kart 0454): sahte ssh ${sahteSshDegiskeni} klasöründe ve PATH'in başında olmalı.`;
};

export const disApiEngeli = (
  ortam: Record<string, string | undefined> = process.env,
): string | undefined =>
  testSureciMi(ortam)
    ? "Test sürecinde Hetzner ve Cloudflare'e istek gitmez (kart 0454)."
    : undefined;

// ssh açan her yer bunu çağırır (tarama: komutlar/testler/sunucuya-baglanti.test.ts).
export const sunucuyaBaglanabilir = (): void => {
  const engel = sunucuyaBaglantiEngeli();
  if (engel) throw new Error(engel);
};

export const hetzner = async <T,>(
  yol: string,
  { yontem = "GET", govde }: { yontem?: string; govde?: unknown } = {},
): Promise<T> => {
  const engel = disApiEngeli();
  if (engel) throw new Error(engel);
  const iste = () =>
    fetch(`https://api.hetzner.cloud/v1${yol}`, {
      method: yontem,
      headers: {
        Authorization: `Bearer ${hetznerAnahtari()}`,
        ...(govde === undefined ? {} : { "Content-Type": "application/json" }),
      },
      ...(govde === undefined ? {} : { body: JSON.stringify(govde) }),
    });
  let yanit = await iste();
  for (const sure of yontem === "GET" ? yenidenDenemeSureleri : []) {
    if (!geciciHatalar.has(yanit.status)) break;
    await new Promise((bitti) => setTimeout(bitti, sure));
    yanit = await iste();
  }
  const metin = await yanit.text();
  const veri = metin ? JSON.parse(metin) : {};
  if (!yanit.ok) {
    const hata = (veri as { error?: { code?: string; message?: string } }).error;
    throw new Error(
      `Hetzner ${yontem} ${yol} reddetti (${yanit.status}): ${hata?.code ?? ""} ${hata?.message ?? ""}`,
    );
  }
  return veri as T;
};

// Duvar kuralı değişince Hetzner duvarı bir süre "pending" gösterir; kurma ve denetim
// duvarın uygulanmasını bekler. En fazla iki dakika sonra son durum döner.
export const duvarUygulanmasiniBekle = async (
  sunucuNumarasi: number,
): Promise<{ id: number; status: string }[]> => {
  for (let deneme = 0; ; deneme++) {
    const { server } = await hetzner<{
      server: { public_net: { firewalls: { id: number; status: string }[] } };
    }>(`/servers/${sunucuNumarasi}`);
    const duvarlar = server.public_net.firewalls;
    // Boş liste "uygulandı" sayılmaz: yeni bağlanan duvar listede biraz geç görünür.
    const uygulandi = duvarlar.length > 0 && duvarlar.every((d) => d.status === "applied");
    if (uygulandi || deneme >= 40) return duvarlar;
    await new Promise((bitti) => setTimeout(bitti, 3000));
  }
};

// --- Kayıt ---

export type SunucuKaydi = {
  ad: string;
  hetzner_numarasi: number;
  tip: string;
  veri_merkezi: string;
  sehir: string;
  ulke: string;
  imaj: string;
  ipv4: string;
  ipv6: string;
  ipv6_agi: string;
  kullanici: string;
  acilis: string;
};

// Prova sunucusunun kaydı ayrı dosyadadır (kart 0411): sunucu/sunucular.json yalnız ana sunucuyu taşır, komutlar onun
// ilk satırını ana sunucu sayar.
export const provaKayitDosyasi = join(kok, "sunucu", "prova-sunucusu.json");

// Felaket provasının kipi (kart 0445). Kip açıkken komutların varsayılan sunucu kaydı felaket sunucusununkidir: var olan
// komutlar (yayın, gizli bilgi, veritabanı) kayıttaki ilk sunucuyu ana sunucu sayar, provada ana sunucuya hiç
// ulaşmasınlar. Ana sunucunun kaydına yalnız açıkça dosya verilerek (anaSunucuKayitlari) bakılır.
export const felaketProvasiDegiskeni = "ALTYAPI_FELAKET_PROVASI";
export const felaketProvasiMi = process.env[felaketProvasiDegiskeni] === "1";
export const varsayilanKayitDosyasi = (provaMi = felaketProvasiMi): string =>
  provaMi ? felaketKayitDosyasi : kayitDosyasi;

export const kayitlariOku = (dosya = varsayilanKayitDosyasi()): SunucuKaydi[] =>
  existsSync(dosya) ? (JSON.parse(readFileSync(dosya, "utf8")) as SunucuKaydi[]) : [];

export const anaSunucuKayitlari = (): SunucuKaydi[] => kayitlariOku(kayitDosyasi);

export const kaydiYaz = (kayit: SunucuKaydi, dosya = varsayilanKayitDosyasi()): void => {
  const oteki = kayitlariOku(dosya).filter((k) => k.ad !== kayit.ad);
  writeFileSync(dosya, `${JSON.stringify([...oteki, kayit], null, 2)}\n`);
};

// Yedeklerden kurulan sunucunun adları ve kaydı (kart 0445): ana sunucunun kaydına yazılmaz (felaket-kurulumu.mts).
export const felaketSunucuAdlari = {
  prova: "altyapi-felaket-prova-1",
  gercek: "altyapi-2",
} as const;
export const felaketKayitDosyasi = join(kok, "sunucu", "felaket-sunucusu.json");

export const kayitDosyasiniSec = (t: SunucuTanimi): string =>
  t.ad === provaSunucusuTanimi.ad
    ? provaKayitDosyasi
    : (Object.values(felaketSunucuAdlari) as string[]).includes(t.ad)
      ? felaketKayitDosyasi
      : kayitDosyasi;

// --- Giriş anahtarı ---

export const girisAnahtariniHazirla = (): string => {
  if (!existsSync(girisAnahtari)) {
    mkdirSync(join(homedir(), ".ssh"), { recursive: true, mode: 0o700 });
    const sonuc = spawnSync(
      "ssh-keygen",
      ["-t", "ed25519", "-N", "", "-C", sunucuTanimi.anahtarAdi, "-f", girisAnahtari],
      { stdio: ["ignore", "ignore", "inherit"] },
    );
    if (sonuc.status !== 0) throw new Error("Giriş anahtarı üretilemedi.");
    console.log(`üretildi    giriş anahtarı ${girisAnahtari}`);
  }
  return readFileSync(`${girisAnahtari}.pub`, "utf8").trim();
};

export const anahtarYeri = "__GIRIS_ANAHTARI__";

export const kapilarYeri = "__ACIK_KAPILAR__";

export const ilkAcilisAyari = (
  acikAnahtar: string,
  kapilar: readonly number[] = acikKapilar,
): string => {
  if (!/^ssh-ed25519 [A-Za-z0-9+/=]+( \S+)?$/.test(acikAnahtar)) {
    throw new Error("Açık giriş anahtarı beklenen biçimde değil.");
  }
  if (
    !kapilar.includes(yonetimKapisi) ||
    !kapilar.every((k) => Number.isInteger(k) && k > 0 && k < 65536)
  ) {
    throw new Error("Açık kapılar geçersiz: ssh kapısı listede olmalı.");
  }
  const ayar = readFileSync(ilkAcilisDosyasi, "utf8");
  for (const yer of [anahtarYeri, kapilarYeri]) {
    if (ayar.split(yer).length !== 2)
      throw new Error(`İlk açılış ayarında ${yer} tam bir kez geçmeli.`);
  }
  // İşlevle verilir: anahtardaki "$&" gibi kalıplar özel anlam taşımaz.
  return ayar
    .replace(anahtarYeri, () => acikAnahtar)
    .replace(kapilarYeri, () => kapilar.map((k) => `ufw allow ${k}/tcp`).join(" && "));
};

// Hetzner sunucuya bir IPv6 ağı (/64) verir; sunucunun adresi o ağın ::1'idir.
export const ipv6Adresi = (ag: string): string => {
  const onek = ag.match(/^([0-9a-f:]+)::\/64$/i)?.[1];
  if (!onek) throw new Error(`Beklenmeyen IPv6 ağı: ${ag}`);
  return `${onek}::1`;
};

// --- ssh ---

// Bilinen sunucu dosyası proje dışındadır ve yalnız bu sunucular içindir.
const bilinenSunucular = join(homedir(), ".ssh", "altyapi_bilinen_sunucular");

// Yeni açılan bir sunucu eski bir sunucunun adresini alabilir; eski sunucu anahtarı unutulur.
export const bilinenSunucuyuUnut = (adres: string): void => {
  if (existsSync(bilinenSunucular)) {
    spawnSync("ssh-keygen", ["-R", adres, "-f", bilinenSunucular], { stdio: "ignore" });
  }
};

export const sshSecenekleri = [
  "-o",
  "BatchMode=yes",
  "-o",
  "ConnectTimeout=10",
  "-o",
  `UserKnownHostsFile=${bilinenSunucular}`,
  "-o",
  "StrictHostKeyChecking=accept-new",
];

export const sshKomutu = (
  adres: string,
  komut: string,
  {
    kullanici = sunucuTanimi.kullanici as string,
    ek = [] as string[],
    girdi = undefined as string | Buffer | undefined,
    // Varsayılan iki dakika; uzun işler (deneme, kayıt araması) kendi süresini verir.
    sure = 120_000,
  } = {},
) => {
  sunucuyaBaglanabilir();
  return spawnSync(
    "ssh",
    [
      ...sshSecenekleri,
      "-i",
      girisAnahtari,
      "-o",
      "IdentitiesOnly=yes",
      ...ek,
      `${kullanici}@${adres}`,
      komut,
    ],
    // Girdi verilmezse ssh standart girdiyi okumaz (betik girdiden gönderilince karışmasın).
    { encoding: "utf8", timeout: sure, input: girdi ?? "", maxBuffer: 64 * 2 ** 20 },
  );
};

// --- Denetimin karar kuralları (testleri: komutlar/testler/sunucu.test.ts) ---

// ssh -v çıktısındaki "Authentications that can continue: publickey,password" satırını okur.
export const girisYontemleri = (sshCiktisi: string): string[] | undefined => {
  const satir = sshCiktisi.match(/Authentications that can continue: ([\w,-]+)/);
  return satir?.[1]?.split(",");
};

export const yalnizAnahtarla = (yontemler: string[] | undefined): boolean =>
  yontemler !== undefined && yontemler.length > 0 && yontemler.every((y) => y === "publickey");

// "hata": bağlantı denemesi ağ hatasıyla bitti (ağ yok, adres ulaşılamaz, dosya sınırı...).
// Bu durumda kapı hakkında bir şey bilinmez, denetim kırmızıdır.
export type KapiDurumu = "acik" | "reddetti" | "yanitsiz" | "hata";

// Gereken kapılar dışında her kapı yanıtsız olmalı (dıştaki duvar düşürür).
// Yönetim kapısı açık olmalı; web kapıları henüz dinleyen yoksa reddedebilir.
export const kapiHatalari = (
  durumlar: Map<number, KapiDurumu>,
  kapilar: readonly number[] = acikKapilar,
): string[] => {
  const hatalar: string[] = [];
  const agHatasi = [...durumlar].filter(([, durum]) => durum === "hata").map(([kapi]) => kapi);
  if (agHatasi.length > 0) {
    hatalar.push(`${agHatasi.length} kapıda ağ hatası, sonuç güvenilmez (ilki ${agHatasi[0]})`);
  }
  for (const [kapi, durum] of durumlar) {
    if (durum === "hata") continue;
    const gerekli = kapilar.includes(kapi);
    if (!gerekli && durum !== "yanitsiz") hatalar.push(`${kapi} dışarıya açık (${durum})`);
    if (gerekli && durum === "yanitsiz") hatalar.push(`${kapi} duvarda kapalı, açık olmalı`);
  }
  if (durumlar.get(yonetimKapisi) !== "acik") {
    hatalar.push(
      `${yonetimKapisi} (yönetim girişi) açık değil (${durumlar.get(yonetimKapisi) ?? "bakılmadı"})`,
    );
  }
  return hatalar;
};
