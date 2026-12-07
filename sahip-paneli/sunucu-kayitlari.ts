// Sunucudaki yayın ve yedek kayıtlarının biçimi, çözümü ve kuralı (kart 0399). Sunucu denetimi ve komutlar bu kayıtları
// ssh ile okur (komutlar/yayin.mts, komutlar/yedek.mts yeniden dışa aktarır), sahip paneli salt okunur bağlanmış
// klasörden okur: iki yol aynı işlevleri kullanır, yeniden yazılmaz. Bu dosya yalnız tür ve saf işlev taşır.
import type { GeriDonusNotu } from "../cekirdek/veritabani/guncelle.ts";
import { sahipSunucuAdi } from "./ad.ts";

// --- Yayın kaydı (/srv/altyapi/yayin/<ortam>/<kod adı>/kayit.jsonl, kart 0021) ---

export type YayinKaydi = {
  no: number;
  tur: "yayin" | "geri-donus";
  // Trafiği alan yayının numarası (yayında kendisi, geri dönüşte dönülen yayın).
  etkin: number;
  kayit: string;
  surum: string;
  goruntu: string;
  zaman: string;
  sonuc: "basarili" | "basarisiz";
  neden?: string;
  // Yayın anında veritabanında uygulanmış değişiklik sayısı ve kayıttaki bütün değişikliklerin
  // geri dönüş notları. Veritabanına dokunulmadıysa null.
  degisiklikToplami: number | null;
  degisiklikNotlari: GeriDonusNotu[];
  // Yayının kutu tanımındaki bellek sınırı (kart 0094, karar 0165). Bu alandan önceki yayınların kutusu sınırsızdır;
  // geri dönüş yayının kendi tanımını açtığı için sunucu denetimi beklenen değeri buradan okur.
  bellekSiniri?: string;
  // Yayınlanan çekirdeğin parmak izi (kart 0040, karar 0205). Bu alandan önceki kayıtların izi git kaydından hesaplanır.
  cekirdekIzi?: string;
};

export const yayinKayitlariniCoz = (metin: string): YayinKaydi[] =>
  metin
    .split("\n")
    .filter((satir) => satir.trim())
    .map((satir, sira) => {
      try {
        return JSON.parse(satir) as YayinKaydi;
      } catch {
        throw new Error(`Yayın kaydının ${sira + 1}. satırı okunamadı.`);
      }
    });

// Trafiğin geçtiği yayınların sırası: başarılı yayın üste eklenir, başarılı geri dönüş üsttekini
// kaldırır. Üstteki etkin yayındır, altındaki geri dönüşün hedefidir.
export const etkinYigini = (kayitlar: YayinKaydi[]): number[] => {
  const yigin: number[] = [];
  for (const kayit of kayitlar) {
    if (kayit.sonuc !== "basarili") continue;
    if (kayit.tur === "yayin") yigin.push(kayit.etkin);
    else yigin.pop();
  }
  return yigin;
};

// Etkin yayının sürümü: o yayını trafiğe veren son başarılı kaydın sürümü (yayında da geri
// dönüşte de kayıt dönülen yayının sürümünü taşır). Kayıt yoksa undefined. Sunucu denetimi
// sağlık ucunu bununla karşılaştırır (kart 0023): bilgisayardaki kimlik sonraki bir sürüme
// geçmiş olabilir, çalışan kutu ise kayıttaki sürümdedir.
export const etkinYayinSurumu = (kayitlar: YayinKaydi[], etkin: number): string | undefined =>
  kayitlar.findLast((kayit) => kayit.sonuc === "basarili" && kayit.etkin === etkin)?.surum;

// --- Yedek kaydı (/srv/altyapi/yedek/kayit.jsonl, kart 0024) ---

export type YedekKaydi = {
  zaman: string;
  ortam: string;
  site: string;
  tur: string;
  sonuc: string;
  sebep: string;
  dosya: string;
  boyut: number;
};

// Yarım yazılmış satır (disk dolu, kesinti) okumayı düşürmez; son kayıt eksik kalırsa denetim zaten
// eski ya da yok sayar.
export const yedekKayitlariniCoz = (metin: string): YedekKaydi[] =>
  metin.split("\n").flatMap((satir) => {
    if (!satir.trim()) return [];
    try {
      return [JSON.parse(satir) as YedekKaydi];
    } catch {
      return [];
    }
  });

export const gecerlilikSiniri = 26 * 60 * 60 * 1000;

// Gizli kopya (kart 0444, karar 0259): siteleri olan her ortamın son gizli kopyası ve onun ikinci kopyası başarılı ve 26
// saatten yeni olmalı. Kopya gece işinde ya da elle (gece.sh --gizli) alınır; depodaki klasörü gizliKopyaKlasoru'dur.
export const gizliKopyaKlasoru = "altyapi--gizli-kopya";
export const gizliKopyaKayitHatalari = (
  kayitlar: YedekKaydi[],
  ortamlar: string[],
  simdi: number,
): string[] =>
  ortamlar.flatMap((ortam) => {
    const ad = `${ortam}/${gizliKopyaKlasoru}`;
    const son = (tur: string) =>
      kayitlar.findLast((k) => k.ortam === ortam && k.site === gizliKopyaKlasoru && k.tur === tur);
    const hatalar: string[] = [];
    for (const [tur, adi] of [
      ["gizli", "gizli kopya"],
      ["ikinci", "gizli kopyanın ikinci kopyası"],
    ] as const) {
      const k = son(tur);
      if (!k) hatalar.push(`${ad}: ${adi} kaydı yok`);
      else if (k.sonuc !== "basarili") hatalar.push(`${ad}: son ${adi} başarısız (${k.sebep})`);
      else if (simdi - Date.parse(k.zaman) > gecerlilikSiniri)
        hatalar.push(`${ad}: son ${adi} 26 saatten eski (${k.zaman})`);
    }
    return hatalar;
  });

