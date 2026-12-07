// Yedeklerden sunucu kurmanın akışı (kart 0445): adımların sırası, kaldığı yerden sürme, site site ilerleme ve gerçek
// kipte onaylı adımda durma. Sunucuya dokunan her iş dışarıdan verilir (FelaketIsleri): komut gerçek işleri
// (felaket-kur.mts), test sahte işleri verir. Akış hiçbir sunucuya kendisi bağlanmaz.
import {
  adimiBitir,
  type FelaketDurumu,
  type FelaketKipi,
  kipinAdimlari,
  type SitePlani,
  siteyiBitir,
  yeniDurum,
} from "./felaket-kurulumu.mts";
import { sahipAdi } from "./sahip-paneli-adlari.mts";

export type FelaketIsleri = {
  // Sunucuyu açar (ya da açılmış olanı bulur), adresini verir.
  sunucuyuAc: () => Promise<string>;
  // Kurulmuş sunucunun adresi (sunucu adımı bittikten sonra).
  sunucuAdresi: () => string;
  gizliKopyayiKur: (ipv4: string, ortam: string) => void;
  veritabaniniKur: (ipv4: string, ortam: string, kodlar: string[]) => void;
  // Yayın kilidiyle çalışır: söz döner, akış onu bekler.
  adresleriKur: (ipv4: string) => Promise<void>;
  hataIzlemeyiKur: (ipv4: string) => Promise<void>;
  // Veritabanını ve dosyaları yedekten açar, yedeğin anının özetiyle karşılaştırır.
  siteyiGeriYukle: (ipv4: string, plan: SitePlani) => void;
  // Sitenin (ya da sahip panelinin) felaketten önceki çekirdeğini yayınlar.
  cekirdegiYayinla: (ipv4: string, plan: SitePlani) => Promise<void>;
  dogrula: (ipv4: string) => void;
  bagla: (ipv4: string) => void;
};

export type YurutmeGirdisi = {
  kip: FelaketKipi;
  planlar: SitePlani[];
  isler: FelaketIsleri;
  durum: FelaketDurumu | null;
  durumuYaz: (durum: FelaketDurumu) => void;
  // Gerçek kipte onaylanan onaylı adımlar (--adim-onayi=<kod>).
  onaylananAdimlar: string[];
  // Bu adım bitince durur (provada joker kayıt sunucunun adresi belli olunca eklenir, kart 0446).
  sonAdim?: string | undefined;
  yaz: (satir: string) => void;
  simdi?: () => number;
};

export type YurutmeSonucu =
  | { sonuc: "bitti"; durum: FelaketDurumu }
  | { sonuc: "onay-bekliyor"; adim: string; durum: FelaketDurumu }
  | { sonuc: "durdu"; adim: string; durum: FelaketDurumu };

const siteAdi = (p: SitePlani): string => `${p.ortam}/${p.kodAdi}`;

