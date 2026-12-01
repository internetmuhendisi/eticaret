// Ürünler listesinin eklenti eklerinin sunucu tarafı (kart 0387, karar 0232): süzgecin koşulu ve satırın verisi.
// Ek yalnız eklenti sitede açıkken ve yöneticinin izni varken etkindir (urunListesiEtkinEkleri); kapalı ekin süzgeç
// değeri yok sayılır.
import type { SQL } from "drizzle-orm";
import type { Site } from "../ayar-semasi/site-klasoru.ts";
import type { GirisIzni } from "../kayitlar/izinler.ts";
import type { Veritabani } from "../veritabani/baglanti.ts";
import { eklentiAcikMi } from "./acik.ts";
import { trendyolUrunListesiVerisi } from "./trendyol-baglantisi/urun-listesi-verisi.ts";
import { type UrunListesiEkKodu, urunListesiEkleri } from "./urun-listesi-ekleri.ts";

type EkVerisi = {
  kosul: (vt: Veritabani, site: Site, secilenler: readonly string[]) => Promise<SQL | undefined>;
  satirlar: (
    vt: Veritabani,
    site: Site,
    kimlikler: readonly string[],
  ) => Promise<Map<string, unknown>>;
};

const ekVerileri: Record<UrunListesiEkKodu, EkVerisi> = {
  trendyol: trendyolUrunListesiVerisi,
};

export const urunListesiEtkinEkleri = (
  site: Site,
  yetkili: (izin: GirisIzni<"yonetici">) => boolean,
): UrunListesiEkKodu[] =>
  urunListesiEkleri
    .filter((ek) => eklentiAcikMi(site, ek.eklenti) && yetkili(ek.izin))
    .map((ek) => ek.kod);

// Etkin eklerin süzgeç koşulları (birlikte "ve").
export const urunListesiEkKosullari = async (
  vt: Veritabani,
  site: Site,
  ekler: readonly UrunListesiEkKodu[],
  suzgecler: Readonly<Record<string, readonly string[]>>,
): Promise<SQL[]> => {
  const kosullar: SQL[] = [];
  for (const kod of ekler) {
    const secilen = suzgecler[kod] ?? [];
    if (secilen.length === 0) continue;
    const kosul = await ekVerileri[kod].kosul(vt, site, secilen);
    if (kosul !== undefined) kosullar.push(kosul);
  }
  return kosullar;
};

// Satırların ek verisi: ürünün kimliği → ekin kodu → veri.
export const urunListesiEkSatirlari = async (
  vt: Veritabani,
  site: Site,
  ekler: readonly UrunListesiEkKodu[],
  kimlikler: readonly string[],
): Promise<Map<string, Record<string, unknown>>> => {
  const sonuc = new Map<string, Record<string, unknown>>(kimlikler.map((k) => [k, {}]));
  for (const kod of ekler) {
    const veri = await ekVerileri[kod].satirlar(vt, site, kimlikler);
    for (const [kimlik, deger] of veri) {
      const satir = sonuc.get(kimlik);
      if (satir !== undefined) satir[kod] = deger;
    }
  }
  return sonuc;
};
