// Sahip panelinin sunucudaki kayıtları okuması (kart 0399, karar 0012 ve 0239). Kutu iki klasörü salt okunur bağlar:
// yayın klasörü (/srv/altyapi/yayin: her sitenin kayit.jsonl, etkin ve yayının site klasöründeki kimlik.json) ve okuma
// klasörü (/srv/altyapi/okuma: yedek kaydının kopyası, açılış kontrolünün son sonucu). Kayıtlar sunucu denetiminin
// işlevleriyle çözülür (sahip-paneli/sunucu-kayitlari.ts). Okunamayan dosya o sitenin o bilgisini boş bırakır,
// ötekileri düşürmez.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { aramaMotorunaAcikMi } from "../../cekirdek/moduller/gorunurluk/dizin.ts";
import { olcumlerDosyasi } from "../bekci/olcumler.ts";
import {
  type AcilisSonucu,
  acilisSonucuDosyasi,
  etkinYayinSurumu,
  etkinYigini,
  type YayinKaydi,
  type YedekKaydi,
  yayinKayitlariniCoz,
  yedekKaydiKopyasi,
  yedekKayitlariniCoz,
} from "../sunucu-kayitlari.ts";
import { kutudakiKayitlar, sunucuKayitlariDegiskeni } from "./kayit.ts";

// Kutudaki bağlama yerleri (kayit.ts). Yerelde ve testte ortam değişkeniyle verilir.
export const kayitlarinKoku = (): string =>
  process.env[sunucuKayitlariDegiskeni] || kutudakiKayitlar.kok;

const kodAdiKalibi = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ortamKalibi = /^[a-z]+$/;

// Kimliğin sahip panelinin kullandığı alanları. Eski yayının kimliği daha az alan taşıyabilir: okunamayan alan yoktur.
export type KimlikOzeti = {
  gorunenAd: string | null;
  tur: string | null;
  cekirdekSurumu: string | null;
  adresler: { deneme: string | null; canli: string | null };
  teslimDurumu: Record<string, string> | null;
  teslimTarihi: string | null;
};

export type SunucudakiSite = {
  // "<ortam>/<kod adı>"
  anahtar: string;
  ortam: string;
  kodAdi: string;
  etkin: number | null;
  etkinSurum: string | null;
  kimlik: KimlikOzeti | null;
  yayinlar: YayinKaydi[];
  // Okunamayan kaynaklar (dosyanın adıyla).
  okunamayan: string[];
};

const metin = (deger: unknown): string | null => (typeof deger === "string" ? deger : null);

export const kimlikOzeti = (ham: unknown): KimlikOzeti | null => {
  if (typeof ham !== "object" || ham === null) return null;
  const k = ham as Record<string, unknown>;
  const adresler = (
    typeof k["adresler"] === "object" && k["adresler"] !== null ? k["adresler"] : {}
  ) as Record<string, unknown>;
  const teslim = k["teslimDurumu"];
  return {
    gorunenAd: metin(k["gorunenAd"]),
    tur: metin(k["tur"]),
    cekirdekSurumu: metin(k["cekirdekSurumu"]),
    adresler: { deneme: metin(adresler["deneme"]), canli: metin(adresler["canli"]) },
    teslimDurumu:
      typeof teslim === "object" && teslim !== null
        ? Object.fromEntries(
            Object.entries(teslim).filter(
              (satir): satir is [string, string] => typeof satir[1] === "string",
            ),
          )
        : null,
    teslimTarihi: metin(k["teslimTarihi"]),
  };
};

const oku = (dosya: string): string | null => {
  try {
    return readFileSync(dosya, "utf8");
  } catch {
    return null;
  }
};

const klasorler = (klasor: string): string[] => {
  try {
    return readdirSync(klasor, { withFileTypes: true })
      .filter((girdi) => girdi.isDirectory())
      .map((girdi) => girdi.name)
      .sort();
  } catch {
    return [];
  }
};

