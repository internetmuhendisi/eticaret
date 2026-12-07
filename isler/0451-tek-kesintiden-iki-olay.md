# 0451 · Tek kesintiden iki olay açılıyor

## Amaç

Karar 0257 aynı arızanın birden çok olay olmamasını ister. Kart 0441'in sunucu ölçümünde (2026-12-07, 17:12 UTC'de Örnek Mağaza'nın site kutusu bilerek durduruldu) tek kesintiden iki olay açıldı: "Örnek Mağaza: Site açık" (yer `deneme/ornek-magaza`, önem yüksek) ve "Sunucu: Kutular" (yer `sunucu`, önem kritik, neden `site-deneme-ornek-magaza-25 exited`). İkisinin türü aynı (`site-erisilemez`), ama olayın anahtarı `"<tür> <yer>"` olduğu için yerleri farklı iki uyarı ayrı olay oldu. Not ikiye bölünüyor, önem de aynı arıza için iki farklı değer alıyor.

## Olmazsa olmazlar

- Bir sitenin kutusundan doğan "Kutular" uyarısı, o sitenin aynı türdeki açık olayına bağlanır (ya da tersi). Hangi yolun seçildiği ve nedeni karar kaydında yazılır.
- Bir sitenin kutusu dışındaki kutu uyarısı (veritabanı, ön kapı, hata izleme) bugünkü gibi sunucunun olayı kalır.
- Kurallar bozuk örnekleriyle testte: iki uyarı aynı turda, ters sırada ve farklı turlarda geldiğinde tek olay; başka sitenin kutusu ayrı olay.
- Önemin hangi uyarıdan geldiği yazılır (bugün "Kutular" kritik, "Site açık" yüksek öneriyor).

## Sınırlar

- Bekçi kontrollerinin kendisi ve uyarının açılma kuralı (art arda iki kırmızı) değişmez.
- Kapanmış olaylar değişmez.

## Bitti sayılır

- [ ] Kural ve testleri yeşil, başlıca kural bozularak kırmızı.
- [ ] Bir kez sunucuda deneme sitesinin kutusu durdurularak ölçüldü: tek olay.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
