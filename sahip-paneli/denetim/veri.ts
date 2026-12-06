// Denetim ekranlarının verisi (kart 0425): raporların listesi (gelmeyen haftalar araya yazılır) ve bir raporun
// sayfası. Kurallar serviste ve kural.ts'te; ekran yeniden yazmaz, tarihler sahip panelinin biçimiyle burada yazılır.
import { kisaTarihSaat, takvimGunuYazisi } from "../../cekirdek/metinler/bicimleyici";
import type { Veritabani } from "../../cekirdek/veritabani/baglanti";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { sahipDili, sahipSaatDilimi } from "../metin";
import { beklenenCalisma, gelmeyenCalismalar, raporGeldiMi } from "./kural";
import { denetimListesiAyari } from "./liste-tanimi";
import type { Rapor } from "./rapor-bicimi";
import { type KayitliRapor, type RaporSayilari, raporSatirlari, raporuOku } from "./servis";

const bicim = { dil: sahipDili, saatDilimi: sahipSaatDilimi };
export const anYazisi = (an: Date | string): string => kisaTarihSaat(new Date(an), bicim);
const gunYazisi = (an: Date): string =>
  takvimGunuYazisi(sahipDili, an.toISOString().slice(0, 10), "kisa");

export type DenetimSatiri =
  | {
      tur: "rapor";
      kimlik: string;
      hafta: string;
      tarih: string;
      sonuc: Rapor["sonuc"];
      sayilar: RaporSayilari;
      epostaGidemedi: boolean;
    }
  | { tur: "gelmedi"; kimlik: string; tarih: string };

export type DenetimEkraniVerisi = {
  liste: ListeVerisi<DenetimSatiri>;
  // Bu haftanın raporu gelmediyse beklenen çalışmanın günü (bekçinin kuralıyla aynı).
  gelmedi: string | null;
};

const haftaNo = (hafta: string): string => String(Number(hafta.split("-")[1]));

export const denetimEkraniVerisi = async (
  vt: Veritabani,
  durum: ListeDurumu,
  simdi: Date,
): Promise<DenetimEkraniVerisi> => {
  const raporlar = await raporSatirlari(vt);
  const gelmeyenler = gelmeyenCalismalar(
    raporlar.map((r) => r.raporAni),
    simdi,
  );
  const satirlar: (DenetimSatiri & { an: number })[] = [
    ...raporlar.map((r) => ({
      tur: "rapor" as const,
      kimlik: r.kimlik,
      hafta: haftaNo(r.hafta),
      tarih: anYazisi(r.raporAni),
      sonuc: r.sonuc,
      sayilar: r.sayilar,
      epostaGidemedi: r.eposta === "gidemedi",
      an: r.raporAni.getTime(),
    })),
    ...gelmeyenler.map((g) => ({
      tur: "gelmedi" as const,
      kimlik: `gelmedi-${g.toISOString().slice(0, 10)}`,
      tarih: gunYazisi(g),
      an: g.getTime(),
    })),
  ].sort((a, b) => b.an - a.an);
  const { sayfaBoyu } = denetimListesiAyari;
  const sayfaSayisi = Math.max(1, Math.ceil(satirlar.length / sayfaBoyu));
  const sayfa = Math.min(durum.sayfa, sayfaSayisi);
  const sonAn = raporlar[0]?.raporAni ?? null;
  return {
    liste: {
      satirlar: satirlar
        .slice((sayfa - 1) * sayfaBoyu, sayfa * sayfaBoyu)
        .map(({ an: _an, ...s }) => s),
      toplam: satirlar.length,
      sayfa,
      sayfaSayisi,
      sayfaBoyu,
      sekmeSayilari: {},
    },
    gelmedi: raporGeldiMi(sonAn, simdi) === false ? gunYazisi(beklenenCalisma(simdi)) : null,
  };
};

export type RaporEkraniVerisi = KayitliRapor & {
  haftaNo: string;
  baslangic: string;
  bitis: string;
  sureDk: number;
};

export const raporEkraniVerisi = async (
  vt: Veritabani,
  kimlik: string,
): Promise<RaporEkraniVerisi | null> => {
  const kayit = await raporuOku(vt, kimlik);
  if (kayit === null) return null;
  return {
    ...kayit,
    haftaNo: haftaNo(kayit.rapor.hafta),
    baslangic: anYazisi(kayit.rapor.baslangic),
    bitis: anYazisi(kayit.rapor.bitis),
    sureDk: Math.round(kayit.rapor.maliyet.sureSn / 60),
  };
};
