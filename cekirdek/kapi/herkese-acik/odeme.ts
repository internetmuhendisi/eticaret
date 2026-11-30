// POST /kapi/herkese-acik/odeme (kart 0213, karar 0140; uç belgesi: cekirdek/kapi/uclar.md). Üye olmayan müşteri
// ödeme adımında "Siparişi onayla"ya basar: ödeme oturumu açılır, sepetin stoğu ayrılır, havale ya da kapıda ödemede sipariş oluşur (kart 0214), isterse hesap açılır (açılan
// hesabın oturum çerezleri yazılır). Uç yalnız yönlendirir: kurallar ödeme servisindedir. Üye olmadan alışveriş
// kapalıysa oturum-yok (ekran girişe yönlendirir). Tema demosunda kapalıdır: ziyaretçi sipariş vermez.
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { herkeseAcik } from "../../kayitlar/izinler.ts";
import { misafirOdemeGirdisi } from "../../moduller/odeme/semalar.ts";
import { odemeServisi } from "../../moduller/odeme/servis.ts";
import { robotCevabiniDogrula } from "../../moduller/robot-korumasi/servis.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { istemciAdresi } from "../istek-siniri.ts";
import { oturumCerezleri, oturumSuresiSaniye } from "../oturum-cerezi.ts";
import { siparisErisimCereziYaz } from "../siparis-cerezi.ts";
import { ucTanimla } from "../uc.ts";

export const odemeUcu = ucTanimla({
  giris: "herkese-acik",
  temaDemosunda: "kapali",
  sema: misafirOdemeGirdisi,
  izin: herkeseAcik,
  sinir: "siki",
  isle: async (
    {
      robotCevabi,
      eposta,
      hesap,
      bilgiler,
      kalemler,
      onceki,
      gorulenToplam,
      kupon,
      gorulenMetinler,
    },
    istek,
    yanit,
  ) => {
    // Veritabanına bakmadan önce: robot stoğu ya da e-postanın kayıtlı olup olmadığını soramasın.
    await robotCevabiniDogrula(robotCevabi);
    const site = calisanSite();
    const sure = oturumSuresiSaniye("musteri", site.ayarlar);
    const sonuc = await odemeServisi(site).onayla(
      siteninVeritabani(),
      {
        kim: { tur: "misafir", eposta, hesap },
        bilgiler,
        kalemler,
        onceki,
        gorulenToplam,
        gorulenMetinler,
        kupon,
        ip: istemciAdresi(istek),
      },
      sure,
    );
    if (sonuc.anahtarlar !== undefined) {
      yanit.cerezYaz(...oturumCerezleri("musteri", sonuc.anahtarlar, sure));
    }
    // Eklentili yöntemde (kartla ödeme, kart 0215) müşteri ödeme kuruluşunun sayfasına gider; sipariş dönüşte kurulur.
    if (sonuc.tur === "yonlendir") return { oturum: sonuc.oturum, yonlendir: sonuc.adres };
    // Sipariş alındı sayfası siparişi yalnız bu tarayıcıya verilen anahtarla açar.
    yanit.cerezYaz(siparisErisimCereziYaz(sonuc.siparis.erisimAnahtari));
    return { oturum: sonuc.oturum, siparis: sonuc.siparis.numara };
  },
});
