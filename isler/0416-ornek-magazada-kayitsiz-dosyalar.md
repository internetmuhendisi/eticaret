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

## Notlar

- **Ölçüm (2026-12-04):** Sebep `pnpm site-sifirla`: yalnız veritabanını boşaltır, dosya klasörüne dokunmaz.
  - 70 dosya yayın 11'in kataloğu (2026-11-08 19:39 UTC); 11-11 01:19 sıfırlamasıyla kayıtsız kaldı.
  - 350 dosya 11-11 01:19–01:20'de yeniden kurulan katalog; 11-16 03:10 sıfırlamasıyla kayıtsız kaldı.
  - 420 dosyanın hepsinin kopyası depoda (`dosyalar/`). Toprak Atölye temiz (330/330).
- **Kullanıcı kararı:** dosyalar diskte kalır, sıfırlama dosyalara dokunmaz. Gece raporu bu dosyaları "bilinen" diye ayırır, yeni kayıtsız dosya çıkarsa uyarır (karar 0247).
- **Yapılan:** çekirdek 0.94.0 (`bilinen_kayitsiz_dosyalar`, `pnpm kayitsiz-dosyalar`), testleri `cekirdek/moduller/dosya/testler/bilinen-kayitsiz.test.ts`, yönetici aracında gerçek süreçle, betikte.
- **Yapılan (2026-12-04):**
  - Örnek Mağaza 0.94.0'a güncellendi (yayın 23, `pnpm site-guncelle`, 30 dakika gözlem temiz).
  - `pnpm kayitsiz-dosyalar siteler/ornek-magaza` 420 yeni kayıtsız dosya gördü. `--bilinen=420` ile işaretlendi, nedeni: "Demo sıfırlamalarından kalan katalog görselleri (11-11 ve 11-16, kart 0416, karar 0247)".
  - Sonra 0 yeni, 420 bilinen.
- **Kalan:** ertesi gecenin (2026-12-05 00:00 UTC) raporunun temiz olduğu.

## Durum

yapılacak
