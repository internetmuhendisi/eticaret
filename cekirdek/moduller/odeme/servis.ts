// Ödeme adımı (kart 0213, karar 0140). Müşteri "Siparişi onayla"ya basınca ödeme oturumu açılır ve sepetin
// birimleri stok ayırma süresi kadar ayrılır. Havale ve kapıda ödemede sipariş aynı işlemde oturumdan kurulur
// (kart 0214, karar 0141): dışarıda ödeme adımı yoktur. Kartla ödeme (kart 0215) siparişi bankadan dönüşte kurar.
//
// Kurallar:
// - Tutar yalnız sunucunun hesabıdır (sepetiHesapla, karar 0135): tarayıcıdan yalnız kalemler gelir. Vergi teslimat ve
//   fatura adresinin bölgesiyle hesaplanır, hangisinin kullanılacağı vergiAdresi ayarıdır (karar 0061).
// - Sepet ödemeye geçilemez durumdaysa (satılamayan satır, alım adedi) ya da müşterinin görmediği bir değişiklik
//   varsa (fiyat, stok, adet sınırı, özette gördüğü toplam bugünkü toplamdan farklı) oturum açılmaz: "sepet-degisti",
//   müşteri güncel özeti görüp yeniden onaylar. Görülen toplam yalnız karşılaştırılır, tutar olarak kullanılmaz.
// - Üye olmadan alışveriş kapalıysa üye olmayan müşteri "oturum-yok" alır (ekran girişe yönlendirir). Telefonun
//   zorunluluğu ayardır. Teslimat adresi sitenin teslimat ülkelerinden birinde olmalıdır.
// - Üye olmayan müşteri isterse hesap açar: müşteri kaydıyla aynı işlev (karar 0051), oturumla aynı işlemde. Kayıtlı
//   e-posta "cakisma" alır.
// - Onaylar oturuma metin sürümüyle yazılır. Pazarlama izni yalnız işaretlenince verilir: üye müşteride hesabın
//   onaylarına da yeni satır olarak yazılır (işaretsiz bırakmak var olan izni geri almaz), hesap açan müşteride kayıtla
//   birlikte yazılır, üye olmayanda yalnız oturumdadır.
// - Ödeme yöntemi sitede kullanılabilir olmalıdır (açık, havalede banka hesabı var, kapıda ödemede seçenek açık,
//   eklentili yöntemde eklenti açık ve hazır): değilse "yontem-kapali" (cekirdek/moduller/odeme/yontemler.ts).
// - Eklentiyle gelen yöntemde (kart, kart 0215) "Siparişi onayla" (onayla) oturumu ve ayırmayı yazar, siparişi kurmaz:
//   eklentinin ödemesini başlatır (bağlantı noktası cekirdek/eklentiler/odeme-yontemleri.ts) ve müşterinin gideceği
//   adresi döner. Başlatılamazsa ayırma bırakılır, "yontem-ulasilamadi" döner. Sipariş, ödeme doğrulanınca
//   eklentili ödemenin siparişiyle (eklentiliSiparisiKur) aynı siparisiKur'dan kurulur.
// - Stok ayırması oturumla aynı işlemdedir: ayrılamayan birim "stok-ayrildi" ile döner, oturum da yazılmaz.
// - Müşterinin bir önceki oturumu (yeniden basınca) aynı işlemde silinir, ayırmaları serbest kalır. Üye olmayan yalnız
//   üye olmayanın oturumunu, üye kendi oturumunu ve aynı sekmede üye olmadan açtığı oturumu (giriş yapıp yeniden
//   onaylayınca) siler; başka üyenin oturumu silinmez. Oturumun kimliği yalnız onu açan sekmeye döner.
// - Kupon (kart 0312, karar 0187): sepette uygulanan kod sunucuda yeniden doğrulanır, bu kez kişi başı sınırla (üyenin
//   hesabı, üye olmayanın e-postası). Geçmiyorsa onay durur: "kupon-gecmedi" ve neden, müşteri sepete dönüp kuponu
//   kaldırır. Kuponun kullanımı oturumla aynı işlemde, stok ayırmasıyla aynı süreyle ayrılır (kuponun kilidiyle;
//   sınır arada dolduysa "cakisma"). Ayırma siparişe bağlanır; ödeme başarısız olunca ya da oturum silinince gider.

