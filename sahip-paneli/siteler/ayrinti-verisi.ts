// Site ayrıntısının verisi (kart 0401, karar 0236): bekçilerin her kontrolünün son sonucu ve sitenin uyarı geçmişi,
// yayın ve yedek geçmişi, açılış kontrolünün maddeleri, hatalı işler ve satış özeti. Kaynaklar Siteler ekranınınkiyle
// aynıdır; her bilginin anı yanında yazılır. Kapalı sitenin satış ve iş bilgileri son cevaptandır ("son bilinen").
// Tutarlar sitenin para birimindedir, toplanmaz (karar 0012).
import { and, desc, eq, gt, isNull, or } from "drizzle-orm";
import { dildeSayi, kisaTarihSaat, paraBirimindeTutar } from "../../cekirdek/metinler/bicimleyici";
import { cekirdekSurumu } from "../../cekirdek/surum";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import { bekciAyari, type KontrolKodu, kontroller } from "../bekci/kontroller";
import type { KontrolSonucu } from "../bekci/kurallar";
import { bekciRaporlari, bekciUyarilari } from "../bekci/model";
import { sahipDili, sahipSaatDilimi } from "../metin";
import { kayitlarinKoku, sunucudakiSiteler, yedekKayitlari } from "../yoklama/kaynaklar";
import { sitelerinVerisi } from "../yoklama/veri";
import { type SiteSatiri, siteSatiri } from "./satir";

const bicim = { dil: sahipDili, saatDilimi: sahipSaatDilimi };
const an = (deger: Date | string) => kisaTarihSaat(new Date(deger), bicim);

// Ekranda gösterilen geçmiş satırları.
export const ayrintiSinirlari = { yayin: 10, yedek: 12, uyari: 20 } as const;

export type SiteAyrintisi = {
  satir: SiteSatiri;
  // Sahip panelinin çekirdeği: bekleyen güncellemenin aradaki notları bu sürüme kadardır (kart 0402).
  sonSurum: string;
  adresler: { deneme: string | null; canli: string | null };
  teslimTarihi: string | null;
  // Son cevap var ama site şu an cevap vermiyor: satış ve iş bilgileri son bilinendir.
  sonBilinen: boolean;
  kontroller: {
    kod: KontrolKodu;
    sonuc: KontrolSonucu | null;
    neden: string | null;
    an: string | null;
    aralikDakika: number;
  }[];
  uyarilar: {
    kontrol: KontrolKodu;
    acik: boolean;
    neden: string;
    acilma: string;
    kapanma: string | null;
  }[];
  yayinlar: {
    no: number;
    tur: "yayin" | "geri-donus";
    surum: string;
    sonuc: "basarili" | "basarisiz";
    neden: string | null;
    an: string;
    etkin: boolean;
  }[];
  // anahtar: kaydın kendi anı ve türü (ekranın satır anahtarı).
  yedekler: { anahtar: string; tur: string; sonuc: string; sebep: string; an: string }[] | null;
  acilis: {
    an: string;
    maddeler: { ad: string; gecti: boolean; uygulanmaz: boolean; neden: string }[];
  } | null;
  // Durum cevabından (son cevabın anıyla); cevap yoksa null.
  cevap: {
    an: string;
    eklentiler: string[];
    // Destek erişimi (kart 0461): biçim 1'deki eski site göndermez, o zaman null.
    destek: { acik: boolean; oturumAcik: boolean } | null;
    satista: boolean;
    siparisAliyor: boolean;
    hataliTurler: { tur: string; sayi: string }[];
    bekleyen: { toplam: string; enEskiSaniye: number | null };
    satis: {
      bugun: { ciro: string; siparis: string };
      yediGun: { ciro: string; siparis: string };
      odemeBekleyen: string;
      bakilacak: string;
      iade: string;
    };
  } | null;
};

