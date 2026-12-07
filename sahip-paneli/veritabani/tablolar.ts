// Sahip panelinin kendi veritabanının tabloları (kart 0398, karar 0237). Hiçbir sitenin veritabanı değildir.
// Altyapı sahibinin hesabı, oturumu ve iki aşamalı girişi sitelerin yönetici tablolarının aynısıdır: çekirdeğin giriş
// motoru (cekirdek/moduller/oturum/) bu tablolarla değişmeden çalışır. Aranan alanlar ve indeksler
// cekirdek/moduller/oturum/model.ts ve cekirdek/moduller/ekip/model.ts'de yazar.
// Veritabanı kimliği tablosu sahip panelinin adını taşır: sitelerin değişiklikleri bu veritabanına, sahip panelinin
// değişiklikleri bir sitenin veritabanına uygulanmaz (cekirdek/veritabani/guncelle.ts).
// Değişiklik üretmek: pnpm sahip-veritabani-degisikligi-uret --name <kisa-ad>
export {
  yoneticiGirisAdimlari,
  yoneticiIkiAsama,
  yoneticiler,
  yoneticiOturumlari,
  yoneticiYedekKodlari,
} from "../../cekirdek/moduller/ekip/model.ts";
export { veritabaniKimligi } from "../../cekirdek/veritabani/tablolar/veritabani-kimligi.ts";
// Bekçilerin raporları ve uyarıları (kart 0400).
export { bekciRaporlari, bekciUyarilari, hataSayimlari } from "../bekci/model.ts";
// Haftalık denetimin raporları (kart 0425).
export { denetimRaporlari } from "../denetim/model.ts";
// Sahip panelinin e-postaları ve teslim olayları (kart 0430).
export {
  sahipEpostaBekleyenOlaylari,
  sahipEpostalari,
  sahipEpostaOlaylari,
} from "../eposta-teslimi/model.ts";
export { haberAlicilari, olayHaberleri, olaylar, olayUyarilari } from "../olaylar/model.ts";
// Prova sunucusunun sonuçları (kart 0411).
export { provaSonuclari } from "../prova/model.ts";
// Yoklamanın son cevapları (kart 0399).
export { siteDurumlari } from "../yoklama/model.ts";
