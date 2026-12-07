// Olay notlarının servisi (kart 0441, karar 0253, 0257; tarif planlar/olay-ani.md). Olay yalnız buradan açılır, değişir
// ve kapanır. Bekçi uyarısı açılınca aynı işlemde olay açılır ya da aynı tür ve yerdeki açık olaya bağlanır
// (uyaridanOlay). Değişiklik ekranın gördüğü sürümü ister, arada değişen olay "cakisma" alır. Kapanış notu kişisel veri
// taşımaz (kisiselVeriVarMi), dört alanı ve açılan kartları yazılmadan olay kapanmaz.
import { and, asc, desc, eq, isNotNull, isNull, sql } from "drizzle-orm";
import { BilinenHata } from "../../cekirdek/kapi/zarf.ts";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import type { KontrolKodu } from "../bekci/kontroller.ts";
import {
  type HaberEpostaGondereni,
  type HaberKanali,
  type HaberPanelDurumu,
  type HaberTuru,
  kisiselVeriVarMi,
  kontrolunTuru,
  type OlayAdimi,
  type OlayKapatani,
  type OlayOnemi,
  type OlayTuru,
  olayAyari,
  onemOnerisi,
} from "./kayit.ts";
import { olayHaberleri, olaylar, olayUyarilari } from "./model.ts";

type Islem = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];
type Yazici = Veritabani | Islem;
export type Olay = typeof olaylar.$inferSelect;
type Sorun = { alan: string; kod: string };

const olayKilidi = (islem: Yazici, anahtar: string) =>
  islem.execute(sql`select pg_advisory_xact_lock(hashtext(${`sahip-olay:${anahtar}`}))`);

// --- Bekçiden ---

export type UyaridanOlayGirdisi = {
  uyari: { kimlik: string; kontrol: KontrolKodu; yer: string; ilk_neden: string; acilma: Date };
  // Olayın başlığı (yerin okunur adı ve kontrolün adı) ve yerin satışta olup olmadığı (önem önerisi).
  baslik: string;
  satista: boolean;
};

// Uyarının olayı: aynı tür ve yerde açık olay varsa ona bağlanır, yoksa açılır. Bekçinin işleminde çağrılır;
// danışma kilidi ve kısmi tekil indeks aynı anda iki uyarıda tek olayı tutar.
export const uyaridanOlay = async (
  islem: Islem,
  { uyari, baslik, satista }: UyaridanOlayGirdisi,
): Promise<{ olay: string; yeni: boolean }> => {
  const tur = kontrolunTuru[uyari.kontrol];
  const anahtar = `${tur} ${uyari.yer}`;
  await olayKilidi(islem, anahtar);
  const [acik] = await islem
    .select({ kimlik: olaylar.kimlik })
    .from(olaylar)
    .where(and(eq(olaylar.anahtar, anahtar), isNull(olaylar.kapanma)));
  let olay = acik?.kimlik;
  if (olay === undefined) {
    const [eklenen] = await islem
      .insert(olaylar)
      .values({
        baslik: baslik.slice(0, olayAyari.basligiEnUzun),
        tur,
        onem: onemOnerisi(tur, { satista }),
        siteler: [uyari.yer],
        anahtar,
        acan: "bekci",
        fark: uyari.acilma,
        adimlar: { "fark-et": uyari.acilma.toISOString() },
      })
      .returning({ kimlik: olaylar.kimlik });
    olay = (eklenen as { kimlik: string }).kimlik;
  } else {
    await islem
      .update(olaylar)
      .set({ surum: sql`${olaylar.surum} + 1` })
      .where(eq(olaylar.kimlik, olay));
  }
  await islem
    .insert(olayUyarilari)
    .values({
      olay,
      uyari: uyari.kimlik,
      kontrol: uyari.kontrol,
      yer: uyari.yer,
      ilk_neden: uyari.ilk_neden,
      acilma: uyari.acilma,
    })
    .onConflictDoNothing();
  return { olay, yeni: acik === undefined };
};

// --- Ekrandan ---

const metinAlani = (alan: string, deger: string, sorunlar: Sorun[], enUzun: number): string => {
  const temiz = deger.trim();
  if (temiz === "") sorunlar.push({ alan, kod: "too_small" });
  else if (temiz.length > enUzun) sorunlar.push({ alan, kod: "too_big" });
  else if (kisiselVeriVarMi(temiz)) sorunlar.push({ alan, kod: "kisisel-veri" });
  return temiz;
};

export type ElleOlayGirdisi = {
  baslik: string;
  tur: OlayTuru;
  onem: OlayOnemi;
  siteler: string[];
  baslangic: Date | null;
};

