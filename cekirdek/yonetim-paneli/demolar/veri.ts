// Demolar ekranının verisi (kart 0348, karar 0204, 0209), sunucuda. Demo servisinin durumundan ekranın göstereceği
// biçim kurulur: tema adları, tarih ve sayılar sitenin biçimiyle, görsellerin panel adresleri, hatanın metni. Sonuç
// adresteki içe aktarmanındır (?sonuc=<kimlik>): ekran isteği gönderince bu adrese geçer, panel bildirimi de buraya
// bağlanır. O içe aktarma sürüyorsa ilerleme, bittiyse sonucu ya da hatası görünür.
import { calisanSite } from "../../ayar-semasi/calisan-site";
import type { Site } from "../../ayar-semasi/site-klasoru";
import { type DemoGorseli, type DemoIcerikTuru, demoGorselleri } from "../../kayitlar/demo-paketi";
import type { MetinAnahtari } from "../../metinler/metin";
import { siteninBicimleyicisi } from "../../metinler/site-metni";
import { calisanSiteninDemoServisi } from "../../moduller/demo/isler";
import type { DemoOzeti } from "../../moduller/demo/model";
import { temaServisi } from "../../moduller/tema/servis";
import { siteninVeritabani, type Veritabani } from "../../veritabani/baglanti";
import { temaninAdi } from "../../vitrin/tema-demosu-seridi";
import { yoneticiUcu } from "../panel-istegi";
import { ornekUrunlerAdresi } from "../urunler/liste-tanimi";

export type EkranDemosu = {
  kod: string;
  ad: string;
  sektor: string;
  aciklama: string;
  // Önerilen temanın adı; tema seçimi yalnız şimdiki temadan farklıysa sorulur.
  onerilenTema: string;
  temaFarkli: boolean;
  sayilar: Record<DemoIcerikTuru, string>;
  // Mağazada kurulu demo bu mu ("Bu mağazada kurulu"): son tamamlanan içe aktarma, yoksa başlangıç demosu.
  kurulu: boolean;
  // Panelin görsel ucunun adresleri: kartın önizlemesi ve "Önizlemeye bak"ın üç görseli.
  gorseller: Record<DemoGorseli, string>;
};

export type DemoSureni = {
  kimlik: string;
  ad: string;
  asama: "bekliyor" | "gorseller" | "yaziliyor";
  kaydedilen: number;
  toplam: number;
  // Ekranın yazısı için sitenin biçimiyle.
  kaydedilenYazisi: string;
  toplamYazisi: string;
};

export type DemoSonu = {
  kimlik: string;
  // Demonun kodu: geri dönüşten sonra odak onun kartına gider.
  demo: string;
  ad: string;
  zaman: string;
  isteyen: string | null;
  ornekVeri: boolean;
  urun: string;
};

export type DemoSonucu =
  | {
      tur: "tamamlandi";
      ad: string;
      ornekVeri: boolean;
      yazilan: Partial<Record<DemoIcerikTuru, string>>;
      kaldirilanUrun: string | null;
    }
  | { tur: "basarisiz"; demo: string; ad: string; hata: MetinAnahtari };

export type DemolarEkraniVerisi =
  | { acik: false }
  | {
      acik: true;
      // Yöneticinin içe aktarma izni: yoksa düğmeler görünmez.
      izinli: boolean;
      satista: boolean;
      temaDegistirilebilir: boolean;
      suankiTema: string;
      demolar: EkranDemosu[];
      suren: DemoSureni | null;
      son: DemoSonu | null;
      // Adresteki içe aktarmanın sonucu (bitmişse).
      sonuc: DemoSonucu | null;
      // "Örnek ürünleri gör": Ürünler listesi örnek ürünler süzgeciyle.
      ornekUrunler: string;
    };

// Başarısız işin hata kodunun metni (karar 0208: bilinen hata kodu ya da "beklenmeyen", yarıda kalan iş "yarim-kaldi").
const hataMetinleri: Record<string, MetinAnahtari> = {
  beklenmeyen: "yonetim.demolar.hata.beklenmeyen",
  "yarim-kaldi": "yonetim.demolar.hata.yarimKaldi",
  "is-kurali": "yonetim.demolar.hata.uygunDegil",
  bulunamadi: "yonetim.demolar.hata.sunulmuyor",
};
export const demoHataMetni = (kod: string | null): MetinAnahtari =>
  (kod === null ? undefined : hataMetinleri[kod]) ?? "yonetim.demolar.hata.beklenmeyen";

// Özetin kayıt türlerinden kartın içerik türlerine (yazilanSayilari'nın anahtarları).
const ozetTurleri: Record<DemoIcerikTuru, string> = {
  urun: "urun",
  kategori: "kategori",
  blogYazisi: "blogYazisi",
  sayfa: "sayfa",
  kupon: "kupon",
};

