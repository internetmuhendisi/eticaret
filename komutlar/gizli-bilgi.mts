// Gizli bilgilerin sunucuda saklanması (kart 0019, karar 0031). Komutlar (sunucu-gizli.mts,
// sunucu-gizli-denemesi.mts, sunucu-denetle.mts) ve ileride yayın komutu bu dosyayı kullanır.
//
// - Değer sunucuda üretilir, dosyada durur ve bilgisayara gelmez. Bu dosyadaki betikler değer
//   taşımaz; değeri sunucudaki kök kabuğu üretir ve doğrudan dosyaya yazar.
// - Yerleşim: /srv/altyapi/gizli/<ortam>/<kod adı>/<dosya>. Klasörler kök kullanıcıya aittir ve
//   yalnız ona açıktır (0700). Dosya, sitenin o ortamdaki kutu kullanıcısına aittir, yalnız o
//   okuyabilir (0400).
// - Kutuya Docker gizli bilgisi olarak salt okunur bağlanır (/run/secrets/<dosya>); uygulama
//   yolu <AD>_DOSYASI ortam değişkeninden öğrenir. Kutu yalnız kendi dosyalarını görür.
// - Her site her ortamda kendi kullanıcı numarasıyla çalışır. Yanlış bağlanmış bir dosyayı
//   bile başka sitenin kutusu okuyamaz.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  type DisaridanGizliBilgi,
  disaridanGizliBilgiler,
} from "../cekirdek/kayitlar/disaridan-gizli-bilgiler.ts";
import {
  dosyaEki,
  type GizliBilgi,
  gizliBilgiler,
  sahipAnaAnahtari,
  sahipDurumAnahtari,
} from "../cekirdek/kayitlar/gizli-bilgiler.ts";
import type { SiteOrtami } from "../cekirdek/kayitlar/site.ts";
import { siteVeritabaniAdi } from "../cekirdek/veritabani/baglanti.ts";
import {
  sahipAdi,
  sahipDenetimAnahtari,
  sahipEpostaAnahtari,
  sahipEpostaOlayAnahtari,
  sahipKullanicisi,
  sahipOrtami,
  sahipVeritabani,
} from "./sahip-paneli-adlari.mts";
import { guvenliOturum } from "./site-ust-bilgi.mts";

const kok = join(import.meta.dirname, "..");
export const siteKullanicilariDosyasi = join(kok, "sunucu", "site-kullanicilari.json");
export const gizliKok = "/srv/altyapi/gizli";

// Sunucudaki ortamlar ve kutu kullanıcı numaralarının tabanı. Geliştirme ortamı bilgisayardaki
// .env'dir, sunucuda yeri yoktur. Bir sitenin kullanıcı numarası: taban + sitenin numarası. Ortamların
// adları cekirdek/kayitlar/site.ts'tedir; eksik ya da fazla ad tür kontrolünde hatadır.
export const ortamlar = { deneme: 30000, canli: 20000 } as const satisfies Record<
  SiteOrtami,
  number
>;
export type Ortam = keyof typeof ortamlar;
const siteNumarasiSiniri = 9999;

export const ortamMi = (deger: string): deger is Ortam => Object.hasOwn(ortamlar, deger);

// Ortamın veritabanı yönetici şifresi (kart 0039, karar 0034): sitenin değil altyapının gizli
// bilgisidir, ortamın klasöründe ayrı bir klasörde durur. Klasörün adında iki tire yan yana
// geçer; hiçbir kod adı böyle olamaz (kimlik şeması). Dosya veritabanı kutusunun postgres
// kullanıcısına (70) aittir. Kutu tanımı: sunucu-veritabani.mts.
export const yoneticiGizliBilgisi = {
  klasor: "altyapi--veritabani",
  dosya: "yonetici_sifresi",
  sahip: 70,
} as const;

// Hata izleme aracının (Bugsink) gizli bilgileri (kart 0022, karar 0036): altyapınındır, ortamın
// klasöründe ayrı bir klasörde durur. İmza anahtarı ve yönetici şifresi kutunun bugsink
// kullanıcısına (14237, görüntüde ölçüldü: id bugsink) aittir; kutuya Docker gizli bilgisi
// olarak bağlanır. Yönetim ve okuma anahtarı (kart 0440, bekçilerin toplayıcısı) kök kullanıcıya aittir, kutuya bağlanmaz: komutlar onu
// sunucuda okuyup kutuya girdiden verir. Kutu tanımı: hata-izleme.mts.
export const hataIzlemeGizliBilgisi = {
  klasor: "altyapi--hata-izleme",
  dosyalar: {
    gizli_anahtar: 14237,
    yonetici_sifresi: 14237,
    yonetim_anahtari: 0,
    okuma_anahtari: 0,
  },
} as const;

