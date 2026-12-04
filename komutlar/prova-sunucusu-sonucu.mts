// Prova sunucusunun sonucu (kart 0411, karar 0248): sitenin prova betiğinin çıktısından sahip panelinin ucuna giden
// sonuç. Yan etkisizdir: prova sunucusundaki pakete (komutlar/prova-sunucusu/sonuc.mts) gömülür.
import { dosyaFarklari, ozetFarklari, ozetiOku } from "./prova-karsilastirma.mts";

export const yedekAdiKalibi = "^[0-9]{8}T[0-9]{6}Z(-[a-z-]+)?\\.dump\\.age$";

export type ProvaSunucusuSonucu = {
  site: string;
  yedek: string;
  sonuc: "basarili" | "basarisiz";
  sebep: "" | "acilamadi" | "fark-var" | "yedek-yok" | "anahtar-yok" | "depo-okunamadi";
  tablolar: number;
  satirlar: number;
  dosyalar: number;
  farklar: string[];
};

// Yedeği olmayan sonucun yedek adı: sahip panelinin şeması geçerli bir yedek adı ister.
export const yedeksizAd = "00000000T000000Z.dump.age";
const farkEnCok = 20;

// Sitenin prova betiğinin çıktısından sonuç (saf işlev). Prova sunucusunda canlı yoktur: tablolar yalnız yedeğin
// alındığı anın özetiyle (ANLIK) karşılaştırılır, özeti olmayan yedek farktır; dosyalarda yalnız depodaki kopyalar.
export const provaSunucusuSonucu = (
  site: string,
  cikti: string,
  cikisKodu: number,
): ProvaSunucusuSonucu => {
  const satirlar = cikti.split("\n").map((s) => s.trim());
  const yedek = satirlar.find((s) => s.startsWith("YEDEK_DOSYASI "))?.slice(14) ?? "";
  const bos = { site, tablolar: 0, satirlar: 0, dosyalar: 0, farklar: [] };
  if (satirlar.includes("ANAHTAR_YOK"))
    return { ...bos, yedek: yedeksizAd, sonuc: "basarisiz", sebep: "anahtar-yok" };
  if (satirlar.includes("DEPO_OKUNAMADI"))
    return { ...bos, yedek: yedeksizAd, sonuc: "basarisiz", sebep: "depo-okunamadi" };
  if (satirlar.includes("YEDEK_YOK"))
    return { ...bos, yedek: yedeksizAd, sonuc: "basarisiz", sebep: "yedek-yok" };
  // Betik işaret bırakmadan düştüyse (ortak parça, depo ayarı) yedek açılamamıştır.
  if (!new RegExp(yedekAdiKalibi).test(yedek))
    return { ...bos, yedek: yedeksizAd, sonuc: "basarisiz", sebep: "acilamadi" };
  if (cikisKodu !== 0) return { ...bos, yedek, sonuc: "basarisiz", sebep: "acilamadi" };
  const yedegin = ozetiOku(cikti, "YEDEK");
  const farklar = satirlar.includes("ANLIK yok")
    ? ["yedeğin anlık özeti yok"]
    : ozetFarklari(ozetiOku(cikti, "ANLIK"), yedegin);
  // Canlının diski burada ölçülmez: yalnız depodaki kopyalar.
  farklar.push(...dosyaFarklari(undefined, yedegin));
  return {
    site,
    yedek,
    sonuc: farklar.length === 0 ? "basarili" : "basarisiz",
    sebep: farklar.length === 0 ? "" : "fark-var",
    tablolar: yedegin.tablolar.size,
    satirlar: [...yedegin.tablolar.values()].reduce((t, x) => t + x.satir, 0),
    dosyalar: yedegin.dosya?.toplam ?? 0,
    farklar: farklar.slice(0, farkEnCok).map((f) => f.slice(0, 300)),
  };
};
