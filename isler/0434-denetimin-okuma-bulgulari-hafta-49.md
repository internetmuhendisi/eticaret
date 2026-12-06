# 0434 · Denetimin okuyarak bulduğu dört kural uyumsuzluğu (hafta 49)

## Amaç

İlk haftalık denetimin raporu (hafta 49, kart 0426) kural dosyalarıyla kodun dört yerde ayrıştığını okuyarak buldu. Biri gerçek bir kontrol boşluğu, üçü belge ile kodun ayrışması.

## Olmazsa olmazlar

- **Çizimden sonra odak taraması** (kart 0307): tarama `sahip-paneli/` ve `siteler/` klasörlerini gezmiyor, adlı işlevle verilen odağı görmüyor. Tarama iki klasörü kapsar; bozuk örneğiyle. Adlı işlev yakalanamıyorsa "yalnız disiplin" olarak yazılı kalır.
- **Katalogun kullanıldığı yerler** (kart 0104): `kullanimlar.json` taraması `siteler/` klasörünü saymıyor. Kapsar ya da neden kapsamadığı kural dosyasına yazılır.
- **setTimeout ile odak:** kural istisnasız yasaklıyor, tarama ekibe davet penceresini gerekçesiyle muaf tutuyor. Kural ile tarama aynı şeyi söyler.
- **Onay penceresi:** `Pencere` parçasının açıklaması geri dönüşsüz eylemin onayını `Pencere`'ye veriyor, kural `OnayPenceresi` diyor. Açıklama kurala uyar.

## Sınırlar

- Yalnız bu dört madde. Raporun öteki kural bulguları kendi kartlarındadır (0056, 0428).

## Bitti sayılır

- Taramaların bozuk örnekleri yeni kapsamda kırmızıya düşüyor.
- Kural dosyaları ile kodun açıklamaları aynı şeyi söylüyor; bir sonraki haftalık denetimde bu dört bulgu "düzelen" görünüyor.

## Durum

yapılacak
