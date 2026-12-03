// Sahip panelinin sunucudaki adları (kart 0398, karar 0237). Sahip paneli hiçbir site değildir: adı iki tirelidir
// (hiçbir kod adı böyle olamaz), kendi gizli bilgi klasörü, veritabanı, ağı, kutusu, ön kapı satırı ve yayın kaydı
// vardır. Adlar burada tek yerde durur; yayını komutlar/sahip-paneli-yayini.mts yapar. Bu dosya başka bir komut
// dosyasını içe aktarmaz (veritabanı ve ön kapı komutları bunu okur).
import { sahipSunucuAdi, sahipVeritabaniAdi } from "../sahip-paneli/ad.ts";

export const sahipAdi = sahipSunucuAdi;
// Sahip panelinin çalıştığı ortam: veritabanı kutusu ve hata izleme aracı bu ortamdadır.
export const sahipOrtami = "deneme" as const;
export const sahipAgi = `altyapi-sahip-${sahipOrtami}`;
// Kutunun kullanıcısı (Caddy 10080, yoklama 10081; sitelerinki 20000 ve 30000'den başlar).
export const sahipKullanicisi = 10090;
export const sahipKlasoru = "/srv/altyapi/sahip";
export const sahipKutusu = (no: number): string => {
  if (!Number.isInteger(no) || no < 1) throw new Error(`Geçersiz yayın numarası: ${no}`);
  return `${sahipAdi}-${no}`;
};
export const sahipVeritabani = sahipVeritabaniAdi;
// Sunucu denetiminin sahip paneline ait ölçümlerinin öneki: yayın komutu yalnız bunlar kırmızıyken sürer.
export const sahipOlcumOneki = "sahip paneli";