// Yedek deposunun anahtarı (kart 0024, karar 0037): altyapınındır, kök kullanıcıya aittir, yedek işinin
// geçici kutusuna salt okunur bağlanır. Kurulum yeri: yedek.mts.
export const yedekDeposuGizliBilgisi = {
  klasor: "altyapi--yedek-deposu",
  dosya: "rclone.conf",
  sahip: 0,
} as const;

// Sahip panelinin ana anahtarı (kart 0399, karar 0239): kaydı cekirdek/kayitlar/gizli-bilgiler.ts'te.
export { sahipAnaAnahtari };

// Sahip panelinin gizli bilgileri (kart 0398, karar 0237): veritabanı adresi, iki aşamalı giriş anahtarı, ana anahtar
// (kart 0399), e-posta hizmeti anahtarı (kart 0400), denetimin rapor anahtarı (kart 0425) ve e-posta olaylarının
// imza anahtarı (kart 0430), kutunun kullanıcısına aittir. Kurulum yeri:
// sahip-paneli-yayini.mts, e-posta anahtarınınki sunucu-sahip-eposta-anahtari.mts.
const sahipGizliKlasoru = {
  [sahipAdi]: Object.fromEntries(
    [
      ...Object.values(gizliBilgiler),
      sahipAnaAnahtari,
      sahipEpostaAnahtari,
      sahipDenetimAnahtari,
      sahipEpostaOlayAnahtari,
    ].map(({ dosya }) => [dosya, sahipKullanicisi]),
  ),
};

// Altyapının gizli bilgi klasörleri: klasör adı → dosya adı → sahibin numarası.
const altyapiGizliKlasorleri: Record<string, Record<string, number>> = {
  ...sahipGizliKlasoru,
  [yoneticiGizliBilgisi.klasor]: { [yoneticiGizliBilgisi.dosya]: yoneticiGizliBilgisi.sahip },
  [hataIzlemeGizliBilgisi.klasor]: hataIzlemeGizliBilgisi.dosyalar,
  [yedekDeposuGizliBilgisi.klasor]: {
    [yedekDeposuGizliBilgisi.dosya]: yedekDeposuGizliBilgisi.sahip,
  },
};

const kodAdiKalibi = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const kodAdiniDenetle = (kodAdi: string): void => {
  if (!kodAdiKalibi.test(kodAdi)) throw new Error(`Geçersiz kod adı: ${kodAdi}`);
};

// --- Sitelerin numaraları (sunucu/site-kullanicilari.json) ---

type SiteNumaralari = Record<string, number>;

// Deneme komutlarının geçici siteleri bu numaraları kullanır; gerçek bir siteye verilmez.
// İkinci numara iki geçici siteyle çalışan yayın denemesi içindir (kart 0021).
export const denemeSiteNumarasi = siteNumarasiSiniri;
export const ikinciDenemeSiteNumarasi = siteNumarasiSiniri - 1;

// Numara dosyasının kuralları: geçerli kod adı, 1 ile 9997 arası tam sayı, her numara bir kez.
// İki dalda aynı numarayı alan iki site birleşince bu denetim durdurur (aynı kullanıcıyla
// çalışan iki site ikinci koruma katını kaybeder).
export const siteNumaralariHatalari = (numaralar: unknown): string[] => {
  if (typeof numaralar !== "object" || numaralar === null || Array.isArray(numaralar)) {
    return ["site numaraları bir nesne olmalı"];
  }
  const hatalar: string[] = [];
  const gorulen = new Map<unknown, string>();
  for (const [kodAdi, numara] of Object.entries(numaralar)) {
    if (!kodAdiKalibi.test(kodAdi)) hatalar.push(`geçersiz kod adı: ${kodAdi}`);
    if (!Number.isInteger(numara) || numara < 1 || numara >= ikinciDenemeSiteNumarasi) {
      hatalar.push(`${kodAdi}: geçersiz numara ${String(numara)}`);
    }
    const oteki = gorulen.get(numara);
    if (oteki) hatalar.push(`${kodAdi} ile ${oteki} aynı numarayı taşıyor: ${String(numara)}`);
    gorulen.set(numara, kodAdi);
  }
  return hatalar;
};

