// Sahip panelinin e-postalarının teslim durumu (kart 0430, karar 0254).
// - Gönderilen her e-posta hizmet kabul edince `sahip_epostalari`'na yazılır (bekçinin uyarısı, denetimin raporu).
// - Resend'in imzalı olayı (uç: sahip-paneli/kapi/eposta-olayi.ts) iletinin kimliğiyle satırı bulur, durumu yazar.
//   Aynı olay (Svix kimliği) ikinci kez yazılmaz; önceliği düşük olay durumu değiştirmez (kayit.ts). Olayın gövdesi
//   saklanmaz. Sahip panelinin göndermediği ileti (aynı Resend hesabındaki sitelerin e-postası) yok sayılır.
// - Bekçinin "E-posta teslimi" kontrolü durumu bilinen son e-postayı okur (sonTeslim).
import { and, desc, eq, inArray, isNotNull, isNull, lt, ne, or } from "drizzle-orm";
import { z } from "zod";
import { hatayiKaydet } from "../../cekirdek/izleme/hata-katmani";
import { metniMaskele } from "../../cekirdek/izleme/maskele";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import {
  epostaTeslimiAyari,
  resendOlaylari,
  type SahipEpostaTuru,
  type TeslimDurumu,
  teslimDurumlari,
  teslimOnceligi,
} from "./kayit";
import { sahipEpostalari, sahipEpostaOlaylari } from "./model";

type Islem = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];

// Alıcı kısaltılmış saklanır (a***@ornek.com): günlüğün kuralıyla aynı.
export const aliciKisalt = (eposta: string): string => metniMaskele(eposta);

// Hizmet kabul edince çağrılır. Kimlik yoksa (yerel posta kutusu) satır yine yazılır: teslim bilinmez. Kayıt
// yazılamazsa hata kaydedilir ama atılmaz: e-posta gitmiştir, "gidemedi" sayılıp yeniden gönderilmemeli.
export const epostayiKaydet = async (
  vt: Veritabani,
  {
    tur,
    kaynak,
    alici,
    hizmetKimligi,
  }: { tur: SahipEpostaTuru; kaynak: string; alici: string; hizmetKimligi: string | null },
): Promise<void> => {
  try {
    await vt
      .insert(sahipEpostalari)
      .values({
        tur,
        kaynak,
        alici: aliciKisalt(alici),
        hizmet_kimligi: hizmetKimligi?.toLowerCase() ?? null,
      })
      .onConflictDoNothing({ target: sahipEpostalari.hizmet_kimligi });
  } catch (hata) {
    hatayiKaydet(hata, { islem: "sahip-eposta-kaydi" });
  }
};

// Resend'in olayının yalnız okunan alanları; gerisi okunmaz, saklanmaz.
const olaySemasi = z.object({
  type: z.string().max(100),
  created_at: z.iso.datetime({ offset: true }),
  data: z.object({ email_id: z.string().max(100) }),
});

export type OlaySonucu =
  | { durum: "yazildi"; teslim: TeslimDurumu }
  | { durum: "vardi" | "taninmayan-tur" | "taninmayan-ileti" | "bozuk" };

// İmzası doğrulanmış olayı işler. Bozuk gövde, tanınmayan tür ve sahip panelinin olmayan ileti hiçbir şey yazmaz.
export const olayiIsle = async (
  vt: Veritabani,
  olayKimligi: string,
  govde: string,
): Promise<OlaySonucu> => {
  let ham: unknown;
  try {
    ham = JSON.parse(govde);
  } catch {
    return { durum: "bozuk" };
  }
  const olay = olaySemasi.safeParse(ham);
  if (!olay.success) return { durum: "bozuk" };
  const teslim = Object.hasOwn(resendOlaylari, olay.data.type)
    ? resendOlaylari[olay.data.type]
    : undefined;
  if (teslim === undefined) return { durum: "taninmayan-tur" };
  const an = new Date(olay.data.created_at);
  return vt.transaction(async (islem) => {
    const [eposta] = await islem
      .select({ kimlik: sahipEpostalari.kimlik })
      .from(sahipEpostalari)
      .where(eq(sahipEpostalari.hizmet_kimligi, olay.data.data.email_id.toLowerCase()))
      .for("update");
    if (eposta === undefined) return { durum: "taninmayan-ileti" } as const;
    const eklenen = await islem
      .insert(sahipEpostaOlaylari)
      .values({ olay_kimligi: olayKimligi, eposta: eposta.kimlik, durum: teslim, an })
      .onConflictDoNothing()
      .returning({ olay: sahipEpostaOlaylari.olay_kimligi });
    if (eklenen.length === 0) return { durum: "vardi" } as const;
    // Öncelik kayıttaki sıradır; boş durum her olaydan düşüktür.
    await islem
      .update(sahipEpostalari)
      .set({ durum: teslim, durum_ani: an })
      .where(
        and(
          eq(sahipEpostalari.kimlik, eposta.kimlik),
          or(
            isNull(sahipEpostalari.durum),
            inArray(sahipEpostalari.durum, teslimDurumlari.slice(0, teslimOnceligi(teslim))),
          ),
        ),
      );
    return { durum: "yazildi", teslim } as const;
  });
};

// --- Okuma ---

export type TeslimBilgisi = {
  tur: SahipEpostaTuru;
  gonderim: Date;
  alici: string;
  durum: TeslimDurumu;
};

// Durumu bilinen (gecikti dışında) son e-posta: bekçinin kuralı onu okur. Hiç yoksa null.
export const sonTeslim = async (vt: Veritabani | Islem): Promise<TeslimBilgisi | null> => {
  const [satir] = await vt
    .select({
      tur: sahipEpostalari.tur,
      gonderim: sahipEpostalari.gonderim,
      alici: sahipEpostalari.alici,
      durum: sahipEpostalari.durum,
    })
    .from(sahipEpostalari)
    .where(and(isNotNull(sahipEpostalari.durum), ne(sahipEpostalari.durum, "gecikti")))
    .orderBy(desc(sahipEpostalari.gonderim))
    .limit(1);
  if (satir === undefined) return null;
  return {
    ...satir,
    tur: satir.tur as SahipEpostaTuru,
    durum: satir.durum as TeslimDurumu,
  };
};

// Kaynakların (raporların) son e-postasının durumu: denetim ekranı. Satırı olmayan kaynak haritada yoktur; durumu
// bilinmeyen e-posta null'dır (gönderildi, teslim bilinmiyor).
export const kaynaklarinTeslimi = async (
  vt: Veritabani,
  kaynaklar: string[],
): Promise<Map<string, TeslimDurumu | null>> => {
  if (kaynaklar.length === 0) return new Map();
  const satirlar = await vt
    .selectDistinctOn([sahipEpostalari.kaynak], {
      kaynak: sahipEpostalari.kaynak,
      durum: sahipEpostalari.durum,
    })
    .from(sahipEpostalari)
    .where(inArray(sahipEpostalari.kaynak, kaynaklar))
    .orderBy(sahipEpostalari.kaynak, desc(sahipEpostalari.gonderim));
  return new Map(satirlar.map((s) => [s.kaynak, s.durum as TeslimDurumu | null]));
};

// --- Temizlik ---

export const epostalariTemizle = async (vt: Veritabani, simdi: Date): Promise<void> => {
  await vt
    .delete(sahipEpostalari)
    .where(
      lt(
        sahipEpostalari.gonderim,
        new Date(simdi.getTime() - epostaTeslimiAyari.saklamaGun * 86_400_000),
      ),
    );
};