export const siteAyrintisiVerisi = async (
  vt: Veritabani,
  ortam: string,
  kodAdi: string,
  {
    kok = kayitlarinKoku(),
    simdi = new Date(),
    sonSurum = cekirdekSurumu,
  }: { kok?: string; simdi?: Date; sonSurum?: string } = {},
): Promise<SiteAyrintisi | null> => {
  const anahtar = `${ortam}/${kodAdi}`;
  const site = (await sitelerinVerisi(vt, { kok, simdi })).find((s) => s.anahtar === anahtar);
  if (site === undefined) return null;
  const sunucudaki = sunucudakiSiteler(kok).find((s) => s.anahtar === anahtar);
  const raporlar = await vt
    .selectDistinctOn([bekciRaporlari.kontrol], {
      kontrol: bekciRaporlari.kontrol,
      sonuc: bekciRaporlari.sonuc,
      neden: bekciRaporlari.neden,
      an: bekciRaporlari.an,
    })
    .from(bekciRaporlari)
    .where(eq(bekciRaporlari.yer, anahtar))
    .orderBy(bekciRaporlari.kontrol, desc(bekciRaporlari.an));
  const uyarilar = await vt
    .select()
    .from(bekciUyarilari)
    .where(
      and(
        eq(bekciUyarilari.yer, anahtar),
        or(
          isNull(bekciUyarilari.kapanma),
          gt(
            bekciUyarilari.kapanma,
            new Date(simdi.getTime() - bekciAyari.uyariSaklamaGun * 86_400_000),
          ),
        ),
      ),
    )
    .orderBy(desc(bekciUyarilari.acilma))
    .limit(ayrintiSinirlari.uyari);
  const satir = siteSatiri(
    site,
    raporlar.map((r) => ({ ...r, yer: anahtar, sonuc: r.sonuc as KontrolSonucu })),
    { sonSurum, an },
  );
  const cevap = site.yoklama?.cevap ?? null;
  const para = (tutar: number) =>
    cevap === null ? "" : paraBirimindeTutar(tutar, cevap.siparisler.paraBirimi, sahipDili);
  const sayi = (deger: number) => dildeSayi(deger, sahipDili);
  const yedekler = yedekKayitlari(kok);
  return {
    satir,
    sonSurum,
    adresler: site.kimlik?.adresler ?? { deneme: null, canli: null },
    teslimTarihi: site.kimlik?.teslimTarihi ?? null,
    sonBilinen: cevap !== null && !satir.canli.cevapVeriyor,
    kontroller: kontroller
      .filter((k) => k.kapsam === "site")
      .map((k) => {
        const rapor = raporlar.find((r) => r.kontrol === k.kod);
        return {
          kod: k.kod,
          sonuc: (rapor?.sonuc as KontrolSonucu | undefined) ?? null,
          neden: rapor?.neden ?? null,
          an: rapor === undefined ? null : an(rapor.an),
          aralikDakika: Math.round(k.aralikSaniye / 60),
        };
      }),
    uyarilar: uyarilar.map((u) => ({
      kontrol: u.kontrol as KontrolKodu,
      acik: u.kapanma === null,
      neden: u.kapanma === null ? u.son_neden : u.ilk_neden,
      acilma: an(u.acilma),
      kapanma: u.kapanma === null ? null : an(u.kapanma),
    })),
    yayinlar: (sunucudaki?.yayinlar ?? [])
      .slice(-ayrintiSinirlari.yayin)
      .reverse()
      .map((y) => ({
        no: y.no,
        tur: y.tur,
        surum: y.surum,
        sonuc: y.sonuc,
        neden: y.neden ?? null,
        an: an(y.zaman),
        etkin: y.no === site.yayin.etkin,
      })),
    yedekler:
      yedekler === null
        ? null
        : yedekler
            .filter((k) => k.ortam === ortam && k.site === kodAdi)
            .slice(-ayrintiSinirlari.yedek)
            .reverse()
            .map((k) => ({
              anahtar: `${k.zaman} ${k.tur} ${k.dosya}`,
              tur: k.tur,
              sonuc: k.sonuc,
              sebep: k.sebep,
              an: an(k.zaman),
            })),
    acilis:
      site.acilis === null
        ? null
        : {
            an: an(site.acilis.zaman),
            maddeler: site.acilis.maddeler.map(({ ad, gecti, uygulanmaz, neden }) => ({
              ad,
              gecti,
              uygulanmaz,
              neden,
            })),
          },
    cevap:
      cevap === null
        ? null
        : {
            an: an(cevap.an),
            eklentiler: cevap.eklentiler,
            destek: cevap.destek ?? null,
            satista: cevap.satis.satista,
            siparisAliyor: cevap.satis.siparisAliyor,
            hataliTurler: Object.entries(cevap.isler.hatali.turler).map(([tur, adet]) => ({
              tur,
              sayi: sayi(adet),
            })),
            bekleyen: {
              toplam: sayi(cevap.isler.bekleyen.toplam),
              enEskiSaniye: cevap.isler.bekleyen.enEskiSaniye,
            },
            satis: {
              bugun: {
                ciro: para(cevap.siparisler.bugun.ciro),
                siparis: sayi(cevap.siparisler.bugun.siparis),
              },
              yediGun: {
                ciro: para(cevap.siparisler.yediGun.ciro),
                siparis: sayi(cevap.siparisler.yediGun.siparis),
              },
              odemeBekleyen: sayi(cevap.siparisler.odemeBekleyen),
              bakilacak: sayi(cevap.siparisler.bakilacak),
              iade: sayi(cevap.siparisler.iade),
            },
          },
  };
};
