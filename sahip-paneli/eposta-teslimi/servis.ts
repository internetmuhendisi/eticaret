// Sahip panelinin e-postalarının teslim durumu (kart 0430, karar 0254).
// - Gönderilen her e-posta hizmet kabul edince `sahip_epostalari`'na yazılır (bekçinin uyarısı, denetimin raporu).
// - Resend'in imzalı olayı (uç: sahip-paneli/kapi/eposta-olayi.ts) iletinin kimliğiyle satırı bulur, durumu yazar.
//   Aynı olay (Svix kimliği) ikinci kez yazılmaz; önceliği düşük olay durumu değiştirmez (kayit.ts). Olayın gövdesi
//   saklanmaz. Satırı henüz olmayan iletinin olayı bekletilir (adres engel listesindeyse hizmet olayı gönderimin
//   cevabından önce üretebilir): satır yazılınca uygulanır, bir gün içinde satırı gelmezse (sitelerin e-postası)
//   silinir. İkisi aynı iletinin kilidiyle sırayla çalışır: olay ne kaybolur ne iki kez yazılır.
// - Bekçinin "E-posta teslimi" kontrolü en son olayı gelen e-postayı okur (sonTeslim).
import { and, desc, eq, inArray, isNotNull, isNull, lt, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { hatayiKaydet } from "../../cekirdek/izleme/hata-katmani.ts";
import { metniMaskele } from "../../cekirdek/izleme/maskele.ts";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import {
  epostaTeslimiAyari,
  resendOlaylari,
  type SahipEpostaTuru,
  sahipEpostaTurleri,
  type TeslimDurumu,
  teslimDurumlari,
  teslimOnceligi,
} from "./kayit.ts";
import { sahipEpostaBekleyenOlaylari, sahipEpostalari, sahipEpostaOlaylari } from "./model.ts";

type Islem = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];

