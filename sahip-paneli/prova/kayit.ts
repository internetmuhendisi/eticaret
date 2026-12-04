// Prova sunucusunun sonuçlarını ana sunucunun yedek kaydıyla birleştirir (kart 0411, karar 0248). Bekçinin prova
// kontrolü (provaKarari) her iki kaynağın provasını birlikte okur: elle prova "prova"/"prova-ikinci", prova
// sunucusununki "prova-sunucusu" türüyle. Kayıt zaman sırasındadır (son prova sondadır). Yedek kaydı okunamadıysa
// (null) birleştirme yapılmaz: yedek kontrolü "ölçülemedi" kalsın.
import type { YedekKaydi } from "../sunucu-kayitlari";

export const provaSunucusuTuru = "prova-sunucusu";

type ProvaSatiri = { site: string; yedek: string; sonuc: string; sebep: string; an: Date };

export const provalariKat = (
  kayitlar: YedekKaydi[] | null,
  provalar: ProvaSatiri[],
): YedekKaydi[] | null => {
  if (kayitlar === null) return null;
  const eklenen: YedekKaydi[] = provalar.flatMap((p) => {
    const [ortam, site, ...fazla] = p.site.split("/");
    if (ortam === undefined || site === undefined || fazla.length > 0) return [];
    return [
      {
        zaman: p.an.toISOString(),
        ortam,
        site,
        tur: provaSunucusuTuru,
        sonuc: p.sonuc,
        sebep: p.sebep,
        dosya: p.yedek,
        boyut: 0,
      },
    ];
  });
  return [...kayitlar, ...eklenen].sort((a, b) => Date.parse(a.zaman) - Date.parse(b.zaman));
};
