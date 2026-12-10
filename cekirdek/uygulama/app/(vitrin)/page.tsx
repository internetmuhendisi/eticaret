// Vitrinin ana sayfası (kartlar 0009, 0010, 0041, 0071, 0110). Düzenin ana sayfa alanında bölüm varsa onlar
// çizilir; yoksa mağazanın adı ve ayarı açıksa "Yakında açılıyoruz." yazısı. Hesap alanı başlığın üstündedir
// (kart 0033). Ad mağaza sahibinin ayarıdır (kart 0071).
//
// Sekme başlığı ve açıklama mağaza sahibinin ana sayfa ayarıdır, boşsa mağaza adı ve kalıp (kart 0470,
// anaSayfaBilgisi).
//
// Düzen ve bölümlerin bağlamı burada bir kez okunur. Okunamazsa (veritabanı kapalı) sayfa sade hâliyle açılır,
// hata kaydedilir: ana sayfa düzen yüzünden düşmez.
import type { Metadata } from "next";
import { calisanSite } from "../../../ayar-semasi/calisan-site";
import { hatayiKaydet } from "../../../izleme/hata-katmani";
import { duzenServisi } from "../../../moduller/duzen/servis";
import { anaSayfaBilgisi } from "../../../moduller/gorunurluk/sayfa-bilgisi";
import { magazaninAdi } from "../../../moduller/magaza-ayarlari/servis";
import { siteninVeritabani } from "../../../veritabani/baglanti";
import { vitrinAdresleri } from "../../../vitrin/adresler";
import { AnaSayfa, type AnaSayfaDuzeni } from "../../../vitrin/ana-sayfa";
import { vitrinBaglaminiOku } from "../../../vitrin/baglam-oku";
import { bolumGorunumleri } from "../../../vitrin/bolum-kutuphanesi/gorunumler";
import { bolumKutuphanesi } from "../../../vitrin/bolum-kutuphanesi/kutuphane";
import {
  magazaninYapilandirilmisVerisi,
  YapilandirilmisVeri,
} from "../../../vitrin/yapilandirilmis-veri";

// Kanonik adres (kart 0372): kök, vitrin çerçevesinin metadataBase'idir.
export const generateMetadata = async (): Promise<Metadata> => ({
  ...(await anaSayfaBilgisi()),
  alternates: { canonical: vitrinAdresleri.anasayfa },
});

const duzeniOku = async (): Promise<AnaSayfaDuzeni | undefined> => {
  try {
    const vt = siteninVeritabani();
    const bolumler = await duzenServisi(calisanSite).cizilecekBolumler(vt, "ana-sayfa");
    if (bolumler.length === 0) return undefined;
    const baglam = await vitrinBaglaminiOku(vt, calisanSite(), bolumler, bolumKutuphanesi);
    return { bolumler, gorunumler: bolumGorunumleri, baglam };
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "ana-sayfa" });
    return undefined;
  }
};

export default async function VitrinAnaSayfa() {
  // Mağazanın yapılandırılmış verisi (kart 0379, karar 0268) öteki okumalarla aynı anda okunur.
  const [magaza, magazaAdi, duzen] = await Promise.all([
    magazaninYapilandirilmisVerisi(),
    magazaninAdi(),
    duzeniOku(),
  ]);
  return (
    <>
      <YapilandirilmisVeri veri={magaza} />
      <AnaSayfa
        magazaAdi={magazaAdi}
        yakindaYazisi={calisanSite().ayarlar.yakindaYazisi}
        duzen={duzen}
      />
    </>
  );
}
