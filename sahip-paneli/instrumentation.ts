// Sahip panelinin ortak hata katmanına bağlandığı yer (kart 0398): çekirdeğin uygulamasıyla aynıdır
// (cekirdek/uygulama/instrumentation.ts). Sahip panelinde site klasörü yoktur, açılışta site doğrulanmaz; hata izleme
// aracına giden olaylar sahip panelinin adıyla etiketlenir.
import type { Instrumentation } from "next";

const nodeOrtamiMi = () => {
  const { NEXT_RUNTIME: calismaOrtami } = process.env;
  return calismaOrtami === "nodejs";
};

export const register = async () => {
  if (!nodeOrtamiMi()) return;
  const { konsoluGunlugeBagla } = await import("../cekirdek/izleme/konsol");
  const { surecHatalariniBagla } = await import("../cekirdek/izleme/hata-katmani");
  konsoluGunlugeBagla();
  surecHatalariniBagla();
  const { hataIzlemeBilgisi, hataIzlemeyiBagla } = await import(
    "../cekirdek/izleme/hata-izleme-baglantisi"
  );
  const { sahipPaneliAdi } = await import("./ad");
  hataIzlemeyiBagla(hataIzlemeBilgisi(() => sahipPaneliAdi));
  // Sitelerin yoklaması (kart 0399): yalnız kutuda açılır.
  const { yoklamayiBaslat } = await import("./yoklama/dongu");
  yoklamayiBaslat();
};

export const onRequestError: Instrumentation.onRequestError = async (hata, istek, baglam) => {
  if (!nodeOrtamiMi()) return;
  const { hatayiKaydet } = await import("../cekirdek/izleme/hata-katmani");
  hatayiKaydet(hata, {
    kaynak: "next",
    yontem: istek.method,
    // Kayda yalnız yol girer: sorgu dönüş adresi gibi değerler taşıyabilir.
    yol: istek.path.split("?")[0],
    rota: baglam.routePath,
    rotaTuru: baglam.routeType,
    ...(baglam.renderSource === undefined ? {} : { cizimKaynagi: baglam.renderSource }),
  });
};
