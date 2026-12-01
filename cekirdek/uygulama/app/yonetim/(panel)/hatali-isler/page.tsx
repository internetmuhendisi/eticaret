// Hatalı işler ekranı (kart 0059, karar 0228). Önce sayfanın izni denetlenir (izni olmayana bulunamadı), sonra liste
// servisle okunur; tarih ve sayı burada sitenin biçimiyle, işin türünün adı metinden yazılır. Okunamazsa liste hata
// hâlini gösterir; hata kaydedilir.
import type { Metadata } from "next";
import { hataliIsListesi } from "../../../../../arka-plan-isleri/hatali-isler";
import { hatayiKaydet } from "../../../../../izleme/hata-katmani";
import { hataliIsListesiSiniri, kuyrukAyari } from "../../../../../kayitlar/arka-plan";
import { bicim, metin } from "../../../../../metinler/site-metni";
import { siteninVeritabani } from "../../../../../veritabani/baglanti";
import { isTuruAdi } from "../../../../../yonetim-paneli/hatali-isler/is-turu";
import { HataliIsListesi } from "../../../../../yonetim-paneli/hatali-isler/liste";
import { hataliIsListesiTanimi } from "../../../../../yonetim-paneli/hatali-isler/liste-tanimi";
import { listeDurumunuOku } from "../../../../../yonetim-paneli/liste/tanim";
import { panelOturumu } from "../../../../../yonetim-paneli/panel-oturumu";
import {
  PanelSayfasi,
  panelSayfaBilgisi,
  panelSayfasiniAc,
} from "../../../../../yonetim-paneli/panel-sayfasi";

export const generateMetadata = (): Promise<Metadata> => panelSayfaBilgisi("hatali-isler");

export default async function HataliIslerSayfasi({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await panelSayfasiniAc("hatali-isler");
  const durum = listeDurumunuOku(hataliIsListesiTanimi, await searchParams);
  const { yetkili } = await panelOturumu();
  const b = bicim();
  const isler = await hataliIsListesi(siteninVeritabani()).catch((hata: unknown) => {
    hatayiKaydet(hata, { ekran: "hatali-isler" });
    return null;
  });
  return (
    <PanelSayfasi kod="hatali-isler">
      <HataliIsListesi
        durum={durum}
        veri={
          isler === null
            ? null
            : {
                satirlar: isler.map((is) => ({
                  kimlik: is.kimlik,
                  ad: isTuruAdi(metin, is.tur),
                  hata: is.sonHata,
                  yenidenDenenebilir: is.yenidenDenenebilir,
                  deneme: `${b.sayi(is.deneme)} / ${b.sayi(is.enCokDeneme)}`,
                  son: is.bitis === null ? "" : b.tarihSaat(is.bitis),
                  ilk: b.tarihSaat(is.olusturulma),
                })),
                toplam: isler.length,
                sayfa: 1,
                sayfaSayisi: 1,
                sayfaBoyu: hataliIsListesiSiniri,
                sekmeSayilari: {},
              }
        }
        topluIslemler={hataliIsListesiTanimi.topluIslemler
          .filter((islem) => yetkili(islem.izin))
          .map((islem) => islem.kod)}
        sinirda={isler !== null && isler.length >= hataliIsListesiSiniri}
        sinir={b.sayi(hataliIsListesiSiniri)}
        saklamaGun={b.sayi(kuyrukAyari.hataliSaklamaGun)}
      />
    </PanelSayfasi>
  );
}
