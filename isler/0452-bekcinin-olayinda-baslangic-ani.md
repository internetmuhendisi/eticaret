# 0452 · Bekçinin açtığı olayda başlangıç anı boş

## Amaç

Bekçi uyarıdan olay açarken (`uyaridanOlay`, `sahip-paneli/olaylar/servis.ts`) yalnız fark etme anını (`fark`, uyarının açılma anı) yazar, başlangıcı (`baslangic`) boş bırakır. Kapanış sayfası süreyi başlangıç yoksa fark anından hesaplar. Uyarı ancak ikinci kırmızı turda açıldığı için arızanın gerçek başlangıcı daha eskidir. Kart 0441'in sunucu ölçümünde kutu 17:12:51 UTC'de durdu, uyarı ve olay 17:21:15'te açıldı: başlangıç boştu, süre yaklaşık 8 dakika kısa sayılır.

## Olmazsa olmazlar

- Bekçinin olayında başlangıç, uyarının ilk kırmızı raporunun anıyla (ya da daha doğru bir kaynak varsa onunla) dolar; seçilen kaynak ve nedeni yazılır.
- Başlangıç elle değiştirilebilir kalır, gelecekteki an reddi sürer.
- Bağlanan ikinci uyarı başlangıcı daha eskiye çekiyorsa ne olacağı yazılır ve testte.
- Kurallar testte: ilk kırmızı raporun anı, tek turda açılan uyarı yoksa davranış, elle değiştirilmiş başlangıcın ezilmemesi.

## Sınırlar

- Elle açılan olayın kuralı değişmez.
- Kart 0451 (tek kesintiden iki olay) bu karta karıştırılmaz.

## Bitti sayılır

- [ ] Kural ve testleri yeşil, başlıca kural bozularak kırmızı.
- [ ] Bir kez sunucuda ölçüldü: başlangıç ilk kırmızı raporun anı.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