export const siteNumaralariniOku = (): SiteNumaralari => {
  const numaralar: unknown = JSON.parse(readFileSync(siteKullanicilariDosyasi, "utf8"));
  const hatalar = siteNumaralariHatalari(numaralar);
  if (hatalar.length > 0) {
    throw new Error(`sunucu/site-kullanicilari.json bozuk:\n  ${hatalar.join("\n  ")}`);
  }
  return numaralar as SiteNumaralari;
};

// Yeni sitenin numarası: en büyük numaranın bir fazlası (kuruluş tarifi de bunu kullanır, kart 0343).
export const yeniSiteNumarasi = (numaralar: SiteNumaralari): number => {
  const yeni = Math.max(0, ...Object.values(numaralar)) + 1;
  if (yeni >= ikinciDenemeSiteNumarasi) throw new Error("Site numaraları tükendi.");
  return yeni;
};

// Sitenin numarası yoksa bir sonrakini verir ve dosyaya yazar. Numara bir kez verilir, değişmez.
export const siteNumarasiAl = (kodAdi: string): number => {
  kodAdiniDenetle(kodAdi);
  const numaralar = siteNumaralariniOku();
  const var_ = numaralar[kodAdi];
  if (var_ !== undefined) return var_;
  const yeni = yeniSiteNumarasi(numaralar);
  writeFileSync(
    siteKullanicilariDosyasi,
    `${JSON.stringify({ ...numaralar, [kodAdi]: yeni }, null, 2)}\n`,
  );
  return yeni;
};

export const kutuKullanicisi = (ortam: Ortam, siteNumarasi: number): number => {
  if (!Number.isInteger(siteNumarasi) || siteNumarasi < 1 || siteNumarasi > siteNumarasiSiniri) {
    throw new Error(`Geçersiz site numarası: ${siteNumarasi}`);
  }
  return ortamlar[ortam] + siteNumarasi;
};

export const gizliKlasor = (ortam: Ortam, kodAdi: string): string => {
  kodAdiniDenetle(kodAdi);
  return `${gizliKok}/${ortam}/${kodAdi}`;
};

const adlar = Object.keys(gizliBilgiler) as GizliBilgi[];

// Üretilen bir gizli bilginin satırı: dosyası, ön ve son parçası, yenilenip yenilenmediği.
type UretilenBilgi = { dosya: string; on: string; son: string; yenilenir: boolean };
const siteninBilgileri = (parcalar: (ad: GizliBilgi) => [string, string]): UretilenBilgi[] =>
  adlar.map((ad) => {
    const [on, son] = parcalar(ad);
    return { dosya: gizliBilgiler[ad].dosya, on, son, yenilenir: gizliBilgiler[ad].yenilenir };
  });

// Ön ve son parçayı sitenin adlarıyla doldurur. Parçalar gizli değildir; betiğe yalnız izin
// verilen karakterlerle girer.
export const sablonParcalari = (ad: GizliBilgi, kodAdi: string): [string, string] => {
  kodAdiniDenetle(kodAdi);
  return veritabaniParcalari(ad, siteVeritabaniAdi(kodAdi));
};

// Parçalar verilen veritabanı adıyla: sitenin (site_<kod adı>) ya da sahip panelinin (kart 0398).
export const veritabaniParcalari = (ad: GizliBilgi, veritabani: string): [string, string] => {
  if (!/^[a-z0-9_]+$/.test(veritabani)) throw new Error(`Geçersiz veritabanı adı: ${veritabani}`);
  const doldur = (parca: string) => parca.replaceAll("{veritabani}", veritabani);
  const parcalar = [doldur(gizliBilgiler[ad].on), doldur(gizliBilgiler[ad].son)];
  for (const parca of parcalar) {
    if (!/^[A-Za-z0-9:/@._-]*$/.test(parca)) throw new Error(`${ad} şablonunda izinsiz karakter.`);
  }
  return parcalar as [string, string];
};

// --- Sunucuda çalışan betikler (değer taşımaz) ---

// Sitenin o ortamdaki gizli bilgilerini kurar. Var olan değere dokunmaz; yenile ile yenilenebilir
// olanları yeniler (gizli-bilgiler.ts). Her durumda dosyanın sahibini ve iznini düzeltir. Çıktı yalnız dosya adlarıdır.
// Üç aşama: (1) her dosyanın var olup olmadığı okunur, okunamazsa betik durur ve hiçbir şeye
// dokunmaz; (2) kurulacak bütün değerler geçici dosyalara yazılır; (3) hepsi yerine konur.
// Böylece yarıda kalan bir yenilemede değerlerin bir kısmı yeni, bir kısmı eski kalmaz.
export const veritabaniKutusu = (ortam: Ortam): string => `veritabani-${ortam}`;