// Aynı iletinin satırı ile olayı sırayla yazılır (işlem bitince bırakılır).
const iletiKilidi = (islem: Islem, hizmetKimligi: string) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext(${`sahip-eposta:${hizmetKimligi}`}))`);

// Olayı satıra uygular: aynı olay ikinci kez yazılmaz, öncelik kayıttaki sıradır (boş durum her olaydan düşüktür).
const olayiUygula = async (
  islem: Islem,
  eposta: string,
  olay: { olay_kimligi: string; durum: TeslimDurumu; an: Date },
): Promise<boolean> => {
  const eklenen = await islem
    .insert(sahipEpostaOlaylari)
    .values({ ...olay, eposta })
    .onConflictDoNothing()
    .returning({ olay: sahipEpostaOlaylari.olay_kimligi });
  if (eklenen.length === 0) return false;
  await islem
    .update(sahipEpostalari)
    .set({ durum: olay.durum, durum_ani: olay.an })
    .where(
      and(
        eq(sahipEpostalari.kimlik, eposta),
        or(
          isNull(sahipEpostalari.durum),
          inArray(sahipEpostalari.durum, teslimDurumlari.slice(0, teslimOnceligi(olay.durum))),
        ),
      ),
    );
  return true;
};

// Alıcı kısaltılmış saklanır (a***@ornek.com): günlüğün kuralıyla aynı.
export const aliciKisalt = (eposta: string): string => metniMaskele(eposta);

// Hizmet kabul edince çağrılır. Kimlik yoksa (yerel posta kutusu) satır yine yazılır: teslim bilinmez. Satırdan
// önce gelmiş olaylar aynı işlemde uygulanır. Kayıt yazılamazsa hata kaydedilir ama atılmaz: e-posta gitmiştir,
// "gidemedi" sayılıp yeniden gönderilmemeli (o iletinin teslimi bilinmez, olayları bir gün sonra silinir).
export const epostayiKaydet = async (
  vt: Veritabani,
  {
    tur,
    kaynak,
    alici,
    hizmetKimligi,
  }: { tur: SahipEpostaTuru; kaynak: string; alici: string; hizmetKimligi: string | null },
): Promise<void> => {
  const kimlik = hizmetKimligi?.toLowerCase() ?? null;
  try {
    await vt.transaction(async (islem) => {
      if (kimlik !== null) await iletiKilidi(islem, kimlik);
      const [satir] = await islem
        .insert(sahipEpostalari)
        .values({ tur, kaynak, alici: aliciKisalt(alici), hizmet_kimligi: kimlik })
        .onConflictDoNothing({ target: sahipEpostalari.hizmet_kimligi })
        .returning({ kimlik: sahipEpostalari.kimlik });
      if (satir === undefined || kimlik === null) return;
      const bekleyenler = await islem
        .delete(sahipEpostaBekleyenOlaylari)
        .where(eq(sahipEpostaBekleyenOlaylari.hizmet_kimligi, kimlik))
        .returning();
      for (const olay of bekleyenler.sort((a, b) => a.an.getTime() - b.an.getTime()))
        await olayiUygula(islem, satir.kimlik, { ...olay, durum: olay.durum as TeslimDurumu });
    });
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
  | { durum: "vardi" | "bekletildi" | "taninmayan-tur" | "bozuk" };

// İmzası doğrulanmış olayı işler. Bozuk gövde ve tanınmayan tür hiçbir şey yazmaz; satırı olmayan iletinin olayı
// bekletilir.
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
  const hizmetKimligi = olay.data.data.email_id.toLowerCase();
  return vt.transaction(async (islem): Promise<OlaySonucu> => {
    await iletiKilidi(islem, hizmetKimligi);
    const [eposta] = await islem
      .select({ kimlik: sahipEpostalari.kimlik })
      .from(sahipEpostalari)
      .where(eq(sahipEpostalari.hizmet_kimligi, hizmetKimligi));
    if (eposta === undefined) {
      const eklenen = await islem
        .insert(sahipEpostaBekleyenOlaylari)
        .values({ olay_kimligi: olayKimligi, hizmet_kimligi: hizmetKimligi, durum: teslim, an })
        .onConflictDoNothing()
        .returning({ olay: sahipEpostaBekleyenOlaylari.olay_kimligi });
      return { durum: eklenen.length === 0 ? "vardi" : "bekletildi" };
    }
    return (await olayiUygula(islem, eposta.kimlik, {
      olay_kimligi: olayKimligi,
      durum: teslim,
      an,
    }))
      ? { durum: "yazildi", teslim }
      : { durum: "vardi" };
  });
};

// --- Okuma ---

export type TeslimBilgisi = {
  tur: SahipEpostaTuru;
  gonderim: Date;
  alici: string;
  durum: TeslimDurumu;
};

// En son olayı gelen (gecikti dışında) e-posta: bekçinin kuralı onu okur. Eski e-postaya sonradan gelen şikâyet de
// böyle görünür; sonra gelen teslim onu geçer. Hiç yoksa null.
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
    .orderBy(desc(sahipEpostalari.durum_ani), desc(sahipEpostalari.gonderim))
    .limit(1);
  if (satir === undefined) return null;
  return {
    ...satir,
    tur: satir.tur as SahipEpostaTuru,
    durum: satir.durum as TeslimDurumu,
  };
};

// Kaynakların (raporların, uyarıların) her türden son e-postasının durumu: denetim ve uyarılar ekranı. Satırı olmayan
// kaynak ya da tür haritada yoktur; durumu bilinmeyen e-posta null'dır (gönderildi, teslim bilinmiyor).
export type KaynakTeslimi = Partial<Record<SahipEpostaTuru, TeslimDurumu | null>>;

export const kaynaklarinTeslimi = async (
  vt: Veritabani,
  kaynaklar: string[],
): Promise<Map<string, KaynakTeslimi>> => {
  const harita = new Map<string, KaynakTeslimi>();
  if (kaynaklar.length === 0) return harita;
  const satirlar = await vt
    .selectDistinctOn([sahipEpostalari.kaynak, sahipEpostalari.tur], {
      kaynak: sahipEpostalari.kaynak,
      tur: sahipEpostalari.tur,
      durum: sahipEpostalari.durum,
    })
    .from(sahipEpostalari)
    .where(inArray(sahipEpostalari.kaynak, kaynaklar))
    .orderBy(sahipEpostalari.kaynak, sahipEpostalari.tur, desc(sahipEpostalari.gonderim));
  for (const s of satirlar) {
    if (!(sahipEpostaTurleri as readonly string[]).includes(s.tur)) continue;
    harita.set(s.kaynak, {
      ...harita.get(s.kaynak),
      [s.tur as SahipEpostaTuru]: s.durum as TeslimDurumu | null,
    });
  }
  return harita;
};

// --- Temizlik ---

export const epostalariTemizle = async (vt: Veritabani, simdi: Date): Promise<void> => {
  await vt
    .delete(sahipEpostaBekleyenOlaylari)
    .where(
      lt(
        sahipEpostaBekleyenOlaylari.gelis,
        new Date(simdi.getTime() - epostaTeslimiAyari.bekleyenSaat * 3_600_000),
      ),
    );
  await vt
    .delete(sahipEpostalari)
    .where(
      lt(
        sahipEpostalari.gonderim,
        new Date(simdi.getTime() - epostaTeslimiAyari.saklamaGun * 86_400_000),
      ),
    );
};
