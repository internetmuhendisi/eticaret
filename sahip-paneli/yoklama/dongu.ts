// Yoklamanın döngüsü (kart 0399): sahip panelinin sunucu süreci açılınca başlar, yoklamaAyari.araligiSaniye'de bir
// çalışır. Yalnız kutuda açılır (YOKLAMA=acik, komutlar/sahip-paneli-yayini.mts): yerelde ve testte siteler yoktur.
// Bir çalışmanın hatası döngüyü durdurmaz, kaydedilir. Yoklamadan sonra bekçiler aynı soruların sonucuyla çalışır
// (kart 0400, karar 0241); bekçinin hatası da kaydedilir, yoklamayı etkilemez.

import { gunluk } from "../../cekirdek/izleme/gunluk";
import { hatayiKaydet } from "../../cekirdek/izleme/hata-katmani";
import { bekciCalistir } from "../bekci/calistir";
import { sahipGonderenAdresi, sahipGondericisi } from "../eposta-teslimi/gonderici";
import { alicilariYenile, bekleyenHaberleriYaz } from "../olaylar/haber";
import { haberBaglami } from "../olaylar/haber-baglami";
import { sahipVeritabani } from "../oturum";
import { sahipAdresiDegiskeni, yoklamaAyari, yoklamaDegiskeni } from "./kayit";
import {
  bekciOlcumleri,
  siteninAramaAyari,
  siteninEpostaAyarlari,
  yedekKayitlari,
} from "./kaynaklar";
import { aramaSor, saglikSor } from "./sor";
import { type YoklamaOzeti, yoklamaYap } from "./yoklama";

const bekciler = async (ozet: Extract<YoklamaOzeti, { durum: "bitti" }>) => {
  try {
    const sonuc = await bekciCalistir(sahipVeritabani(), {
      sorular: ozet.sorular,
      saglikSor: (adres) => saglikSor(adres),
      epostaAyarlari: (site) => siteninEpostaAyarlari(site),
      aramaSor: (adres) => aramaSor(adres),
      aramaAyari: (site) => siteninAramaAyari(site),
      olcumMetni: bekciOlcumleri(),
      yedekKayitlari: yedekKayitlari(),
      gonder: sahipGondericisi(),
      gonderen: sahipGonderenAdresi(),
      panelAdresi: process.env[sahipAdresiDegiskeni] || null,
    });
    if (sonuc.durum === "bitti") gunluk.bilgi("bekçiler bitti", { ...sonuc });
  } catch (hata) {
    hatayiKaydet(hata, { islem: "sahip-bekci" });
  }
};

// Olay haberleri (kart 0442, karar 0258): açık gerçek sitelerin alıcıları yenilenir, site kapalıyken giden haberler
// site açılınca panele yazılır. Hatası yoklamayı etkilemez.
const haberler = async (ozet: Extract<YoklamaOzeti, { durum: "bitti" }>) => {
  try {
    const baglam = haberBaglami();
    const acik = new Set(
      ozet.sorular.filter((s) => s.soru.sonuc === "tamam").map((s) => s.site.anahtar),
    );
    await alicilariYenile(sahipVeritabani(), baglam, acik, new Date());
    const sonuc = await bekleyenHaberleriYaz(sahipVeritabani(), baglam);
    if (sonuc.yazilan > 0 || sonuc.bekleyen > 0) gunluk.bilgi("olay haberleri", { ...sonuc });
  } catch (hata) {
    hatayiKaydet(hata, { islem: "sahip-olay-haberi" });
  }
};

const calis = async () => {
  try {
    const ozet = await yoklamaYap(sahipVeritabani());
    if (ozet.durum === "bitti") {
      const { sorular: _, ...sayilar } = ozet;
      gunluk.bilgi("yoklama bitti", sayilar);
      await bekciler(ozet);
      await haberler(ozet);
    }
  } catch (hata) {
    hatayiKaydet(hata, { islem: "sahip-yoklama" });
  }
};

export const yoklamayiBaslat = (): boolean => {
  if (process.env[yoklamaDegiskeni] !== "acik") return false;
  // İlk çalışma açılıştan kısa süre sonra: sağlık yoklaması ve veritabanı güncellemesi önce biter.
  setTimeout(() => void calis(), 30_000).unref();
  setInterval(() => void calis(), yoklamaAyari.araligiSaniye * 1000).unref();
  return true;
};
