# 0416 · Örnek Mağaza'nın deposunda kayıtsız 420 dosya

## Amaç

Örnek Mağaza'nın dosya temizliği her gece 00:00'da hata izleme aracına "dosya deposunda bakılması gereken dosyalar var" yazıyor. Raporda veritabanında kaydı olmayan 420 dosya var, eksik dosya yok. Örnekler `.webp` ve `.jpg`.

Bulunduğu yer: kart 0403'ün Örnek Mağaza 0.92.0 güncellemesindeki gözlem (2026-12-04). Rapor 30 Kasım'dan beri her gece aynı sayıyla geliyor; 0.82.0, 0.86.0, 0.89.0 ve 0.92.0'da da var. Yani güncellemeyle gelmedi.

Kayıtsız dosya temizlikte silinmez, yalnız bildirilir (karar 0207). Sebebi ölçülmedi. Olası yollar:
- katalog ya da demo kurulumunun yarıda kalması (kart 0087'nin notu);
- demo sıfırlama ya da geri yükleme (`pnpm site-sifirla`, `pnpm yedek-geri-yukle`) ile veritabanının geri dönüp dosyaların kalması;
- Demolar'ın içe aktarma ve geri dönüşü (kart 0347, 0348).

## Olmazsa olmazlar

- Önce ölçülür: 420 dosyanın oluşma zamanı, hangi işlemlerle aynı zamana denk geldiği, yedeklerde kaydının olup olmadığı.
- Sebep bir kod yolundaysa o yol düzelir ve aynı durum testle kırmızıya düşer.
- Var olan 420 dosya için ne yapılacağı kullanıcıya sorulur (silmek geri alınamaz).
- Gece raporu bir şey değişmedikçe her gece aynı hatayı yazmamalı mı, ayrıca düşünülür.

## Sınırlar

- Toprak Atölye ve öteki sitelerin depoları da aynı ölçümle taranır, ama başka bir sebep çıkarsa o ayrı karttır.

## Bitti sayılır

- Ölçümün sonucu ve sebep kartta.
- Sebep kodsa düzeltildi ve testte; kod değilse karar ya da tarifte yazılı.
- Örnek Mağaza'nın gece raporu temiz ya da kalan dosyalar için kullanıcının kararı uygulandı.

## Durum

yapılacak