export const felaketiYurut = async (g: YurutmeGirdisi): Promise<YurutmeSonucu> => {
  const simdi = g.simdi ?? Date.now;
  let durum = g.durum ?? yeniDurum(g.kip, new Date(simdi()));
  g.durumuYaz(durum);
  const sahip = g.planlar.filter((p) => p.kodAdi === sahipAdi);
  const siteler = g.planlar.filter((p) => p.kodAdi !== sahipAdi);
  // Kurulabilen siteler: yedeği olan (planHatalari yedeksiz siteyi söyler). Çekirdeği olmayan sitenin veritabanı
  // açılır, yayını atlanır.
  const yedekli = (p: SitePlani) => p.yedek !== undefined;
  const ortamlar = [...new Set(g.planlar.filter(yedekli).map((p) => p.ortam))];

  // Site site süren adım: bitmiş site atlanır, her site bitince durum yazılır.
  const siteSite = async (
    adim: string,
    liste: SitePlani[],
    is: (p: SitePlani) => void | Promise<void>,
  ) => {
    for (const p of liste) {
      if (durum.siteler[adim]?.[siteAdi(p)]) {
        g.yaz(`atlandı     ${adim} ${siteAdi(p)} (bitmişti)`);
        continue;
      }
      const bas = simdi();
      await is(p);
      durum = siteyiBitir(durum, adim, siteAdi(p), bas, simdi());
      g.durumuYaz(durum);
      g.yaz(`bitti       ${adim} ${siteAdi(p)} (${Math.round((simdi() - bas) / 1000)} sn)`);
    }
  };

  for (const adim of kipinAdimlari(g.kip)) {
    if (durum.adimlar[adim.kod]) continue;
    if (g.kip === "gercek" && adim.onayli && !g.onaylananAdimlar.includes(adim.kod)) {
      g.yaz(`onay        ${adim.ad}: dışarıyı değiştirir. Sürdürmek için --adim-onayi=${adim.kod}`);
      return { sonuc: "onay-bekliyor", adim: adim.kod, durum };
    }
    g.yaz(`adım        ${adim.ad}`);
    const bas = simdi();
    if (adim.kod === "sunucu") {
      await g.isler.sunucuyuAc();
    } else {
      const ipv4 = g.isler.sunucuAdresi();
      switch (adim.kod) {
        case "gizli-kopya":
          for (const ortam of ortamlar) g.isler.gizliKopyayiKur(ipv4, ortam);
          break;
        case "veritabani":
          for (const ortam of ortamlar)
            g.isler.veritabaniniKur(
              ipv4,
              ortam,
              g.planlar.filter((p) => p.ortam === ortam && yedekli(p)).map((p) => p.kodAdi),
            );
          break;
        case "adresler":
          await g.isler.adresleriKur(ipv4);
          break;
        case "hata-izleme":
          await g.isler.hataIzlemeyiKur(ipv4);
          break;
        case "sahip-paneli":
          await siteSite("sahip-paneli", sahip.filter(yedekli), async (p) => {
            g.isler.siteyiGeriYukle(ipv4, p);
            if (p.cekirdek) await g.isler.cekirdegiYayinla(ipv4, p);
          });
          break;
        case "siteler":
          await siteSite("siteler", siteler.filter(yedekli), (p) =>
            g.isler.siteyiGeriYukle(ipv4, p),
          );
          break;
        case "cekirdekler":
          await siteSite(
            "cekirdekler",
            siteler.filter((p) => yedekli(p) && p.cekirdek),
            (p) => g.isler.cekirdegiYayinla(ipv4, p),
          );
          break;
        case "dogrulama":
          g.isler.dogrula(ipv4);
          break;
        case "baglama":
          g.isler.bagla(ipv4);
          break;
        default:
          throw new Error(`Yürütücüsü olmayan adım: ${adim.kod}`);
      }
    }
    durum = adimiBitir(durum, adim.kod, bas, simdi());
    g.durumuYaz(durum);
    g.yaz(`bitti       ${adim.ad} (${Math.round((simdi() - bas) / 1000)} sn)`);
    if (adim.kod === g.sonAdim) return { sonuc: "durdu", adim: adim.kod, durum };
  }
  return { sonuc: "bitti", durum };
};

// Sürelerin özeti: adım adım ve toplam (felaket provasının ölçüsü, kart 0446).
export const sureSatirlari = (durum: FelaketDurumu): string[] => {
  const satirlar = Object.entries(durum.adimlar).map(
    ([kod, s]) => `  ${kod.padEnd(12)} ${Math.round(s.sureMs / 1000)} sn`,
  );
  const sonlar = Object.values(durum.adimlar).map((s) => Date.parse(s.bitti));
  const toplam = sonlar.length > 0 ? Math.max(...sonlar) - Date.parse(durum.baslangic) : 0;
  return [...satirlar, `  toplam       ${Math.round(toplam / 60_000)} dk`];
};