import { randomUUID } from "node:crypto";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import { siparisAlinirMi } from "../../ayar-semasi/satis.ts";
import type { Site } from "../../ayar-semasi/site-klasoru.ts";
import { eklentiliMi, eklentiliOdemeyiBaslat } from "../../eklentiler/odeme-yontemleri.ts";
import { hatayiKaydet } from "../../izleme/hata-katmani.ts";
import { BilinenHata } from "../../kapi/zarf.ts";
import {
  type SiparisOnayTuru,
  siparisOnayTurKodlari,
  siparisOnayTurleri,
} from "../../kayitlar/musteri-onaylari.ts";
import { odemeBaslatilamadi } from "../../kayitlar/odeme.ts";
import type { Veritabani, VeritabaniIslemi } from "../../veritabani/baglanti.ts";
import { type KuponKisisi, kuponServisi } from "../kampanya/servis.ts";
import { siteninMagazaAyarlari } from "../magaza-ayarlari/servis.ts";
import { adresServisi } from "../musteri/adres.ts";
import { musteriOnaylari } from "../musteri/model.ts";
import { musteriHesabi, musteriHesabiAc, pazarlamaIzniVarMi } from "../musteri/servis.ts";
import type { Anahtarlar } from "../oturum/servis.ts";
import { sepetiHesapla } from "../sepet/hesap.ts";
import type { SepetKalemi } from "../sepet/semalar.ts";
import { siparisler } from "../siparis/model.ts";
import type { ElleSiparisGirdisi } from "../siparis/semalar.ts";
import { siparisServisi } from "../siparis/servis.ts";
import { stokServisi } from "../stok/servis.ts";
import {
  onayMetniniKaydet,
  sablonYokSurumu,
  yasalMetinKopyasiniKaydet,
} from "../yasal-metinler/servis.ts";
import { oturumunAyirmalariniBirak } from "./ayirma.ts";
import { type OturumOnayi, odemeOturumlari } from "./model.ts";
import { bolge, faturaAdresi } from "./oturum-hesabi.ts";
import type {
  GorulenMetinler,
  MisafirOdemeFormu,
  OdemeBilgileri,
  OdemeYontemiSecimi,
} from "./semalar.ts";
import { teslimatKuraliHatasi } from "./teslimat-kurallari.ts";
import { yontemKullanilabilirMi } from "./yontemler.ts";

// adresiKaydet: üyenin "Adreslerime kaydet"i (kart 0237): teslimat adresi oturumla aynı işlemde deftere yazılır.
export type OdemeyiYapan =
  | { tur: "uye"; musteri: string; adresiKaydet?: { baslik: string } | undefined }
  | { tur: "misafir"; eposta: string; hesap: MisafirOdemeFormu["hesap"] };

export type OdemeGirdisi = {
  kim: OdemeyiYapan;
  bilgiler: OdemeBilgileri;
  kalemler: SepetKalemi[];
  onceki?: string | undefined;
  // Müşterinin özette gördüğü toplam (kuruş): yalnız karşılaştırılır, tutar olarak kullanılmaz.
  gorulenToplam?: number | undefined;
  // Sepette uygulanan kuponun kodu (kart 0312).
  kupon?: string | undefined;
  // Müşterinin pencerede gördüğü sözleşme metinlerinin özeti (kart 0369): yalnız karşılaştırılır.
  gorulenMetinler?: GorulenMetinler | undefined;
  // Müşterinin adresi: eklentili yöntemde ödeme kuruluşuna gider (sahtecilik denetimi).
  ip?: string | undefined;
};

// Siparişin ödeme seçimi: müşterinin seçtiği yöntem ya da panelden "elden" (kart 0236).
export type SiparisinOdemesi = OdemeYontemiSecimi | { yontem: "elden" };

// Oturum açmanın iç girdisi: panelin elle siparişi "elden" yöntemini de verir.
type IcGirdi = Omit<OdemeGirdisi, "bilgiler"> & {
  bilgiler: Omit<OdemeBilgileri, "odemeYontemi"> & { odemeYontemi: SiparisinOdemesi };
};

// Panelden elle sipariş (kart 0236): siparişi giren yönetici.
// Panelden elle sipariş (kart 0236): siparişi giren yönetici ve müşteriye e-posta gidip gitmeyeceği (kart 0240).
type Panelden = { yonetici: string; eposta: boolean };

