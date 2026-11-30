# 0369 · Ödeme ve kayıttaki onayların gerçek metinlere bağlanması

## Amaç

Ödeme adımındaki ön bilgilendirme ve mesafeli satış pencereleri bugün siparişin bilgileriyle dolan yer tutucu şablonu gösterir (kart 0213); kayıt formundaki kutular yer tutucu sayfalara bağlıdır (karar 0051). Bunlar 0063'ün metinlerine ve 0368'in sürümlerine bağlanmalıdır.

Bölüm: Açılış (on yedinci bölüm). Önce 0063 ve 0368 bitmiş olmalı.

## Olmazsa olmazlar

- Ödeme adımının iki penceresi yasal metnin yürürlükteki sürümünü siparişin bilgileriyle (ürünler, tutarlar, vergi, kargo, teslim süresi, ödeme yöntemi, satıcı bilgileri, müşterinin bilgileri) doldurarak gösterir; onay o sürümle yazılır (siparişte ve kartla ödemenin oturumunda).
- Kayıt formu, bülten formu ve stoğa gelince haber ver formundaki bağlantılar yasal sayfalara gider.
- Panelden elle siparişte (kart 0236) yöneticinin beyanı aynı sürümle yazılır.
- Müşteriye sözleşmenin kalıcı veri saklayıcısıyla iletilmesi: sipariş alındı e-postasında metnin ya da bağlantısının olup olmayacağı hukukçu sorusu olarak 0063'e yazılır, seçilen yol uygulanır.
- Siparişin ayrıntısında (panel ve müşteri) onaylanan metin okunabilir.
- Gerçek veritabanıyla testler; ödeme adımının tarayıcı testi pencerede gerçek metni ve doğru sürümü ölçer; taslakla karşılaştırma.

- Kart 0368'den not (karar 0217): siparişin onayları yasal metnin sürümünün kimliğini ve mağaza bilgileriyle dolu metnin kopyasını `onayMetniniKaydet`'in yolundan yazar (`yasal_metin_kopyalari`); siparişe özgü bilgiler (alıcı, ürünler, tutarlar) kopyaya girmez, siparişin saklanan verisinden okunurken eklenir. Ödeme oturumunun onaylarında kopyanın alanı açılır.

## Sınırlar

- Ödeme adımının düzeni değişmez (karar 0132).
- Gerçek ödeme denenmez.

## Bitti sayılır

- Ödemede ve kayıtta görülen metin ile kaydedilen sürüm aynı (testte).
- Metin değişince yeni sipariş yeni sürümle, eski sipariş eski metinle görünüyor.
- Yer tutucu sayfaya giden hiçbir bağlantı kalmadı (tarama testte).

## Durum

yapılacak
