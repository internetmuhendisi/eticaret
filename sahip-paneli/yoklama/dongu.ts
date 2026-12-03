// Yoklamanın döngüsü (kart 0399): sahip panelinin sunucu süreci açılınca başlar, yoklamaAyari.araligiSaniye'de bir
// çalışır. Yalnız kutuda açılır (YOKLAMA=acik, komutlar/sahip-paneli-yayini.mts): yerelde ve testte siteler yoktur.
// Bir çalışmanın hatası döngüyü durdurmaz, kaydedilir. Yoklamadan sonra bekçiler aynı soruların sonucuyla çalışır
// (kart 0400, karar 0241); bekçinin hatası da kaydedilir, yoklamayı etkilemez.

import { disaridanGizliBilgi } from "../../cekirdek/ayar-semasi/disaridan-gizli-bilgi";
import { gunluk } from "../../cekirdek/izleme/gunluk";
import { hatayiKaydet } from "../../cekirdek/izleme/hata-katmani";
import { epostaGondericisi } from "../../cekirdek/moduller/eposta/gonderici";
import { bekciCalistir } from "../bekci/calistir";
import { sahipVeritabani } from "../oturum";
import {
  bekciGonderenDegiskeni,
  sahipAdresiDegiskeni,
  yoklamaAyari,
  yoklamaDegiskeni,
} from "./kayit";
import { bekciOlcumleri, siteninEpostaAyarlari, yedekKayitlari } from "./kaynaklar";
import { saglikSor } from "./sor";
import { type YoklamaOzeti, yoklamaYap } from "./yoklama";

// Gönderici: sahip panelinin kendi e-posta anahtarıyla (karar 0241). Anahtar okunamazsa gönderici yoktur.
const gonderici = () => {
  try {
    return epostaGondericisi(undefined, undefined, () => disaridanGizliBilgi("EPOSTA_ANAHTARI"));
  } catch {
    return undefined;
  }
};

const bekciler = async (ozet: Extract<YoklamaOzeti, { durum: "bitti" }>) => {
  try {
    const sonuc = await bekciCalistir(sahipVeritabani(), {
      sorular: ozet.sorular,
      saglikSor: (adres) => saglikSor(adres),
      epostaAyarlari: (site) => siteninEpostaAyarlari(site),
      olcumMetni: bekciOlcumleri(),
      yedekKayitlari: yedekKayitlari(),
      gonder: gonderici(),
      gonderen: process.env[bekciGonderenDegiskeni] || null,
      panelAdresi: process.env[sahipAdresiDegiskeni] || null,
    });
    if (sonuc.durum === "bitti") gunluk.bilgi("bekçiler bitti", { ...sonuc });
  } catch (hata) {
    hatayiKaydet(hata, { islem: "sahip-bekci" });
  }
};

const calis = async () => {
  try {
    const ozet = await yoklamaYap(sahipVeritabani());
    if (ozet.durum === "bitti") {
      const { sorular: _, ...sayilar } = ozet;
      gunluk.bilgi("yoklama bitti", sayilar);
      await bekciler(ozet);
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