// Elle açılan olay (gizli bilgi, kişisel veri ve bekçinin görmediği her şey): anahtarı yoktur, bağlanmaz.
export const olayAc = async (
  vt: Veritabani,
  girdi: ElleOlayGirdisi,
  simdi: Date,
): Promise<string> => {
  const sorunlar: Sorun[] = [];
  const baslik = metinAlani("baslik", girdi.baslik, sorunlar, olayAyari.basligiEnUzun);
  if (girdi.baslangic !== null && girdi.baslangic > simdi)
    sorunlar.push({ alan: "baslangic", kod: "gelecekte" });
  if (sorunlar.length > 0) throw new BilinenHata("dogrulama", sorunlar);
  const [eklenen] = await vt
    .insert(olaylar)
    .values({
      baslik,
      tur: girdi.tur,
      onem: girdi.onem,
      siteler: [...new Set(girdi.siteler)].slice(0, olayAyari.siteEnCok),
      acan: "elle",
      baslangic: girdi.baslangic,
      fark: simdi,
      adimlar: { "fark-et": simdi.toISOString() },
    })
    .returning({ kimlik: olaylar.kimlik });
  return (eklenen as { kimlik: string }).kimlik;
};

// Açık olayı kilitleyip ekranın gördüğü sürümle karşılaştırır. Kapanmış ya da olmayan olay bulunamadı, sürüm
// tutmazsa çakışma.
const acikOlayiKilitle = async (islem: Islem, kimlik: string, gorulen: number): Promise<Olay> => {
  const [olay] = await islem.select().from(olaylar).where(eq(olaylar.kimlik, kimlik)).for("update");
  if (olay === undefined) throw new BilinenHata("bulunamadi");
  if (olay.kapanma !== null)
    throw new BilinenHata("is-kurali", [{ alan: "", kod: "olay-kapandi" }]);
  if (olay.surum !== gorulen) throw new BilinenHata("cakisma", [{ alan: "", kod: "olay-degisti" }]);
  return olay;
};

export type OlayDegisikligi = {
  onem?: OlayOnemi;
  siteler?: string[];
  baslangic?: Date | null;
  durma?: Date | null;
  // Adımın işareti: true işaretler (an şimdi), false kaldırır.
  adim?: { kod: OlayAdimi; isaretli: boolean };
};

export const olayiDegistir = async (
  vt: Veritabani,
  kimlik: string,
  gorulen: number,
  degisiklik: OlayDegisikligi,
  simdi: Date,
): Promise<number> =>
  vt.transaction(async (islem) => {
    const olay = await acikOlayiKilitle(islem, kimlik, gorulen);
    const sorunlar: Sorun[] = [];
    for (const alan of ["baslangic", "durma"] as const) {
      const an = degisiklik[alan];
      if (an && an > simdi) sorunlar.push({ alan, kod: "gelecekte" });
    }
    if (sorunlar.length > 0) throw new BilinenHata("dogrulama", sorunlar);
    const adimlar = { ...olay.adimlar };
    if (degisiklik.adim) {
      if (degisiklik.adim.kod === "kapat")
        throw new BilinenHata("is-kurali", [{ alan: "", kod: "kapanis-notuyla" }]);
      if (degisiklik.adim.isaretli) adimlar[degisiklik.adim.kod] = simdi.toISOString();
      else delete adimlar[degisiklik.adim.kod];
    }
    const [yeni] = await islem
      .update(olaylar)
      .set({
        ...(degisiklik.onem === undefined ? {} : { onem: degisiklik.onem }),
        ...(degisiklik.siteler === undefined
          ? {}
          : { siteler: [...new Set(degisiklik.siteler)].slice(0, olayAyari.siteEnCok) }),
        ...(degisiklik.baslangic === undefined ? {} : { baslangic: degisiklik.baslangic }),
        ...(degisiklik.durma === undefined ? {} : { durma: degisiklik.durma }),
        adimlar,
        surum: olay.surum + 1,
      })
      .where(eq(olaylar.kimlik, kimlik))
      .returning({ surum: olaylar.surum });
    return (yeni as { surum: number }).surum;
  });

export type KapanisNotu = {
  neOldu: string;
  neden: string;
  yapilanlar: string;
  etkisi: string;
  acilanKartlar: string;
};

// Kapanış: beş alan dolu, sınırın içinde ve kişisel verisiz olmalı. "Kapat" adımı işaretlenir, kapatan yazılır, olay
// bundan sonra değişmez (tetikleyici). Panelin ekranı da sunucu aracı da (kart 0443) yalnız bunu çağırır.
export const olayiKapat = async (
  vt: Veritabani,
  kimlik: string,
  gorulen: number,
  not: KapanisNotu,
  simdi: Date,
  kapatan: OlayKapatani,
): Promise<void> =>
  vt.transaction(async (islem) => {
    const olay = await acikOlayiKilitle(islem, kimlik, gorulen);
    const sorunlar: Sorun[] = [];
    const enUzun = olayAyari.notAlaniEnUzun;
    const alanlar = {
      ne_oldu: metinAlani("neOldu", not.neOldu, sorunlar, enUzun),
      neden: metinAlani("neden", not.neden, sorunlar, enUzun),
      yapilanlar: metinAlani("yapilanlar", not.yapilanlar, sorunlar, enUzun),
      etkisi: metinAlani("etkisi", not.etkisi, sorunlar, enUzun),
      acilan_kartlar: metinAlani("acilanKartlar", not.acilanKartlar, sorunlar, enUzun),
    };
    if (sorunlar.length > 0) throw new BilinenHata("dogrulama", sorunlar);
    await islem
      .update(olaylar)
      .set({
        ...alanlar,
        kapanma: simdi,
        kapatan,
        adimlar: { ...olay.adimlar, kapat: simdi.toISOString() },
        surum: olay.surum + 1,
      })
      .where(eq(olaylar.kimlik, kimlik));
  });