// Kart 0054: yeniden üretilmeyen bir değer (iki aşamalı giriş anahtarı) eksikken sitenin veritabanında kurulu iki
// aşamalı giriş varsa yeni değer kurulu yöneticilerin gizlisini açmaz. Betik durur, değeri karar 0259'un gizli
// kopyasından geri koymayı söyler. Veritabanı kutusu ya da sitenin veritabanı yoksa (ilk kurulum) değer üretilir.
// Kurulu girişleri sitenin kendi kullanıcısı sayar (karar 0206); sayılamazsa betik durur.
export const kuruluGirisDenetimi = (ortam: Ortam, kodAdi: string, dosya: string): string[] => {
  const kutu = veritabaniKutusu(ortam);
  const vt = siteVeritabaniAdi(kodAdi);
  const dur = (neden: string) =>
    `echo "${ortam}/${kodAdi}/${dosya} yok ama ${neden}; yeni anahtar kurulu yöneticilerin girişini açmaz. Anahtarı gizli kopyadan geri koyun (karar 0259), sonra yeniden çalıştırın." >&2; exit 1`;
  return [
    `if [ "$durum" = yok ] && docker inspect ${kutu} >/dev/null 2>&1; then`,
    `  vt_var=$(docker exec ${guvenliOturum} ${kutu} psql -U postgres -d postgres -Atqc "SELECT count(*) FROM pg_catalog.pg_database WHERE datname = '${vt}'" </dev/null) || { ${dur("veritabanı okunamadı")}; }`,
    `  if [ "$vt_var" = 1 ]; then`,
    `    tablo=$(docker exec ${kutu} psql -U ${vt} -d ${vt} -Atqc "SELECT count(*) FROM pg_catalog.pg_class WHERE oid = to_regclass('public.yonetici_iki_asama')" </dev/null) || { ${dur("kurulu girişler sayılamadı")}; }`,
    `    kurulu=0`,
    `    if [ "$tablo" = 1 ]; then kurulu=$(docker exec ${kutu} psql -U ${vt} -d ${vt} -Atqc "SELECT count(*) FROM public.yonetici_iki_asama" </dev/null) || { ${dur("kurulu girişler sayılamadı")}; }; fi`,
    `    case "$kurulu" in 0) ;; ''|*[!0-9]*) ${dur("kurulu girişler sayılamadı")} ;; *) ${dur("veritabanında $kurulu kurulu iki aşamalı giriş var")} ;; esac`,
    "  fi",
    "fi",
  ];
};

export const uretmeBetigi = (
  ortam: Ortam,
  kodAdi: string,
  siteNumarasi: number,
  { yenile = false } = {},
): string =>
  gizliUretmeBetigi({
    ortam,
    ad: kodAdi,
    klasor: gizliKlasor(ortam, kodAdi),
    kullanici: kutuKullanicisi(ortam, siteNumarasi),
    bilgiler: siteninBilgileri((bilgi) => sablonParcalari(bilgi, kodAdi)),
    yenile,
    denetim: (bilgi) => (bilgi.yenilenir ? [] : kuruluGirisDenetimi(ortam, kodAdi, bilgi.dosya)),
  });

// Sahip panelinin gizli bilgileri (kart 0398): sitelerinkiyle aynı dosyalar, sahip panelinin klasöründe, kutusunun
// kullanıcısıyla; veritabanı adresi sahip panelinin veritabanını gösterir.
export const sahipUretmeBetigi = (ortam: Ortam, { yenile = false } = {}): string =>
  gizliUretmeBetigi({
    ortam,
    ad: sahipAdi,
    klasor: `${gizliKok}/${ortam}/${sahipAdi}`,
    kullanici: sahipKullanicisi,
    bilgiler: [
      ...siteninBilgileri((bilgi) => veritabaniParcalari(bilgi, sahipVeritabani)),
      { dosya: sahipAnaAnahtari.dosya, on: "", son: "", yenilenir: false },
    ],
    yenile,
  });

