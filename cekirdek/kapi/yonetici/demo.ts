// Demo içe aktarma uçları (kart 0347, uç belgesi: cekirdek/kapi/uclar.md). Uç yalnız yönlendirir: kuralların hepsi
// demo servisindedir (cekirdek/moduller/demo/servis.ts). İçe aktarma arka plan işidir: istek satırı ve kuyruktaki iş
// aynı işlemde yazılır, ekran durumu GET ile sorar.
import { isEkle } from "../../arka-plan-isleri/kuyruk.ts";
import { calisanSiteninDemoServisi, demoIceAktarmaIsi } from "../../moduller/demo/isler.ts";
import {
  demoDurumuSemasi,
  demoGeriAlmaSemasi,
  demoGorseliSemasi,
  demoIceAktarmaSemasi,
} from "../../moduller/demo/semalar.ts";
import { siteninVeritabani } from "../../veritabani/baglanti.ts";
import { ucTanimla } from "../uc.ts";
import { DosyaYaniti } from "../zarf.ts";

// GET /kapi/yonetici/demolar: Demolar ekranının verisi.
export const demoDurumuUcu = ucTanimla({
  giris: "yonetici",
  sema: demoDurumuSemasi,
  izin: "demo.gor",
  sinir: "genel",
  // İsteyenin e-postası dönmez (kart 0348): ekip listesini göremeyen rol de bu ucu kullanır (durumOku'nun varsayılanı).
  isle: () => calisanSiteninDemoServisi().durumOku(siteninVeritabani()),
});

// GET /kapi/yonetici/demo-gorseli: paketin panelde gösterilen görseli (kart 0348): kartın önizlemesi ve "Önizlemeye
// bak"ın üç görseli. Önbellek özeldir (panel).
export const demoGorseliUcu = ucTanimla({
  giris: "yonetici",
  sema: demoGorseliSemasi,
  izin: "demo.gor",
  sinir: "gorsel",
  isle: async ({ demo, gorsel }) => {
    const dosya = calisanSiteninDemoServisi().gorselOku(demo, gorsel);
    return new DosyaYaniti(dosya.icerik, dosya.mime, dosya.etiket, "ozel");
  },
});

// POST /kapi/yonetici/demo-ice-aktar: içe aktarmayı ister, işi kuyruğa koyar.
export const demoIceAktarmaUcu = ucTanimla({
  giris: "yonetici",
  sema: demoIceAktarmaSemasi,
  izin: "demo.ice-aktar",
  sinir: "genel",
  isle: (girdi, _istek, _yanit, { hesapKimligi }) =>
    calisanSiteninDemoServisi().iste(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      girdi,
      async (islem, kimlik) => {
        await isEkle(islem, demoIceAktarmaIsi, { kimlik }, { tekillikAnahtari: `demo:${kimlik}` });
      },
    ),
});

// POST /kapi/yonetici/demo-geri-al: son içe aktarmayı geri alır (önceki düzen ve tema, dokunulmamış örnekler kalkar).
export const demoGeriAlmaUcu = ucTanimla({
  giris: "yonetici",
  sema: demoGeriAlmaSemasi,
  izin: "demo.ice-aktar",
  sinir: "genel",
  isle: async ({ iceAktarma }, _istek, _yanit, { hesapKimligi }) => {
    await calisanSiteninDemoServisi().geriAl(
      siteninVeritabani(),
      { tur: "yonetici", kimlik: hesapKimligi },
      iceAktarma,
    );
    return {};
  },
});
