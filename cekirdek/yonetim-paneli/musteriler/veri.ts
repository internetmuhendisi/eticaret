// Müşteriler ekranlarının verisi (kart 0271, karar 0173): servisin sonucu sitenin biçimiyle (uzun tarih, taslaktaki gibi;
// para) yazılır;
// tarayıcı biçimlemez. Liste ucu ve sayfa aynı işlevi çağırır.
import { calisanSite } from "../../ayar-semasi/calisan-site";
import { musteriPanelSinirlari } from "../../kayitlar/musteri-paneli";
import type { SiparisDurumu } from "../../kayitlar/siparis";
import type { YasalMetinKodu } from "../../kayitlar/yasal-metinler";
import { gununBasi, takvimGunu } from "../../metinler/bicimleyici";
import { metin, siteninBicimleyicisi } from "../../metinler/site-metni";
import { siteninMagazaAyarlari } from "../../moduller/magaza-ayarlari/servis";
import { musteriYonetimi, type OnayGecmisiSatiri } from "../../moduller/musteri/yonetim";
import { siteninVeritabani } from "../../veritabani/baglanti";
import { type ListeDurumu, type ListeVerisi, tarihSuzgecininAyrikGunleri } from "../liste/tanim";
import { yazanYazisi } from "../siparisler/metinler";
import { adresSatirlari } from "../siparisler/veri";
import { musteriListesiGirdisi } from "./liste-tanimi";

const bicim = () => siteninBicimleyicisi(calisanSite().ayarlar);

export type MusteriSatiri = {
  kimlik: string;
  // Son siparişin ya da varsayılan adresin adı; yoksa boş (ekran e-postayı yazar).
  ad: string;
  eposta: string;
  kayit: string;
  siparisSayisi: number;
  toplam: string;
  kampanyaIzni: boolean;
};

export const musteriListesiVerisi = async (
  durum: ListeDurumu,
): Promise<ListeVerisi<MusteriSatiri>> => {
  const site = calisanSite();
  const b = bicim();
  const vt = siteninVeritabani();
  const { panelSayfaBoyu } = await siteninMagazaAyarlari(vt, site);
  const bugun = takvimGunu(new Date(), site.ayarlar.saatDilimi);
  const liste = await musteriYonetimi(site).liste(
    vt,
    musteriListesiGirdisi(durum, panelSayfaBoyu, bugun),
  );
  return {
    satirlar: liste.satirlar.map((satir) => ({
      kimlik: satir.kimlik,
      ad: satir.ad ?? "",
      eposta: satir.eposta,
      kayit: b.uzunTarih(satir.kayit),
      siparisSayisi: satir.siparisSayisi,
      toplam: b.para(satir.toplam),
      kampanyaIzni: satir.kampanyaIzni,
    })),
    toplam: liste.toplam,
    sayfa: liste.sayfa,
    sayfaSayisi: liste.sayfaSayisi,
    sayfaBoyu: liste.sayfaBoyu,
    sekmeSayilari: {},
  };
};

// Kayıt tarihi süzgecindeki günlerin sitenin biçimiyle yazılışı (şerit; tarayıcı biçimlemez).
export const musteriListesiGunYazilari = (durum: ListeDurumu): Record<string, string> => {
  const site = calisanSite();
  const b = bicim();
  return Object.fromEntries(
    tarihSuzgecininAyrikGunleri(durum, "kayit").map((gun) => [
      gun,
      b.tarih(gununBasi(gun, site.ayarlar.saatDilimi)),
    ]),
  );
};

// Onay geçmişinin satırı (kart 0371): yazılar sitenin biçimiyle. durum: verildi; aynı türün daha eski bir satırı
// verilmişse verilmemiş satır "geri alındı" (kayıtta işaretlenmeyen izin "verilmedi"); KVKK "bilgilendirildi".
export type OnayGecmisiSatiriVerisi = {
  metin: YasalMetinKodu;
  sira: string | null;
  durum: "verildi" | "geri-alindi" | "verilmedi" | "bilgilendirildi";
  yer: OnayGecmisiSatiri["yer"];
  siparis: string | null;
  zaman: string;
  kopya: string | null;
};

export const onayDurumlari = (
  onaylar: Pick<OnayGecmisiSatiri, "verildi" | "oncedenVerilmis" | "bilgilendirme">[],
): OnayGecmisiSatiriVerisi["durum"][] =>
  onaylar.map((onay) =>
    onay.bilgilendirme
      ? "bilgilendirildi"
      : onay.verildi
        ? "verildi"
        : onay.oncedenVerilmis
          ? "geri-alindi"
          : "verilmedi",
  );

