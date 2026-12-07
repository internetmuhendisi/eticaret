# 0453 · "Kutular" kontrolü bayat ölçümle uyarı açıyor

## Amaç

Kart 0443'ün provasında (2026-12-07) Örnek Mağaza'nın site kutusu 18:45:48 UTC'de durduruldu, 18:53:20'de yeniden sağlıklı açıldı. "Site açık" uyarısı 18:51:15'te açıldı, 18:56:15'te kapandı. "Kutular" uyarısı ise kutu düzeldikten sonra, 18:56:15'te açıldı (neden `site-deneme-ornek-magaza-25 exited`) ve 19:01:15'te kapandı. Altyapı sahibine gereksiz bir açılış ve bir kapanış e-postası gitti, olay "Sunucu: Kutular" yeniden uyarı aldı.

Ölçülen neden: "Kutular" kontrolü yoklamanın sorusunu değil, toplayıcının ölçüm dosyasını okur (`/srv/altyapi/okuma/bekci/olcumler.txt`). Toplayıcının zamanlayıcısı (`altyapi-bekci.timer`) her beş dakikada :x2:21'de, bekçi yoklamadan sonra :x1:15'te çalışıyor. 18:56:15'teki tur 18:52:23'teki, yani kutu yeniden başlamadan önceki ölçümü okudu. Ölçüm bekçinin turundan en çok yaklaşık beş dakika eski olabilir: bir kesinti bu kontrolde bir tur geç açılır ve bir tur geç kapanır.

## Olmazsa olmazlar

- "Kutular" kontrolü ölçümün yaşını bilir: ölçüm turun anından belli bir süreden eskiyse kontrol "ölçülemedi" der ya da ölçüm yoklamadan hemen önce alınır (hangisi seçildiği ve nedeni karar kaydında).
- Kutu düzeldikten sonra açılan uyarı olmaz: kural testte, bayat ölçümle ve taze ölçümle.
- Öteki ölçüm dosyası kullanan kontroller (disk, bellek, işlemci, tanımsız ağ, gece yedeğinin zamanlayıcısı) de aynı ölçütle değerlendirilir.

## Sınırlar

- Uyarının açılma kuralı (art arda iki kırmızı) değişmez.
- Kart 0451'in tek olay kuralı bu kartta değil.

## Bitti sayılır

- [ ] Kural ve testleri yeşil, bozularak kırmızı.
- [ ] Sunucuda deneme sitesinin kutusu durdurulup açılarak ölçüldü: kutu düzeldikten sonra "Kutular" uyarısı açılmıyor.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
