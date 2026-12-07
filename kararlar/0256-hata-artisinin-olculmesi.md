# 0256 · Hata artışının ölçülmesi

## Tarih

2026-12-07

## Karar

Hata izlemedeki ani artış (karar 0253'ün eşiği) bekçinin toplayıcısıyla ölçülür. Toplayıcı her beş dakikada Bugsink kutusunun içinden, yalnız projeleri ve sorunları okuyabilen bir anahtarla her projenin işlenmiş olay sayısını ve son 70 dakikada görülen en çok 20 sorunun kimliğini ve sayısını okur. Sahip paneli bu sayımları `hata_sayimlari` tablosunda sekiz gün saklar, son bir saatin olayını iki sayımın farkıyla, önceki günlerin saatlik ortalamasını sayacın geriye gitmediği aralıktan hesaplar. Bir saatten kısa geçmişte ortalama sıfır sayılır.

## Neden

- Sahip panelinin kutusu hata izleme ağına bağlı değildir; bağlamak paneli bütün sitelerin hatalarına açardı. Toplayıcı zaten kökle çalışır ve okuma klasörüne yalnız sayı yazar.
- Anahtar kutuya girdiden gider, komut satırında görünmez. Okuma anahtarı olayların içeriğini (kişisel veri taşıyabilen kısmı) okuyamaz, takım ve proje açamaz, değiştiremez, silemez; yerelde aynı görüntüyle ölçüldü.
- Bugsink'in kendi sayacı birikimlidir; fark almak olayların listesini okumaktan hem ucuz hem içeriksizdir.
- Sayaç araç yeniden kurulunca sıfırlanır: ortalama yalnız kesintisiz aralıktan hesaplanır, son saat geriye giderse kontrol ölçülemez olur (yanlış alarm vermez).

## Düşünülen diğer yollar

- **Sahip panelinin Bugsink'e doğrudan sorması.** Seçilmedi: panelin hata izleme ağına bağlanması gerekirdi.
- **Tam yetkili yönetim anahtarını kullanmak.** Seçilmedi: toplayıcının beş dakikada bir yazabilen anahtarla çalışması gereksiz yetkidir.
- **Olayların listesini saymak.** Seçilmedi: olay okuma yeteneği hatanın içeriğini açar.
- **Yeni sitede ortalamayı beklemek (bir günlük geçmiş gelene kadar ölçmemek).** Seçilmedi: yeni sitenin ilk saatlerindeki patlama tam da görülmesi gerekendir; bir saatlik geçmiş yeter, eşik 20 olayla küçük dalgalanmada susar.

## Sonuçları

- Aracın atıp saymadığı olay (sınırı aşan, karar 0255) artışa girmez. Sınırı dolduran sel bile 5 dakikada 200 olayla eşiği çoktan geçer.
- Sorunun kimliği uyarıda aracın içindeki adresle yazılır; araç yalnız SSH tüneliyle açılır (`pnpm hata-izleme-ac`).
- Okuma anahtarı yoksa toplayıcı hata bölümünü "eksik" yazar ve kontrol ölçülemez olur; sunucu denetimi anahtarın varlığını ölçer.
- Karar 0253'ün "satıştaki mağazada yeni sürümden sonra ilk kez görülen hata" maddesi bu ölçümle yapılmadı (kart 0450).
