# 0365 · Mağaza adresi girilmemiş mağazada sepet açılmıyor

## Amaç

Kart 0352'nin gezintisinde (Toprak Atölye, 2026-11-29) sepet sayfası "Sepet şu an gösterilemiyor" dedi: sepet ucu `422 is-kurali vergi-bolgesi-yok` döndü. Sepette henüz teslimat adresi yok, vergi mağaza adresine düşer; `yeni-site-kur` mağaza bilgilerini sormadığı için (karar 0212) mağaza adresi boştur ve vergi hesabı bilerek durur (kart 0075). Komutla kurulan her gerçek mağazada sahibi Mağaza bilgileri'nden adres girene kadar ziyaretçi sepetini göremez; ziyaretçiye yanlış bir neden söylenir, mağaza sahibi de sebebi görmez.

## Olmazsa olmazlar

- Yol seçilir ve karar kaydına yazılır. Düşünülenler: tek satış ülkeli mağazada adres yokken ülkenin oranının kullanılması (Türkiye'de KDV ile değişmez), sepetin vergisiz tahmini göstermesi, ya da mağaza adresi girilene kadar vitrinin ve panonun bunu açıkça söylemesi.
- Panelde (pano ve vergi ekranı) mağaza adresi eksikken sepetin çalışmadığı söylenir.
- Sepet sayfası ziyaretçiye "gösterilemiyor" yerine durumu doğru söyler ya da sepet çalışır.
- Gerçek veritabanıyla adressiz mağazada sepet testi; seçilen yol bozularak kırmızı.

## Sınırlar

- Mağaza bilgilerini kurulumda sormak karar 0212'nin konusu; bu kart onu değiştirmez, gerekirse yeni karar.
- Toprak Atölye'nin adresi mağaza sahibince girilir.

## Bitti sayılır

- Karar kaydı yazıldı.
- Adressiz mağazada sepet testi yeşil, bozulunca kırmızı.

## Durum

yapılacak
