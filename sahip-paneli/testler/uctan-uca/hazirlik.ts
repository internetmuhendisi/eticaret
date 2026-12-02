// Sahip panelinin tarayıcı testlerinden önce (kart 0398): geçici sahip veritabanı baştan kurulur, değişiklikleri
// uygulanır ve altyapı sahibinin hesabı açılır. Değerler Playwright ayarındadır (playwright.sahip.config.ts). Sunucu
// veritabanına yalnız istek gelince bağlanır: hazırlık sunucu açıldıktan sonra çalışsa da ilk istekten öncedir.
import { existsSync } from "node:fs";
import { baglan } from "../../../cekirdek/veritabani/baglanti";
import { adres } from "../../../cekirdek/veritabani/testler/adresler";
import {
  denemeVeritabaniAc,
  denemeVeritabaniniKaldir,
} from "../../../cekirdek/veritabani/testler/deneme-sitesi";
import { sahipHesabiAc } from "../../hesap";
import { sahipVeritabaniniGuncelle } from "../../veritabani/guncelle";

const deger = (ad: string): string => {
  const sonuc = process.env[ad];
  if (sonuc === undefined)
    throw new Error(`${ad} yok: testler playwright.sahip.config.ts ile çalışır.`);
  return sonuc;
};

export default async function hazirlik() {
  // Yönetici bağlantısı (deneme veritabanını açan) .env'den gelir; ayarın verdiği değerler ezilmez.
  if (existsSync(".env")) process.loadEnvFile(".env");
  const ad = deger("SAHIP_TARAYICI_VERITABANI");
  const sifre = deger("SAHIP_TARAYICI_SIFRESI");
  await denemeVeritabaniniKaldir(ad);
  await denemeVeritabaniAc(ad, sifre);
  const vt = baglan(adres(ad, sifre, ad));
  try {
    await sahipVeritabaniniGuncelle(vt);
    await sahipHesabiAc(vt, {
      eposta: deger("SAHIP_TARAYICI_EPOSTA"),
      sifre: deger("SAHIP_TARAYICI_HESAP_SIFRESI"),
    });
  } finally {
    await vt.$client.end();
  }
}
