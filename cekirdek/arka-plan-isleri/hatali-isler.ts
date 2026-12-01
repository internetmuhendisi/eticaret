// Hatalı arka plan işleri (kart 0059, karar 0228, 0230): panelin Hatalı işler ekranının listesi ve toplu işlemleri.
// İşin girdisi (müşterinin e-postası gibi kişisel bilgi taşıyabilir) okunmaz ve gösterilmez: tür, maskelenmiş son
// hata, deneme sayısı ve zamanlar. Yeniden kuyruğa alma ve silme her iş için ayrı işlemde, değişiklik kaydıyla; arada
// hatalı olmaktan çıkmış iş (yeniden denenmiş, silinmiş) "is-yok" ile işlenmez. Kuyruğun kuralı kuyruk.ts'tedir.
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { hatayiKaydet } from "../izleme/hata-katmani.ts";
import {
  type HataliIsTopluIslemi,
  hataliIsListesiSiniri,
  hataliIsTopluIslemKodlari,
  isDurumu,
  kayitliIsTurleri,
  yenidenDenenemezIsTurleri,
} from "../kayitlar/arka-plan.ts";
import type { DegisikligiYapan } from "../kayitlar/degisiklik-islemleri.ts";
import type { TopluSonuc } from "../kayitlar/liste.ts";
import { degisikligiKaydet } from "../moduller/degisiklik-kaydi/servis.ts";
import type { Veritabani } from "../veritabani/baglanti.ts";
import { kimlikSemasi } from "../veritabani/kimlik.ts";
import { hataliIsiSil, hataliIsiYenidenKuyrugaAl } from "./kuyruk.ts";
import { arkaPlanIsleri } from "./model.ts";

export type HataliIs = {
  kimlik: string;
  tur: string;
  // Kayıtlı ve son hatada kendi kaydını kapatmayan iş yeniden denenebilir.
  yenidenDenenebilir: boolean;
  sonHata: string | null;
  deneme: number;
  enCokDeneme: number;
  olusturulma: Date;
  bitis: Date | null;
};

export const yenidenDenenebilirMi = (tur: string): boolean =>
  (kayitliIsTurleri as readonly string[]).includes(tur) &&
  !(yenidenDenenemezIsTurleri as readonly string[]).includes(tur);

// En yeni hatalı işten en çok hataliIsListesiSiniri kadarı.
export const hataliIsListesi = async (vt: Veritabani): Promise<HataliIs[]> =>
  (
    await vt
      .select({
        kimlik: arkaPlanIsleri.kimlik,
        tur: arkaPlanIsleri.tur,
        sonHata: arkaPlanIsleri.son_hata,
        deneme: arkaPlanIsleri.deneme_sayisi,
        enCokDeneme: arkaPlanIsleri.en_cok_deneme,
        olusturulma: arkaPlanIsleri.olusturulma_zamani,
        bitis: arkaPlanIsleri.bitis_zamani,
      })
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.durum, isDurumu.hata))
      .orderBy(desc(arkaPlanIsleri.bitis_zamani), desc(arkaPlanIsleri.kimlik))
      .limit(hataliIsListesiSiniri)
  ).map((is) => ({ ...is, yenidenDenenebilir: yenidenDenenebilirMi(is.tur) }));

// Panel menüsündeki sayı: hatalı işlerin hepsi (listenin sınırı yok).
export const hataliIsSayisi = async (vt: Veritabani): Promise<number> =>
  (
    await vt
      .select({ sayi: sql<number>`count(*)::int` })
      .from(arkaPlanIsleri)
      .where(eq(arkaPlanIsleri.durum, isDurumu.hata))
  )[0]?.sayi ?? 0;

export const hataliIsTopluIslemiSemasi = z.strictObject({
  islem: z.enum(
    hataliIsTopluIslemKodlari as unknown as [HataliIsTopluIslemi, ...HataliIsTopluIslemi[]],
  ),
  isler: z.array(kimlikSemasi).min(1).max(hataliIsListesiSiniri),
});

export const hataliIsTopluIslem = async (
  vt: Veritabani,
  kim: DegisikligiYapan,
  girdi: z.output<typeof hataliIsTopluIslemiSemasi>,
): Promise<TopluSonuc> => {
  const sonuc: TopluSonuc = { islenen: [], islenemeyen: [] };
  for (const kimlik of new Set(girdi.isler)) {
    try {
      const islendi = await vt.transaction(async (islem) => {
        if (girdi.islem === "yeniden-dene") {
          // Türü okunur, satır kilitlenmez: yeniden kuyruğa alma kilitleyip durumu yeniden denetler.
          const [satir] = await islem
            .select({ tur: arkaPlanIsleri.tur })
            .from(arkaPlanIsleri)
            .where(and(eq(arkaPlanIsleri.kimlik, kimlik), eq(arkaPlanIsleri.durum, isDurumu.hata)));
          if (satir !== undefined && !yenidenDenenebilirMi(satir.tur)) return "yeniden-denenemez";
        }
        const is =
          girdi.islem === "yeniden-dene"
            ? await hataliIsiYenidenKuyrugaAl(islem, kimlik)
            : await hataliIsiSil(islem, kimlik);
        if (is === undefined) return "is-yok";
        await degisikligiKaydet(islem, {
          kim,
          islem:
            girdi.islem === "yeniden-dene"
              ? "arka-plan-isi.yeniden-kuyruga-alindi"
              : "arka-plan-isi.silindi",
          kayit: { tur: "arka-plan-isi", kimlik },
          eski: { tur: is.tur, durum: isDurumu.hata, deneme: is.deneme },
          yeni: girdi.islem === "yeniden-dene" ? { durum: isDurumu.bekliyor, deneme: 0 } : null,
        });
        return null;
      });
      if (islendi === null) sonuc.islenen.push(kimlik);
      else sonuc.islenemeyen.push({ anahtar: kimlik, kod: islendi });
    } catch (hata) {
      hatayiKaydet(hata, { islem: "hatali-is-toplu" });
      sonuc.islenemeyen.push({ anahtar: kimlik, kod: "beklenmeyen" });
    }
  }
  return sonuc;
};
