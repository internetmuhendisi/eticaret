// Sahip panelinin testleri için sahte sunucu kayıtları (kart 0401): sunucudaki yayın klasörünün düzeni (etkin yayın,
// yayın kaydı, kimlik), yedek kaydının kopyası, açılış sonucu ve bekçilerin ölçümü, verilen kök klasörde. Siteler
// ekranının veri testi ve tarayıcı testi kullanır.
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const sahteSiteKur = (
  kok: string,
  kodAdi: string,
  {
    ortam = "deneme",
    tur = "gercek",
    gorunenAd = `Ad ${kodAdi}`,
    kimlikte = "0.90.0",
    calisan = kimlikte,
    teslimTarihi,
  }: {
    ortam?: string;
    tur?: "gercek" | "demo";
    gorunenAd?: string;
    kimlikte?: string;
    calisan?: string;
    teslimTarihi?: string;
  } = {},
): void => {
  const klasor = join(kok, "yayin", ortam, kodAdi);
  mkdirSync(join(klasor, "2", "site"), { recursive: true });
  writeFileSync(join(klasor, "etkin"), "2\n");
  const kayit = (no: number, surum: string, sonuc = "basarili") =>
    JSON.stringify({
      no,
      tur: "yayin",
      etkin: no,
      kayit: "abc",
      surum,
      goruntu: "g",
      zaman: `2026-12-0${no}T10:00:00Z`,
      sonuc,
      degisiklikToplami: 1,
      degisiklikNotlari: [],
    });
  writeFileSync(
    join(klasor, "kayit.jsonl"),
    [kayit(1, "0.80.0"), kayit(2, calisan), kayit(3, "0.91.0", "basarisiz")].join("\n"),
  );
  writeFileSync(
    join(klasor, "2", "site", "kimlik.json"),
    JSON.stringify({
      kodAdi,
      gorunenAd,
      tur,
      adresler: { deneme: `https://${kodAdi}.deneme.ornek.test` },
      cekirdekSurumu: kimlikte,
      teslimDurumu: { magazaSahibiHesabi: "tamam" },
      ...(teslimTarihi === undefined ? {} : { teslimTarihi }),
    }),
  );
};

export const sahteYedekKaydi = (
  site: string,
  tur: string,
  zaman: string,
  { sonuc = "basarili", sebep = "", ortam = "deneme" } = {},
): string =>
  JSON.stringify({ zaman, ortam, site, tur, sonuc, sebep, dosya: `${tur}.gz`, boyut: 1 });

// Gece yedeği, dosya yedeği ve ikinci kopya (sunucu denetiminin istediği üçü).
export const sahteGeceYedekleri = (
  site: string,
  zaman: Date,
  { sonuc = "basarili", sebep = "", ortam = "deneme" } = {},
): string[] => {
  const iso = (dakika: number) => new Date(zaman.getTime() + dakika * 60_000).toISOString();
  return [
    sahteYedekKaydi(site, "gece", iso(0), { sonuc, sebep, ortam }),
    sahteYedekKaydi(site, "dosya", iso(5), { ortam }),
    sahteYedekKaydi(site, "ikinci", iso(10), { ortam }),
  ];
};

export const sahteYedekKaydiYaz = (kok: string, satirlar: string[]): void => {
  mkdirSync(join(kok, "okuma"), { recursive: true });
  writeFileSync(join(kok, "okuma", "yedek-kaydi.jsonl"), satirlar.join("\n"));
};
export const sahteYedekKaydiEkle = (kok: string, satirlar: string[]): void =>
  appendFileSync(join(kok, "okuma", "yedek-kaydi.jsonl"), `\n${satirlar.join("\n")}`);

export const sahteAcilisSonucu = (
  kok: string,
  kodAdi: string,
  sonuc: { zaman: string; maddeler: unknown[] },
  ortam = "deneme",
): void => {
  mkdirSync(join(kok, "okuma", "acilis", ortam), { recursive: true });
  writeFileSync(join(kok, "okuma", "acilis", ortam, `${kodAdi}.json`), JSON.stringify(sonuc));
};

// Bekçilerin toplayıcısının ölçümü (sunucu/bekci/topla.sh biçimi): disk, bellek, işlemci.
export const sahteBekciOlcumu = (kok: string, an: Date): void => {
  mkdirSync(join(kok, "okuma", "bekci"), { recursive: true });
  writeFileSync(
    join(kok, "okuma", "bekci", "olcumler.txt"),
    [
      `an ${Math.floor(an.getTime() / 1000)}`,
      "disk 41",
      "bellek 8000000 2960000",
      "yuk 1 1 0.88 4",
    ].join("\n"),
  );
};

// Sitenin durum ucunun geçerli cevabı (cekirdek/moduller/site-durumu/sema.ts).
export const sahteDurumCevabi = (ek: Record<string, unknown> = {}) => ({
  bicim: 1,
  an: "2026-12-03T11:55:00.000Z",
  cekirdek: { surum: "0.90.0", iz: null },
  eklentiler: ["stoga-gelince-haber-ver"],
  satis: { satista: false, siparisAliyor: true },
  isler: { hatali: { toplam: 0, turler: {} }, bekleyen: { toplam: 3, enEskiSaniye: 125 } },
  siparisler: {
    paraBirimi: "TRY",
    bugun: { ciro: 184_000, siparis: 2 },
    yediGun: { ciro: 946_050, siparis: 11 },
    odemeBekleyen: 1,
    bakilacak: 0,
    iade: 0,
  },
  acilis: null,
  ...ek,
});
