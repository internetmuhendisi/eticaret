# 0373 · Satışa açılış ayarı ve sitenin ortamı

## Amaç

Karar 0204'e göre "mağaza satışta mı" sorusu Açılış bölümünde gelecek bir ayardan okunur; bugün hiçbir mağaza satışta sayılmaz (Demolar ekranının satıştaki mağaza kuralı hiç tetiklenmez). Teslim tarifi satış tarihine kadar vitrinde "Yakında açılıyoruz" der. Karar 0202'ye göre asıl adresin canlı ortamla ilişkisi de bu bölümde ele alınır: Toprak Atölye bugün deneme ortamındaki kutuda çalışıyor.

Bölüm: Açılış (on yedinci bölüm).

## Olmazsa olmazlar

- Satışa açılış ayarı (altyapı sahibinin): kapalı, belirli bir anda açılacak, açık. Satışta değilken vitrin ne gösterir (bakım sayfası mı, gezilebilir ama sipariş alınmaz mı) kullanıcıya sorulur; Örnek Mağaza ve demoların davranışı değişmez.
- "Satışta mı" tek işlevden okunur (karar 0204); Demolar ekranı, teslim ve sunucu denetimi onu kullanır.
- Ortam: satıştaki mağazanın deneme ortamında kalıp kalmayacağı ya da canlı ortama (ayrı veritabanı kutusu, ayrı yedek yolu, ayrı hata izleme projesi) taşınacağı seçilir. Seçenekler, maliyet ve kesinti kullanıcıya söylenir, teknik karar ve nedeni karar kaydına yazılır. Taşınacaksa taşıma adımı tarife (`komutlar/kurulus-tarifi.mts`) girer ve geri alınabilir.
- Sunucu denetimi satıştaki mağazayı daha sıkı ölçer (örneğin gönderici bağlı, yer tutucu metin yok; ayrıntısı 0374).
- Gerçek veritabanıyla testler; ayarın üç değeri bozularak kırmızı.

## Sınırlar

- Toprak Atölye'nin satışa açılması 0375'te.
- Kartla ödemenin canlı ortamı (karar 0142) açılmaz: gerçek para geçen ödeme denenmez.

## Bitti sayılır

- Ayar testte, karar kaydı yazıldı.
- Ortam kararı uygulandı ve Örnek Mağaza etkilenmedi (ölçüldü).

## Durum

yapılacak
