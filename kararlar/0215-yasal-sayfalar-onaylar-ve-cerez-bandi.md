# 0215 · Yasal sayfaların, onayların ve çerez bandının ürün kararları

## Tarih

2026-11-30

## Karar

Yasal sayfaların, onayların ve çerez bandının taslağı `planlar/tasarim-yonu/yasal.html` dosyasıdır (kart 0367). Canlı Çarşı yönünde (karar 0075), panel taslaklarının (karar 0157, 0185, 0204) stilleri ve yardımcılarıyla şunları çizer:

- **Vitrin:** yedi yasal metnin sayfası (mesafeli satış sözleşmesi, ön bilgilendirme formu, KVKK aydınlatma metni, çerez politikası, iade koşulları, üyelik sözleşmesi, ticari ileti izni), çerez bandı (ilk ziyaret, ayarlar penceresi, seçimden sonra, ürün videosu), ödemede sözleşme penceresi ve onaylar, kayıt formu, Hesabım'daki izin.
- **Panel:** Yasal metinler ekranı (liste, düzenleme, boş bilgi uyarısı, sürüm geçmişi, eski sürüm), müşteri ayrıntısında onay geçmişi, Çerezler ve ölçüm ekranı.

İçerik Toprak Atölye'nin uydurma bilgileriyledir; metinler kısaltılmış örnektir. Kullanıcı taslağı onayladı. Ekran kartları (0063, 0368, 0369, 0370, 0371) kendi görüntülerini bu taslakla karşılaştırır.

Kullanıcının kararları (hepsi önerilen seçenek):

| Soru | Karar |
|---|---|
| Çerez bandının yeri | Sayfanın altında şerit; sayfayı kapatmaz. Ziyaretçi seçmeden gezebilir; seçmezse ölçüm ve pazarlama çerezi yüklenmez. |
| "Reddet" | "Kabul et" ile aynı görünüşte ve aynı yerde. "Ayarlar" ayrı düğmedir. |
| Çerez grupları | Zorunlu (her zaman açık), ölçüm, pazarlama. |
| Seçimin saklanması | 12 ay. Çerez politikası yeni sürümle değişince yeniden sorulur. Alt kısımdaki "Çerez tercihleri" ayarlar penceresini yeniden açar. |
| Ürün videosu | Bugünkü gibi yalnız oynata basınca yüklenir (karar 0073); ayrıca çerez izni sorulmaz. Çerez politikası video sitelerini anar. Hukukçu sorusu olarak kart 0063'e yazılır. |
| Ön bilgilendirme formu | Ödemede onay kutusuyla alınır (bugünkü gibi). |
| Üyelik sözleşmesi | Kalır; temel paketin Yasal satırına eklenir. Kayıtta onay kutusuyla alınır. |
| Mağaza sahibi metni | Serbestçe değiştirir. Mağaza bilgileri (unvan, adres, iletişim, vergi bilgileri) ve ayarlar (kargoya verme süresi, iade süresi, iade kargosu) metne "Bilgi ekle" ile konan alanlardır, her yayında güncel değerle dolar. Boş kalan bilgi panelde uyarılır. "Şablona dön" yeni sürüm yayınlar. |
| Metin değişince | Yeni sürüm sonraki işlemden (sipariş, kayıt, izin değişikliği) geçerlidir. Üyeler yeniden onaylamaz; eski onaylar eski metni gösterir. Her sürüm değişmeden saklanır. |
| Yasal metinlerin menüdeki yeri | Ayarlar grubunda, Mağaza bilgileri'nin altında. Çerezler ve ölçüm de Ayarlar grubundadır. |

Taslağın bunlardan çıkan öteki yerleri: KVKK aydınlatma metni kayıtta ve ödemede onay kutusu değil bilgi satırıdır (açık rıza gerekiyorsa kart 0063'teki hukukçu sorusuyla değişir); ticari ileti izni kendi metnine bağlanan isteğe bağlı kutudur, Hesabım'da ne zaman verildiği ya da geri alındığı yazar; müşteri ayrıntısında onay geçmişi her satırı metnin sürümüyle gösterir; ölçüm kodu alanına yalnız aracın kimliği yazılır, betik yapıştırılmaz; "hukukçu onayından geçmemiş şablon" uyarısı yalnız panelde görünür.

Site ayarı olarak önerilenler (`planlar/site-ayarlari.md`): çerez bandı (varsayılan "ölçüm kimliği varken açık", Örnek Mağaza ve Toprak Atölye aynı), mağaza sahibi yasal metinleri değiştirebilir (varsayılan açık, Örnek Mağaza ve Toprak Atölye açık).

## Neden

Kullanıcı taslağı görüp önerilen seçeneklerin hepsini onayladı. Gerekçeler:

- Kabul etmek reddetmekten kolay olmamalı; sayfayı kapatan bant ziyaretçiyi seçmeye zorlar.
- Ölçüm kodu yokken bant gereksizdir; bant yalnız onay gerektiren bir araç varken çıkar.
- Mağaza bilgilerinden dolan alanlar, mağaza sahibi bilgisini değiştirince metnin elle güncellenmesini gerektirmez.
- Üyelerin her metin değişikliğinde yeniden onaylaması işlem akışını keser; onay işlemle birlikte o anki sürümle alındığı için eski işlem eski metni gösterir.

## Düşünülen diğer yollar

- Ortada, seçilene kadar sayfayı kapatan çerez penceresi: seçilmedi, ziyaretçiyi durdurur.
- "Reddet"in yalnız ayarlarda olması: seçilmedi, reddetmeyi zorlaştırır.
- Yalnız zorunlu ve ölçüm grupları: seçilmedi, reklam ölçümü (Meta) ayrı izin ister.
- 6 ay saklama: seçilmedi; 12 ay ve politika değişince yeniden sorma ziyaretçiyi daha az rahatsız eder.
- Ürün videosunun pazarlama iznine bağlanması: seçilmedi, oynata basmak ziyaretçinin kendi isteğidir.
- Ön bilgilendirmenin yalnız gösterilmesi: seçilmedi, bugünkü onay kutusu kalır.
- Üyelik sözleşmesinin kaldırılması: seçilmedi.
- Mağaza sahibinin yalnız bilgileri doldurması: seçilmedi; metni değiştirme isteği site ayarıyla kapatılabilir.
- Üyelerin girişte yeniden onaylaması: seçilmedi.
- Yasal metinlerin İçerik grubunda olması: seçilmedi; metinler mağaza bilgileriyle dolar ve satışa açılışın parçasıdır.

## Sonuçları

- Metinler hukukçu onayından geçmemiş şablondur; doğruluğu mağaza sahibinin hukukçusuna bağlıdır (kart 0063).
- Mağaza sahibi metni serbestçe değiştirebildiği için yanlış bir değişiklik mümkündür; her sürüm ve kimin yayınladığı saklanır, "Şablona dön" vardır.
- Çerez bandı ve ölçüm kodu alanı yeni bir vitrin parçasıdır; vitrinin kod sınırı (karar 0152) ve hız ölçümü bandla da yeşil kalmalıdır (kart 0370).
- Onay satırları metnin sürümüne bağlanır; metnin kendisi sürüm sürüm saklanır (kart 0368).
