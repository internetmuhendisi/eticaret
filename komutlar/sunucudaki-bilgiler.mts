// Ana sunucuda duran her bilginin felakette nereden geldiği (kart 0444, karar 0259). Liste tek yerdir: felaket tarifi
// (planlar/felaket-provasi.md), gece yedeğinin gizli kopyası (sunucu/yedek/gece.sh, gizli_kopyala) ve yedeklerden
// sunucu kurma komutu (kart 0445) bunu okur. Bir test, komutların sunucuya yazdığı her kaydın burada olduğunu denetler
// (komutlar/testler/sunucudaki-bilgiler.test.ts).
//
// Yol /srv/altyapi'ye göredir; "{ortam}" ortamın adı, "*" bir klasör adıdır (site, altyapı klasörü ya da yayın
// numarası). "/etc/" ile başlayan yol sunucunun kendi ayarıdır.
import { disaridanGizliBilgiler } from "../cekirdek/kayitlar/disaridan-gizli-bilgiler.ts";
import {
  gizliBilgiler,
  sahipAnaAnahtari,
  sahipDurumAnahtari,
} from "../cekirdek/kayitlar/gizli-bilgiler.ts";

export const altyapiKoku = "/srv/altyapi";

// Felakette nereden geldiği:
// - depo: depodaki tarif ve betiklerden yeniden kurulur (kayıp yok);
// - yedek: gece yedeğinden gelir (sitelerin ve sahip panelinin veritabanı, dosyalar);
// - gizli-kopya: gece yedeğinin şifreli gizli kopyasından gelir (karar 0259);
// - bilgisayar: altyapı sahibinin bilgisayarındaki .env ya da ~/.altyapi'den kurulur;
// - yeniden-uretilir: yeni değer üretilir ya da araç kendisi yeniden yazar;
// - kaybolur: kopyası yoktur, kaybı kabul edilmiştir (sonucu yazılıdır).
export const bilgiKaynaklari = [
  "depo",
  "yedek",
  "gizli-kopya",
  "bilgisayar",
  "yeniden-uretilir",
  "kaybolur",
] as const;
export type BilgiKaynagi = (typeof bilgiKaynaklari)[number];

export type SunucudakiBilgi = {
  yol: string;
  ne: string;
  kaynak: BilgiKaynagi;
  // Kaybolursa (ya da yeniden üretilirse) ne olur.
  sonuc: string;
  // Yalnız sahip panelinin ortamında bulunur (sahip/ altı).
  yalnizSahipOrtami?: true;
  // Yalnız yolun kendisini kapsar, altındakileri kapsamaz (klasörün kendisi; içindekiler kendi satırlarındadır).
  yalnizKendisi?: true;
};

const gizli = (ad: string): string => `gizli/{ortam}/*/${ad}`;

// Dışarıdan gelen anahtarlar (ödeme, e-posta, Trendyol, denetim): hizmet verir, sunucuda üretilemez. Bilgisayardaki
// .env'de de durur; gizli kopya, bilgisayar da kaybolduğunda hizmetin panelinden yeniden almayı gerektirmez.
const disaridanBilgiler: SunucudakiBilgi[] = Object.entries(disaridanGizliBilgiler).map(
  ([ad, { dosya }]) => ({
    yol: gizli(dosya),
    ne: `dışarıdan gelen anahtar (${ad})`,
    kaynak: "gizli-kopya",
    sonuc: "hizmet o sitede kullanılamaz; değer hizmetin panelinden yeniden alınır",
  }),
);