export type MusteriAyrintisiVerisi = {
  kimlik: string;
  ad: string;
  eposta: string;
  kayit: string;
  siparisSayisi: number;
  toplam: string;
  ortalama: string;
  // geriAlindi: izin bir kez verilmiş, sonra geri alınmış (yalnız verilmemiş izinde false).
  kampanya: { var: boolean; zaman: string | null; geriAlindi: boolean };
  onaylar: OnayGecmisiSatiriVerisi[];
  // Onayların metinleri, kopyanın kimliğiyle (her metin bir kez gider).
  onayMetinleri: Record<string, string>;
  // Gösterilen onaylar sınırda kesildiyse true.
  onayKesildi: boolean;
  uyelikSurumu: string | null;
  siparisler: { numara: string; zaman: string; durum: SiparisDurumu; toplam: string }[];
  // Gösterilen siparişler sınırda kesildiyse true (daha eskileri siparişler listesinde aranır).
  siparisKesildi: boolean;
  // Gösterilen notlar sınırda kesildiyse true (daha eskileri görünmez).
  notKesildi: boolean;
  adresler: {
    kimlik: string;
    baslik: string;
    ad: string;
    telefon: string | null;
    satirlar: string[];
    varsayilanTeslimat: boolean;
    varsayilanFatura: boolean;
  }[];
  notlar: { kimlik: string; zaman: string; metin: string; yazan: string }[];
};

// Ayrıntı: olmayan ya da silinmiş hesapta null. Notun yazanı panelin ortak yazılışıyla (siparişlerle aynı).
export const musteriAyrintisiVerisi = async (
  kimlik: string,
): Promise<MusteriAyrintisiVerisi | null> => {
  const site = calisanSite();
  const b = bicim();
  const ayrinti = await musteriYonetimi(site).ayrinti(siteninVeritabani(), kimlik);
  if (ayrinti === null) return null;
  return {
    kimlik: ayrinti.kimlik,
    ad: ayrinti.ad ?? "",
    eposta: ayrinti.eposta,
    kayit: b.uzunTarih(ayrinti.kayit),
    siparisSayisi: ayrinti.siparisSayisi,
    toplam: b.para(ayrinti.toplam),
    ortalama: b.para(
      ayrinti.siparisSayisi === 0 ? 0 : Math.round(ayrinti.toplam / ayrinti.siparisSayisi),
    ),
    kampanya: {
      var: ayrinti.kampanyaIzni,
      zaman: ayrinti.kampanyaZamani === null ? null : b.uzunTarih(ayrinti.kampanyaZamani),
      geriAlindi: ((son) => son !== undefined && !son.verildi && son.oncedenVerilmis)(
        ayrinti.onaylar.findLast((onay) => onay.metin === "ticari-ileti"),
      ),
    },
    onaylar: ((durumlar) =>
      ayrinti.onaylar.map((onay, sira) => ({
        metin: onay.metin,
        sira: onay.sira === null ? null : b.sayi(onay.sira),
        durum: durumlar[sira] ?? "verildi",
        yer: onay.yer,
        siparis: onay.siparis,
        zaman: b.tarihSaat(onay.zaman),
        kopya: onay.kopya,
      })))(onayDurumlari(ayrinti.onaylar)),
    onayMetinleri: ayrinti.onayMetinleri,
    onayKesildi: ayrinti.onayKesildi,
    uyelikSurumu: ayrinti.uyelikSurumu,
    siparisler: ayrinti.siparisler.map((siparis) => ({
      numara: siparis.numara,
      zaman: b.uzunTarih(siparis.zaman),
      durum: siparis.durum,
      toplam: b.para(siparis.toplam),
    })),
    siparisKesildi: ayrinti.siparisler.length >= musteriPanelSinirlari.ayrintiSiparis,
    notKesildi: ayrinti.notlar.length >= musteriPanelSinirlari.ayrintiNot,
    adresler: ayrinti.adresler.map((adres) => ({
      kimlik: adres.kimlik,
      baslik: adres.baslik,
      ad: `${adres.teslimat.ad} ${adres.teslimat.soyad}`.trim(),
      telefon: adres.teslimat.telefon ?? null,
      satirlar: adresSatirlari(adres.teslimat.adres),
      varsayilanTeslimat: adres.varsayilanTeslimat,
      varsayilanFatura: adres.varsayilanFatura,
    })),
    notlar: ayrinti.notlar.map((not) => ({
      kimlik: not.kimlik,
      zaman: b.tarihSaat(not.zaman),
      metin: not.metin,
      yazan: yazanYazisi(metin, not.yazan),
    })),
  };
};
