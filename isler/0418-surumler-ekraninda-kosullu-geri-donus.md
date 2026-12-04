# 0418 · Sürümler ekranında koşullu geri dönüş

## Amaç

Sahip panelinin Sürümler ekranı ve iki sürüm arasının özeti (`cekirdek/surum-notlari/bilgi.ts`, `aradakiSurumler`) 0084'ü düz "geri alınabilir" gösteriyor. Güncelleme komutu (kart 0403) da bu özeti kullanacak.

Oysa geri dönüş koşulludur (kart 0415, karar 0245): Trendyol siparişi olan sitede 0084'ün öncesine dönülmez. Trendyol'u olan bir siteyi güncellemeyi planlayan kişi bunu ekranda görmüyor.

Bulunduğu yer: kart 0415'in bağımsız kontrolü (2026-12-04).

## Olmazsa olmazlar

- İki sürüm arasının özeti, aradaki koşullu değişikliği ve koşulunu söyler. Koşulun kaynağı tek yerdir (`geriDonusKosullari`), kopyalanmaz.
- Sürümler ekranı ve güncelleme komutunun özeti bunu gösterir.
- Mağaza sahibine görünmez; yalnız altyapı sahibinin ekranında görünür.

## Sınırlar

- Koşulun sitede tutup tutmadığı ekranda sorulmaz: koşul geri dönüş anında ölçülür.

## Bitti sayılır

- `aradakiSurumler` koşullu değişikliği söylüyor (test).
- Sürümler ekranında görünüyor (tarayıcı testi, iki renk, üç genişlik).

## Durum

yapılacak