export const sunucudakiBilgiler: readonly SunucudakiBilgi[] = [
  // --- Gizli bilgiler (karar 0031, 0259) ---
  {
    yol: gizli(gizliBilgiler.VERITABANI_ADRESI.dosya),
    ne: "sitenin ve sahip panelinin veritabanı şifresi",
    kaynak: "yeniden-uretilir",
    sonuc: "yeni şifre üretilir, yedekten açılan veritabanında eşitlenir; açık bağlantı yok",
  },
  {
    yol: gizli(gizliBilgiler.IKI_ASAMA_ANAHTARI.dosya),
    ne: "iki aşamalı giriş anahtarı (site ve sahip paneli)",
    kaynak: "gizli-kopya",
    sonuc: "kurulu yöneticilerin gizlisi ve yedek kodları açılmaz, yönetici giremez (kart 0054)",
  },
  {
    yol: gizli(sahipAnaAnahtari.dosya),
    ne: "sahip panelinin ana anahtarı",
    kaynak: "gizli-kopya",
    sonuc: "sitelerin durum anahtarları değişir; her site yeniden yayınlanana kadar yoklanamaz",
  },
  {
    yol: gizli(sahipDurumAnahtari.dosya),
    ne: "sitenin durum ucunun anahtarı",
    kaynak: "yeniden-uretilir",
    sonuc: "sahip panelinin ana anahtarından türetilip yayında yazılır",
  },
  ...disaridanBilgiler,
  {
    yol: "gizli/{ortam}/*",
    ne: "sitenin ve altyapının gizli bilgi klasörü",
    kaynak: "depo",
    sonuc: "yayın ve kurulum komutları açar (içindekiler kendi satırlarında)",
    yalnizKendisi: true,
  },
  {
    yol: "gizli/{ortam}/altyapi--veritabani/yonetici_sifresi",
    ne: "veritabanı kutusunun yönetici şifresi",
    kaynak: "yeniden-uretilir",
    sonuc: "yeni kutuyla yeni şifre",
  },
  {
    yol: "gizli/{ortam}/altyapi--hata-izleme/*",
    ne: "hata izleme aracının anahtarları ve yönetici şifresi",
    kaynak: "yeniden-uretilir",
    sonuc: "araç boş kurulur (karar 0253), anahtarlar ve gönderim adresleri yeniden üretilir",
  },
  {
    yol: "gizli/{ortam}/altyapi--yedek-deposu/rclone.conf",
    ne: "yedek depolarının anahtarları",
    kaynak: "bilgisayar",
    sonuc: "pnpm yedek-kur .env'deki YEDEK_DEPO_* ve IKINCI_DEPO_* değerlerinden yazar",
  },
  // --- Yayın kayıtları (karar 0205, 0252, 0259) ---
  {
    yol: "yayin/{ortam}/*",
    ne: "sitenin yayın klasörü",
    kaynak: "depo",
    sonuc: "yayın komutu açar (içindekiler kendi satırlarında)",
    yalnizKendisi: true,
  },
  {
    yol: "yayin/{ortam}/*/kayit.jsonl",
    ne: "sitenin yayın kaydı (çekirdek kaydı, parmak izi, sürüm)",
    kaynak: "gizli-kopya",
    sonuc: "sitenin hangi çekirdek kaydıyla çalıştığı bilinmez",
  },
  {
    yol: "yayin/{ortam}/*/etkin",
    ne: "sitenin trafiği alan yayınının numarası",
    kaynak: "gizli-kopya",
    sonuc: "ön kapının site listesi kurulamaz",
  },
  {
    yol: "yayin/{ortam}/*/*",
    ne: "her yayının kutu tanımı",
    kaynak: "yeniden-uretilir",
    sonuc: "yayın komutu yeniden yazar",
  },
  {
    yol: "sahip/kayit.jsonl",
    ne: "sahip panelinin yayın kaydı",
    kaynak: "gizli-kopya",
    sonuc: "sahip panelinin hangi çekirdek kaydıyla çalıştığı bilinmez",
    yalnizSahipOrtami: true,
  },
  {
    yol: "sahip/etkin",
    ne: "sahip panelinin trafiği alan yayını",
    kaynak: "gizli-kopya",
    sonuc: "ön kapının sahip satırı kurulamaz",
    yalnizSahipOrtami: true,
  },
  {
    yol: "sahip/*",
    ne: "sahip panelinin her yayınının kutu tanımı",
    kaynak: "yeniden-uretilir",
    sonuc: "yayın komutu yeniden yazar",
  },
  {
    yol: "okuma/guncelleme/{ortam}/*",
    ne: "site güncellemelerinin kaydı (kart 0403)",
    kaynak: "gizli-kopya",
    sonuc: "güncelleme geçmişi ve yarım kalan güncellemenin yeri bilinmez",
  },
  // --- Veri ---
  {
    yol: "veritabani/{ortam}/veri",
    ne: "veritabanı kümesi (sitelerin ve sahip panelinin veritabanları)",
    kaynak: "yedek",
    sonuc: "en yeni gece yedeğinden gelir; yedekten sonraki yazılar kaybolur",
  },
  {
    yol: "dosyalar/{ortam}/*",
    ne: "sitelerin dosyaları (görseller, belgeler)",
    kaynak: "yedek",
    sonuc: "depodaki kopyalarından gelir (karar 0207)",
  },
  {
    yol: "hata-izleme/{ortam}/veri",
    ne: "hata izleme aracının verisi",
    kaynak: "kaybolur",
    sonuc: "geçmiş hatalar kaybolur; olay notlarında özetlidir (karar 0253)",
  },
  {
    yol: "yedek/kayit.jsonl",
    ne: "yedek kaydı (gece, prova, temizlik sonuçları)",
    kaynak: "kaybolur",
    sonuc: "geçmiş sonuçlar kaybolur; yedeklerin kendisi depoda, denetim ilk geceye kadar kırmızı",
  },
  {
    yol: "on-kapi/bakim-kaydi.jsonl",
    ne: "bakım kaydı",
    kaynak: "kaybolur",
    sonuc: "bakım geçmişi kaybolur",
  },
  {
    yol: "on-kapi/bakim-acik",
    ne: "açık bakımlar",
    kaynak: "kaybolur",
    sonuc: "açık bakım kapanmış sayılır; gerekirse yeniden açılır",
  },
  // --- Yeniden üretilen araç verisi ---
  {
    yol: "on-kapi/veri",
    ne: "ön kapının sertifikaları",
    kaynak: "yeniden-uretilir",
    sonuc: "ön kapı yeniden alır",
  },
  {
    yol: "on-kapi/ayar",
    ne: "ön kapının kendi kaydettiği ayar",
    kaynak: "yeniden-uretilir",
    sonuc: "ön kapı açılınca yazar",
  },
  {
    yol: "okuma/yedek-kaydi.jsonl",
    ne: "yedek kaydının sahip paneline açık kopyası",
    kaynak: "yeniden-uretilir",
    sonuc: "gece yedeği yazar",
  },
  {
    yol: "okuma/bekci",
    ne: "bekçinin toplayıcısının ölçümleri",
    kaynak: "yeniden-uretilir",
    sonuc: "toplayıcı beş dakikada bir yazar",
  },
  {
    yol: "okuma/acilis/{ortam}/*",
    ne: "açılış kontrolünün son sonucu",
    kaynak: "yeniden-uretilir",
    sonuc: "pnpm acilis-kontrolu yeniden yazar",
  },
  // --- Depodan kurulanlar ---
  {
    yol: "on-kapi/caddy",
    ne: "ön kapının ayarı ve site satırları",
    kaynak: "depo",
    sonuc: "yayın ve ön kapı komutları yazar",
  },
  {
    yol: "on-kapi/compose.json",
    ne: "ön kapının kutu tanımı",
    kaynak: "depo",
    sonuc: "ön kapı komutu yazar",
  },
  {
    yol: "on-kapi/yoklama",
    ne: "yoklama kapısının ayarı",
    kaynak: "depo",
    sonuc: "ön kapı komutu yazar",
  },
  {
    yol: "veritabani/{ortam}/ayar",
    ne: "veritabanının bağlantı kuralları",
    kaynak: "depo",
    sonuc: "pnpm sunucu-veritabani yazar",
  },
  {
    yol: "veritabani/{ortam}/compose.json",
    ne: "veritabanı kutusunun tanımı",
    kaynak: "depo",
    sonuc: "pnpm sunucu-veritabani yazar",
  },
  {
    yol: "hata-izleme/{ortam}/compose.json",
    ne: "hata izleme kutusunun tanımı",
    kaynak: "depo",
    sonuc: "pnpm sunucu-hata-izleme yazar",
  },
  {
    yol: "bekci",
    ne: "bekçilerin toplayıcısı",
    kaynak: "depo",
    sonuc: "pnpm bekci-kur yazar",
  },
  {
    yol: "yedek/ayar",
    ne: "yedek işinin kova adları",
    kaynak: "depo",
    sonuc: "pnpm yedek-kur sunucu/yedek/ayar.json'dan yazar",
  },
  {
    yol: "yedek/siteler/{ortam}/*",
    ne: "her sitenin yedek açık anahtarı ve saklama süresi",
    kaynak: "depo",
    sonuc: "pnpm yedek-kur sunucu/yedek/ayar.json'dan yazar",
  },
  {
    yol: "yedek/gizli-kopya",
    ne: "gizli kopyanın açık anahtarı ve saklama süresi",
    kaynak: "depo",
    sonuc: "pnpm yedek-kur sunucu/yedek/ayar.json'dan yazar",
  },
  {
    yol: "yedek/gizli-kopya.liste",
    ne: "gizli kopyaya giren dosyaların kalıpları",
    kaynak: "depo",
    sonuc: "pnpm yedek-kur bu listeden yazar",
  },
  {
    yol: "yedek/*",
    ne: "yedek betikleri (gece.sh, ortak.sh, ozet.sql) ve geçici klasör",
    kaynak: "depo",
    sonuc: "pnpm yedek-kur yazar",
  },
  {
    yol: "/etc/systemd/system/altyapi-*",
    ne: "gece yedeğinin ve bekçinin zamanlayıcıları",
    kaynak: "depo",
    sonuc: "pnpm yedek-kur ve pnpm bekci-kur yazar",
  },
  {
    yol: "/home/yonetici/.ssh/authorized_keys",
    ne: "sunucuya giriş anahtarı",
    kaynak: "bilgisayar",
    sonuc: "pnpm sunucu-kur bilgisayardaki ssh anahtarıyla kurar",
  },
];

