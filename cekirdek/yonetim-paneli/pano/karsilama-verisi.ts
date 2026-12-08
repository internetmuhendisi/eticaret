// Karşılamanın verisi (kart 0459, karar 0261, 0262): sunucuda yöneticinin izniyle kurulur, ekran yeniden süzmez.
// Kendiliğinden yalnız görmemiş hesaba (destek hesabı hariç, `karsilamaGosterilsinMi`), Yardım menüsünden
// (`?karsilama=ac`) her hesaba gösterilir. Maddeler: mağaza bilgileri (değiştirebilene), güncellemeleri bizim
// yaptığımız, destek erişimi (durumuyla; açıp kapatabilene yeri de), Yardım. Eylemler: mağaza bilgileri ve destek
// erişimi sayfası, görebilene.
import type { Site } from "../../ayar-semasi/site-klasoru";
import { metin } from "../../metinler/site-metni";
import { destekDurumu } from "../../moduller/ekip/destek";
import { karsilamaGosterilsinMi } from "../../moduller/ekip/karsilama";
import type { YoneticiYetkileri } from "../../moduller/ekip/servis";
import type { Veritabani } from "../../veritabani/baglanti";
import { destekErisimiAdresi, magazaBilgileriAdresi } from "../adresler";
import type { KarsilamaEylemi, KarsilamaMaddesi, KarsilamaVerisi } from "./karsilama";

export const karsilamaVerisi = async (
  vt: Veritabani,
  site: Site,
  yonetici: { kimlik: string; yetkili: YoneticiYetkileri },
  yardimdanAcildi: boolean,
): Promise<KarsilamaVerisi | null> => {
  const ilkKez = await karsilamaGosterilsinMi(vt, yonetici.kimlik);
  if (!ilkKez && !yardimdanAcildi) return null;
  const { yetkili } = yonetici;
  const { acik } = await destekDurumu(vt, site);
  const destekEki = yetkili("ekip.destek-erisimi")
    ? ` ${metin(acik ? "yonetim.karsilama.destekAcikEk" : "yonetim.karsilama.destekKapaliEk")}`
    : "";
  const maddeler: KarsilamaMaddesi[] = [
    ...(yetkili("magaza-ayarlari.degistir")
      ? [
          {
            ikon: "magaza" as const,
            baslik: metin("yonetim.karsilama.magazaBaslik"),
            metin: metin("yonetim.karsilama.magazaMetin"),
          },
        ]
      : []),
    {
      ikon: "yenile",
      baslik: metin("yonetim.karsilama.guncellemeBaslik"),
      metin: metin("yonetim.karsilama.guncellemeMetin"),
    },
    {
      ikon: "destek",
      baslik: metin(
        acik ? "yonetim.karsilama.destekAcikBaslik" : "yonetim.karsilama.destekKapaliBaslik",
      ),
      metin: `${metin(acik ? "yonetim.karsilama.destekAcikMetin" : "yonetim.karsilama.destekKapaliMetin")}${destekEki}`,
    },
    {
      ikon: "yardim",
      baslik: metin("yonetim.karsilama.yardimBaslik"),
      metin: metin("yonetim.karsilama.yardimMetin"),
    },
  ];
  const eylemler: KarsilamaEylemi[] = [
    ...(yetkili("magaza-ayarlari.degistir")
      ? [
          {
            metin: metin("yonetim.karsilama.magazaBilgileri"),
            adres: magazaBilgileriAdresi,
            asil: true,
          },
        ]
      : []),
    ...(yetkili("ekip.gor")
      ? [
          {
            metin: metin("yonetim.karsilama.destekErisimi"),
            adres: destekErisimiAdresi,
            asil: false,
          },
        ]
      : []),
  ];
  return { ilkKez, maddeler, eylemler };
};
