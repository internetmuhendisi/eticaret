# 0476 · Panelde kanal raporu

## Amaç

Mağaza sahibi satışların hangi kanaldan geldiğini (arama, reklam, pazaryeri, e-posta) panelde görmek ister. Raporlar ekranı satış, ürün, müşteri ve kupon raporlarını verir (karar 0195, 0196), kanalı vermez.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0475 bitmiş olmalı.

## Olmazsa olmazlar

- Kanal kanal sipariş sayısı, ciro, ortalama sepet ve iade. Satış ve iadenin günü satış raporunun kuralıyla (ödeme günü, tamamlanan iade, karar 0195); ortak kural yeniden yazılmaz.
- Dönem seçimi, önceki dönemle karşılaştırma ve CSV, var olan raporlarla aynı yoldan.
- Kanalın ayrıntısı (kaynak, kampanya) kararın seçtiği derinlikte.
- Gerçek veritabanıyla elle hesaplanmış örnekler: iptal, kısmi iade, başka para birimi, kanalsız eski sipariş. Uç ve rol erişimi, CSV'nin servisle bayt bayt aynılığı, tarayıcıda klavye ve iki renkte, üç genişlikte tarama.
- Taslakla karşılaştırma, yardım içeriği ve kontrol tablosu.

## Sınırlar

- Ziyaret sayısı ve dönüşüm oranı Google Analytics'te kalır, panelde ölçülmez (0469 başka karar vermediyse).

## Bitti sayılır

- [ ] Kanal raporu testte, satış kuralı ve kanal süzgeci bozulunca kırmızı.
- [ ] CSV servisle aynı; tarayıcı testi ve tarama yeşil.
- [ ] Taslakla karşılaştırıldı, yardım içeriği ve kontrol tablosu güncellendi.

## Durum

yapılacak