// Kalıbın ortam yerine konmuş, kabuğun açabileceği hâli.
export const kalibiAc = (yol: string, ortam: string): string => yol.replaceAll("{ortam}", ortam);

// Yolun hangi bilgiye düştüğü: listedeki ilk eşleşen (özel olan genelden önce yazılıdır). Kalıbın "*"'ı tek bir yol
// parçasıdır; klasör kalıbı altındaki her yolu kapsar.
const kalipIfadesi = (kalip: string, yalnizKendisi = false): RegExp => {
  const govde = kalip
    .split("*")
    .map((parca) => parca.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join("[^/]+");
  return new RegExp(`^${govde}${yalnizKendisi ? "" : "(/.*)?"}$`);
};

export const bilgiyiBul = (
  yol: string,
  ortam: string,
  liste: readonly SunucudakiBilgi[] = sunucudakiBilgiler,
): SunucudakiBilgi | undefined => {
  const goreli = yol.startsWith(`${altyapiKoku}/`) ? yol.slice(altyapiKoku.length + 1) : yol;
  return liste.find((b) => kalipIfadesi(kalibiAc(b.yol, ortam), b.yalnizKendisi).test(goreli));
};

// Gece yedeğinin gizli kopyasına giren kalıplar (karar 0259): kabuğun bu ortamda açacağı yollar.
export const gizliKopyaKaliplari = (
  ortam: string,
  sahipOrtamiMi: boolean,
  liste: readonly SunucudakiBilgi[] = sunucudakiBilgiler,
): string[] =>
  liste
    .filter((b) => b.kaynak === "gizli-kopya" && (sahipOrtamiMi || !b.yalnizSahipOrtami))
    .map((b) => kalibiAc(b.yol, ortam));

// Listenin kuralları (saf): sunucuda üretilip yenilenmeyen gizli bilgi ve dışarıdan gelen anahtar gizli kopyadan
// gelmeli (karar 0259: yeniden üretilirse kurulu girişler açılmaz, dışarıdan geleni sunucu üretemez); kalıp iki kez
// yazılmaz; gizli kopyaya giren kalıp gizli bilgi, yayın ya da güncelleme kaydıdır (paket başka şey taşımaz).
export const listeHatalari = (liste: readonly SunucudakiBilgi[]): string[] => {
  const hatalar: string[] = [];
  const zorunlu = [
    ...Object.values(gizliBilgiler)
      .filter((b) => !b.yenilenir)
      .map((b) => b.dosya),
    sahipAnaAnahtari.dosya,
    ...Object.values(disaridanGizliBilgiler).map((b) => b.dosya),
  ];
  for (const dosya of zorunlu) {
    const bilgi = bilgiyiBul(`gizli/deneme/site/${dosya}`, "deneme", liste);
    if (bilgi?.kaynak !== "gizli-kopya")
      hatalar.push(`${dosya}: yeniden üretilemez, gizli kopyadan gelmeli`);
  }
  const gorulen = new Set<string>();
  for (const b of liste) {
    if (gorulen.has(b.yol)) hatalar.push(`${b.yol}: iki kez yazılı`);
    gorulen.add(b.yol);
    if (!(bilgiKaynaklari as readonly string[]).includes(b.kaynak))
      hatalar.push(`${b.yol}: bilinmeyen kaynak ${b.kaynak}`);
    if (b.kaynak === "gizli-kopya" && !/^(gizli|yayin|sahip|okuma\/guncelleme)\//.test(b.yol))
      hatalar.push(`${b.yol}: gizli kopyaya yalnız gizli bilgi ve kayıtlar girer`);
    if (b.kaynak === "gizli-kopya" && b.yol.endsWith("/*") && b.yol.startsWith("gizli/"))
      hatalar.push(`${b.yol}: gizli kopyaya bütün bir gizli klasör girmez`);
  }
  return hatalar;
};
