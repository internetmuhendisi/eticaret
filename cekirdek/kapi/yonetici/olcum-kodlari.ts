// Ölçüm kodları ucu (kart 0370, karar 0219; uç belgesi: cekirdek/kapi/uclar.md). Uç yalnız yönlendirir: kimliklerin
// kalıbı ölçüm servisinde (cekirdek/moduller/gorunurluk/olcum.ts), yazımı ve değişiklik kaydı mağaza ayarları
// servisindedir.
import { calisanSite } from "../../ayar-semasi/calisan-site.ts";
import { olcumKodlariniDegistir } from "../../moduller/gorunurluk/olcum.ts";
import { olcumKodlariSemasi } from "../../moduller/gorunurluk/olcum-semalari.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";

// POST /kapi/yonetici/olcum-kodlari: Google Analytics ve Meta piksel kimliğini birlikte yazar.
export const olcumKodlariUcu = ucTanimla({
  giris: "yonetici",
  sema: olcumKodlariSemasi,
  izin: "magaza-ayarlari.degistir",
  sinir: "genel",
  isle: (girdi, _istek, _yanit, { hesapKimligi }) =>
    olcumKodlariniDegistir(
      siteninVeritabani(),
      calisanSite(),
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
    ),
});
