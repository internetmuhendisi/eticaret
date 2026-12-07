// Sunucunun ortak hata katmanı (kart 0014, karar 0025, .claude/rules/hata-izleme.md).
// Beklenmeyen her sunucu hatası buradan geçer: günlüğe yazılır ve bağlıysa hata izleme aracına
// gönderilir. Uç tanımı, Next.js'in istek hatası kancası (instrumentation.ts) ve veritabanı
// bağlantısı hatayı buraya verir.
import type { GunlukSeviyesi } from "../kayitlar/izleme.ts";
import { type GunlukAlanlari, gunluk } from "./gunluk.ts";
import { maskele } from "./maskele.ts";

// Hata izleme aracına giden kayıt. Hata ve bağlam maskelenmiş olarak gelir.
export type IzlenenHata = {
  seviye: Extract<GunlukSeviyesi, "hata" | "olumcul">;
  hata: unknown;
  baglam: unknown;
};

export type HataIzlemeAraci = (kayit: IzlenenHata) => void;

// Hata izleme aracının bağlandığı tek yer (kart 0022). Next.js açılışı, uçları ve ara katmanı ayrı
// paketlere derler, bu dosya süreçte üç kopya yüklenir (ölçüldü, kart 0049). Araç bu yüzden dosyanın
// içinde değil, sürecin ortak alanında tutulur; açılışta bağlanan aracı bütün paketler görür.
const anahtar = Symbol.for("cekirdek.hataIzlemeAraci");
const imzaAnahtari = Symbol.for("cekirdek.hataImzalari");
const ortak = globalThis as {
  [anahtar]?: HataIzlemeAraci | undefined;
  [imzaAnahtari]?: Map<string, number>;
};

// Aynı hatanın tekrarı araca bu süre içinde bir kez gider (kart 0050, karar 0255): veritabanı kesintisinde sağlık
// yoklaması ve her ziyaretçi isteği aynı hatayı verir; Bugsink'in sınırı dolunca öteki hatalar da kaybolurdu
// (ölçüldü). İlk kayıt her zaman gider, tekrarlar günlükte kalır. Tutulan imza sayısı sınırlıdır (en eskisi düşer).
export const tekrarPenceresi = 10 * 60_000;
const enCokImza = 1_000;

// Hatanın imzası: seviye, bağlamın kaynağı ve hatanın türü ile kodu (kendisinde ya da nedenlerinde); kodu yoksa
// iletisinin ilk satırı. İsteğin yolu imzaya girmez: kesintide her sayfa aynı hatayı verir.
const hataninKodu = (hata: unknown): string | undefined => {
  let bakilan: unknown = hata;
  for (
    let derinlik = 0;
    derinlik < 4 && typeof bakilan === "object" && bakilan !== null;
    derinlik++
  ) {
    const kod = (bakilan as { code?: unknown }).code;
    if (typeof kod === "string" || typeof kod === "number") return String(kod);
    bakilan = (bakilan as { cause?: unknown }).cause;
  }
  return undefined;
};

const imza = (hata: unknown, baglam: GunlukAlanlari, seviye: string): string => {
  const kaynak = ["kaynak", "islem", "tur"].map((alan) => String(baglam[alan] ?? "")).join("/");
  const tur = hata instanceof Error ? hata.name : typeof hata;
  const kod =
    hataninKodu(hata) ??
    (hata instanceof Error ? hata.message : String(hata)).split("\n", 1)[0]?.slice(0, 200);
  return `${seviye} ${kaynak} ${tur} ${kod ?? ""}`;
};

const tekrarMi = (anahtarMetni: string, simdi: number): boolean => {
  ortak[imzaAnahtari] ??= new Map();
  const imzalar = ortak[imzaAnahtari];
  const son = imzalar.get(anahtarMetni);
  if (son !== undefined && simdi - son < tekrarPenceresi) return true;
  imzalar.delete(anahtarMetni);
  imzalar.set(anahtarMetni, simdi);
  if (imzalar.size > enCokImza) {
    const enEski = imzalar.keys().next().value;
    if (enEski !== undefined) imzalar.delete(enEski);
  }
  return false;
};

// Testler: tutulan imzaları siler.
export const tekrarlariUnut = (): void => {
  ortak[imzaAnahtari]?.clear();
};

export const hataIzlemeAraciniBagla = (arac: HataIzlemeAraci | undefined): void => {
  ortak[anahtar] = arac;
};

export const hatayiKaydet = (
  hata: unknown,
  baglam: GunlukAlanlari = {},
  seviye: IzlenenHata["seviye"] = "hata",
  // Aynı hatanın tekrarı yalnız günlüğe yazılabilir (veritabanı havuzu, kart 0361).
  { izlemeAracina: istenen = true }: { izlemeAracina?: boolean } = {},
): void => {
  const izlemeAracina = istenen && !tekrarMi(imza(hata, baglam, seviye), Date.now());
  gunluk[seviye]("beklenmeyen hata", {
    ...baglam,
    hata,
    ...(izlemeAracina ? {} : { izlemeAraci: "tekrar, gönderilmedi" }),
  });
  const izlemeAraci = ortak[anahtar];
  if (izlemeAraci === undefined || !izlemeAracina) return;
  try {
    izlemeAraci({ seviye, hata: maskele(hata), baglam: maskele(baglam) });
  } catch (aracHatasi) {
    gunluk.uyari("hata izleme aracı hatayı alamadı", { hata: aracHatasi });
  }
};

// Yakalanmamış süreç hatası ölümcül seviyede kaydedilir. İzleyici dinleyici (Monitor) sürecin
// davranışını değiştirmez: Next.js hatayı kendi de yazar ve sunucuyu ayakta tutar. Uygulama
// açılırken bir kez çağrılır (instrumentation.ts).
export const surecHatalariniBagla = (): void => {
  process.on("uncaughtExceptionMonitor", (hata, kaynak) => {
    hatayiKaydet(hata, { kaynak: "surec", tur: kaynak }, "olumcul");
  });
};
