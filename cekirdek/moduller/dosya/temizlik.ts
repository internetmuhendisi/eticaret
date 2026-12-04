// Sitenin dosya temizliği (kart 0093, karar 0207). Arka plan sürecinde günde bir kez çalışır
// (cekirdek/arka-plan-isleri/isler.ts). Sitenin kendi kullanıcısıyla, kendi klasöründe çalışır; değerleri
// dosyaTemizligiAyari'ndadır.
//
// - Hiçbir kaydın kullanmadığı fatura belgesi (kart 0268) bir gün sonra silinmiş işaretlenir: ad ve adres taşır.
// - Silinmiş işaretli dosya kaliciSilmeGun sonra diskten silinir; kaydı iz olarak kalır. Bu süre yedeğin saklama
//   süresinden uzundur: geri yüklenen bir veritabanı yedeği dosyayı silinmemiş gösterebilir, kopyası depodadır.
// - Kaydı olmayan dosya (süreç kaydederken ölmüş, geri yükleme yarıda kalmış, demo sıfırlaması) silinmez, bildirilir.
//   Altyapı sahibinin bakıp bilerek bıraktığı kayıtsız dosyalar (bilinen_kayitsiz_dosyalar, kart 0416, karar 0247)
//   yalnız sayılır: gece raporu yalnız yeni kayıtsız dosya için uyarır.
// - Kaydı olup diskte olmayan silinmemiş dosya bildirilir: veri kaybıdır.
// - Kullanılmayan silinmemiş dosya (hiçbir kaydın başvurmadığı görsel) yalnız sayılır, işaretlenmez: yanlış bir
//   "kullanılmıyor" kararı görseli hemen kapatırdı. Galeriden, kategoriden kaldırılan görsel bugün işaretsiz kalır.
import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { and, inArray, isNull, lt, sql } from "drizzle-orm";
import { belgeTurleri, dosyaTemizligiAyari, kayitliDosyaTurleri } from "../../kayitlar/dosya.ts";
import { duzMetinSemasi } from "../../metinler/duz-metin.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { bilinenKayitsizDosyalar, dosyaBoyutlari, dosyalar } from "./model.ts";

export type DiskKarsilastirmasi = {
  // Kaydı olmayan ve bilinen sayılmamış dosyalar (yeniDosyaDakika'dan eski).
  kayitsiz: string[];
  // Kaydı olmayan ama bilinen sayılmış dosyaların sayısı.
  bilinenKayitsiz: number;
  // Kaydı olup diskte olmayan silinmemiş dosyalar.
  eksik: string[];
};

export type DosyaTemizligiSonucu = DiskKarsilastirmasi & {
  isaretlenenBelge: number;
  kaliciSilinen: number;
  kullanilmayan: number;
};

const gunMs = 24 * 60 * 60 * 1000;
const uzanti = (tur: string): string | undefined =>
  (kayitliDosyaTurleri as Record<string, { uzanti: string }>)[tur]?.uzanti;

// Bir dosyaya başvuran bütün sütunlar: dosyalar tablosuna giden yabancı anahtarlar (yeni tablo kendiliğinden girer)
// ve kimliği değerinde taşıyan iki JSON alanı: mağaza ayarları (logo) ve düzenin bütün sürümleri (geri dönülebilir).
// Görselin boyutları (dosya_boyutlari) kaynağa bağlıdır, kullanım sayılmaz: boyut, kaynağı kullanılırken kullanılır.
const kullanilanlar = async (vt: Veritabani | VeritabaniIslemi): Promise<Set<string>> => {
  const sutunlar = await vt.execute<{ sema: string; tablo: string; sutun: string }>(sql`
    select n.nspname as sema, t.relname as tablo, a.attname as sutun
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_class t on t.oid = c.conrelid
    join pg_catalog.pg_namespace n on n.oid = t.relnamespace
    join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.contype = 'f' and c.confrelid = 'public.dosyalar'::regclass
      and c.conrelid <> 'public.dosya_boyutlari'::regclass`);
  const kimlikler = new Set<string>();
  for (const { sema, tablo, sutun } of sutunlar.rows) {
    const satirlar = await vt.execute<{ k: string }>(
      sql`select distinct ${sql.identifier(sutun)}::text as k from ${sql.identifier(sema)}.${sql.identifier(tablo)} where ${sql.identifier(sutun)} is not null`,
    );
    for (const { k } of satirlar.rows) kimlikler.add(k);
  }
  return kimlikler;
};

