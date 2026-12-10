// Bekçilerin bir çalışması (kart 0400, karar 0241): yoklamadan hemen sonra, sahip panelinin sürecinde.
// 1. Girdiler: yoklamanın her siteye sorusu, deneme adreslerinin sağlık ucu (aynı anda sınırlı, zaman aşımıyla),
//    toplayıcının ölçümleri, yedek kaydı, sitelerin e-posta ayarları.
// 2. Aralığı dolan her kontrol kuralından geçer; her sonuç bir rapor satırıdır.
// 3. Uyarılar: art arda uyariEsigi kez "sorun" açar, "tamam" kapatır, "olculemedi" dokunmaz. Sunucuda artık olmayan
//    yerin açık uyarısı "site-yok" ile kapanır.
// 4. Bildirimler: bekleyen ve gidemeyen bildirimler gönderilir; sonucu satıra yazılır.
// 5. Temizlik: eski raporlar ve kapanmış uyarılar silinir.
// Haftalık denetimin raporları da (kart 0425): "rapor gelmedi" kontrolü son raporun anını okur, bekleyen rapor
// e-postaları uyarılarınkinden sonra gönderilir, 52 haftadan eski raporlar silinir.
// Aynı anda tek çalışma olur (danışma kilidi). Ölçüm ve değerlendirme bir işlemde, e-posta işlemden sonra gider.

