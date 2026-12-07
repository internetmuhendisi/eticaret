// Haftalık denetimin raporları (kart 0425, karar 0249): gelen raporun kaydı, ekranın verisi, e-postası ve temizliği.
// Rapor yalnız denetimin ucundan gelir (sahip-paneli/kapi/denetim.ts); panel yalnız gösterir, denetim başlatmaz,
// bulgu kapatmaz (karar 0236'nın ilkesi).
import { createHash } from "node:crypto";
import { and, desc, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { yoneticiler } from "../../cekirdek/moduller/ekip/model";
import type { EpostaGondericisi } from "../../cekirdek/moduller/eposta/gonderici";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import { kimlikMi } from "../../cekirdek/veritabani/kimlik";
import { epostayiKaydet } from "../eposta-teslimi/servis";
import { denetimAyari } from "./kural";
import { denetimRaporlari } from "./model";
import { type Rapor, raporSemasi } from "./rapor-bicimi";

export { denetimAyari };

const gunMs = 86_400_000;

// --- Kayıt ---

// Listenin satırı: ekran raporların gövdesini okumaz.
export type RaporSayilari = {
  kritik: number;
  yuksek: number;
  orta: number;
  dusuk: number;
  yeni: number;
  suren: number;
  duzelen: number;
  bozma: number;
  kayip: number;
  hat: number;
  yapilmayan: number;
  sureSn: number;
  denetciUsd?: number;
};

export const raporSayilari = (r: Rapor): RaporSayilari => {
  const acik = r.bulgular.filter((b) => b.durum !== "duzelen");
  const say = (o: string) => acik.filter((b) => b.onem === o).length;
  return {
    kritik: say("kritik"),
    yuksek: say("yuksek"),
    orta: say("orta"),
    dusuk: say("dusuk"),
    yeni: r.bulgular.filter((b) => b.durum === "yeni").length,
    suren: r.bulgular.filter((b) => b.durum === "suren").length,
    duzelen: r.bulgular.filter((b) => b.durum === "duzelen").length,
    bozma: r.olcumler.bozma.toplam,
    kayip: r.olcumler.bozma.kayip,
    hat: r.olcumler.hat.okunan,
    yapilmayan: r.yapilmayanlar.length,
    sureSn: r.maliyet.sureSn,
    ...(r.maliyet.denetciUsd === undefined ? {} : { denetciUsd: r.maliyet.denetciUsd }),
  };
};

export type KayitSonucu = { durum: "kaydedildi" | "vardi"; kimlik: string };

// Rapor şemadan geçmiştir (kapı). Özet, raporun şemanın sırasıyla yazılmış JSON'unun özetidir: denetim raporu aynı
// biçimle gönderir (komutlar/denetim-raporu-gonder.mts), aynı rapor aynı özeti verir.
export const raporOzeti = (rapor: Rapor): string =>
  createHash("sha256")
    .update(JSON.stringify(raporSemasi.parse(rapor)))
    .digest("hex");

export const raporuKaydet = async (vt: Veritabani, rapor: Rapor): Promise<KayitSonucu> => {
  const ozet = raporOzeti(rapor);
  const [yeni] = await vt
    .insert(denetimRaporlari)
    .values({
      ozet,
      hafta: rapor.hafta,
      sonuc: rapor.sonuc,
      rapor_ani: new Date(rapor.bitis),
      rapor,
      sayilar: raporSayilari(rapor),
    })
    .onConflictDoNothing({ target: denetimRaporlari.ozet })
    .returning({ kimlik: denetimRaporlari.kimlik });
  if (yeni !== undefined) return { durum: "kaydedildi", kimlik: yeni.kimlik };
  const [var_] = await vt
    .select({ kimlik: denetimRaporlari.kimlik })
    .from(denetimRaporlari)
    .where(eq(denetimRaporlari.ozet, ozet));
  return { durum: "vardi", kimlik: (var_ as { kimlik: string }).kimlik };
};

// --- Okuma ---

export type RaporSatiri = {
  kimlik: string;
  hafta: string;
  sonuc: Rapor["sonuc"];
  raporAni: Date;
  sayilar: RaporSayilari;
  eposta: "bekliyor" | "gonderildi" | "gidemedi";
};

export const raporSatirlari = async (vt: Veritabani): Promise<RaporSatiri[]> =>
  (
    await vt
      .select({
        kimlik: denetimRaporlari.kimlik,
        hafta: denetimRaporlari.hafta,
        sonuc: denetimRaporlari.sonuc,
        raporAni: denetimRaporlari.rapor_ani,
        sayilar: denetimRaporlari.sayilar,
        eposta: denetimRaporlari.eposta,
      })
      .from(denetimRaporlari)
      .orderBy(desc(denetimRaporlari.rapor_ani))
  ).map((s) => ({
    ...s,
    sonuc: s.sonuc as Rapor["sonuc"],
    sayilar: s.sayilar as RaporSayilari,
    eposta: s.eposta as RaporSatiri["eposta"],
  }));

export type KayitliRapor = { kimlik: string; rapor: Rapor; gelis: Date; onceki: string | null };

// Bozuk kimlik bulunamadı sayılır. Önceki rapor: bundan önce biten en yeni rapor.
export const raporuOku = async (vt: Veritabani, kimlik: string): Promise<KayitliRapor | null> => {
  const k = kimlik.toLowerCase();
  if (!kimlikMi(k)) return null;
  const [satir] = await vt.select().from(denetimRaporlari).where(eq(denetimRaporlari.kimlik, k));
  if (satir === undefined) return null;
  const [onceki] = await vt
    .select({ kimlik: denetimRaporlari.kimlik })
    .from(denetimRaporlari)
    .where(lt(denetimRaporlari.rapor_ani, satir.rapor_ani))
    .orderBy(desc(denetimRaporlari.rapor_ani))
    .limit(1);
  return {
    kimlik: satir.kimlik,
    rapor: raporSemasi.parse(satir.rapor),
    gelis: satir.gelis,
    onceki: onceki?.kimlik ?? null,
  };
};

// Bekçinin işleminin içinden de okunur.
type Islem = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];
export const sonRaporAni = async (vt: Veritabani | Islem): Promise<Date | null> => {
  const [s] = await vt
    .select({ an: denetimRaporlari.rapor_ani })
    .from(denetimRaporlari)
    .orderBy(desc(denetimRaporlari.rapor_ani))
    .limit(1);
  return s?.an ?? null;
};