// Her sitenin son gece yedeği ve son dosya yedeği başarılı ve 26 saatten yeni olmalı; son gece işinde site dışı hata
// (anahtarsız veritabanı, kilit) da kırmızıdır. Elle alınan yedek gece işinin yerine geçmez.
export const yedekKayitHatalari = (
  kayitlar: YedekKaydi[],
  siteler: { ortam: string; kodAdi: string }[],
  simdi: number,
): string[] => {
  const hatalar: string[] = [];
  for (const { ortam, kodAdi } of siteler) {
    const gece = kayitlar.filter((k) => k.ortam === ortam && k.site === kodAdi && k.tur === "gece");
    const son = gece.at(-1);
    if (!son) hatalar.push(`${ortam}/${kodAdi}: gece yedeği kaydı yok`);
    else if (son.sonuc !== "basarili")
      hatalar.push(`${ortam}/${kodAdi}: son gece yedeği başarısız (${son.sebep})`);
    else if (simdi - Date.parse(son.zaman) > gecerlilikSiniri)
      hatalar.push(`${ortam}/${kodAdi}: son gece yedeği 26 saatten eski (${son.zaman})`);
    // Dosya yedeği (kart 0093, karar 0207): gece işinde ya da elle (--dosya), aynı sınırla. Sahip panelinin dosyası
    // yoktur (kart 0398): yalnız veritabanı ve ikinci kopya.
    const dosya = kayitlar
      .filter((k) => k.ortam === ortam && k.site === kodAdi && k.tur === "dosya")
      .at(-1);
    if (kodAdi === sahipSunucuAdi) {
      // dosya yedeği yok
    } else if (!dosya) hatalar.push(`${ortam}/${kodAdi}: dosya yedeği kaydı yok`);
    else if (dosya.sonuc !== "basarili")
      hatalar.push(`${ortam}/${kodAdi}: son dosya yedeği başarısız (${dosya.sebep})`);
    else if (simdi - Date.parse(dosya.zaman) > gecerlilikSiniri)
      hatalar.push(`${ortam}/${kodAdi}: son dosya yedeği 26 saatten eski (${dosya.zaman})`);
    // İkinci kopya (kart 0380, karar 0226): gece işinde ya da elle (--ikinci), aynı sınırla.
    const ikinci = kayitlar
      .filter((k) => k.ortam === ortam && k.site === kodAdi && k.tur === "ikinci")
      .at(-1);
    if (!ikinci) hatalar.push(`${ortam}/${kodAdi}: ikinci kopya kaydı yok`);
    else if (ikinci.sonuc !== "basarili")
      hatalar.push(`${ortam}/${kodAdi}: son ikinci kopya başarısız (${ikinci.sebep})`);
    else if (simdi - Date.parse(ikinci.zaman) > gecerlilikSiniri)
      hatalar.push(`${ortam}/${kodAdi}: son ikinci kopya 26 saatten eski (${ikinci.zaman})`);
  }
  const bilinen = new Set(siteler.map((s) => `${s.ortam}/${s.kodAdi}`));
  const onaylar = new Map<string, number>();
  kayitlar.forEach((k, sira) => {
    if (k.tur === "temizlik-onay") onaylar.set(`${k.ortam}/${k.site}`, sira);
  });
  const sonBasariliGece = kayitlar.findLastIndex((k) => k.tur === "gece" && k.sonuc === "basarili");
  kayitlar.forEach((k, sira) => {
    const ad = `${k.ortam}/${k.site}`;
    const taze = simdi - Date.parse(k.zaman) <= gecerlilikSiniri;
    if (k.sonuc === "basarili") return;
    // Temizlik hatası silme işareti demek olabilir: bilinen sitede elle onaylanana kadar kırmızı.
    if (k.tur === "temizlik") {
      if (sira > (onaylar.get(ad) ?? -1) && (bilinen.has(ad) || taze))
        hatalar.push(
          `${ad}: temizlik hata verdi (${k.sebep}), bakıp pnpm yedek-kaydi --temizlik-onayla=${ad}`,
        );
    } else if (k.tur === "gece" && taze && !bilinen.has(ad) && sira > sonBasariliGece) {
      // Sonraki gece işi başarıyla çalıştıysa eski hata kapanmıştır; süren durumu veritabanı listesi
      // ölçer (veritabaniHatalari).
      hatalar.push(`${ad}: ${k.sebep}`);
    }
  });
  return hatalar;
};

// --- Okuma klasörü (kart 0399, karar 0239) ---
// Sahip panelinin okuduğu, yalnız köke açık olmayan kayıtlar: yedek kaydının kopyası (sunucu/yedek/ortak.sh,
// okuma_kopyasi) ve her sitenin son açılış kontrolü sonucu (komutlar/acilis-kontrolu.mts). Klasör 0755, dosyalar 0644;
// gizli değer taşımaz. Sahip panelinin kutusu salt okunur bağlar, yayın klasörünü de (kayit.jsonl, kimlik.json).
export const okumaKoku = "/srv/altyapi/okuma";
export const yedekKaydiKopyasi = "yedek-kaydi.jsonl";
export const acilisSonucuDosyasi = (ortam: string, kodAdi: string): string =>
  `acilis/${ortam}/${kodAdi}.json`;

// Açılış kontrolünün son tam sonucu: her madde, geçip geçmediği, uygulanıp uygulanmadığı ve kırmızıysa nedeni.
export type AcilisSonucu = {
  zaman: string;
  maddeler: { kod: string; ad: string; gecti: boolean; uygulanmaz: boolean; neden: string }[];
};
