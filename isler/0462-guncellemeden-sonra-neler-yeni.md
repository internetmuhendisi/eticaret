# 0462 · Güncellemeden sonra mağaza sahibine "neler yeni"

## Amaç

Güncellemeyi altyapı sahibi yapar (karar 0236). Mağaza sahibine bugün yalnız sürüm notunda göreceği bir yenilik varsa panelde bir bildirim gider (kart 0403, karar 0246). Bildirim zilde birkaç madde olarak durur, okununca kaybolur. Mağaza sahibi sonradan "son güncellemede ne değişti" diye bakacak bir yer bulamaz.

Bölüm: Teslim (yirmi ikinci bölüm). Önce 0458 bitmiş olmalı: yeri ve biçimi kararlardan gelir.

## Olmazsa olmazlar

- Bildirim kalır, panelde ayrıca "Yenilikler" sayfası olur (karar 0261): yalnız mağaza sahibine görünen değişiklikler, mağaza sahibinin dilinde, iki sürüm arasının özeti tek kaynaktan (`aradakiSurumler`, karar 0243).
- Notun içeriği sürüm notunun okunur bilgisinden gelir, elle kopyalanmaz. Altyapıya ait değişiklikler (veritabanı, güvenlik ayrıntısı, komutlar) görünmez.
- Birden çok sürümü birden atlayan güncellemede aradaki bütün görünür değişiklikler bir arada.
- Ölçüm Örnek Mağaza'da bir güncellemeyle (`pnpm site-guncelle`), mağaza sahibinin gözünden tarayıcıda.
- Testler, yardım içeriği ve kontrol tablosu güncellenir.

## Sınırlar

- Güncelleme komutunun akışı değişmez (kart 0403); sıra ve yayılma kart 0404'te.
- Toprak Atölye'ye bu kart için yayın yapılmaz.

## Bitti sayılır

- [ ] "Yenilikler" sayfası var, bildirim ondan beslenir; testleri yeşil, görünmeyen değişikliğin süzgeci bozularak kırmızı.
- [ ] Örnek Mağaza'da gerçek bir güncellemeden sonra tarayıcıda görüldü.
- [ ] Yardım içeriği ve kontrol tablosu güncellendi.

## Durum

yapılacak