// Mağaza sahibine verilen haberin kaydı (haberin kendisi kart 0442, haber.ts; o, gönderdiği haberi buradan yazar).
// "Haber ver" adımı ilk haberle işaretlenir. Kapanmış olaya da (kapanış haberi) yazılır, olayın kendisi değişmez.
export type HaberKaydi = {
  kimlik: string;
  tur: HaberTuru;
  kanal: HaberKanali;
  an: Date;
  yer: string;
  konu: string;
  metin: string;
  panel: HaberPanelDurumu;
  eposta: HaberEpostaGondereni;
};
export const haberiKaydet = async (
  islem: Islem,
  olay: string,
  haber: HaberKaydi,
): Promise<void> => {
  const { an } = haber;
  await islem.insert(olayHaberleri).values({ olay, ...haber });
  await islem
    .update(olaylar)
    .set({
      surum: sql`${olaylar.surum} + 1`,
      adimlar: sql`case when ${olaylar.adimlar} ? 'haber' then ${olaylar.adimlar} else ${olaylar.adimlar} || jsonb_build_object('haber', ${an.toISOString()}::text) end`,
    })
    .where(and(eq(olaylar.kimlik, olay), isNull(olaylar.kapanma)));
};

// --- Okuma ---

export type OlayAyrintisi = {
  olay: Olay;
  uyarilar: (typeof olayUyarilari.$inferSelect & { kapanma: Date | null })[];
  haberler: (typeof olayHaberleri.$inferSelect)[];
};

export const olayAyrintisi = async (
  vt: Veritabani,
  kimlik: string,
): Promise<OlayAyrintisi | null> => {
  const [olay] = await vt.select().from(olaylar).where(eq(olaylar.kimlik, kimlik));
  if (olay === undefined) return null;
  const uyarilar = await vt.execute<
    typeof olayUyarilari.$inferSelect & { kapanma: Date | string | null }
  >(sql`
    select b.olay, b.uyari, b.kontrol, b.yer, b.ilk_neden, b.acilma, u.kapanma
    from ${olayUyarilari} b left join bekci_uyarilari u on u.kimlik = b.uyari
    where b.olay = ${kimlik} order by b.acilma`);
  const haberler = await vt
    .select()
    .from(olayHaberleri)
    .where(eq(olayHaberleri.olay, kimlik))
    .orderBy(asc(olayHaberleri.an));
  return {
    olay,
    uyarilar: uyarilar.rows.map((u) => ({
      ...u,
      acilma: new Date(u.acilma),
      kapanma: u.kapanma === null ? null : new Date(u.kapanma),
    })),
    haberler,
  };
};

export type OlayOzeti = Olay & { haberSayisi: number };

// Liste: açık olaylar en yeni önce, sonra kapananlar en yeni kapanan önce (sınırlı).
export const olayListesi = async (
  vt: Veritabani,
  { kapananEnCok }: { kapananEnCok: number },
): Promise<{ aciklar: OlayOzeti[]; kapananlar: OlayOzeti[]; kapananSayisi: number }> => {
  // Alt sorgudaki dış satır tablo adıyla yazılır: adsız "kimlik" haber tablosunun kendi kimliğine bağlanırdı.
  const sayi = sql<number>`(select count(*)::int from olay_haberleri h where h.olay = olaylar.kimlik)`;
  const aciklar = await vt
    .select({ olay: olaylar, haberSayisi: sayi })
    .from(olaylar)
    .where(isNull(olaylar.kapanma))
    .orderBy(desc(olaylar.fark));
  const kapananlar = await vt
    .select({ olay: olaylar, haberSayisi: sayi })
    .from(olaylar)
    .where(isNotNull(olaylar.kapanma))
    .orderBy(desc(olaylar.kapanma))
    .limit(kapananEnCok);
  const [toplam] = await vt
    .select({ n: sql<number>`count(*)::int` })
    .from(olaylar)
    .where(isNotNull(olaylar.kapanma));
  const duz = (r: { olay: Olay; haberSayisi: number }) => ({
    ...r.olay,
    haberSayisi: Number(r.haberSayisi),
  });
  return {
    aciklar: aciklar.map(duz),
    kapananlar: kapananlar.map(duz),
    kapananSayisi: toplam?.n ?? 0,
  };
};
