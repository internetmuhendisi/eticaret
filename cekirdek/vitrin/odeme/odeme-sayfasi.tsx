// Ödeme sayfası (kart 0213, karar 0140): /odeme. Sayfa sunucuda başlığı ve formun verisini hazırlar: üye olmadan
// alışveriş ve telefon ayarı, sitenin teslimat ülkeleri il ve ilçe listeleriyle, ön bilgilendirme formunun ve mesafeli
// satış sözleşmesinin geçerli sürümü mağaza bilgileriyle dolu (kart 0369) ve sitede kullanılabilen ödeme yöntemleri
// (kart 0214).
// Sepet tarayıcıdadır: form sunucuda hemen çizilir, özet tarayıcıda gelir; sepetin çerezinde kalem yoksa boş hâl
// sunucuda çizilir (karar 0136). Kişiye özel sayfa: arama motorlarına kapalıdır. Tema
// demosunda bulunamadı verir (ziyaretçi sipariş vermez).
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { Baglanti } from "../../../bilesenler/parcalar/baglanti";
import { BosHal } from "../../../bilesenler/parcalar/bos-hal";
import { SayfaBasligi } from "../../../bilesenler/parcalar/sayfa-basligi";
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { siparisAlinirMi } from "../../ayar-semasi/satis";
import { siparisOnayTurKodlari, siparisOnayTurleri } from "../../kayitlar/musteri-onaylari";
import { odemeSinirlari } from "../../kayitlar/odeme";
import { sifreSiniri } from "../../kayitlar/oturum";
import { sepetCerezi } from "../../kayitlar/sepet";
import { doldur } from "../../metinler/doldur";
import { metin, siteninBicimleyicisi } from "../../metinler/site-metni";
import { sayfaBasligi } from "../../moduller/gorunurluk/sayfa-bilgisi";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis";
import { kullanilabilirYontemler } from "../../moduller/odeme/yontemler";
import {
  yasalBilgileriOku,
  yasalMetinOzeti,
  yasalMetniOku,
} from "../../moduller/yasal-metinler/servis";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { vitrinAdresleri } from "../adresler";
import { cerezdekiSayi } from "../sepet/depo";
import { musteriSayfasiBilgisi, musteriSayfasiniAc } from "../yalniz-gezinti";
import { OdemeFormu, type OdemeSayfasiVerisi } from "./odeme-formu";
import { teslimatUlkeleri } from "./ulkeler";

export const odemeSayfaBilgisi = musteriSayfasiBilgisi(
  async (): Promise<Metadata> => ({
    title: await sayfaBasligi(metin("vitrin.odeme.baslik")),
    robots: { index: false, follow: false },
  }),
);

const sayfaVerisi = async (): Promise<OdemeSayfasiVerisi> => {
  const site = calisanSite();
  const vt = siteninVeritabani();
  const ayarlar = await siteninMagazaAyarlari(vt, site);
  const bicim = siteninBicimleyicisi(site.ayarlar);
  const ulkeler = teslimatUlkeleri(site);
  // Ön bilgilendirme formu ve mesafeli satış sözleşmesi (kart 0369): geçerli sürüm mağaza bilgileriyle dolu. Form
  // metnin özetini gönderir; sunucunun yazacağı kopyanınkinden farklıysa onay durur.
  const degerler = await yasalBilgileriOku(vt, site);
  const sozlesmeler: OdemeSayfasiVerisi["sozlesmeler"] = {};
  for (const tur of siparisOnayTurKodlari) {
    const yasal = await yasalMetniOku(vt, site, siparisOnayTurleri[tur].yasalMetin, degerler);
    if (yasal === null) continue;
    sozlesmeler[tur] = {
      baslik: yasal.baslik,
      surum: doldur(metin("vitrin.yasal.surum"), {
        sira: bicim.sayi(yasal.surum.sira),
        tarih: bicim.uzunTarih(yasal.surum.zaman),
      }),
      html: yasal.html,
      ozet: yasalMetinOzeti(yasal.html),
    };
  }
  return {
    uyeOlmadanAlisveris: ayarlar.uyeOlmadanAlisveris,
    // Sitede kullanılabilen ödeme yöntemleri (kart 0214): kapıda ödemenin her seçeneği ayrı satır.
    yontemler: kullanilabilirYontemler(site, ayarlar).map((secim) => ({
      anahtar: secim.yontem === "kapida-odeme" ? `${secim.yontem}-${secim.secenek}` : secim.yontem,
      secim,
    })),
    havaleIptalSuresi: ayarlar.havaleIptalSuresi,
    telefonZorunlu: ayarlar.telefonZorunlu,
    ulkeler,
    sozlesmeler,
    sinirlar: { not: odemeSinirlari.notEnCok, sifreEnKisa: sifreSiniri.enKisa },
    cerezdeBos: cerezdekiSayi((await cookies()).get(sepetCerezi.ad)?.value) === 0,
  };
};

export async function OdemeSayfasi() {
  musteriSayfasiniAc();
  // Satışa açılmamış mağaza (kart 0373, karar 0223): form yerine açıklama; ödeme ucu da reddeder.
  if (!siparisAlinirMi(calisanSite())) {
    return (
      <main className="mx-auto flex w-full max-w-icerik flex-col gap-4 px-4 pt-5 pb-12 tablet:px-6">
        <SayfaBasligi baslik={metin("vitrin.odeme.baslik")} className="mb-2" />
        <BosHal
          ikon="sepet"
          baslik={metin("vitrin.sepet.yakindaSatista")}
          aciklama={metin("vitrin.sepet.yakindaSatistaAciklama")}
        >
          <Baglanti href={vitrinAdresleri.anasayfa} gorunum="birincil">
            {metin("vitrin.sepet.alisveriseBasla")}
          </Baglanti>
        </BosHal>
      </main>
    );
  }
  const veri = await sayfaVerisi();
  return (
    <main className="mx-auto flex w-full max-w-icerik flex-col gap-4 px-4 pt-5 pb-12 tablet:px-6">
      <SayfaBasligi baslik={metin("vitrin.odeme.baslik")} className="mb-2" />
      <OdemeFormu veri={veri} />
    </main>
  );
}