// --- E-posta ---

export type EpostaIcerigi = { konu: string; metin: string; html: string };
export type EpostaYazari = (rapor: Rapor, kimlik: string) => EpostaIcerigi;

// Bekleyen ve gidemeyen rapor e-postalarını gönderir (bekçinin çalışmasında). Alıcı sahip panelinin hesabıdır
// (bekçilerinkiyle aynı, karar 0241). Bir rapor için bir kez: başarıda "gonderildi", bir daha seçilmez.
export const raporEpostalariniGonder = async (
  vt: Veritabani,
  {
    gonder,
    gonderen,
    yaz,
    gonderenAdi,
  }: {
    gonder: EpostaGondericisi | undefined;
    gonderen: string | null;
    yaz: EpostaYazari;
    gonderenAdi: string;
  },
): Promise<{ gonderilen: number; gidemeyen: number }> => {
  const bekleyenler = await vt
    .select({ kimlik: denetimRaporlari.kimlik, rapor: denetimRaporlari.rapor })
    .from(denetimRaporlari)
    .where(
      and(
        inArray(denetimRaporlari.eposta, ["bekliyor", "gidemedi"]),
        lt(denetimRaporlari.eposta_denemesi, denetimAyari.epostaEnCokDeneme),
      ),
    )
    .orderBy(denetimRaporlari.rapor_ani);
  if (bekleyenler.length === 0) return { gonderilen: 0, gidemeyen: 0 };
  const [hesap] = await vt
    .select({ eposta: yoneticiler.eposta })
    .from(yoneticiler)
    .where(isNull(yoneticiler.silinme_zamani))
    .limit(1);
  let gonderilen = 0;
  let gidemeyen = 0;
  for (const satir of bekleyenler) {
    let hata: string | null = null;
    if (gonder === undefined || gonderen === null) hata = "gönderici yok";
    else if (hesap === undefined) hata = "alıcı yok";
    else {
      const icerik = yaz(raporSemasi.parse(satir.rapor), satir.kimlik);
      try {
        const kabul = await gonder({
          kimden: { ad: gonderenAdi, adres: gonderen },
          kime: hesap.eposta,
          konu: icerik.konu,
          metin: icerik.metin,
          html: icerik.html,
          mesajKimligi: `<${satir.kimlik}-denetim@${gonderen.split("@")[1] ?? "bekci"}>`,
        });
        await epostayiKaydet(vt, {
          tur: "denetim",
          kaynak: satir.kimlik,
          alici: hesap.eposta,
          hizmetKimligi: kabul?.hizmetKimligi ?? null,
        });
      } catch (h) {
        hata = (h instanceof Error ? h.message : String(h)).slice(0, 300);
      }
    }
    await vt
      .update(denetimRaporlari)
      .set(
        hata === null
          ? { eposta: "gonderildi", eposta_hatasi: null }
          : {
              eposta: "gidemedi",
              eposta_hatasi: hata,
              eposta_denemesi: sql`${denetimRaporlari.eposta_denemesi} + 1`,
            },
      )
      .where(eq(denetimRaporlari.kimlik, satir.kimlik));
    if (hata === null) gonderilen++;
    else gidemeyen++;
  }
  return { gonderilen, gidemeyen };
};

// --- Temizlik ---

export const raporlariTemizle = async (vt: Veritabani, simdi: Date): Promise<void> => {
  await vt
    .delete(denetimRaporlari)
    .where(
      lt(
        denetimRaporlari.rapor_ani,
        new Date(simdi.getTime() - denetimAyari.saklamaHafta * 7 * gunMs),
      ),
    );
};
