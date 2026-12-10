// Panelin "Arama motoru" bölümünün sunucu verisi (kart 0470, karar 0266): önizlemedeki mağaza adı ve sitenin adresi,
// kalıplar ve sitenin arama motorlarına açıklığı. Kayıt ekranları kendi verisine ekler; kural arama-metni.ts'tedir.
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { siteAdresi } from "../../ayar-semasi/site-adresi";
import type { AdresliKayitTuru } from "../../kayitlar/adres";
import { metin } from "../../metinler/site-metni";
import { aciklamaKalibiAnahtari } from "../../moduller/gorunurluk/arama-metni";
import { aramaMotorunaAcikMi } from "../../moduller/gorunurluk/arama-motoru";
import { magazaninAdi } from "../../moduller/magaza-ayarlari/servis";

export type AramaOnizlemesi = {
  magaza: string;
  // Sitenin kök adresi ("https://ornek.com"); adresi olmayan sitede (yerel) boş.
  kok: string;
  // Kayıt ekranında kaydın yolu ("/urun/celik-termos"); yeni kayıtta ve ana sayfada yok.
  yol?: string;
  kaliplar: { sekme: string; aciklama: string };
  // Site arama motorlarına kapalı: bölüm söyler (yazılanlar açılınca görünür).
  kapali: boolean;
};

export const aramaOnizlemesi = async (
  tur: AdresliKayitTuru | "ana-sayfa",
  yol?: string,
): Promise<AramaOnizlemesi> => {
  const site = calisanSite();
  return {
    magaza: await magazaninAdi(),
    kok: siteAdresi(site.kimlik) ?? "",
    ...(yol === undefined ? {} : { yol }),
    kaliplar: {
      sekme: metin("vitrin.sayfaBilgisi.kalip"),
      aciklama: metin(
        tur === "ana-sayfa"
          ? "vitrin.sayfaBilgisi.aciklama.varsayilan"
          : aciklamaKalibiAnahtari(tur),
      ),
    },
    kapali: !aramaMotorunaAcikMi(site),
  };
};