const gizliUretmeBetigi = ({
  ortam,
  ad: kodAdi,
  klasor,
  kullanici,
  bilgiler,
  yenile,
  denetim = () => [],
}: {
  ortam: Ortam;
  ad: string;
  klasor: string;
  kullanici: number;
  bilgiler: UretilenBilgi[];
  yenile: boolean;
  // Değer eksikken üretmeden önce çalışan satırlar ("$durum" okunmuştur); durmak için exit 1.
  denetim?: (bilgi: UretilenBilgi) => string[];
}): string => {
  const kur = (i: number) => `kur_${i}`;
  const satirlar = [
    "set -eu",
    `sudo install -d -m 0755 -o root -g root /srv/altyapi`,
    `sudo install -d -m 0700 -o root -g root ${gizliKok} ${gizliKok}/${ortam} ${klasor}`,
  ];
  bilgiler.forEach((bilgi, i) => {
    const dosya = `${klasor}/${bilgi.dosya}`;
    satirlar.push(
      `durum=$(sudo sh -c 'if [ -s ${dosya} ]; then echo var; else echo yok; fi')`,
      `case "$durum" in var|yok) ;; *) echo "durum okunamadı: ${dosya}" >&2; exit 1 ;; esac`,
      ...denetim(bilgi),
      `if [ "$durum" = yok ] || [ ${yenile && bilgi.yenilenir ? "evet" : "hayir"} = evet ]; then ${kur(i)}=evet; else ${kur(i)}=hayir; fi`,
    );
  });
  bilgiler.forEach((bilgi, i) => {
    const gecici = `${klasor}/.${bilgi.dosya}.yeni`;
    const { on, son } = bilgi;
    // Değer kök kabuğunun değişkeninde üretilir; printf kabuğun kendi komutudur, değer hiçbir
    // sürecin komut satırında görünmez.
    const yaz = [
      "umask 077",
      "r=$(openssl rand -hex 32)",
      `printf '%s%s%s' '${on}' "$r" '${son}' > ${gecici}`,
      `chown ${kullanici}:${kullanici} ${gecici}`,
      `chmod 0400 ${gecici}`,
    ].join(" && ");
    satirlar.push(
      `if [ "$${kur(i)}" = evet ]; then sudo sh -c "${yaz.replaceAll('"', '\\"').replaceAll("$", "\\$")}"; fi`,
    );
  });
  bilgiler.forEach((bilgi, i) => {
    const dosya = `${klasor}/${bilgi.dosya}`;
    const gecici = `${klasor}/.${bilgi.dosya}.yeni`;
    const ad_ = `${ortam}/${kodAdi}/${bilgi.dosya}`;
    satirlar.push(
      `if [ "$${kur(i)}" = evet ]; then`,
      `  sudo mv -f ${gecici} ${dosya}`,
      `  echo "${yenile && bilgi.yenilenir ? "yenilendi  " : "üretildi   "} ${ad_}"`,
      "else",
      `  echo "zaten var   ${ad_}"`,
      "fi",
      `sudo chown ${kullanici}:${kullanici} ${dosya}`,
      `sudo chmod 0400 ${dosya}`,
    );
  });
  return `${satirlar.join("\n")}\n`;
};

// Sitenin durum ucunun anahtarını (kart 0399, karar 0239) sahip panelinin ana anahtarından türetir ve sitenin
// klasörüne yazar: HMAC-SHA256(ana anahtar, "<ortam>:<kod adı>"), onaltılık. Sahip paneli aynı değeri
// siteninSahipAnahtari ile hesaplar (cekirdek/kapi/sahip-anahtari.ts). Yayın her seferinde yeniden yazar (ana anahtar
// değişmişse site yeniyle açılır). Ana anahtar yoksa durur: önce sahip paneli yayınlanır.
// Değer kök kabuğunun değişkenindedir; ana anahtar openssl'in komut satırında bir an görünür (yalnız kökün ve yayın
// kullanıcısının olduğu sunucu, karar 0239).
// Sahip panelinin ana anahtarının sunucudaki yolu (kart 0399, 0411).
export const sahipAnaAnahtarYolu = (kok = gizliKok): string =>
  `${kok}/${sahipOrtami}/${sahipAdi}/${sahipAnaAnahtari.dosya}`;

