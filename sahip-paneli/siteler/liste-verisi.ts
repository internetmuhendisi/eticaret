// Siteler listesinin süzülmesi, aranması, sıralanması ve sayfalanması (kart 0401). Siteler bellekte durur (en çok
// yüzlerce): kurallar saf işlevdir, ekran ve testler aynısını kullanır.

import { aramaAnahtari } from "../../cekirdek/metinler/arama-anahtari";
import type { ListeDurumu, ListeVerisi } from "../../cekirdek/yonetim-paneli/liste/tanim";
import { siteListesiAyari } from "./liste-tanimi";
import type { SiteSatiri } from "./satir";

const durumaUyar = (satir: SiteSatiri, deger: string): boolean =>
  deger === "sorunlu" ? satir.sorunlu : !satir.sorunlu;

const turaUyar = (satir: SiteSatiri, deger: string): boolean =>
  deger === "demo" ? satir.teslim === "demo" : satir.teslim !== "demo" && satir.teslim !== null;

const surumeUyar = (satir: SiteSatiri, deger: string): boolean =>
  deger === "guncelleme-bekliyor"
    ? satir.surum.guncellemeBekliyor
    : deger === "farkli"
      ? satir.surum.farkli
      : !satir.surum.guncellemeBekliyor;

// Bir süzgecin seçili değerlerinden birine uyan (grup içinde "veya", gruplar arası "ve").
const uyar = (
  secilen: readonly string[] | undefined,
  kural: (satir: SiteSatiri, deger: string) => boolean,
  satir: SiteSatiri,
): boolean => secilen === undefined || secilen.some((deger) => kural(satir, deger));

export const siteListesi = (
  satirlar: readonly SiteSatiri[],
  durum: ListeDurumu,
  adKarsilastir: (a: string, b: string) => number,
): ListeVerisi<SiteSatiri> => {
  const aranan = aramaAnahtari(durum.ara).split(/\s+/u).filter(Boolean);
  const uyanlar = satirlar.filter(
    (satir) =>
      uyar(durum.suzgecler["durum"], durumaUyar, satir) &&
      uyar(durum.suzgecler["tur"], turaUyar, satir) &&
      uyar(durum.suzgecler["surum"], surumeUyar, satir) &&
      aranan.every((sozcuk) =>
        [satir.ad, satir.kodAdi].some((alan) => aramaAnahtari(alan).includes(sozcuk)),
      ),
  );
  const sirali = uyanlar.toSorted(
    (a, b) =>
      (durum.siralama === "sorunlu-once" ? Number(b.sorunlu) - Number(a.sorunlu) : 0) ||
      adKarsilastir(a.ad, b.ad) ||
      a.anahtar.localeCompare(b.anahtar),
  );
  const { sayfaBoyu } = siteListesiAyari;
  const sayfaSayisi = Math.max(1, Math.ceil(sirali.length / sayfaBoyu));
  const sayfa = Math.min(durum.sayfa, sayfaSayisi);
  return {
    satirlar: sirali.slice((sayfa - 1) * sayfaBoyu, sayfa * sayfaBoyu),
    toplam: sirali.length,
    sayfa,
    sayfaSayisi,
    sayfaBoyu,
    sekmeSayilari: {},
  };
};
