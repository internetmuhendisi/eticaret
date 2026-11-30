// Yasal metinler uçları (kart 0368, karar 0217; uç belgesi: cekirdek/kapi/uclar.md). Uçlar yalnız yönlendirir: kurallar
// yasal metinler modülündedir (panel.ts). Görmek `yasal-metin.gor`, değiştirmek `yasal-metin.degistir`.
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import {
  yasalMetniSablonaDondur,
  yasalMetniYayinla,
  yasalSurumuOku,
} from "../../moduller/yasal-metinler/panel.ts";
import {
  yasalMetinSablonaDonusSemasi,
  yasalMetinYayinSemasi,
  yasalSurumOkumaSemasi,
} from "../../moduller/yasal-metinler/semalar.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";
import { BilinenHata } from "../zarf.ts";

const yonetici = (kimlik: string) => ({ tur: "yonetici" as const, kimlik });

// POST /kapi/yonetici/yasal-metin-yayinla: metnin yeni sürümü, ekranın gördüğü sürümle.
export const yasalMetinYayinUcu = ucTanimla({
  giris: "yonetici",
  sema: yasalMetinYayinSemasi,
  izin: "yasal-metin.degistir",
  sinir: "genel",
  isle: (girdi, _istek, _yanit, { hesapKimligi }) =>
    yasalMetniYayinla(siteninVeritabani(), calisanSite(), yonetici(hesapKimligi), girdi),
});

// POST /kapi/yonetici/yasal-metin-sablona-don: ülkenin bugünkü şablonu yeni sürüm olur.
export const yasalMetinSablonaDonusUcu = ucTanimla({
  giris: "yonetici",
  sema: yasalMetinSablonaDonusSemasi,
  izin: "yasal-metin.degistir",
  sinir: "genel",
  isle: (girdi, _istek, _yanit, { hesapKimligi }) =>
    yasalMetniSablonaDondur(siteninVeritabani(), calisanSite(), yonetici(hesapKimligi), girdi),
});

// GET /kapi/yonetici/yasal-metin-surumu?kod=&kimlik=: eski bir sürümün metni (bugünkü bilgilerle dolu).
export const yasalSurumOkumaUcu = ucTanimla({
  giris: "yonetici",
  sema: yasalSurumOkumaSemasi,
  izin: "yasal-metin.gor",
  sinir: "genel",
  isle: async ({ kod, kimlik }) => {
    const surum = await yasalSurumuOku(siteninVeritabani(), calisanSite(), kod, kimlik);
    if (surum === null) throw new BilinenHata("bulunamadi");
    return surum;
  },
});