export const durumAnahtariBetigi = (
  ortam: Ortam,
  kodAdi: string,
  kullanici: number,
  { kok = gizliKok, sudo = "sudo " }: { kok?: string; sudo?: string } = {},
): string => {
  kodAdiniDenetle(kodAdi);
  const ana = sahipAnaAnahtarYolu(kok);
  const klasor = `${kok}/${ortam}/${kodAdi}`;
  const dosya = `${klasor}/${sahipDurumAnahtari.dosya}`;
  const gecici = `${klasor}/.${sahipDurumAnahtari.dosya}.yeni`;
  const govde = [
    "set -eu",
    "umask 077",
    `[ -s ${ana} ] || { echo "HATA sahip panelinin ana anahtarı yok (önce: pnpm sahip-paneli-yayinla)" >&2; exit 1; }`,
    `install -d -m 0700 ${klasor}`,
    `k=$(cat ${ana})`,
    `d=$(printf '%s' '${ortam}:${kodAdi}' | openssl dgst -sha256 -mac HMAC -macopt "hexkey:$k" -r | cut -d' ' -f1)`,
    `printf '%s' "$d" > ${gecici}`,
    `grep -Eq '^[0-9a-f]{64}$' ${gecici} || { rm -f ${gecici}; echo "HATA anahtar türetilemedi" >&2; exit 1; }`,
    `chown ${kullanici}:${kullanici} ${gecici}`,
    `chmod 0400 ${gecici}`,
    `mv -f ${gecici} ${dosya}`,
  ].join("\n");
  return `set -eu\n${sudo}sh -s <<'DURUM_ANAHTARI_SONU'\n${govde}\nDURUM_ANAHTARI_SONU\necho "türetildi   ${ortam}/${kodAdi}/${sahipDurumAnahtari.dosya}"\n`;
};

export const silmeBetigi = (ortam: Ortam, kodAdi: string): string => {
  const klasor = gizliKlasor(ortam, kodAdi);
  const satirlar = ["set -eu"];
  for (const ad of adlar) satirlar.push(`sudo rm -f ${klasor}/${gizliBilgiler[ad].dosya}`);
  satirlar.push(`sudo rm -f ${klasor}/${sahipDurumAnahtari.dosya}`);
  // Dışarıdan gelen anahtarlar da (kart 0060): klasör boşalmazsa kalırdı.
  for (const { dosya } of Object.values(disaridanGizliBilgiler)) {
    satirlar.push(`sudo rm -f ${klasor}/${dosya}`);
  }
  satirlar.push(
    `sudo rmdir ${klasor} 2>/dev/null || true`,
    `echo "silindi     ${ortam}/${kodAdi}"`,
  );
  return `${satirlar.join("\n")}\n`;
};

// --- Sitenin kutusunun compose tanımındaki gizli bilgi parçası ---

// Yayın komutu (kart 0021) site kutusunu bu parçayla kurar; deneme komutu da aynısını kullanır.
// Dışarıdan gelen gizli bilgiler (kart 0060) yalnız verilince bağlanır: dosyası sunucuda olmalıdır, yoksa kutu açılmaz.
export const kutuGizliTanimi = (
  ortam: Ortam,
  kodAdi: string,
  siteNumarasi: number,
  disaridan: readonly DisaridanGizliBilgi[] = [],
  // Durum ucunun anahtarı (kart 0399): yalnız yayın bağlar, dosyayı durumAnahtariBetigi aynı yayında yazar.
  { durumAnahtari = false }: { durumAnahtari?: boolean } = {},
) => {
  const klasor = gizliKlasor(ortam, kodAdi);
  const kullanici = kutuKullanicisi(ortam, siteNumarasi);
  const dosyalar = [
    ...adlar.map((ad) => ({ dosya: gizliBilgiler[ad].dosya, degisken: `${ad}${dosyaEki}` })),
    ...(durumAnahtari
      ? [
          {
            dosya: sahipDurumAnahtari.dosya,
            degisken: `${sahipDurumAnahtari.ad}${dosyaEki}`,
          },
        ]
      : []),
    ...disaridan.map((ad) => ({
      dosya: disaridanGizliBilgiler[ad].dosya,
      degisken: disaridanGizliBilgiler[ad].dosyaDegiskeni,
    })),
  ];
  const gizliAdi = (dosya: string) => `${ortam}-${kodAdi}-${dosya}`;
  return {
    servis: {
      user: `${kullanici}:${kullanici}`,
      secrets: dosyalar.map(({ dosya }) => ({ source: gizliAdi(dosya), target: dosya })),
      environment: Object.fromEntries(
        dosyalar.map(({ dosya, degisken }) => [degisken, `/run/secrets/${dosya}`]),
      ),
    },
    gizliler: Object.fromEntries(
      dosyalar.map(({ dosya }) => [gizliAdi(dosya), { file: `${klasor}/${dosya}` }]),
    ),
  };
};

