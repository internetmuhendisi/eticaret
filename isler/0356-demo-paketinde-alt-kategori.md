# 0356 · Demo paketinde ve başlangıç kataloğunda alt kategori

## Amaç

Kart 0349'da bulundu (2026-11-29): başlangıç kataloğunun (ve demo paketinin) kategori şeması üst kategoriyi tanımıyor, paketlerin kategorileri düzdür. Karar 0208'in içe aktarma eşleşmesi de buna göre yazıldı ("kategoride yalnız üst düzey kategori eşleşir, paketin kategorileri düzdür"). Kullanıcı demo2'de (VOLTIS) "Bilgisayar aksesuarları"nın altında "Klavye ve mouse" ile "Kamera ve bağlantı" alt kategorilerini istedi; kullanıcı kararıyla (2026-11-29) demo2 şimdilik düz kategorilerle bitti, alt kategori bu kartta gelir.

Bölüm: Yeni mağaza.

## Olmazsa olmazlar

- Başlangıç kataloğunun kategorisi üst kategoriyi adres adıyla alır (`ust`); site doğrulaması tanımsız üstü, döngüyü ve derinlik sınırını reddeder (bozuk örnekleriyle).
- Kurulum (`katalogYaz`) kategorileri üstleri önce gelecek sırayla yazar; ürünün alt kategoriye bağlanması ve kategori sayfasının alt kategorileriyle listelemesi testte.
- Demo içe aktarma: alt kategorinin eşleşme kuralı karara bağlanır (aynı adlı alt kategori yalnız aynı üstün altında mı eşleşir), örnek alt kategori geçişte ve geri dönüşte üstüyle tutarlı kaldırılır ve geri gelir (karar 0208'in "altında başka kategori olan kategori kalır" kuralı). Yeni karar kaydı.
- demo2'nin "Bilgisayar aksesuarları" kategorisi iki alt kategoriye bölünür; demo2'nin testleri ve belgesi güncellenir.
- Gerçek veritabanıyla testler; her kural bilerek bozularak kırmızıya düşer.

## Sınırlar

- Panelin kategori ekranı değişmez (alt kategori orada zaten vardır, kart 0261).
- demo1'in kategorileri düz kalır.

## Bitti sayılır

- Başlangıç kataloğu ve demo paketi alt kategori taşıyor; doğrulama, kurulum ve içe aktarma testleri yeşil.
- demo2 alt kategorili, testleri yeşil.
- Karar kaydı yazıldı, kontrol tablosu güncel.

## Durum

yapılacak