import { createHmac } from "node:crypto";
import { and, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { hatayiKaydet } from "../../cekirdek/izleme/hata-katmani";
import { kisaTarihSaat } from "../../cekirdek/metinler/bicimleyici";
import { doldur } from "../../cekirdek/metinler/doldur";
import { htmlKacir } from "../../cekirdek/metinler/html-kacir";
import { yoneticiler } from "../../cekirdek/moduller/ekip/model";
import type { EpostaGondericisi } from "../../cekirdek/moduller/eposta/gonderici";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import { sahipSunucuAdi } from "../ad";
import { uyarilarAdresi } from "../adresler";
import { denetimEpostasi } from "../denetim/eposta";
import { raporEpostalariniGonder, raporlariTemizle, sonRaporAni } from "../denetim/servis";
import { epostalariTemizle, epostayiKaydet, sonTeslim } from "../eposta-teslimi/servis";
import { metin, sahipDili, sahipSaatDilimi } from "../metin";
import { uyaridanOlay } from "../olaylar/servis";
import { provalariKat } from "../prova/kayit";
import { provaSonuclari } from "../prova/model";
import type { YedekKaydi } from "../sunucu-kayitlari";
import { yoklamaAyari } from "../yoklama/kayit";
import type { SunucudakiSite } from "../yoklama/kaynaklar";
import type { AramaSonucu, SaglikSonucu, SoruSonucu } from "../yoklama/sor";
import { hataYeri, sayimlariOku, sayimlariTemizle, sayimlariYaz } from "./hata-sayimlari";
import { bekciAyari, type KontrolKodu, kontroller, sunucuYeri } from "./kontroller";
import {
  type Karar,
  provaKarari,
  type SiteGirdisi,
  type SunucuGirdisi,
  siteKurallari,
  sunucuKurallari,
  yedekKarari,
} from "./kurallar";
import { bekciRaporlari, bekciUyarilari } from "./model";
import { type Olcumler, olcumleriCoz } from "./olcumler";
import { hataIzlemeOrtami, sahipOrtami } from "./sunucu-kurallari";
import { sahipYeri, yerAdi } from "./yer";

export type Degerlendirme = { kontrol: KontrolKodu; yer: string; karar: Karar };

const siteYeri = (s: { ortam: string; kodAdi: string }): string => `${s.ortam}/${s.kodAdi}`;

export { sahipYeri };

// Aralığı dolmamış kontrol bu çalışmada atlanır. Yoklama aralığının yarısı kadar pay bırakılır: beş dakikalık
// kontrol her çalışmada değerlendirilir.
export const siradaMi = (
  kontrol: { aralikSaniye: number },
  sonAn: Date | undefined,
  simdi: Date,
): boolean =>
  sonAn === undefined ||
  simdi.getTime() - sonAn.getTime() >=
    (kontrol.aralikSaniye - yoklamaAyari.araligiSaniye / 2) * 1000;

export type DegerlendirmeGirdisi = {
  siteler: SiteGirdisi[];
  yedekKayitlari: YedekKaydi[] | null;
  // Prova kontrolünün okuduğu kayıt: yedek kaydı ve prova sunucusunun sonuçları (kart 0411); verilmezse yedek kaydı.
  provaKayitlari?: YedekKaydi[] | null;
  sunucu: SunucuGirdisi;
  simdi: Date;
  // "<kontrol> <yer>" → son raporun anı.
  sonAnlar: Map<string, Date>;
};

// Bütün kontrollerin bu çalışmadaki kararları (saf işlev: veritabanına ve ağa gitmez).
export const degerlendir = ({
  siteler,
  yedekKayitlari,
  provaKayitlari = yedekKayitlari,
  sunucu,
  simdi,
  sonAnlar,
}: DegerlendirmeGirdisi): Degerlendirme[] => {
  const sonuc: Degerlendirme[] = [];
  const ekle = (kontrol: KontrolKodu, yer: string, karar: () => Karar) => {
    const tanim = kontroller.find((k) => k.kod === kontrol);
    if (tanim === undefined || !siradaMi(tanim, sonAnlar.get(`${kontrol} ${yer}`), simdi)) return;
    sonuc.push({ kontrol, yer, karar: karar() });
  };
  for (const site of siteler) {
    const yer = siteYeri(site);
    for (const [kod, kural] of Object.entries(siteKurallari)) {
      ekle(kod as KontrolKodu, yer, () => kural(site, simdi));
    }
    ekle("yedek", yer, () => yedekKarari(site, yedekKayitlari, simdi));
    ekle("prova", yer, () => provaKarari(site, provaKayitlari, simdi));
  }
  ekle("yedek", sahipYeri, () =>
    yedekKarari({ ortam: sahipOrtami, kodAdi: sahipSunucuAdi }, yedekKayitlari, simdi),
  );
  for (const [kod, kural] of Object.entries(sunucuKurallari)) {
    ekle(kod as KontrolKodu, sunucuYeri, () => kural(sunucu, simdi));
  }
  return sonuc;
};

// --- Girdiler ---

// Sitenin bekçi girdisi: yoklamanın sorusu, sağlık ucu ve ayarlar.
export const siteGirdisi = (
  site: SunucudakiSite,
  soru: SoruSonucu | null,
  saglik: SaglikSonucu | null,
  eposta: SiteGirdisi["eposta"],
  arama: SiteGirdisi["arama"] = null,
): SiteGirdisi => {
  const sertifikalar: SiteGirdisi["sertifikalar"] = [];
  const asil = site.kimlik?.adresler.canli ?? null;
  const deneme = site.kimlik?.adresler.deneme ?? null;
  if (soru?.sertifikaBitis && (asil ?? deneme))
    sertifikalar.push({ adres: (asil ?? deneme) as string, bitis: soru.sertifikaBitis });
  if (saglik && !("hata" in saglik) && saglik.sertifikaBitis && deneme && deneme !== asil)
    sertifikalar.push({ adres: deneme, bitis: saglik.sertifikaBitis });
  return {
    ortam: site.ortam,
    kodAdi: site.kodAdi,
    etkinSurum: site.etkinSurum,
    gercekMagaza: site.kimlik?.tur === "gercek",
    asilAdresVar: asil !== null,
    durum: soru === null ? null : { sonuc: soru.sonuc, ayrinti: soru.ayrinti, cevap: soru.cevap },
    saglik:
      saglik === null
        ? null
        : "hata" in saglik
          ? saglik
          : { durum: saglik.durum, govde: saglik.govde },
    sertifikalar,
    eposta,
    arama,
  };
};

// Sitenin arama motoru ölçümünün adresleri (kart 0473): deneme adresi ve varsa asıl adres.
export const aramaAdresleri = (
  site: SunucudakiSite,
): { adres: string; tur: "deneme" | "asil" }[] => {
  const deneme = site.kimlik?.adresler.deneme;
  const asil = site.kimlik?.adresler.canli;
  return [
    ...(deneme ? [{ adres: deneme, tur: "deneme" as const }] : []),
    ...(asil && asil !== deneme ? [{ adres: asil, tur: "asil" as const }] : []),
  ];
};

// --- Kilit ---

const kilitAnahtari = Number.parseInt(
  createHmac("sha256", "kilit").update("sahip-bekci").digest("hex").slice(0, 8),
  16,
);

// --- Uyarılar ---

// Uyarısı e-postayla gönderilmeyen kontrol (kart 0430): bildirimi "gonderilmez" yazılır, gönderim onu hiç seçmez.
const bildirimsizMi = (kod: string): boolean =>
  kontroller.some((k) => k.kod === kod && "bildirimsiz" in k && k.bildirimsiz === true);

type Islem = Parameters<Parameters<Veritabani["transaction"]>[0]>[0];

// Raporları yazar, uyarıları açar ve kapatır. Önceki raporlar bu çalışmanın satırlarından önce okunur.
export const raporlaVeUyar = async (
  islem: Islem,
  degerlendirmeler: Degerlendirme[],
  {
    simdi,
    sureMs,
    yerler,
    olayBilgisi,
  }: {
    simdi: Date;
    sureMs: number;
    yerler: Set<string>;
    // Açılan uyarının olayı için yerin okunur adı ve satışta olup olmadığı (kart 0441). Verilmezse olay açılmaz.
    olayBilgisi?: (yer: string) => { ad: string; satista: boolean };
  },
): Promise<{ acilan: number; kapanan: number }> => {
  const onceki = bekciAyari.uyariEsigi - 1;
  const gecmis = await islem.execute<{ kontrol: string; yer: string; sonuc: string }>(sql`
    select kontrol, yer, sonuc from (
      select kontrol, yer, sonuc,
             row_number() over (partition by kontrol, yer order by an desc) as sira
      from ${bekciRaporlari}
      where an > ${new Date(simdi.getTime() - 86_400_000)}
    ) son where sira <= ${onceki}`);
  // Pencere son (eşik - 1) rapordur: hepsi "sorun"sa bu çalışmanın sorunuyla art arda eşik kadar olur. Araya
  // giren "tamam" ya da "olculemedi" sayıyı eksiltir, zinciri keser.
  const oncekiSorunlar = new Map<string, number>();
  for (const satir of gecmis.rows) {
    if (satir.sonuc !== "sorun") continue;
    const anahtar = `${satir.kontrol} ${satir.yer}`;
    oncekiSorunlar.set(anahtar, (oncekiSorunlar.get(anahtar) ?? 0) + 1);
  }
  if (degerlendirmeler.length > 0) {
    await islem.insert(bekciRaporlari).values(
      degerlendirmeler.map((d) => ({
        kontrol: d.kontrol,
        yer: d.yer,
        sonuc: d.karar.sonuc,
        neden: d.karar.neden,
        an: simdi,
        sure_ms: sureMs,
      })),
    );
  }
  const aciklar = await islem.select().from(bekciUyarilari).where(isNull(bekciUyarilari.kapanma));
  const acikHarita = new Map(aciklar.map((u) => [`${u.kontrol} ${u.yer}`, u]));
  let acilan = 0;
  let kapanan = 0;
  for (const d of degerlendirmeler) {
    const anahtar = `${d.kontrol} ${d.yer}`;
    const acik = acikHarita.get(anahtar);
    if (d.karar.sonuc === "sorun") {
      const neden = d.karar.neden ?? "";
      if (acik) {
        await islem
          .update(bekciUyarilari)
          .set({ son_neden: neden })
          .where(eq(bekciUyarilari.kimlik, acik.kimlik));
      } else if ((oncekiSorunlar.get(anahtar) ?? 0) >= onceki) {
        const eklenen = await islem
          .insert(bekciUyarilari)
          .values({
            kontrol: d.kontrol,
            yer: d.yer,
            ilk_neden: neden,
            son_neden: neden,
            acilma: simdi,
            ...(bildirimsizMi(d.kontrol) ? { acilis_bildirimi: "gonderilmez" } : {}),
          })
          .onConflictDoNothing()
          .returning({ kimlik: bekciUyarilari.kimlik });
        acilan += eklenen.length;
        // Uyarının olayı aynı işlemde açılır ya da aynı tür ve yerdeki açık olaya bağlanır (kart 0441).
        const yeniUyari = eklenen[0];
        if (yeniUyari !== undefined && olayBilgisi !== undefined) {
          const bilgi = olayBilgisi(d.yer);
          await uyaridanOlay(islem, {
            uyari: {
              kimlik: yeniUyari.kimlik,
              kontrol: d.kontrol,
              yer: d.yer,
              ilk_neden: neden,
              acilma: simdi,
            },
            baslik: doldur(metin("sahip.bekci.ekran.uyariBasligi"), {
              yer: bilgi.ad,
              kontrol: metin(`sahip.bekci.kontrol.${d.kontrol}`),
            }),
            satista: bilgi.satista,
          });
        }
      }
    } else if (d.karar.sonuc === "tamam" && acik) {
      await islem
        .update(bekciUyarilari)
        .set({
          kapanma: simdi,
          kapanma_nedeni: "duzeldi",
          kapanis_bildirimi: bildirimsizMi(d.kontrol) ? "gonderilmez" : "bekliyor",
        })
        .where(eq(bekciUyarilari.kimlik, acik.kimlik));
      kapanan++;
    }
  }
  for (const acik of aciklar) {
    if (acik.yer === sunucuYeri || yerler.has(acik.yer)) continue;
    await islem
      .update(bekciUyarilari)
      .set({
        kapanma: simdi,
        kapanma_nedeni: "site-yok",
        kapanis_bildirimi: bildirimsizMi(acik.kontrol) ? "gonderilmez" : "bekliyor",
      })
      .where(eq(bekciUyarilari.kimlik, acik.kimlik));
    kapanan++;
  }
  return { acilan, kapanan };
};

// --- Bildirim ---

export type Bildirim = { kime: string; konu: string; metin: string; html: string };

// Uyarının e-postası. Kişisel veri taşımaz: yer, kontrolün adı, kuralın nedeni ve anlar.
export const uyariEpostasi = (
  uyari: typeof bekciUyarilari.$inferSelect,
  olay: "acilis" | "kapanis",
  { yerAdi, panelAdresi }: { yerAdi: string; panelAdresi: string | null },
): Omit<Bildirim, "kime"> => {
  const kontrol = metin(`sahip.bekci.kontrol.${uyari.kontrol as KontrolKodu}`);
  const an = (tarih: Date) => kisaTarihSaat(tarih, { dil: sahipDili, saatDilimi: sahipSaatDilimi });
  const degerler = { yer: yerAdi, kontrol, acilma: an(uyari.acilma) };
  const konu =
    olay === "acilis"
      ? doldur(metin("sahip.bekci.eposta.acilisKonu"), degerler)
      : uyari.kapanma_nedeni === "site-yok"
        ? doldur(metin("sahip.bekci.eposta.siteYokKonu"), degerler)
        : doldur(metin("sahip.bekci.eposta.kapanisKonu"), degerler);
  const satirlar =
    olay === "acilis"
      ? [
          doldur(metin("sahip.bekci.eposta.acilisGiris"), degerler),
          doldur(metin("sahip.bekci.eposta.neden"), { neden: uyari.ilk_neden }),
          metin("sahip.bekci.eposta.birKez"),
        ]
      : [
          uyari.kapanma_nedeni === "site-yok"
            ? doldur(metin("sahip.bekci.eposta.siteYokGiris"), degerler)
            : doldur(metin("sahip.bekci.eposta.kapanisGiris"), {
                ...degerler,
                kapanma: an(uyari.kapanma ?? new Date()),
              }),
          doldur(metin("sahip.bekci.eposta.sonNeden"), { neden: uyari.son_neden }),
        ];
  const baglanti =
    panelAdresi === null
      ? []
      : [doldur(metin("sahip.bekci.eposta.panel"), { adres: `${panelAdresi}${uyarilarAdresi}` })];
  const alt = metin("sahip.bekci.eposta.alt");
  return {
    konu,
    metin: [...satirlar, ...baglanti, "", alt].join("\n\n"),
    html: [...satirlar, ...baglanti]
      .map((s) => `<p>${htmlKacir(s)}</p>`)
      .concat(`<p><small>${htmlKacir(alt)}</small></p>`)
      .join(""),
  };
};

// Bekleyen ve gidemeyen bildirimleri gönderir. Gönderici ya da alıcı yoksa "gidemedi" nedeniyle yazılır; her
// çalışmada bildirimEnCokDeneme kez yeniden denenir.
export const bildirimleriGonder = async (
  vt: Veritabani,
  {
    gonder,
    gonderen,
    yerAdi,
    panelAdresi,
  }: {
    gonder: EpostaGondericisi | undefined;
    gonderen: string | null;
    yerAdi: (yer: string) => string;
    panelAdresi: string | null;
  },
): Promise<{ gonderilen: number; gidemeyen: number }> => {
  const bekleyenler = await vt
    .select()
    .from(bekciUyarilari)
    .where(
      and(
        lt(bekciUyarilari.bildirim_denemesi, bekciAyari.bildirimEnCokDeneme),
        or(
          inArray(bekciUyarilari.acilis_bildirimi, ["bekliyor", "gidemedi"]),
          inArray(bekciUyarilari.kapanis_bildirimi, ["bekliyor", "gidemedi"]),
        ),
      ),
    )
    .orderBy(bekciUyarilari.acilma);
  if (bekleyenler.length === 0) return { gonderilen: 0, gidemeyen: 0 };
  const [hesap] = await vt
    .select({ eposta: yoneticiler.eposta })
    .from(yoneticiler)
    .where(isNull(yoneticiler.silinme_zamani))
    .limit(1);
  let gonderilen = 0;
  let gidemeyen = 0;
  for (const uyari of bekleyenler) {
    const olaylar: ("acilis" | "kapanis")[] = [];
    if (uyari.acilis_bildirimi !== "gonderildi") olaylar.push("acilis");
    if (uyari.kapanma !== null && uyari.kapanis_bildirimi !== "gonderildi") olaylar.push("kapanis");
    for (const olay of olaylar) {
      let hata: string | null = null;
      if (gonder === undefined || gonderen === null) hata = "gönderici yok";
      else if (hesap === undefined) hata = "alıcı yok";
      else {
        const icerik = uyariEpostasi(uyari, olay, { yerAdi: yerAdi(uyari.yer), panelAdresi });
        try {
          const kabul = await gonder({
            kimden: { ad: metin("sahip.bekci.eposta.gonderenAdi"), adres: gonderen },
            kime: hesap.eposta,
            konu: icerik.konu,
            metin: icerik.metin,
            html: icerik.html,
            mesajKimligi: `<${uyari.kimlik}-${olay}@${gonderen.split("@")[1] ?? "bekci"}>`,
          });
          await epostayiKaydet(vt, {
            tur: olay === "acilis" ? "uyari-acilis" : "uyari-kapanis",
            kaynak: uyari.kimlik,
            alici: hesap.eposta,
            hizmetKimligi: kabul?.hizmetKimligi ?? null,
          });
        } catch (h) {
          hata = (h instanceof Error ? h.message : String(h)).slice(0, 300);
        }
      }
      const alan = olay === "acilis" ? "acilis_bildirimi" : "kapanis_bildirimi";
      await vt
        .update(bekciUyarilari)
        .set(
          hata === null
            ? { [alan]: "gonderildi", bildirim_hatasi: null }
            : {
                [alan]: "gidemedi",
                bildirim_hatasi: hata,
                bildirim_denemesi: sql`${bekciUyarilari.bildirim_denemesi} + 1`,
              },
        )
        .where(eq(bekciUyarilari.kimlik, uyari.kimlik));
      if (hata === null) gonderilen++;
      else {
        gidemeyen++;
        // Açılış gidemediyse kapanış bu çalışmada denenmez: sırası bozulmasın.
        break;
      }
    }
  }
  return { gonderilen, gidemeyen };
};

// --- Temizlik ---

export const temizle = async (vt: Veritabani, simdi: Date): Promise<void> => {
  const gun = 86_400_000;
  await vt
    .delete(bekciRaporlari)
    .where(lt(bekciRaporlari.an, new Date(simdi.getTime() - bekciAyari.raporSaklamaGun * gun)));
  await vt.delete(bekciUyarilari).where(
    // Açık uyarının kapanma anı boştur, karşılaştırma onu hiç seçmez.
    lt(bekciUyarilari.kapanma, new Date(simdi.getTime() - bekciAyari.uyariSaklamaGun * gun)),
  );
};

// --- Çalışma ---

export type CalismaGirdisi = {
  sorular: { site: SunucudakiSite; soru: SoruSonucu }[];
  saglikSor: (adres: string) => Promise<SaglikSonucu>;
  epostaAyarlari: (site: SunucudakiSite) => SiteGirdisi["eposta"];
  // Arama motoru kontrolü (kart 0473): adresin ölçümü ve sitenin ayarı. Verilmezse kontrol ölçülemedi olur.
  aramaSor?: (adres: string) => Promise<AramaSonucu>;
  aramaAyari?: (site: SunucudakiSite) => boolean | null;
  olcumMetni: string | null;
  yedekKayitlari: YedekKaydi[] | null;
  gonder: EpostaGondericisi | undefined;
  gonderen: string | null;
  panelAdresi: string | null;
  eszamanli?: number;
  simdi?: () => Date;
};

export type CalismaOzeti =
  | { durum: "suruyor" }
  | {
      durum: "bitti";
      kontrol: number;
      sorun: number;
      acilan: number;
      kapanan: number;
      gonderilen: number;
      gidemeyen: number;
      sureMs: number;
    };

const sinirla = async <T, S>(ogeler: T[], sinir: number, is: (oge: T) => Promise<S>) => {
  const sonuclar: S[] = new Array(ogeler.length);
  let sira = 0;
  const isci = async () => {
    while (sira < ogeler.length) {
      const benim = sira++;
      sonuclar[benim] = await is(ogeler[benim] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(sinir, ogeler.length) }, isci));
  return sonuclar;
};

export const bekciCalistir = async (
  vt: Veritabani,
  {
    sorular,
    saglikSor,
    epostaAyarlari,
    aramaSor,
    aramaAyari,
    olcumMetni,
    yedekKayitlari,
    gonder,
    gonderen,
    panelAdresi,
    eszamanli = yoklamaAyari.eszamanli,
    simdi = () => new Date(),
  }: CalismaGirdisi,
): Promise<CalismaOzeti> => {
  const bas = performance.now();
  const sonuc = await vt.transaction(async (islem) => {
    const { rows } = await islem.execute<{ alindi: boolean }>(
      sql`select pg_try_advisory_xact_lock(${kilitAnahtari}) as alindi`,
    );
    if (rows[0]?.alindi !== true) return null;
    const saglik = await sinirla(sorular, eszamanli, async ({ site }) => {
      const deneme = site.kimlik?.adresler.deneme;
      return deneme ? saglikSor(deneme) : null;
    });
    const arama = await sinirla(sorular, eszamanli, async ({ site }) =>
      aramaSor === undefined || aramaAyari === undefined
        ? null
        : {
            acik: aramaAyari(site),
            adresler: await Promise.all(
              aramaAdresleri(site).map(async (a) => ({ ...a, sonuc: await aramaSor(a.adres) })),
            ),
          },
    );
    const siteler = sorular.map(({ site, soru }, sira) =>
      siteGirdisi(site, soru, saglik[sira] ?? null, epostaAyarlari(site), arama[sira] ?? null),
    );
    const olcumler: Olcumler | null = olcumMetni === null ? null : olcumleriCoz(olcumMetni);
    // Hata izleme sayımları (kart 0440): yazılamaz ya da okunamazsa yalnız hata-artisi ölçülemedi olur.
    let hataSayimlari: Awaited<ReturnType<typeof sayimlariOku>> | null;
    try {
      hataSayimlari = await islem.transaction(async (ic) => {
        await sayimlariYaz(ic, olcumler);
        return sayimlariOku(ic, simdi());
      });
    } catch (hata) {
      hatayiKaydet(hata, { islem: "bekci-hata-sayimlari" });
      hataSayimlari = null;
    }
    for (const site of siteler)
      site.hata =
        hataSayimlari === null
          ? null
          : (hataSayimlari.get(hataYeri(hataIzlemeOrtami, site.kodAdi)) ?? []);
    const sonDenetim = await sonRaporAni(islem);
    // Okunamazsa kontrol ölçülemedi olur, öteki kontroller sürer (kendi kayıt noktasında: işlem düşmez).
    let teslim: Awaited<ReturnType<typeof sonTeslim>> | undefined;
    try {
      teslim = await islem.transaction((ic) => sonTeslim(ic));
    } catch (hata) {
      hatayiKaydet(hata, { islem: "bekci-eposta-teslimi" });
      teslim = undefined;
    }
    const an = simdi();
    const sonAnlar = new Map(
      (
        await islem.execute<{ kontrol: string; yer: string; an: Date | string }>(sql`
          select kontrol, yer, max(an) as an from ${bekciRaporlari}
          where an > ${new Date(an.getTime() - 2 * 86_400_000)} group by kontrol, yer`)
      ).rows.map((r) => [`${r.kontrol} ${r.yer}`, new Date(r.an)] as const),
    );
    const provalar = await islem
      .select()
      .from(provaSonuclari)
      .where(gt(provaSonuclari.an, new Date(an.getTime() - 30 * 86_400_000)));
    const degerlendirmeler = degerlendir({
      siteler,
      yedekKayitlari,
      provaKayitlari: provalariKat(yedekKayitlari, provalar),
      sunucu: {
        olcumler,
        siteler: sorular.flatMap(({ site }) =>
          site.etkin === null
            ? []
            : [{ ortam: site.ortam, kodAdi: site.kodAdi, etkin: site.etkin }],
        ),
        sonDenetim,
        sonTeslim: teslim,
      },
      simdi: an,
      sonAnlar,
    });
    const yerler = new Set([...sorular.map(({ site }) => site.anahtar), sahipYeri]);
    // Yerin satışta olup olmadığı durum ucunun cevabından; cevap yoksa gerçek mağaza satışta sayılır (güvenli
    // taraf: önem kritik önerilir). Sunucunun ve sahip panelinin kendi olayı satıştaki bir mağaza varken satışta sayılır.
    const satistaMi = ({ site, soru }: (typeof sorular)[number]): boolean =>
      soru?.cevap?.satis.satista ?? site.kimlik?.tur === "gercek";
    const satistakiVar = sorular.some(satistaMi);
    const adi = yerAdi(sorular.map(({ site }) => site));
    const sayilar = await raporlaVeUyar(islem, degerlendirmeler, {
      simdi: an,
      sureMs: Math.round(performance.now() - bas),
      yerler,
      olayBilgisi: (yer) => {
        const soru = sorular.find(({ site }) => site.anahtar === yer);
        return { ad: adi(yer), satista: soru === undefined ? satistakiVar : satistaMi(soru) };
      },
    });
    return { degerlendirmeler, ...sayilar, an };
  });
  if (sonuc === null) return { durum: "suruyor" };
  const yerinAdi = yerAdi(sorular.map(({ site }) => site));
  const bildirim = await bildirimleriGonder(vt, {
    gonder,
    gonderen,
    yerAdi: yerinAdi,
    panelAdresi,
  });
  const denetim = await raporEpostalariniGonder(vt, {
    gonder,
    gonderen,
    gonderenAdi: metin("sahip.denetim.eposta.gonderenAdi"),
    yaz: (rapor, kimlik) => denetimEpostasi(rapor, kimlik, panelAdresi),
  });
  await temizle(vt, sonuc.an);
  await raporlariTemizle(vt, sonuc.an);
  await sayimlariTemizle(vt, sonuc.an).catch((hata: unknown) => {
    hatayiKaydet(hata, { islem: "bekci-hata-sayimlarinin-temizligi" });
  });
  // E-postalar gitmiştir: teslim kayıtlarının temizliği düşerse çalışma yine bitmiş sayılır.
  await epostalariTemizle(vt, sonuc.an).catch((hata: unknown) => {
    hatayiKaydet(hata, { islem: "bekci-eposta-temizligi" });
  });
  return {
    durum: "bitti",
    kontrol: sonuc.degerlendirmeler.length,
    sorun: sonuc.degerlendirmeler.filter((d) => d.karar.sonuc === "sorun").length,
    acilan: sonuc.acilan,
    kapanan: sonuc.kapanan,
    gonderilen: bildirim.gonderilen + denetim.gonderilen,
    gidemeyen: bildirim.gidemeyen + denetim.gidemeyen,
    sureMs: Math.round(performance.now() - bas),
  };
};
