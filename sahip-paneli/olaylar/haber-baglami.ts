// Olay haberinin sunucudaki bağlamı (kart 0442): siteler sunucunun kayıtlarından (yoklamanın kaynağı), istek sitenin
// geçerli adresine bu siteye özel anahtarla (ana anahtardan türer), e-posta sahip panelinin göndericisiyle.
import { siteninSahipAnahtari } from "../../cekirdek/kapi/sahip-anahtari";
import { sahipGonderenAdresi, sahipGondericisi } from "../eposta-teslimi/gonderici";
import { sunucudakiSiteler } from "../yoklama/kaynaklar";
import { siteyeIste } from "../yoklama/sor";
import { anaAnahtar, sorulacakAdres } from "../yoklama/yoklama";
import type { HaberBaglami, HaberSitesi } from "./haber";

export const haberSiteleri = (): HaberSitesi[] =>
  sunucudakiSiteler().map((site) => ({
    yer: site.anahtar,
    ad: site.kimlik?.gorunenAd ?? site.kodAdi,
    tur: site.kimlik?.tur ?? null,
    adres: sorulacakAdres(site),
  }));

export const haberBaglami = (): HaberBaglami => {
  const ana = anaAnahtar();
  return {
    siteler: haberSiteleri,
    iste: async (site, yol, govde) => {
      const [ortam = "", kodAdi = ""] = site.yer.split("/");
      if (ana === null || site.adres === null) return { hata: "ana anahtar ya da adres yok" };
      return siteyeIste(site.adres, yol, siteninSahipAnahtari(ana, ortam, kodAdi), govde);
    },
    gonder: sahipGondericisi(),
    gonderen: sahipGonderenAdresi(),
  };
};