// --- Dışarıdan gelen gizli bilgi (kart 0060): değer bilgisayardan gelir, sunucuda yalnız kutunun kullanıcısına açık ---

// Üç adım: klasörü hazırla, değeri geçici dosyaya yaz, denetleyip yerine koy. Değer yalnız ikinci adımın girdisinden
// (stdin) gider: komut satırında, ekranda ve betikte görünmez. Boş değer kurulmaz; çıktı yalnız dosyanın adıdır.
export const disaridanKurmaAdimlari = (
  ortam: Ortam,
  kodAdi: string,
  siteNumarasi: number,
  ad: DisaridanGizliBilgi,
): { hazirla: string; yaz: string; bitir: string } => {
  return dosyaKurmaAdimlari({
    ortam,
    klasor: gizliKlasor(ortam, kodAdi),
    kullanici: kutuKullanicisi(ortam, siteNumarasi),
    dosya: disaridanGizliBilgiler[ad].dosya,
    baslik: `${ortam}/${kodAdi}`,
  });
};

// Dışarıdan gelen değeri bir kutunun gizli bilgi klasörüne kuran üç adım: klasör, değer (ssh'ın girdisinden) ve izin.
// Sahip panelinin e-posta anahtarı da bu adımlarla kurulur (kart 0400; klasörü ve kullanıcısı kendisinin).
export const dosyaKurmaAdimlari = ({
  ortam,
  klasor,
  kullanici,
  dosya,
  baslik,
}: {
  ortam: Ortam;
  klasor: string;
  kullanici: number;
  dosya: string;
  baslik: string;
}): { hazirla: string; yaz: string; bitir: string } => {
  const gecici = `${klasor}/.${dosya}.yeni`;
  return {
    hazirla: [
      "set -eu",
      "sudo install -d -m 0755 -o root -g root /srv/altyapi",
      `sudo install -d -m 0700 -o root -g root ${gizliKok} ${gizliKok}/${ortam} ${klasor}`,
      `sudo rm -f ${gecici}`,
      "",
    ].join("\n"),
    yaz: `sudo sh -c 'umask 077 && head -c 4096 > ${gecici}'`,
    bitir: [
      "set -eu",
      `if ! sudo test -s ${gecici}; then sudo rm -f ${gecici}; echo "boş değer kurulmadı" >&2; exit 1; fi`,
      `sudo chown ${kullanici}:${kullanici} ${gecici}`,
      `sudo chmod 0400 ${gecici}`,
      `sudo mv -f ${gecici} ${klasor}/${dosya}`,
      `echo "kuruldu     ${baslik}/${dosya}"`,
      "",
    ].join("\n"),
  };
};

// Yayındaki kutu bu dosyayı bağlıyor mu (kutunun `docker inspect .Config.Env` çıktısı, JSON dizi). Bağlamıyorsa kutuyu
// yeniden başlatmak yeni değeri göstermez, yalnız siteyi keser: dosya bir sonraki yayınla bağlanır (kart 0060).
export const kutuDosyayiBagliyor = (ortamJson: string, ad: DisaridanGizliBilgi): boolean => {
  try {
    const deger: unknown = JSON.parse(ortamJson);
    const onek = `${disaridanGizliBilgiler[ad].dosyaDegiskeni}=`;
    return Array.isArray(deger) && deger.some((satir) => String(satir).startsWith(onek));
  } catch {
    return false;
  }
};

// Dosyanın sunucuda olup olmadığını soran komut; çıktı "var" ya da "yok".
export const disaridanVarMiKomutu = (ortam: Ortam, kodAdi: string, ad: DisaridanGizliBilgi) =>
  `sudo sh -c 'if [ -s ${gizliKlasor(ortam, kodAdi)}/${disaridanGizliBilgiler[ad].dosya} ]; then echo var; else echo yok; fi'`;

// --- Denetim: sunucudaki yerleşimin kuralları (testleri: komutlar/testler/gizli-bilgi.test.ts) ---

