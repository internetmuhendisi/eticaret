// Yapılandırılmış verinin sayfaya yazılması (kart 0379, karar 0268). Nesneler cekirdek/moduller/gorunurluk/
// yapilandirilmis-veri.ts'in kuralından gelir; betiğe yalnız jsonLdMetni ile yazılır (betik kapanamaz).
//
// - Mağazanın nesnesi (Organization) ana sayfada ve ürün sayfasında: mağaza adı, logo, iletişim, adres ve sosyal
//   hesaplar mağaza ayarlarından (vitrinin alt kısmının gösterdiği bilgiler). Okunamazsa yazılmaz, hata kaydedilir;
//   sayfa düşmez.
// - Sitenin adresi bilinmiyorsa (yerel deneme) hiçbir nesne yazılmaz: adresler mutlak olmalıdır.
import { cache } from "react";
import { calisanSite } from "../ayar-semasi/calisan-site";
import { siteAdresi } from "../ayar-semasi/site-adresi";
import { ilAdi, ilceAdi } from "../bolgeler/bolgeler";
import { hatayiKaydet } from "../izleme/hata-katmani";
import { sosyalHesapAdresleri } from "../kayitlar/sosyal-siteler";
import {
  type JsonLd,
  jsonLdMetni,
  type MagazaBilgisi,
  magazaVerisi,
} from "../moduller/gorunurluk/yapilandirilmis-veri";
import { logonunYolu, magazaLogosu } from "../moduller/magaza-ayarlari/logo";
import { siteninMagazaAyarlari } from "../moduller/magaza-ayarlari/servis";
import { siteninVeritabani } from "../veritabani/baglanti";

// Sitenin mutlak adreslerinin kökü; bilinmiyorsa yapılandırılmış veri yazılmaz.
export const yapilandirilmisVeriKoku = (): string | undefined => siteAdresi(calisanSite().kimlik);

export function YapilandirilmisVeri({ veri }: { veri: JsonLd | undefined }) {
  if (veri === undefined) return null;
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: jsonLdMetni betiği bitiren dizileri kaçırır (kart 0379).
      dangerouslySetInnerHTML={{ __html: jsonLdMetni(veri) }}
    />
  );
}

type MagazaAyarlari = Awaited<ReturnType<typeof siteninMagazaAyarlari>>;

// Mağaza ayarlarından mağazanın bilgileri: il ve ilçe koddan adla, sosyal hesaplar adresleriyle.
export const magazaBilgisi = (
  ayarlar: Pick<
    MagazaAyarlari,
    "magazaAdi" | "iletisimTelefonu" | "iletisimEpostasi" | "magazaAdresi" | "sosyalHesaplar"
  >,
  logo: Awaited<ReturnType<typeof magazaLogosu>>,
  gorunenAd: string,
): MagazaBilgisi => {
  const adres = ayarlar.magazaAdresi;
  const ilce = adres?.ilce === undefined ? undefined : ilceAdi(adres.ilce);
  const il = adres?.il === undefined ? undefined : ilAdi(adres.il);
  return {
    ad: ayarlar.magazaAdi ?? gorunenAd,
    ...(logo === undefined ? {} : { logo: logonunYolu(logo) }),
    ...(ayarlar.iletisimTelefonu === undefined ? {} : { telefon: ayarlar.iletisimTelefonu }),
    ...(ayarlar.iletisimEpostasi === undefined ? {} : { eposta: ayarlar.iletisimEpostasi }),
    ...(adres === undefined
      ? {}
      : {
          adres: {
            sokak: adres.adres,
            ...(ilce === undefined ? {} : { ilce }),
            ...(il === undefined ? {} : { il }),
            ...(adres.postaKodu === undefined ? {} : { postaKodu: adres.postaKodu }),
            ulke: adres.ulke,
          },
        }),
    sosyalHesaplar: ayarlar.sosyalHesaplar.map(({ site: sosyalSite, hesap }) =>
      sosyalHesapAdresleri[sosyalSite](hesap),
    ),
  };
};

// Mağazanın nesnesi, istek başına bir kez.
export const magazaninYapilandirilmisVerisi = cache(async (): Promise<JsonLd | undefined> => {
  const kok = yapilandirilmisVeriKoku();
  if (kok === undefined) return undefined;
  const site = calisanSite();
  const vt = siteninVeritabani();
  try {
    const [ayarlar, logo] = await Promise.all([
      siteninMagazaAyarlari(vt, site),
      magazaLogosu(vt, { site }),
    ]);
    return magazaVerisi(kok, magazaBilgisi(ayarlar, logo, site.kimlik.gorunenAd));
  } catch (hata) {
    hatayiKaydet(hata, { kaynak: "yapilandirilmis-veri" });
    return undefined;
  }
});