export const demolarEkraniVerisi = async (
  // isteyenGorunur: içe aktarmayı isteyenin e-postası yalnız ekibi görebilene (ekip.gor) gösterilir.
  g: { izinli: boolean; isteyenGorunur: boolean; sonuc: string | undefined },
  vt: Veritabani = siteninVeritabani(),
  site: Site = calisanSite(),
  servis: Pick<
    ReturnType<typeof calisanSiteninDemoServisi>,
    "durumOku"
  > = calisanSiteninDemoServisi(),
): Promise<DemolarEkraniVerisi> => {
  const durum = await servis.durumOku(vt, { isteyenEpostasi: g.isteyenGorunur });
  if (!durum.acik) return { acik: false };
  const b = siteninBicimleyicisi(site.ayarlar);
  const suankiKod = (await temaServisi(() => site).temaDurumu(vt)).tema;
  const temaAdi = (kod: string) => {
    const tema = site.temalar.find((t) => t.kod === kod);
    return tema === undefined ? kod : temaninAdi(tema);
  };
  const demoAdi = (kod: string) => durum.demolar.find((d) => d.kod === kod)?.ad ?? kod;
  const sayi = (n: number) => b.sayi(n);
  const ozetSayisi = (ozet: DemoOzeti | null, alan: "yazilan" | "kaldirilan", tur: string) =>
    ozet?.[alan][tur] ?? 0;

  const demolar: EkranDemosu[] = durum.demolar.map((d) => ({
    kod: d.kod,
    ad: d.ad,
    sektor: d.sektor,
    aciklama: d.aciklama,
    onerilenTema: temaAdi(d.onerilenTema),
    temaFarkli: d.onerilenTema !== suankiKod,
    sayilar: {
      urun: sayi(d.sayilar.urun),
      kategori: sayi(d.sayilar.kategori),
      blogYazisi: sayi(d.sayilar.blogYazisi),
      sayfa: sayi(d.sayilar.sayfa),
      kupon: sayi(d.sayilar.kupon),
    },
    kurulu: durum.kurulu === d.kod,
    gorseller: Object.fromEntries(
      demoGorselleri.map((gorsel) => [
        gorsel,
        `${yoneticiUcu("demo-gorseli")}?${new URLSearchParams({ demo: d.kod, gorsel })}`,
      ]),
    ) as Record<DemoGorseli, string>,
  }));

  const suren: DemoSureni | null =
    durum.suren === null
      ? null
      : {
          kimlik: durum.suren.kimlik,
          ad: demoAdi(durum.suren.demo),
          asama:
            durum.suren.durum === "bekliyor" || durum.suren.asama === null
              ? "bekliyor"
              : (durum.suren.asama as "gorseller" | "yaziliyor"),
          kaydedilen: durum.suren.gorselKaydedilen,
          toplam: durum.suren.gorselToplam,
          kaydedilenYazisi: sayi(durum.suren.gorselKaydedilen),
          toplamYazisi: sayi(durum.suren.gorselToplam),
        };

  const son: DemoSonu | null =
    durum.son === null
      ? null
      : {
          kimlik: durum.son.kimlik,
          demo: durum.son.demo,
          ad: demoAdi(durum.son.demo),
          zaman: b.tarihSaat(durum.son.bitisZamani ?? durum.son.istekZamani),
          isteyen: durum.son.isteyen,
          ornekVeri: durum.son.ornekVeri,
          urun: sayi(ozetSayisi(durum.son.ozet, "yazilan", ozetTurleri.urun)),
        };

  // Adresteki içe aktarma bittiyse sonucu. Sonuç son tamamlanan ya da ondan sonra istenmiş son başarısız içe
  // aktarmadır; daha eskisi ve geri alınanı gösterilmez (ekran güncel hâli söyler).
  const istenen = g.sonuc?.toLowerCase();
  let sonuc: DemoSonucu | null = null;
  if (istenen !== undefined && durum.son?.kimlik === istenen) {
    const ozet = durum.son.ozet;
    const yazilan: Partial<Record<DemoIcerikTuru, string>> = {};
    for (const tur of ["urun", "kategori", "blogYazisi"] as const) {
      const n = ozetSayisi(ozet, "yazilan", ozetTurleri[tur]);
      if (n > 0) yazilan[tur] = sayi(n);
    }
    const kaldirilan = ozetSayisi(ozet, "kaldirilan", ozetTurleri.urun);
    sonuc = {
      tur: "tamamlandi",
      ad: demoAdi(durum.son.demo),
      ornekVeri: durum.son.ornekVeri,
      yazilan,
      kaldirilanUrun: kaldirilan > 0 ? sayi(kaldirilan) : null,
    };
  } else if (
    istenen !== undefined &&
    durum.sonHata?.kimlik === istenen &&
    // Hata son tamamlanandan sonra istendiyse: sonradan kurulan demonun yanında eski hata gösterilmez.
    (durum.son === null || durum.sonHata.istekZamani > durum.son.istekZamani)
  ) {
    sonuc = {
      tur: "basarisiz",
      demo: durum.sonHata.demo,
      ad: demoAdi(durum.sonHata.demo),
      hata: demoHataMetni(durum.sonHata.hata),
    };
  }

  return {
    acik: true,
    izinli: g.izinli,
    satista: durum.satista,
    temaDegistirilebilir: durum.temaDegistirilebilir,
    suankiTema: temaAdi(suankiKod),
    demolar,
    suren,
    son,
    sonuc,
    ornekUrunler: ornekUrunlerAdresi,
  };
};
