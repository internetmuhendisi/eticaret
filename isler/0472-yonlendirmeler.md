# 0472 · Yönlendirmeler

## Amaç

Adı değişen kategori, marka, etiket, ürün, blog yazısı ve sabit sayfanın eski adresi bugün kendiliğinden yönlenir (kart 0135, 0330). Ama temel paketin "301 yönlendirme" maddesinin iki eksiği var. Mağaza sahibi elle yönlendirme ekleyemiyor, örneğin eski sitesinden taşınan adresler için. Silinen ya da arşive alınan ürünün adresi de yalnız bulunamadı veriyor.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 bitmiş olmalı: silinen ürünün davranışı bir karardır.

## Olmazsa olmazlar

- Panelde yönlendirmeler ekranı: eski yol, hedef (sitenin bir yolu ya da kaydı), ekleme, değiştirme, silme, arama. Yol kuralı: yalnız sitenin kendi yolları, panel, kapı ve sitenin kendi sayfalarının yolları kaynak olamaz. Zincir tek adıma indirilir, döngü reddedilir.
- Kendiliğinden yönlenen eski adreslerle aynı çözücü ve öncelik: yaşayan kayıt kazanır (karar 0193). Kalıcı yönlendirme kodu ve sorgunun korunması bugünkü gibi.
- Silinen ve arşive alınan ürünün adresi "Bu ürün artık satılmıyor" sayfasını açar, 410 kodunu taşır; sayfada kategorisinin bağlantısı ve dört ürünü vardır, kategorisi silinmişse ana sayfanın ürünleri. Hiç yayınlanmamış ürün 404 (karar 0266).
- Sınır mağaza başına 2.000 yönlendirme (karar 0266), çok sayıda yönlendirmede tek sorgu.
- Gerçek veritabanıyla testler, gerçek istekle uçlar ve rol erişimi, tarayıcıda klavyeyle ekran ve gerçek yönlenme, iki renkte ve üç genişlikte tarama.
- Excel ile toplu yükleme gerekiyorsa ayrı kart.

## Sınırlar

- Alan adının değişmesi kart 0463'tedir.

## Bitti sayılır

- [ ] Elle yönlendirme, zincir ve döngü kuralları testte, her biri bozulunca kırmızı.
- [ ] Silinen ürünün adresi kararla aynı, testte.
- [ ] Ekran taslakla karşılaştırıldı; yardım içeriği ve kontrol tablosu güncellendi.

## Durum

yapılacak