export type OdemeSonucu = {
  oturum: string;
  bitis: Date;
  // Ödemede hesap açıldıysa yeni oturumun anahtarları (uç çerez olarak yazar).
  anahtarlar?: Anahtarlar;
};

// "Siparişi onayla"nın sonucu: oturum ve kurulan sipariş (numara ve siparişi veren tarayıcının erişim anahtarı; uç
// çerez olarak yazar).
export type SiparisSonucu = OdemeSonucu & { siparis: { numara: string; erisimAnahtari: string } };

// "Siparişi onayla"nın sonucu: havale ve kapıda ödemede sipariş, eklentili yöntemde müşterinin gideceği adres.
export type OnaySonucu =
  | (SiparisSonucu & { tur: "siparis" })
  | (OdemeSonucu & { tur: "yonlendir"; adres: string });

const stok = stokServisi();

// Siparişin onay türünün ödeme bilgilerindeki alanı.
const onayAlanlari = {
  "on-bilgilendirme": "onBilgilendirmeOnayi",
  "mesafeli-satis": "mesafeliSatisOnayi",
} as const satisfies Record<SiparisOnayTuru, keyof OdemeBilgileri>;

const dogrulama = (alan: string, kod: string) => new BilinenHata("dogrulama", [{ alan, kod }]);

export { faturaAdresi };

