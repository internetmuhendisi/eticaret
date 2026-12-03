// Sahip panelinin sitelerin verisi (kart 0399, karar 0012 ve 0239): her yayındaki sitenin kimliği, yayını, yedeği,
// açılış kontrolünün son sonucu ve yoklamanın son cevabı bir arada. Ekran kart 0401'dedir; bu işlev veriyi verir.
// Kapalı sitenin son bilinen durumu (cevap ve anı) yoklamanın kaydından gelir.

import type { SiteDurumu } from "../../cekirdek/moduller/site-durumu/sema";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import {
  type AcilisSonucu,
  type YedekKaydi,
  yedekKaydiKopyasi,
  yedekKayitHatalari,
} from "../sunucu-kayitlari";
import type { YoklamaSonucu } from "./kayit";
import {
  acilisSonucu,
  type KimlikOzeti,
  kayitlarinKoku,
  sunucudakiSiteler,
  yayinOzeti,
  yedekKayitlari,
} from "./kaynaklar";
import { siteDurumlari } from "./model";

export type SiteVerisi = {
  anahtar: string;
  ortam: string;
  kodAdi: string;
  kimlik: KimlikOzeti | null;
  yayin: {
    etkin: number | null;
    etkinSurum: string | null;
    son: {
      no: number;
      tur: string;
      sonuc: string;
      zaman: string;
      surum: string;
      neden: string | null;
    } | null;
    geriDonuldu: boolean;
  };
  // Yedek kaydının kopyası okunamazsa null.
  yedek: {
    sonGece: YedekKaydi | null;
    sonIkinci: YedekKaydi | null;
    sonProva: YedekKaydi | null;
    sorunlar: string[];
  } | null;
  acilis: AcilisSonucu | null;
  // Site hiç sorulmadıysa null.
  yoklama: {
    sonuc: YoklamaSonucu;
    ayrinti: string | null;
    denemeZamani: string;
    sureMs: number;
    cevap: SiteDurumu | null;
    cevapZamani: string | null;
  } | null;
  okunamayan: string[];
};

const sonu = (kayitlar: YedekKaydi[], ortam: string, kodAdi: string, tur: string) =>
  kayitlar.findLast((k) => k.ortam === ortam && k.site === kodAdi && k.tur === tur) ?? null;

export const sitelerinVerisi = async (
  vt: Veritabani,
  { kok = kayitlarinKoku(), simdi = new Date() }: { kok?: string; simdi?: Date } = {},
): Promise<SiteVerisi[]> => {
  const siteler = sunucudakiSiteler(kok);
  const yedekler = yedekKayitlari(kok);
  const yedekSorunlari =
    yedekler === null
      ? []
      : yedekKayitHatalari(
          yedekler,
          siteler.map(({ ortam, kodAdi }) => ({ ortam, kodAdi })),
          simdi.getTime(),
        );
  const kayitlar = new Map(
    (await vt.select().from(siteDurumlari)).map((satir) => [satir.site, satir]),
  );
  return siteler.map((site): SiteVerisi => {
    const ozet = yayinOzeti(site);
    const yoklama = kayitlar.get(site.anahtar);
    const onek = `${site.anahtar}:`;
    return {
      anahtar: site.anahtar,
      ortam: site.ortam,
      kodAdi: site.kodAdi,
      kimlik: site.kimlik,
      yayin: {
        etkin: site.etkin,
        etkinSurum: site.etkinSurum,
        son:
          ozet.sonKayit === null
            ? null
            : {
                no: ozet.sonKayit.no,
                tur: ozet.sonKayit.tur,
                sonuc: ozet.sonKayit.sonuc,
                zaman: ozet.sonKayit.zaman,
                surum: ozet.sonKayit.surum,
                neden: ozet.sonKayit.neden ?? null,
              },
        geriDonuldu: ozet.geriDonuldu,
      },
      yedek:
        yedekler === null
          ? null
          : {
              sonGece: sonu(yedekler, site.ortam, site.kodAdi, "gece"),
              sonIkinci: sonu(yedekler, site.ortam, site.kodAdi, "ikinci"),
              sonProva: sonu(yedekler, site.ortam, site.kodAdi, "prova"),
              sorunlar: yedekSorunlari
                .filter((sorun) => sorun.startsWith(onek))
                .map((sorun) => sorun.slice(onek.length).trim()),
            },
      acilis: acilisSonucu(site.ortam, site.kodAdi, kok),
      yoklama:
        yoklama === undefined
          ? null
          : {
              sonuc: yoklama.sonuc as YoklamaSonucu,
              ayrinti: yoklama.ayrinti,
              denemeZamani: yoklama.deneme_zamani.toISOString(),
              sureMs: yoklama.sure_ms,
              cevap: (yoklama.cevap as SiteDurumu | null) ?? null,
              cevapZamani: yoklama.cevap_zamani?.toISOString() ?? null,
            },
      okunamayan: [...site.okunamayan, ...(yedekler === null ? [yedekKaydiKopyasi] : [])],
    };
  });
};