// Kimliği JSON değerlerinde geçen dosyalar. Tablolar küçüktür (ayar sayısı, düzen sürümü sayısı).
const jsondaGecenler = async (
  vt: Veritabani | VeritabaniIslemi,
  adaylar: string[],
): Promise<Set<string>> => {
  if (adaylar.length === 0) return new Set();
  const metinler = await vt.execute<{ m: string }>(sql`
    select deger::text as m from public.magaza_ayarlari where deger is not null
    union all select duzen::text from public.duzen_surumleri`);
  const hepsi = metinler.rows.map((s) => s.m).join("\n");
  return new Set(adaylar.filter((k) => hepsi.includes(k)));
};

export const dosyaTemizligi = async (
  vt: Veritabani,
  klasor: string,
  simdi: Date = new Date(),
): Promise<DosyaTemizligiSonucu> => {
  const ayar = dosyaTemizligiAyari;
  const kullanilan = await kullanilanlar(vt);

  // Sahipsiz fatura belgeleri.
  const belgeler = await vt
    .select({ kimlik: dosyalar.kimlik })
    .from(dosyalar)
    .where(
      and(
        isNull(dosyalar.silinme_zamani),
        inArray(dosyalar.tur, Object.keys(belgeTurleri)),
        lt(
          dosyalar.olusturma_zamani,
          new Date(simdi.getTime() - ayar.sahipsizBelgeSaat * 3_600_000),
        ),
      ),
    );
  const adaylar0 = belgeler.map((b) => b.kimlik).filter((k) => !kullanilan.has(k));
  // İşaretleme kendi işleminde: satırlar kilitlenir, kullanım kilitten sonra yeniden okunur. Belgeyi bağlayan açık bir
  // işlem (fatura, paylaşımlı kilit) bitene kadar beklenir ve onun bağı görülür (kart 0093).
  const isaretlenecek =
    adaylar0.length === 0
      ? []
      : await vt.transaction(async (islem) => {
          const kilitli = await islem
            .select({ kimlik: dosyalar.kimlik })
            .from(dosyalar)
            .where(and(inArray(dosyalar.kimlik, adaylar0), isNull(dosyalar.silinme_zamani)))
            .orderBy(dosyalar.kimlik)
            .for("update");
          const simdiKullanilan = await kullanilanlar(islem);
          const json = await jsondaGecenler(
            islem,
            kilitli.map((s) => s.kimlik),
          );
          const secilen = kilitli
            .map((s) => s.kimlik)
            .filter((k) => !simdiKullanilan.has(k) && !json.has(k));
          if (secilen.length > 0) {
            await islem
              .update(dosyalar)
              .set({ silinme_zamani: simdi })
              .where(inArray(dosyalar.kimlik, secilen));
          }
          return secilen;
        });

  const { satirlar, adlar } = await dosyaSatirlari(vt);

  // Kalıcı silme: süresi dolan silinmiş işaretli dosyanın kendisi.
  const sinir = simdi.getTime() - ayar.kaliciSilmeGun * gunMs;
  let kaliciSilinen = 0;
  for (const [ad, satir] of adlar) {
    if (satir.silinme === null || satir.silinme.getTime() >= sinir) continue;
    try {
      await unlink(join(klasor, ad));
      kaliciSilinen += 1;
    } catch (hata) {
      if ((hata as NodeJS.ErrnoException).code !== "ENOENT") throw hata;
    }
  }

  const disk = await diskiKarsilastir(vt, klasor, simdi, adlar);

  // Kullanılmayan silinmemiş dosyalar (yalnız sayılır). Boyutlar ayrı sayılmaz.
  const boyutlar = new Set(
    (await vt.select({ k: dosyaBoyutlari.dosya_kimligi }).from(dosyaBoyutlari)).map((b) => b.k),
  );
  const adaylar = satirlar
    .filter((s) => s.silinme === null && !boyutlar.has(s.kimlik) && !kullanilan.has(s.kimlik))
    .map((s) => s.kimlik);
  const json = await jsondaGecenler(vt, adaylar);
  const kullanilmayan = adaylar.filter((k) => !json.has(k)).length;

  return {
    isaretlenenBelge: isaretlenecek.length,
    kaliciSilinen,
    ...disk,
    kullanilmayan,
  };
};

type DosyaSatiri = { kimlik: string; tur: string; silinme: Date | null };

