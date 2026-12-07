// Olay haberinin sunucudaki bağlamı (kart 0442): siteler sunucunun kayıtlarından (yoklamanın kaynağı), istek sitenin
// geçerli adresine bu siteye özel anahtarla (ana anahtardan türer), e-posta sahip panelinin göndericisiyle.
import { siteninSahipAnahtari } from "../../cekirdek/kapi/sahip-anahtari.ts";
// Bağlantı çekirdeğin havuzundandır (oturum.ts ile aynı); oturum.ts içe aktarılmaz: sunucu aracı (sunucuda.ts) da bu
// dosyayı paketler, next/headers taşınmaz.
import { siteninVeritabani, type Veritabani } from "../../cekirdek/veritabani/baglanti.ts";
import { sahipGonderenAdresi, sahipGondericisi } from "../eposta-teslimi/gonderici.ts";
import { sunucudakiSiteler } from "../yoklama/kaynaklar.ts";
import { siteDurumlari } from "../yoklama/model.ts";
import { siteyeIste } from "../yoklama/sor.ts";
import { anaAnahtar, sorulacakAdres } from "../yoklama/yoklama.ts";
import type { HaberBaglami, HaberSitesi } from "./haber.ts";

// Satış durumu sitenin son geçerli cevabından (yoklama, karar 0239): site kapalıysa son bilinen.
export const haberSiteleri = async (
  vt: Veritabani = siteninVeritabani(),
): Promise<HaberSitesi[]> => {
  const satislar = new Map(
    (
      await vt.select({ site: siteDurumlari.site, cevap: siteDurumlari.cevap }).from(siteDurumlari)
    ).map((d) => {
      const satista = (d.cevap as { satis?: { satista?: unknown } } | null)?.satis?.satista;
      return [d.site, typeof satista === "boolean" ? satista : null] as const;
    }),
  );
  return sunucudakiSiteler().map((site) => ({
    yer: site.anahtar,
    ad: site.kimlik?.gorunenAd ?? site.kodAdi,
    tur: site.kimlik?.tur ?? null,
    adres: sorulacakAdres(site),
    satista: satislar.get(site.anahtar) ?? null,
  }));
};

export const haberBaglami = (): HaberBaglami => {
  const ana = anaAnahtar();
  return {
    siteler: () => haberSiteleri(),
    iste: async (site, yol, govde) => {
      const [ortam = "", kodAdi = ""] = site.yer.split("/");
      if (ana === null || site.adres === null) return { hata: "ana anahtar ya da adres yok" };
      return siteyeIste(site.adres, yol, siteninSahipAnahtari(ana, ortam, kodAdi), govde);
    },
    gonder: sahipGondericisi(),
    gonderen: sahipGonderenAdresi(),
  };
};
