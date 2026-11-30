# 0371 · Pazarlama izni ve onay geçmişi

## Amaç

Pazarlama izni bugün kayıtta, ödemede ve Hesabım'da verilip geri alınabiliyor (kart 0033, 0213, 0237); her değişiklik metin sürümüyle yeni onay satırıdır. Eksikler: mağaza sahibi bir müşterinin izin geçmişini göremiyor, izin metni yasal metinlere bağlı değil, metin değişince eski onayın metni okunamıyor.

Bölüm: Açılış (on yedinci bölüm). Önce 0368 bitmiş olmalı (metin sürümleri).

## Olmazsa olmazlar

- Pazarlama izninin metni 0368'in sürümlü metinlerinden biridir; kutunun yanındaki bağlantı ona gider.
- Panelde müşteri ayrıntısında onay geçmişi taslağa göre: tür, sürüm, an, verildi ya da geri alındı, nereden (kayıt, ödeme, Hesabım, panel); sürüme basınca o günkü metin.
- Müşteri listesinin pazarlama izni süzgeci (kart 0271) en yeni onayı kullanmaya devam eder; geri alınan izin süzgeçte "yok"tur (testte).
- Üye olmayan müşterinin ödemedeki izni: nereye yazıldığı ve geri alma yolu hukukçu sorusu olarak 0063'e yazılır; bugünkü davranış (yalnız üyeye yazılır) değişecekse karar kaydı.
- Gerçek veritabanıyla testler; taslakla karşılaştırma.

- Kart 0368'den not (karar 0217): onay geçmişinde eski onayın metni `onayinMetni` ile onayın kopyasından aynen okunur (kart 0368'den önceki onaylarda kopya yoktur); sürüm sırası `yasal_metin_surumleri`'nden.

## Sınırlar

- Pazarlama e-postası gönderilmez; doğrulanmamış adres kuralı (kart 0064) ve İleti Yönetim Sistemi bağlantısı toplu e-posta işiyle gelir.
- Çerez onayı 0370'in işidir.

## Bitti sayılır

- Mağaza sahibi Toprak Atölye'de bir müşterinin izin geçmişini ve eski metni görüyor (tarayıcı testinde).
- Geri alınan iznin süzgeçte ve geçmişte doğru göründüğü testte, bozulunca kırmızı.

## Durum

yapılacak
