// Hata izlemede ani artış (kart 0440, karar 0253). Toplayıcı hata izleme aracından her projenin bugüne kadar işlenmiş
// olay sayısını ve son 70 dakikada görülen sorunlarını okur (olcumler.ts, "hata" satırları); bekçi her çalışmada bu
// sayımı hata_sayimlari'na yazar. Artış iki sayımın farkıdır: aracın kendi sayacı (digested_event_count) atılan
// olayı saymaz, yalnız işleneni. Kural saf işlevdir (hataArtisiKarari); okuma ve yazma burada.
import { gt, lt, sql } from "drizzle-orm";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import { bekciAyari } from "./kontroller";
import { hataSayimlari } from "./model";
import type { Olcumler } from "./olcumler";

export type HataSayimKaydi = {
  an: Date;
  toplam: number;
  // Yalnız son 75 dakikanın kayıtlarında dolu; daha eski kayıtlar saatte bir noktadır, sorunsuz okunur.
  sorunlar: { kimlik: string; sayi: number }[];
};

type Islem = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];

const dakika = 60_000;
const saat = 60 * dakika;
const gun = 24 * saat;

// Sitenin hata izleme yeri: aracın ortamı ve projesi (projenin adı sitenin kod adıdır).
export const hataYeri = (ortam: string, proje: string): string => `${ortam}/${proje}`;

// Ölçümün sayımlarını yazar. Araç okunamadıysa ("eksik hata") hiçbir şey yazılmaz; aynı ölçüm iki kez yazılmaz.
export const sayimlariYaz = async (islem: Islem, olcumler: Olcumler | null): Promise<void> => {
  if (olcumler === null || olcumler.an === null || olcumler.eksik.includes("hata")) return;
  if (olcumler.hata.length === 0) return;
  const an = new Date(olcumler.an * 1000);
  await islem
    .insert(hataSayimlari)
    .values(
      olcumler.hata.map((h) => ({
        yer: hataYeri(h.ortam, h.proje),
        an,
        toplam: h.toplam,
        sorunlar: h.sorunlar,
      })),
    )
    .onConflictDoNothing();
};

// Kuralın girdisi: yer → eskiden yeniye kayıtlar. Son 75 dakika tam (sorunlarıyla), öncesi saatte bir nokta.
export const sayimlariOku = async (
  islem: Islem,
  simdi: Date,
): Promise<Map<string, HataSayimKaydi[]>> => {
  const yakinSinir = new Date(simdi.getTime() - 75 * dakika);
  const uzakSinir = new Date(simdi.getTime() - (bekciAyari.hataArtisiGecmisGun * gun + 2 * saat));
  const yakin = await islem.select().from(hataSayimlari).where(gt(hataSayimlari.an, yakinSinir));
  const uzak = await islem.execute<{ yer: string; an: Date | string; toplam: number | string }>(sql`
    select distinct on (yer, date_trunc('hour', an)) yer, an, toplam from ${hataSayimlari}
    where an > ${uzakSinir} and an <= ${yakinSinir}
    order by yer, date_trunc('hour', an), an`);
  const sonuc = new Map<string, HataSayimKaydi[]>();
  const ekle = (yer: string, kayit: HataSayimKaydi) => {
    const liste = sonuc.get(yer) ?? [];
    liste.push(kayit);
    sonuc.set(yer, liste);
  };
  for (const r of uzak.rows)
    ekle(r.yer, { an: new Date(r.an), toplam: Number(r.toplam), sorunlar: [] });
  for (const r of yakin) ekle(r.yer, { an: r.an, toplam: r.toplam, sorunlar: r.sorunlar });
  for (const liste of sonuc.values()) liste.sort((a, b) => a.an.getTime() - b.an.getTime());
  return sonuc;
};

export const sayimlariTemizle = async (vt: Veritabani, simdi: Date): Promise<void> => {
  await vt
    .delete(hataSayimlari)
    .where(
      lt(hataSayimlari.an, new Date(simdi.getTime() - (bekciAyari.hataArtisiGecmisGun + 1) * gun)),
    );
};
