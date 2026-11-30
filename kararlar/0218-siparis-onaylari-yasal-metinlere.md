# 0218 · Siparişin onayları yasal metinlere bağlanır, sözleşme e-postayla iletilir

## Tarih

2026-11-30

## Karar

Ödeme adımındaki ön bilgilendirme formu ve mesafeli satış sözleşmesi yasal metinlerin (karar 0216, 0217) geçerli sürümünü gösterir (kart 0369):

- Pencere metni mağaza bilgileriyle dolu gösterir; altında siparişin bilgileri durur (ürünler, adet ve tutar tablosu, sepetin özeti: ara toplam, kupon, kargo, vergi, toplam; alıcı ve ödeme yöntemi). Satıcı bilgileri ve teslim süresi metnin içindedir. Siparişe özgü bilgiler metnin kopyasına yazılmaz, siparişin saklanan verisinden gösterilir.
- Onay sürümün kimliğiyle ve onay anında gösterilen dolu metnin kopyasıyla (`yasal_metin_kopyalari`) yazılır: ödeme oturumunda, siparişte, kartla ödemenin oturumunda ve panelden elle siparişte (yöneticinin beyanı). Yazım `yasalMetinKopyasiniKaydet` ile, müşterinin onaylarıyla aynı yoldandır.
- Tarayıcı pencerede gördüğü iki metnin özetini (SHA-256) gönderir (`gorulenMetinler`). Sunucu yazacağı kopyanın özetiyle karşılaştırır; metin ya da mağaza bilgisi sayfa açıldıktan sonra değiştiyse onay durur (`metin-degisti`), onay kutuları boşalır, sayfa yeni metni alır.
- Sipariş alındı e-postası iki metnin tamamını, onaylanan kopyadan, kendi bloğuyla (`belge`) taşır: müşterinin kalıcı veri saklayıcısı bu e-postadır (kullanıcı kararı). Metinler siparişin ayrıntısında (hesapta, takipte ve panelde) pencerede okunur.
- Panelin sürüm geçmişi bir sürümün onay sayısına o sürümle verilmiş siparişleri de katar; panelden girilen siparişte yöneticinin beyanı sayılmaz. Elle siparişin e-postası metinleri "kabul ettiğiniz" diye değil "siparişinize ait" diye iletir.
- Kayıt formu metni göstermez, sayfasına bağlantı verir: üyelik sözleşmesi ve KVKK aydınlatma satırı kayıt anındaki geçerli sürümle ve vitrinin gösterdiği dolu metnin kopyasıyla yazılır (karar 0215: yeni sürüm sonraki işlemden geçerlidir). Kayıtta görülen özet karşılaştırılmaz: müşteri bağlantıyı açmış olsa da hangi anda okuduğu bilinemez.

## Neden

- Kullanıcı sözleşmenin e-postada metnin kendisiyle iletilmesini seçti: müşterinin posta kutusunda değişmeden kalır, siteye ulaşamasa da okunur.
- Sürüm kimliği metnin hangi sürümüne onay verildiğini söyler ama mağaza bilgileri sürüm değişmeden de değişebilir. Kopyanın özeti müşterinin gördüğü metinle kaydedilenin birebir aynı olduğunu garanti eder.
- Siparişe özgü bilgiler kopyaya girmez: aynı sürümün aynı dolu hâli bütün siparişlerde tek kopyadır (karar 0217), siparişin bilgileri zaten saklanır ve değişmez.

## Düşünülen diğer yollar

- E-postada yalnız siparişe özel sayfanın bağlantısı: seçilmedi; müşteri sayfaya ulaşamazsa metne de ulaşamaz.
- E-postaya PDF eki: seçilmedi; PDF üretmek yeni bir parça ve daha uzun iş, metin e-postanın içinde aynı kalıcılıktadır.
- Yalnız sürüm kimliğini karşılaştırmak: seçilmedi; mağaza bilgisi sürüm değişmeden değişince müşterinin gördüğü metin kopyadan ayrışırdı.
- Görülen özetin uçta zorunlu olması: seçilmedi; `gorulenToplam` gibi isteğe bağlıdır, ödeme formu her zaman gönderir. Ucu doğrudan çağıran (ödeme formu dışında bir istemci) karşılaştırmasız onay verebilir; onay yine geçerli sürümle ve kopyayla yazılır.
- Metni sipariş bilgileriyle doldurup ayrı kopya saklamak: seçilmedi; kişisel bilgi taşıyan kopya kişisel veri temizliğinde ayrıca silinmek zorunda kalırdı.

## Sonuçları

- Sipariş alındı e-postası uzar (iki metin). Kuyruktaki e-posta verisi metinleri de taşır.
- Ödeme sayfası iki metni sayfanın verisinde taşır; tarayıcı koduna yalnız pencere ve tablo parçası eklenir.
- Kart 0369'dan önceki siparişlerin onaylarında kopya yoktur (sürüm "taslak-1"); ayrıntıda metin bölümü görünmez.
- Şablonu olmayan ülkede onay "sablon-yok" sürümüyle, kopyasız yazılır; pencere metnin hazır olmadığını söyler.
