// Uyarılar ekranının verisi (kart 0400, karar 0241): bekçilerin son çalışması, açık uyarılar, son yedi günde
// kapananlar ve her kontrolün her yerdeki son sonucu. Yazılar ekranda sahip panelinin dili ve saat dilimiyle kurulur;
// burada yalnız satırlar okunur.
import { desc, gt, isNull, sql } from "drizzle-orm";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import { type KaynakTeslimi, kaynaklarinTeslimi } from "../eposta-teslimi/servis";
import type { KontrolKodu } from "./kontroller";
import type { KontrolSonucu } from "./kurallar";
import { bekciRaporlari, bekciUyarilari } from "./model";

export const kapananlarGunu = 7;

export type Uyari = typeof bekciUyarilari.$inferSelect;
export type SonRapor = {
  kontrol: KontrolKodu;
  yer: string;
  sonuc: KontrolSonucu;
  neden: string | null;
  an: Date;
};

export type UyarilarVerisi = {
  sonCalisma: Date | null;
  aciklar: Uyari[];
  kapananlar: Uyari[];
  sonRaporlar: SonRapor[];
  // Uyarının açılış ve "düzeldi" e-postasının teslim durumu (kart 0430), uyarının kimliğiyle.
  teslimler: Map<string, KaynakTeslimi>;
};

const sonucSirasi: Record<KontrolSonucu, number> = { sorun: 0, olculemedi: 1, tamam: 2 };

// Her (kontrol, yer) çiftinin en yeni raporu, sorunlar önce (Uyarılar ve Siteler ekranı, kart 0401). Raporlar en çok
// saklama süresi kadardır.
export const sonRaporlariOku = async (vt: Veritabani): Promise<SonRapor[]> => {
  const { rows } = await vt.execute<{
    kontrol: string;
    yer: string;
    sonuc: string;
    neden: string | null;
    an: Date | string;
  }>(sql`
    select distinct on (kontrol, yer) kontrol, yer, sonuc, neden, an
    from ${bekciRaporlari} order by kontrol, yer, an desc`);
  return rows
    .map((r) => ({
      kontrol: r.kontrol as KontrolKodu,
      yer: r.yer,
      sonuc: r.sonuc as KontrolSonucu,
      neden: r.neden,
      an: new Date(r.an),
    }))
    .sort(
      (a, b) =>
        sonucSirasi[a.sonuc] - sonucSirasi[b.sonuc] ||
        a.yer.localeCompare(b.yer) ||
        a.kontrol.localeCompare(b.kontrol),
    );
};

// Bekçilerin son çalışmasının anı (en yeni rapor); hiç rapor yoksa null.
export const sonCalismaOku = async (vt: Veritabani): Promise<Date | null> => {
  const [son] = await vt
    .select({ an: sql<Date | string | null>`max(${bekciRaporlari.an})` })
    .from(bekciRaporlari);
  return son?.an ? new Date(son.an) : null;
};

export const uyarilarVerisi = async (vt: Veritabani, simdi: Date): Promise<UyarilarVerisi> => {
  const sonCalisma = await sonCalismaOku(vt);
  const aciklar = await vt
    .select()
    .from(bekciUyarilari)
    .where(isNull(bekciUyarilari.kapanma))
    .orderBy(desc(bekciUyarilari.acilma));
  const kapananlar = await vt
    .select()
    .from(bekciUyarilari)
    .where(gt(bekciUyarilari.kapanma, new Date(simdi.getTime() - kapananlarGunu * 86_400_000)))
    .orderBy(desc(bekciUyarilari.kapanma));
  const sonRaporlar = await sonRaporlariOku(vt);
  const teslimler = await kaynaklarinTeslimi(
    vt,
    [...aciklar, ...kapananlar].map((u) => u.kimlik),
  );
  return {
    sonCalisma,
    aciklar,
    kapananlar,
    sonRaporlar,
    teslimler,
  };
};
