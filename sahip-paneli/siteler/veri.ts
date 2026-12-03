// Siteler ekranının verisi (kart 0401, karar 0236): sitelerin satırları (satir.ts), listenin sayfası, sayı kutuları
// ve sunucunun özeti. Kaynaklar 0399 ve 0400'ün topladıklarıdır; bu işlev hiçbir şey toplamaz, siteye yazmaz.

import { dildeAdKarsilastir, goreliZaman } from "../../cekirdek/metinler/bicimleyici";
import { cekirdekSurumu } from "../../cekirdek/surum";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { bekciAyari } from "../bekci/kontroller";
import { olcumleriCoz } from "../bekci/olcumler";
import { sonCalismaOku, sonRaporlariOku } from "../bekci/veri";
import { sahipDili, sahipSaatDilimi } from "../metin";
import { bekciOlcumleri, kayitlarinKoku } from "../yoklama/kaynaklar";
import { sitelerinVerisi } from "../yoklama/veri";
import { siteListesi } from "./liste-verisi";
import { type SiteSatiri, siteSatiri } from "./satir";

const bicim = { dil: sahipDili, saatDilimi: sahipSaatDilimi };

export type SunucuOzeti = {
  // Yüzde, tam sayı; ölçüm yoksa null.
  disk: number | null;
  bellek: number | null;
  islemci: number | null;
  // Bekçilerin toplayıcısının son ölçümü ve bekçilerin son çalışması (göreli yazı); eskiyse işaretli.
  olcum: { yazi: string; eski: boolean } | null;
  bekciler: string | null;
  yoklama: string | null;
};

export type SitelerEkraniVerisi = {
  liste: ListeVerisi<SiteSatiri>;
  kutular: { site: number; sorunlu: number; guncelleme: number; satista: number };
  sunucu: SunucuOzeti;
  sonSurum: string;
};

export const sunucuOzeti = (
  olcumMetni: string | null,
  g: { simdi: Date; bekciSon: Date | null; yoklamaSon: Date | null },
): SunucuOzeti => {
  const o = olcumMetni === null ? null : olcumleriCoz(olcumMetni);
  const yuzde = (oran: number) => Math.round(oran * 100);
  const olcumAni = o?.an == null ? null : new Date(o.an * 1000);
  return {
    disk: o?.disk ?? null,
    bellek:
      o?.bellek && o.bellek.toplamKb > 0
        ? yuzde(1 - o.bellek.kullanilabilirKb / o.bellek.toplamKb)
        : null,
    islemci: o?.yuk && o.yuk.cekirdek > 0 ? yuzde(o.yuk.onBes / o.yuk.cekirdek) : null,
    olcum:
      olcumAni === null
        ? null
        : {
            yazi: goreliZaman(olcumAni, g.simdi, bicim),
            eski: g.simdi.getTime() - olcumAni.getTime() > bekciAyari.olcumEnEskiSaniye * 1000,
          },
    bekciler: g.bekciSon === null ? null : goreliZaman(g.bekciSon, g.simdi, bicim),
    yoklama: g.yoklamaSon === null ? null : goreliZaman(g.yoklamaSon, g.simdi, bicim),
  };
};

export const sitelerEkraniVerisi = async (
  vt: Veritabani,
  durum: ListeDurumu,
  {
    kok = kayitlarinKoku(),
    simdi = new Date(),
    sonSurum = cekirdekSurumu,
  }: { kok?: string; simdi?: Date; sonSurum?: string } = {},
): Promise<SitelerEkraniVerisi> => {
  const [siteler, raporlar, bekciSon] = await Promise.all([
    sitelerinVerisi(vt, { kok, simdi }),
    sonRaporlariOku(vt),
    sonCalismaOku(vt),
  ]);
  // Listede anlar göreli yazılır ("2 dk önce"); ayrıntı tam anı yazar.
  const an = (iso: string) => goreliZaman(new Date(iso), simdi, bicim);
  const satirlar = siteler.map((site) => siteSatiri(site, raporlar, { sonSurum, an }));
  const yoklamaAnlari = siteler.flatMap((s) =>
    s.yoklama === null ? [] : [Date.parse(s.yoklama.denemeZamani)],
  );
  return {
    liste: siteListesi(satirlar, durum, dildeAdKarsilastir(sahipDili)),
    kutular: {
      site: satirlar.length,
      sorunlu: satirlar.filter((s) => s.sorunlu).length,
      guncelleme: satirlar.filter((s) => s.surum.guncellemeBekliyor).length,
      satista: satirlar.filter((s) => s.teslim === "satista").length,
    },
    sunucu: sunucuOzeti(bekciOlcumleri(kok), {
      simdi,
      bekciSon,
      yoklamaSon: yoklamaAnlari.length === 0 ? null : new Date(Math.max(...yoklamaAnlari)),
    }),
    sonSurum,
  };
};