// Bütün dosya satırları ve türü bilinenlerin diskteki adları.
const dosyaSatirlari = async (
  vt: Veritabani | VeritabaniIslemi,
): Promise<{ satirlar: DosyaSatiri[]; adlar: Map<string, DosyaSatiri> }> => {
  const satirlar = await vt
    .select({ kimlik: dosyalar.kimlik, tur: dosyalar.tur, silinme: dosyalar.silinme_zamani })
    .from(dosyalar);
  const adlar = new Map<string, DosyaSatiri>();
  for (const satir of satirlar) {
    const u = uzanti(satir.tur);
    if (u) adlar.set(`${satir.kimlik}.${u}`, satir);
  }
  return { satirlar, adlar };
};

// Diskteki dosyalarla kayıtların karşılaştırması: kaydı olmayanlar (bilinenler ayrı sayılır) ve kaydı olup diskte
// olmayanlar. Hiçbir şey yazmaz; temizlik ve yönetici aracının kayitsiz-durum işlemi kullanır.
export const diskiKarsilastir = async (
  vt: Veritabani | VeritabaniIslemi,
  klasor: string,
  simdi: Date = new Date(),
  hazirAdlar?: Map<string, DosyaSatiri>,
): Promise<DiskKarsilastirmasi> => {
  const adlar = hazirAdlar ?? (await dosyaSatirlari(vt)).adlar;
  const bilinen = new Set(
    (await vt.select({ ad: bilinenKayitsizDosyalar.ad }).from(bilinenKayitsizDosyalar)).map(
      (b) => b.ad,
    ),
  );
  const diskte = new Set(await readdir(klasor));
  const yeniSinir = simdi.getTime() - dosyaTemizligiAyari.yeniDosyaDakika * 60_000;
  const kayitsiz: string[] = [];
  let bilinenKayitsiz = 0;
  for (const ad of [...diskte].sort()) {
    if (adlar.has(ad)) continue;
    const bilgi = await stat(join(klasor, ad)).catch(() => undefined);
    if (!(bilgi?.isFile() && bilgi.mtimeMs < yeniSinir)) continue;
    if (bilinen.has(ad)) bilinenKayitsiz += 1;
    else kayitsiz.push(ad);
  }
  const eksik = [...adlar]
    .filter(([ad, satir]) => satir.silinme === null && !diskte.has(ad))
    .map(([ad]) => ad)
    .sort();
  return { kayitsiz, bilinenKayitsiz, eksik };
};

// Nedenin sınırı: tablonun denetimiyle aynı.
export const bilinenNedenEnCok = 300;

export type BilinenYapmaSonucu =
  | { tamam: true; eklenen: number }
  | { tamam: false; kod: "sayi-tutmadi"; kayitsiz: number }
  | { tamam: false; kod: "neden-gecersiz" };

// O anki bilinmeyen kayıtsız dosyaların hepsini bilinen sayar (kart 0416, karar 0247). Altyapı sahibi kaç dosya
// gördüğünü verir: sayı tutmazsa (arada yeni dosya geldi ya da gitti) hiçbir şey yazılmaz. Yeni kayıtsız dosya bir
// daha bu yolla gizlenmesin diye liste tek tek değil, görülen sayıyla birlikte onaylanır.
export const kayitsizlariBilinenYap = async (
  vt: Veritabani,
  klasor: string,
  girdi: { beklenen: number; neden: string },
  simdi: Date = new Date(),
): Promise<BilinenYapmaSonucu> => {
  const okunan = duzMetinSemasi(bilinenNedenEnCok).safeParse(girdi.neden);
  if (!okunan.success) return { tamam: false, kod: "neden-gecersiz" };
  const neden = okunan.data;
  // Kilit yoktur: dosyalar veritabanında değil diskte; aynı dosyayı iki kez yazmak ilkini değiştirmez.
  const { kayitsiz } = await diskiKarsilastir(vt, klasor, simdi);
  if (kayitsiz.length !== girdi.beklenen) {
    return { tamam: false, kod: "sayi-tutmadi", kayitsiz: kayitsiz.length };
  }
  if (kayitsiz.length > 0) {
    await vt
      .insert(bilinenKayitsizDosyalar)
      .values(kayitsiz.map((ad) => ({ ad, neden, isaretlenme_zamani: simdi })))
      .onConflictDoNothing();
  }
  return { tamam: true, eklenen: kayitsiz.length };
};
