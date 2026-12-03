// Yoklamanın döngüsü (kart 0399): sahip panelinin sunucu süreci açılınca başlar, yoklamaAyari.araligiSaniye'de bir
// çalışır. Yalnız kutuda açılır (YOKLAMA=acik, komutlar/sahip-paneli-yayini.mts): yerelde ve testte siteler yoktur.
// Bir çalışmanın hatası döngüyü durdurmaz, kaydedilir.
import { gunluk } from "../../cekirdek/izleme/gunluk";
import { hatayiKaydet } from "../../cekirdek/izleme/hata-katmani";
import { sahipVeritabani } from "../oturum";
import { yoklamaAyari, yoklamaDegiskeni } from "./kayit";
import { yoklamaYap } from "./yoklama";

const calis = async () => {
  try {
    const ozet = await yoklamaYap(sahipVeritabani());
    if (ozet.durum === "bitti") gunluk.bilgi("yoklama bitti", { ...ozet });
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
