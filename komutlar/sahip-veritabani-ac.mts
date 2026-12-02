// Yerel PostgreSQL kutusunda sahip panelinin veritabanını ve kullanıcısını açar, değişikliklerini uygular (kart 0398).
// Şifre SAHIP_VERITABANI_ADRESI'nden alınır; adres sahip panelinin değilse hiçbir şey yapılmaz.
// Çalıştırma: pnpm sahip-veritabani-ac   (önce pnpm veritabani-baslat)

import { baglan } from "../cekirdek/veritabani/baglanti.ts";
import { sahipVeritabaniAdi } from "../sahip-paneli/ad.ts";
import { sahipVeritabaniniGuncelle } from "../sahip-paneli/veritabani/guncelle.ts";
import { veritabaniVeKullaniciAc } from "./site-veritabani.mts";

const ham = process.env["SAHIP_VERITABANI_ADRESI"];
if (!ham) {
  console.error("SAHIP_VERITABANI_ADRESI yok. Biçimi .env.example dosyasında yazar.");
  process.exit(1);
}
const adres = new URL(ham);
const ad = sahipVeritabaniAdi;
if (
  decodeURIComponent(adres.username) !== ad ||
  decodeURIComponent(adres.pathname.slice(1)) !== ad
) {
  console.error(
    `SAHIP_VERITABANI_ADRESI sahip panelinin değil: kullanıcı ve veritabanı adı ${ad} olmalı.`,
  );
  process.exit(1);
}
if (!veritabaniVeKullaniciAc(ad, decodeURIComponent(adres.password))) {
  console.error(`${ad} açılamadı. Veritabanı kutusu açık mı? (pnpm veritabani-baslat)`);
  process.exit(1);
}
const veritabani = baglan(adres.href);
try {
  const { once, sonra } = await sahipVeritabaniniGuncelle(veritabani);
  console.log(
    `açıldı      ${ad}: ${sonra - once} yeni değişiklik uygulandı, toplam ${sonra} değişiklik.`,
  );
} catch (hata) {
  console.error((hata as Error).message);
  process.exitCode = 1;
} finally {
  await veritabani.$client.end();
}
