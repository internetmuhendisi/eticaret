# 0405 · Bütün siteler yeni sürümde, sahip panelinden izlenerek

## Amaç

Bölümün işi gerçek kullanımla biter:

- bölümün çekirdek sürümü önce deneme sitesine gider, sonra site site yayılır;
- bütün sunucu sahip panelinden izlenir.

Bugün siteler farklı sürümlerde: Örnek Mağaza 0.86.0, Toprak Atölye 0.85.0, Tema Galerisi 0.76.0.

Bölüm: Tek yerden yönetim. Bölümün son işi. Önce bu bölümün öteki kartları bitmiş olmalı.

## Olmazsa olmazlar

- **Sürüm.** Bölümün çekirdek sürümünün notu yazılır, güvenlik işareti ve sitelere etkisiyle.
- **Deneme sitesi.** Önce deneme sitesi (Örnek Mağaza, karar 0007) güncellenir. Bekleme süresi dolana kadar bekçi raporları izlenir.
- **Öteki siteler.** Sıra planı gösterilir, onayla başlar. Tema Galerisi ve Toprak Atölye güncelleme sırasıyla geçirilir: her birinden önce yedek, sonra sağlık kontrolü ve gözlem.
- **Gerçek mağaza.** Toprak Atölye satıştaki gerçek mağazadır. Gece 02.00–05.00 penceresinde güncellenir; mağaza sahibine yalnız göreceği yenilik varsa panelde haber gider (karar 0236). Güncellemeden hemen önce kullanıcıdan ayrıca onay alınır.
- **Sahip paneli.** Sahip paneli sunucuda en yeni hâliyle yayında. Bekçiler çalışıyor. Üç sitenin satırı doğru.
- **Gezinti.** Telefon ve bilgisayarda sahip paneli ve güncellenen sitelerin vitrini ve paneli gezilir (kart 0391'in yolu).

## Sınırlar

- Yeni site kurulmaz, Trendyol hesabı bağlanmaz.
- Bulunan sorun aynı değişikliğe karıştırılmaz, kart olarak yazılır.

## Bitti sayılır

- Üç site bölümün sürümünde. Sahip panelinde çalışan ve kimlikteki sürüm aynı, güncelleme işaretleri kalktı.
- Her güncellemeden önce alınan yedek duruyor. Yayın ve güncelleme kaydı ile tarihçe yazıldı.
- Sunucu denetimi ve bekçi raporları yeşil. Gözlem süresinde yeni hata yok.
- Gezinti yeşil.
- Sahip panelinde siteler ekranının gerçek görüntüsü taslakla yan yana kondu.
- Ağır işler aynı anda tek tek çalıştırıldı.

## Durum

yapılacak