// Satır biçimi: find -printf '%y %m %U %p' → "d 700 0 /srv/altyapi/gizli/canli".
export const yerlesimHatalari = (satirlar: string[], numaralar: SiteNumaralari): string[] => {
  const hatalar: string[] = [];
  const dosyaAdlari = new Set<string>([
    ...adlar.map((ad) => gizliBilgiler[ad].dosya),
    sahipDurumAnahtari.dosya,
    ...Object.values(disaridanGizliBilgiler).map(({ dosya }) => dosya),
  ]);
  for (const satir of satirlar.filter(Boolean)) {
    // Yol boşluk içerebilir: ilk üç alandan sonrası yoldur.
    const [tur, izin, sahip, ...yolParcalari] = satir.split(" ");
    const yol = yolParcalari.join(" ");
    if (!yol.startsWith(gizliKok)) {
      hatalar.push(`beklenmeyen satır: ${satir}`);
      continue;
    }
    const parcalar = yol.slice(gizliKok.length).split("/").filter(Boolean);
    if (tur === "d") {
      if (izin !== "700" || sahip !== "0")
        hatalar.push(`${yol}: klasör ${izin} ${sahip}, beklenen 700 0`);
      if (parcalar.length >= 1 && !ortamMi(parcalar[0] as string))
        hatalar.push(`${yol}: bilinmeyen ortam`);
      if (
        parcalar.length === 2 &&
        !Object.hasOwn(altyapiGizliKlasorleri, parcalar[1] as string) &&
        numaralar[parcalar[1] as string] === undefined
      ) {
        hatalar.push(`${yol}: numarası olmayan site`);
      }
      if (parcalar.length > 2) hatalar.push(`${yol}: beklenmeyen klasör`);
      continue;
    }
    const [ortam, kodAdi, dosya] = parcalar;
    const altyapiDosyalari = Object.hasOwn(altyapiGizliKlasorleri, kodAdi ?? "")
      ? altyapiGizliKlasorleri[kodAdi ?? ""]
      : undefined;
    if (parcalar.length === 3 && altyapiDosyalari !== undefined) {
      const beklenenSahip = Object.hasOwn(altyapiDosyalari, dosya ?? "")
        ? altyapiDosyalari[dosya ?? ""]
        : undefined;
      if (tur !== "f" || !ortam || !ortamMi(ortam) || beklenenSahip === undefined) {
        hatalar.push(`${yol}: beklenmeyen dosya`);
      } else if (izin !== "400" || sahip !== String(beklenenSahip)) {
        hatalar.push(`${yol}: dosya ${izin} ${sahip}, beklenen 400 ${beklenenSahip}`);
      }
      continue;
    }
    const numara = numaralar[kodAdi ?? ""];
    if (tur !== "f" || parcalar.length !== 3 || !ortam || !ortamMi(ortam) || numara === undefined) {
      hatalar.push(`${yol}: beklenmeyen dosya`);
      continue;
    }
    if (!dosyaAdlari.has(dosya ?? "")) hatalar.push(`${yol}: kayıtta olmayan gizli bilgi`);
    const beklenen = String(kutuKullanicisi(ortam, numara));
    if (izin !== "400" || sahip !== beklenen) {
      hatalar.push(`${yol}: dosya ${izin} ${sahip}, beklenen 400 ${beklenen}`);
    }
  }
  return hatalar;
};

// Sunucudaki bütün rastgele değerleri girdide arar; çıktı yalnız sayılardır.
// Her 64 haneli değerin içindeki bütün 16 haneli diziler (kayan pencere, değer başına 49)
// büyük-küçük harf ayırmadan aranır: değerden 16 hane ya da daha uzun bir parça, nereden
// kesilmiş olursa olsun yakalanır. Kodlanmış (ör. base64) değer yakalanmaz.
// Girdi: projenin kayıt geçmişi ve dosyaları (sunucu-denetle.mts).
export const aramaParcaUzunlugu = 16;
export const degerBasinaParca = 64 - aramaParcaUzunlugu + 1;
// Kök ve önek testte değişir (komutlar/testler/gizli-bilgi.test.ts aynı komutu yerelde çalıştırır).
export const kayittaAramaKomutu = (kok = gizliKok, onek = "sudo ") =>
  `${onek}sh -c 'p=$(mktemp) && trap "rm -f \\"$p\\"" EXIT && find ${kok} -type f -exec grep -ohE "[0-9a-f]{64}" {} + | awk "{ for (i = 1; i <= length(\\$0) - ${aramaParcaUzunlugu - 1}; i++) print substr(\\$0, i, ${aramaParcaUzunlugu}) }" > "$p"; n=$(wc -l < "$p"); if [ "$n" -gt 0 ]; then c=$(grep -c -i -F -f "$p" || true); else c=0; fi; echo "deger=$((n / ${degerBasinaParca})) parca=$n eslesme=$c"'`;
export const kayittaArama = kayittaAramaKomutu();