// Yayın klasöründeki siteler: etkin dosyası olanlar (yayında olan siteler; ön kapının listesiyle aynı kural).
export const sunucudakiSiteler = (kok: string = kayitlarinKoku()): SunucudakiSite[] => {
  const yayin = join(kok, kutudakiKayitlar.yayin);
  return klasorler(yayin)
    .filter((ortam) => ortamKalibi.test(ortam))
    .flatMap((ortam) =>
      klasorler(join(yayin, ortam))
        .filter((kodAdi) => kodAdiKalibi.test(kodAdi))
        .flatMap((kodAdi): SunucudakiSite[] => {
          const klasor = join(yayin, ortam, kodAdi);
          const etkinMetni = oku(join(klasor, "etkin"));
          if (etkinMetni === null) return [];
          const okunamayan: string[] = [];
          const etkin = /^[1-9]\d*$/.test(etkinMetni.trim()) ? Number(etkinMetni.trim()) : null;
          if (etkin === null) okunamayan.push("etkin");
          let yayinlar: YayinKaydi[] = [];
          const kayitMetni = oku(join(klasor, "kayit.jsonl"));
          try {
            yayinlar = kayitMetni === null ? [] : yayinKayitlariniCoz(kayitMetni);
          } catch {
            okunamayan.push("kayit.jsonl");
          }
          if (kayitMetni === null) okunamayan.push("kayit.jsonl");
          let kimlik: KimlikOzeti | null = null;
          if (etkin !== null) {
            const kimlikMetni = oku(join(klasor, String(etkin), "site", "kimlik.json"));
            try {
              kimlik = kimlikMetni === null ? null : kimlikOzeti(JSON.parse(kimlikMetni));
            } catch {
              kimlik = null;
            }
            if (kimlik === null) okunamayan.push("kimlik.json");
          }
          return [
            {
              anahtar: `${ortam}/${kodAdi}`,
              ortam,
              kodAdi,
              etkin,
              etkinSurum: etkin === null ? null : (etkinYayinSurumu(yayinlar, etkin) ?? null),
              kimlik,
              yayinlar,
              okunamayan,
            },
          ];
        }),
    );
};

// Etkin yayının yığını boş değilse son başarılı yayın ve son kayıt (başarısız da olabilir) ayrıca okunur.
export const yayinOzeti = (site: SunucudakiSite) => {
  const son = site.yayinlar.at(-1) ?? null;
  const sonBasarili = site.yayinlar.findLast((k) => k.sonuc === "basarili") ?? null;
  return {
    sonKayit: son,
    sonBasarili,
    geriDonuldu: son?.tur === "geri-donus" && son.sonuc === "basarili",
    yigin: etkinYigini(site.yayinlar),
  };
};

export const yedekKayitlari = (kok: string = kayitlarinKoku()): YedekKaydi[] | null => {
  const metni = oku(join(kok, kutudakiKayitlar.okuma, yedekKaydiKopyasi));
  return metni === null ? null : yedekKayitlariniCoz(metni);
};

export const acilisSonucu = (
  ortam: string,
  kodAdi: string,
  kok: string = kayitlarinKoku(),
): AcilisSonucu | null => {
  const dosya = join(kok, kutudakiKayitlar.okuma, acilisSonucuDosyasi(ortam, kodAdi));
  if (!existsSync(dosya)) return null;
  try {
    return JSON.parse(oku(dosya) ?? "") as AcilisSonucu;
  } catch {
    return null;
  }
};

// Etkin yayının site klasöründeki ayarlar.json; okunamazsa null.
const siteninAyarlari = (site: SunucudakiSite, kok: string): Record<string, unknown> | null => {
  if (site.etkin === null) return null;
  const metni = oku(
    join(
      kok,
      kutudakiKayitlar.yayin,
      site.ortam,
      site.kodAdi,
      String(site.etkin),
      "site",
      "ayarlar.json",
    ),
  );
  if (metni === null) return null;
  try {
    const ayarlar = JSON.parse(metni) as unknown;
    return typeof ayarlar === "object" && ayarlar !== null && !Array.isArray(ayarlar)
      ? (ayarlar as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

// Sitenin e-postasının iki ayarı (bekçiler, kart 0400). Okunamazsa null.
export const siteninEpostaAyarlari = (
  site: SunucudakiSite,
  kok: string = kayitlarinKoku(),
): { hizmet: boolean; gonderen: boolean } | null => {
  const ayarlar = siteninAyarlari(site, kok);
  if (ayarlar === null) return null;
  const dolu = (ad: string) => typeof ayarlar[ad] === "string" && ayarlar[ad] !== "";
  return { hizmet: dolu("epostaHizmeti"), gonderen: dolu("epostaGonderenAdresi") };
};

// Sitenin asıl adresi arama motorlarına açık mı (bekçiler, kart 0473): sitenin kendi kuralı (aramaMotorunaAcikMi),
// yazılmamış ayar varsayılanıdır (kapalı). Okunamazsa null.
export const siteninAramaAyari = (
  site: SunucudakiSite,
  kok: string = kayitlarinKoku(),
): boolean | null => {
  const ayarlar = siteninAyarlari(site, kok);
  if (ayarlar === null) return null;
  return aramaMotorunaAcikMi({
    ayarlar: {
      aramaMotorlarinaAcik: ayarlar["aramaMotorlarinaAcik"] === true,
      temaDemosu: ayarlar["temaDemosu"] === true,
    },
  });
};

// Bekçilerin toplayıcısının son ölçümü (sunucu/bekci/topla.sh). Dosya yoksa null.
export const bekciOlcumleri = (kok: string = kayitlarinKoku()): string | null =>
  oku(join(kok, kutudakiKayitlar.okuma, olcumlerDosyasi));