export const odemeServisi = (site: Site) => {
  const kupon = kuponServisi(site);
  // Oturum ve ayırma; siparisKur verilirse aynı işlemde sipariş de kurulur (havale ve kapıda ödeme, kart 0214).
  const oturumuAc = async (
    vt: Veritabani,
    girdi: IcGirdi,
    oturumSuresiSaniye: number,
    siparisKur: boolean,
    disarida = false,
    panel?: Panelden,
  ): Promise<
    OdemeSonucu & {
      siparis?: SiparisSonucu["siparis"];
      hesap: Awaited<ReturnType<typeof sepetiHesapla>>;
      eposta: string;
      musteri: string | null;
    }
  > => {
    // Satışa açılmamış gerçek mağaza vitrinden sipariş almaz (kart 0373, karar 0223); panelden elle sipariş girilir.
    if (panel === undefined && !siparisAlinirMi(site)) {
      throw new BilinenHata("is-kurali", [{ alan: "", kod: "satista-degil" }]);
    }
    const ayarlar = await siteninMagazaAyarlari(vt, site);
    // Ayar vitrini bağlar: panelden üye olmayan müşterinin siparişi her zaman girilir (kullanıcı kararı, kart 0236).
    if (panel === undefined && girdi.kim.tur === "misafir" && !ayarlar.uyeOlmadanAlisveris) {
      throw new BilinenHata("oturum-yok");
    }
    const { teslimat } = girdi.bilgiler;
    const teslimatHatasi = teslimatKuraliHatasi(site, ayarlar, teslimat);
    if (teslimatHatasi !== undefined) {
      throw dogrulama(`bilgiler.teslimat.${teslimatHatasi.alan}`, teslimatHatasi.kod);
    }
    const odeme = girdi.bilgiler.odemeYontemi;
    if (
      odeme.yontem === "elden" ? panel === undefined : !yontemKullanilabilirMi(site, ayarlar, odeme)
    ) {
      throw new BilinenHata("is-kurali", [{ alan: "bilgiler.odemeYontemi", kod: "yontem-kapali" }]);
    }

    // Kişi başı sınırın kişisi: üyede hesabı ve hesabının e-postası, üye olmayanda e-postası (ayırmayla aynı). Müşterinin
    // bir önceki oturumunun ayırması sayılmaz: yeniden onaylayınca bırakılacaktır (bağımsız kontrolün bulgusu; kesin
    // sayım ayırmada, kilitle). Başkasının oturumu verilse de ayırma onu sayar.
    const kuponKisisi: KuponKisisi =
      girdi.kim.tur === "uye"
        ? {
            musteri: girdi.kim.musteri,
            eposta:
              girdi.kupon === undefined
                ? null
                : ((await musteriHesabi(vt, girdi.kim.musteri))?.eposta ?? null),
          }
        : { musteri: null, eposta: girdi.kim.eposta };
    const hesap = await sepetiHesapla(vt, site, girdi.kalemler, {
      adresler: { teslimat: bolge(teslimat.adres), fatura: bolge(faturaAdresi(girdi.bilgiler)) },
      ...(girdi.kupon === undefined
        ? {}
        : { kupon: { kod: girdi.kupon, kisi: kuponKisisi, oturum: girdi.onceki } }),
    });
    if (hesap.kupon?.durum === "gecmedi") {
      throw new BilinenHata("is-kurali", [
        {
          alan: "kupon",
          kod: "kupon-gecmedi",
          neden: hesap.kupon.neden,
          ...(hesap.kupon.kalan === undefined ? {} : { kalan: hesap.kupon.kalan }),
        },
      ]);
    }
    const satilanlar = hesap.satirlar.filter((satir) => satir.satilabilir);
    if (satilanlar.length === 0) {
      throw new BilinenHata("is-kurali", [{ alan: "kalemler", kod: "sepet-bos" }]);
    }
    // Müşterinin görmediği her değişiklik (adet sınıra inmiş, fiyat değişmiş) onayı durdurur.
    if (
      !hesap.odemeyeGecilebilir ||
      hesap.satirlar.some((satir) => satir.uyarilar.length > 0) ||
      (girdi.gorulenToplam !== undefined && girdi.gorulenToplam !== hesap.toplam)
    ) {
      throw new BilinenHata("is-kurali", [{ alan: "kalemler", kod: "sepet-degisti" }]);
    }

    return vt.transaction(async (islem) => {
      const sahip = girdi.kim.tur === "uye" ? girdi.kim.musteri : undefined;
      if (girdi.onceki !== undefined) await oncekiniSil(islem, girdi.onceki, sahip);

      let musteri = sahip;
      let eposta: string;
      let anahtarlar: Anahtarlar | undefined;
      // Oturumun kimliği önceden üretilir: ödemede verilen ticari ileti izni oturuma bağlanır, sipariş numarası
      // panelde oradan bulunur (kart 0371, karar 0220).
      const oturumKimligi = randomUUID();
      // Ticari ileti izni yalnız üyenin hesabına yazılır (giriş yapmış ya da ödemede hesap açan): hesapsız
      // alışverişte kutu görünmez, gelen izin yok sayılır, siparişin onaylarına da yazılmaz (kullanıcı kararı, karar
      // 0220). Panelden girilen siparişte izin müşteriye sorulmaz, yazılmaz.
      const izinSorulur = panel === undefined && (girdi.kim.tur === "uye" || girdi.kim.hesap.ac);
      const pazarlamaIzni = girdi.bilgiler.pazarlamaIzni && izinSorulur;
      if (girdi.kim.tur === "uye") {
        const hesabi = await musteriHesabi(islem, girdi.kim.musteri);
        // Panelde seçilen üyenin hesabı silinmişse alanın hatası (yöneticinin oturumu düşmedi).
        if (hesabi === null) {
          throw panel === undefined
            ? new BilinenHata("oturum-yok")
            : dogrulama("musteri.kimlik", "musteri-yok");
        }
        eposta = hesabi.eposta;
        // Sınır doluysa ya da adres zaten kayıtlıysa hiçbir şey yazılmaz, ödeme durmaz (karar 0149).
        if (girdi.kim.adresiKaydet !== undefined) {
          await adresServisi(site).odemedenKaydet(islem, girdi.kim.musteri, {
            baslik: girdi.kim.adresiKaydet.baslik,
            teslimat: girdi.bilgiler.teslimat,
          });
        }
        // İzin zaten verilmişse yeni satır yazılmaz (Hesabım'la aynı kural): satırlar birikmesin, tarih kaymasın.
        if (pazarlamaIzni && !(await pazarlamaIzniVarMi(islem, girdi.kim.musteri))) {
          const { metinSurumu, metinKopyasi } = await onayMetniniKaydet(islem, site, "pazarlama");
          await islem.insert(musteriOnaylari).values({
            musteri_kimligi: girdi.kim.musteri,
            tur: "pazarlama",
            verildi: true,
            metin_surumu: metinSurumu,
            metin_kopyasi: metinKopyasi,
            kaynak: "odeme",
            odeme_oturumu: oturumKimligi,
          });
        }
      } else {
        eposta = girdi.kim.eposta;
        if (girdi.kim.hesap.ac) {
          const { sifre, uyelikOnayi } = girdi.kim.hesap;
          const acilan = await musteriHesabiAc(
            islem,
            { eposta, sifre, uyelikOnayi, pazarlamaIzni },
            oturumSuresiSaniye,
            site,
            { kaynak: "odeme", odemeOturumu: oturumKimligi },
          );
          anahtarlar = acilan.anahtarlar;
          musteri = acilan.musteri;
        }
      }

      // Panelden: metinlerin iletildiği yöneticinin beyanıdır (kullanıcı kararı, karar 0148).
      const beyan = panel === undefined ? {} : { beyan: panel.yonetici };
      // Ön bilgilendirme ve mesafeli satış yasal metnin geçerli sürümüyle ve dolu metnin kopyasıyla yazılır (kart 0369).
      // Müşterinin gördüğü metnin özeti verildiyse kopyanınkiyle aynı olmalı: metin ya da mağaza bilgisi arada
      // değiştiyse onay durur, müşteri yeni metni okuyup yeniden onaylar.
      const siparisOnaylari: OturumOnayi[] = [];
      const degisenler: { alan: string; kod: string }[] = [];
      for (const tur of siparisOnayTurKodlari) {
        const kopya = await yasalMetinKopyasiniKaydet(
          islem,
          site,
          siparisOnayTurleri[tur].yasalMetin,
        );
        const gorulen = girdi.gorulenMetinler?.[tur];
        if (girdi.gorulenMetinler !== undefined && gorulen !== kopya?.ozet) {
          degisenler.push({ alan: `bilgiler.${onayAlanlari[tur]}`, kod: "metin-degisti" });
        }
        siparisOnaylari.push({
          tur,
          verildi: girdi.bilgiler[onayAlanlari[tur]],
          metinSurumu: kopya?.surum ?? sablonYokSurumu,
          ...(kopya === null ? {} : { metinKopyasi: kopya.kopya }),
          ...beyan,
        });
      }
      if (degisenler.length > 0) throw new BilinenHata("is-kurali", degisenler);
      const onaylar: OturumOnayi[] = [...siparisOnaylari];
      if (izinSorulur) {
        const pazarlamaMetni = await onayMetniniKaydet(islem, site, "pazarlama");
        onaylar.push({
          tur: "pazarlama",
          verildi: pazarlamaIzni,
          metinSurumu: pazarlamaMetni.metinSurumu,
          ...(pazarlamaMetni.metinKopyasi === null
            ? {}
            : { metinKopyasi: pazarlamaMetni.metinKopyasi }),
        });
      }
      // Süre veritabanının saatiyle: ayırmanın süresi dolmuş mu sorusu da onun saatiyle sorulur.
      const sure = await islem.execute<{ bitis: string }>(
        sql`select (now() + make_interval(mins => ${ayarlar.stokAyirmaSuresi})) as bitis`,
      );
      const bitis = new Date(String(sure.rows[0]?.bitis));
      const kalemler = satilanlar.map(({ birim, adet }) => ({ birim, adet }));
      const [yazilan] = await islem
        .insert(odemeOturumlari)
        .values({
          kimlik: oturumKimligi,
          musteri_kimligi: musteri ?? null,
          eposta,
          teslimat: girdi.bilgiler.teslimat,
          fatura: girdi.bilgiler.fatura,
          not: girdi.bilgiler.not ?? null,
          kalemler,
          toplam: hesap.toplam,
          para_birimi: hesap.paraBirimi,
          kupon_kimligi: hesap.kupon?.durum === "uygulandi" ? hesap.kupon.kimlik : null,
          onaylar,
          bitis_zamani: bitis,
          odeme_disarida: disarida,
        })
        .returning({ kimlik: odemeOturumlari.kimlik });
      if (yazilan === undefined) throw new Error("Ödeme oturumu yazılamadı.");

      try {
        await stok.stokAyir(islem, yazilan.kimlik, kalemler, bitis);
      } catch (hata) {
        if (hata instanceof BilinenHata && hata.kod === "cakisma") {
          throw new BilinenHata(
            "cakisma",
            (Array.isArray(hata.ayrinti) ? (hata.ayrinti as object[]) : []).map((sorun) => ({
              ...sorun,
              kod: "stok-ayrildi",
            })),
          );
        }
        throw hata;
      }
      if (hesap.kupon?.durum === "uygulandi") {
        await kupon.ayir(islem, {
          kupon: hesap.kupon.kimlik,
          oturum: yazilan.kimlik,
          kisi: { musteri: musteri ?? null, eposta },
          bitis,
        });
      }
      const sonuc = {
        oturum: yazilan.kimlik,
        bitis,
        ...(anahtarlar === undefined ? {} : { anahtarlar }),
        hesap,
        eposta,
        musteri: musteri ?? null,
      };
      if (!siparisKur) return sonuc;
      const siparis = await siparisServisi(site).siparisiKur(islem, {
        oturum: {
          kimlik: yazilan.kimlik,
          musteri: musteri ?? null,
          eposta,
          teslimat: girdi.bilgiler.teslimat,
          fatura: girdi.bilgiler.fatura,
          not: girdi.bilgiler.not ?? null,
          onaylar,
        },
        hesap,
        odeme,
        havaleIptalSuresi: ayarlar.havaleIptalSuresi,
        ...(panel === undefined ? {} : { panel: { yonetici: panel.yonetici } }),
        stokUyarisi: { dusukStokEsigi: ayarlar.dusukStokEsigi },
        eposta: {
          bankaHesaplari: ayarlar.bankaHesaplari,
          ...(panel === undefined ? {} : { gonder: panel.eposta }),
        },
      });
      return {
        ...sonuc,
        siparis: { numara: siparis.numara, erisimAnahtari: siparis.erisimAnahtari },
      };
    });
  };

  // Yalnız oturum ve ayırma (kartla ödeme, kart 0215: sipariş bankadan dönüşte kurulur).
  const odemeOturumuAc = async (
    vt: Veritabani,
    girdi: OdemeGirdisi,
    oturumSuresiSaniye: number,
  ): Promise<OdemeSonucu> => {
    const {
      siparis: _yok,
      hesap: _h,
      eposta: _e,
      musteri: _m,
      ...sonuc
    } = await oturumuAc(vt, girdi, oturumSuresiSaniye, false);
    return sonuc;
  };

  // "Siparişi onayla" (havale ve kapıda ödeme, kart 0214): oturum, ayırma ve sipariş tek işlemde.
  const siparisVer = async (
    vt: Veritabani,
    girdi: OdemeGirdisi,
    oturumSuresiSaniye: number,
  ): Promise<SiparisSonucu> => {
    const {
      hesap: _h,
      eposta: _e,
      musteri: _m,
      ...sonuc
    } = await oturumuAc(vt, girdi, oturumSuresiSaniye, true);
    if (sonuc.siparis === undefined) throw new Error("Sipariş kurulmadı.");
    return { ...sonuc, siparis: sonuc.siparis };
  };

  // Panelden elle sipariş (kart 0236, karar 0148): vitrin siparişiyle aynı yoldan (oturum, ayırma ve sipariş tek
  // işlemde, tutar sunucunun hesabı). Ayrımlar: üye olmadan alışveriş ayarı bağlamaz; "elden" yöntemi vardır; onaylar
  // yöneticinin beyanıdır, pazarlama izni verilmez; geçmişe ve değişiklik kaydına siparişi giren yönetici yazılır.
  // Üye seçildiyse e-posta hesabındandır.
  const elleSiparisVer = async (
    vt: Veritabani,
    yonetici: string,
    girdi: ElleSiparisGirdisi,
  ): Promise<{ numara: string }> => {
    const { siparis } = await oturumuAc(
      vt,
      {
        kim:
          girdi.musteri.tur === "uye"
            ? { tur: "uye", musteri: girdi.musteri.kimlik }
            : { tur: "misafir", eposta: girdi.musteri.eposta, hesap: { ac: false } },
        bilgiler: {
          odemeYontemi: girdi.bilgiler.odemeYontemi,
          teslimat: girdi.bilgiler.teslimat,
          fatura: girdi.bilgiler.fatura,
          not: girdi.bilgiler.not,
          onBilgilendirmeOnayi: true,
          mesafeliSatisOnayi: true,
          pazarlamaIzni: false,
        },
        kalemler: girdi.kalemler,
        gorulenToplam: girdi.gorulenToplam,
      },
      0,
      true,
      false,
      { yonetici, eposta: girdi.musteriyeEposta },
    );
    if (siparis === undefined) throw new Error("Sipariş kurulmadı.");
    return { numara: siparis.numara };
  };

  // "Siparişi onayla" (uçların çağırdığı): havale ve kapıda ödemede siparisVer, eklentili yöntemde oturum ve ayırmadan
  // sonra eklentinin ödemesi başlatılır. Ödeme kuruluşuna gidilen çağrı veritabanı işleminin dışındadır.
  const onayla = async (
    vt: Veritabani,
    girdi: OdemeGirdisi,
    oturumSuresiSaniye: number,
  ): Promise<OnaySonucu> => {
    const yontem = girdi.bilgiler.odemeYontemi.yontem;
    if (!eklentiliMi(yontem)) {
      return { tur: "siparis", ...(await siparisVer(vt, girdi, oturumSuresiSaniye)) };
    }
    const {
      siparis: _yok,
      hesap,
      eposta,
      musteri,
      ...sonuc
    } = await oturumuAc(vt, girdi, oturumSuresiSaniye, false, true);
    try {
      const { adres } = await eklentiliOdemeyiBaslat(vt, site, yontem, {
        oturum: sonuc.oturum,
        eposta,
        musteri,
        teslimat: girdi.bilgiler.teslimat,
        fatura: girdi.bilgiler.fatura,
        hesap,
        ip: girdi.ip,
      });
      return { tur: "yonlendir", ...sonuc, adres };
    } catch (hata) {
      // Ödeme başlamadı: ayrılan stok başka müşteriye kalır. Oturum süresi dolunca temizlenir.
      await ayirmayiBirak(vt, sonuc.oturum);
      if (hata instanceof BilinenHata) throw hata;
      hatayiKaydet(hata, { islem: "eklentili-odeme-baslat", yontem });
      throw new BilinenHata("is-kurali", [
        { alan: "bilgiler.odemeYontemi", kod: odemeBaslatilamadi },
      ]);
    }
  };

  // Müşterinin bir önceki oturumu: üye olmayanınki ya da üyenin kendisininki silinir, ayırmaları onunla gider.
  // Başka üyenin oturumu ya da olmayan oturum sessizce atlanır (oturumun var olup olmadığı belli olmaz).
  const oncekiniSil = async (
    islem: VeritabaniIslemi,
    onceki: string,
    musteri: string | undefined,
  ): Promise<void> => {
    const sahibi = and(
      eq(odemeOturumlari.kimlik, onceki),
      // Siparişe dönmüş oturum silinmez (kart 0214): sipariş ona bağlıdır, ayırması zaten siparişe geçti.
      sql`not exists (select 1 from ${siparisler} where ${siparisler.oturum_kimligi} = ${odemeOturumlari.kimlik})`,
      musteri === undefined
        ? isNull(odemeOturumlari.musteri_kimligi)
        : or(isNull(odemeOturumlari.musteri_kimligi), eq(odemeOturumlari.musteri_kimligi, musteri)),
    );
    // Ödemesi dışarıda başlamış oturum silinmez (kart 0215, bağımsız kontrolün bulgusu): ödeme sonradan başarılı
    // olabilir, kaydı kalmalı. Yalnız ayırması bırakılır; sipariş kurulurken stok yetmezse ödeme iptal edilir.
    const [disarida] = await islem
      .select({ kimlik: odemeOturumlari.kimlik })
      .from(odemeOturumlari)
      .where(and(sahibi, eq(odemeOturumlari.odeme_disarida, true)));
    if (disarida !== undefined) {
      await oturumunAyirmalariniBirak(islem, disarida.kimlik);
      return;
    }
    // Ayırmalar önce bırakılır (kart 0388, bağımsız kontrolün bulgusu): oturumla birlikte silinmeleri stok kancasını
    // atlardı, eklentiler satılabilir stoğun değiştiğini öğrenmezdi.
    for (const { kimlik } of await islem
      .select({ kimlik: odemeOturumlari.kimlik })
      .from(odemeOturumlari)
      .where(sahibi)) {
      await oturumunAyirmalariniBirak(islem, kimlik);
    }
    await islem.delete(odemeOturumlari).where(sahibi);
  };

  // Ödeme başarısız olunca (kartla ödeme, kart 0215) oturumun ayırmaları serbest kalır.
  const ayirmayiBirak = (vt: Veritabani, oturum: string) =>
    vt.transaction((islem) => oturumunAyirmalariniBirak(islem, oturum));

  return { odemeOturumuAc, siparisVer, elleSiparisVer, onayla, ayirmayiBirak };
};
