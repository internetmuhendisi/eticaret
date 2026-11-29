# 0367 · Yasal sayfaların, onayların ve çerez bandının taslağı

## Amaç

Bu bölümde vitrine yasal sayfalar ve çerez onay bandı, panele yasal metinler ekranı, müşteri ayrıntısına onay geçmişi gelecek. Onaylanan taslaklarda (karar 0132, 0145, 0157, 0185) bunların hiçbiri yok ya da yalnız yer tutucu olarak var. Ekran kartları kendi görüntülerini taslakla yan yana koyacağı için önce taslak çizilir ve onaylanır (kart 0346 ile aynı yol). Davranışlar da ürün kararıdır, kod yazılmadan kararlaştırılır.

Bölüm: Açılış (on yedinci bölüm). Bölümün yasal kartlarının ilki; 0063, 0368, 0369, 0370 ve 0371 bundan sonra gelir.

## Olmazsa olmazlar

- Canlı Çarşı'nın değerleriyle, var olan taslaklarla aynı düzende (`planlar/tasarim-yonu/yasal.html`) telefon ve bilgisayar genişliğinde, açık ve koyu temada şunlar çizilir:
  - Vitrinde yasal sayfa (mesafeli satış sözleşmesi, ön bilgilendirme formu, KVKK aydınlatma metni, çerez politikası, iade koşulları; üyelik sözleşmesi 0063'ün kararına göre), sayfanın başında "son güncelleme" ve alt kısımdaki bağlantıları.
  - Çerez onay bandı: ilk ziyaret, "Ayarlar" penceresi (zorunlu, ölçüm, pazarlama grupları), seçimden sonra bandın kalkması ve alt kısımdan yeniden açılması.
  - Ödeme adımında sözleşme pencereleri (siparişin bilgileriyle dolu gerçek metin) ve kayıt formundaki onay kutuları.
  - Hesap bilgilerinde pazarlama izni (var olan, karar 0149) ve izin metninin bağlantısı.
  - Panelde Yasal metinler ekranı: liste (metin, sürüm, son değişiklik, şablondan mı değiştirilmiş mi), düzenleme (biçimli metin, mağaza bilgisinden dolan alanlar, şablona dönüş, "hukukçunuza onaylatın" uyarısı), sürüm geçmişi ve eski bir sürümün okunması.
  - Panelde müşteri ayrıntısında onay geçmişi (hangi metin, hangi sürüm, ne zaman, verildi ya da geri alındı) ve siparişin onayları.
  - Panelde ölçüm kodu alanı (Analytics, Meta kimlikleri).
- İçerik Toprak Atölye'nin uydurma satıcı bilgilerinden ve demo1'den gelir; şablon metnin hukukçu onayından geçmediği taslakta da yazar.
- Ürün kararı gereken yerler taslakta seçenek olarak gösterilir ve kullanıcıya sorulur; en az:
  - Bandın yeri ve "Reddet"in "Kabul et" kadar görünür olup olmadığı; bandın sayfayı kapatıp kapatmadığı.
  - Çerez grupları (zorunlu, ölçüm, pazarlama) ve seçimin ne kadar saklandığı, ne zaman yeniden sorulduğu (politika değişince mi).
  - Video oynatıcısının (karar 0073, basınca yüklenir) çerez onayına bağlı olup olmadığı.
  - Mağaza sahibinin metni serbestçe mi değiştirdiği, yoksa yalnız belirli boşlukları mı doldurduğu.
  - Metin değişince var olan üyelerin yeniden onay verip vermediği.
  - Ön bilgilendirme formunun onay kutusuyla mı yalnız gösterilerek mi alındığı (0063'te hukukçuya sorulan soruyla birlikte).
- Siteden siteye değişebilecek davranış karar olarak sorulmaz; varsayılanıyla site ayarı olarak önerilir ve Toprak Atölye için önerilen değer söylenir (`CLAUDE.md`, Roller). En az: çerez bandının açık olup olmadığı (ölçüm kodu yokken bandın gerekip gerekmediği), mağaza sahibinin yasal metinleri değiştirip değiştiremeyeceği.

## Sınırlar

- Ürün kodu yazılmaz. Taslak kaynak değil, karşılaştırma ölçüsüdür (karar 0075).
- Var olan taslaklar değişmez.
- Metinlerin kendisi 0063'ün işidir; taslakta kısaltılmış örnek metin durur.

## Bitti sayılır

- Listelenen her ekran ve hâl taslakta iki genişlikte ve iki temada var.
- Taslak sayfa hatası, yana kayma ve axe taraması (WCAG 2.2 AA) olmadan açılıyor; basılan alanlar gerçek vitrin ve panelle aynı ölçüde.
- Kullanıcı taslağı onayladı, ürün kararları bir karar kaydına yazıldı, önerilen site ayarları `planlar/site-ayarlari.md` tablosuna girdi.

## Sonuç (2026-11-30)

- **Taslak.** `planlar/tasarim-yonu/yasal.html`. Stiller ve ortak yardımcılar `panel-3.html`'den, form parçaları `panel.html`'den aynen alındı; o dosyalar değişmedi. Mağaza Toprak Atölye (uydurma satıcı bilgileri, demo1 görselleri).
  - Vitrin: yedi yasal sayfa (mesafeli satış, ön bilgilendirme, KVKK aydınlatma, çerez politikası, iade koşulları, üyelik sözleşmesi, ticari ileti izni), çerez bandı (ilk ziyaret, ayarlar, seçimden sonra, ürün videosu), ödemede sözleşme penceresi ve onaylar, kayıt formu, Hesabım'daki izin.
  - Panel: Yasal metinler (liste, listede boş bilgi, düzenleme, düzenlemede boş bilgi, sürüm geçmişi, eski sürüm), müşterinin onayları (liste, onaylanan metin), Çerezler ve ölçüm (kimlik yok, var, hatalı).
  - Ölçüm kodu alanı taslakta Çerezler ve ölçüm ekranındadır; kart 0370 onu kullanır.
- **Kararlar (2026-11-30), karar 0215.** Kullanıcı önerilen seçeneklerin hepsini onayladı:
  - Çerez bandı altta şerit, sayfayı kapatmaz; "Reddet" "Kabul et" ile eşit; gruplar zorunlu, ölçüm, pazarlama; seçim 12 ay, politika değişince yeniden sorulur.
  - Ürün videosu basınca yüklenir, izin sorulmaz. Ön bilgilendirme onay kutusuyla alınır. Üyelik sözleşmesi kalır (`temel-paket.md`'nin Yasal satırına eklendi, ticari ileti izni metniyle birlikte).
  - Mağaza sahibi metni serbestçe değiştirir, mağaza bilgileri "Bilgi ekle" alanlarıyla dolar. Metin değişince yeni sürüm sonraki işlemden geçerlidir, üyeler yeniden onaylamaz. Yasal metinler menüde Ayarlar grubunda.
  - Site ayarları `planlar/site-ayarlari.md`'de: çerez bandı (varsayılan ölçüm kimliği varken açık; Örnek Mağaza ve Toprak Atölye aynı), mağaza sahibi yasal metinleri değiştirebilir (varsayılan açık; Örnek Mağaza ve Toprak Atölye açık).
- **Ölçümler.** Her ekran ve hâl, her kararın her değeriyle, iki temada ve iki genişlikte gerçek tarayıcıda açıldı: 476 ölçüm. Sayfa hatası, yüklenmeyen görsel, yana kayma ve axe taraması (WCAG 2.2 AA) temiz. İçerikteki her düğme, anahtar ve seçenek en az 44 px. Ölçüm betiği `sunucu/olusan/taslak-0367.mts`'tir, kayda girmez.
  - Alt kısmın bağlantıları öteki taslaklardaki gibi 32 px'tir, ölçülmedi; gerçek vitrinde 44 px (kart 0191).
  - İlk ölçüm, koyu temada müşterinin onaylarındaki "Sürüm" bağlantılarının kontrast ihlalini buldu: bağlantılar yazı renginde ve kalın yapıldı.
  - Kayıt öncesi denetim taslağı da denetler: kullanılmayan ortak yardımcılar (sepet sayılı üst kısım, boş hâl, iki pencere ve radyo yardımcısı) çıkarıldı, stil sırasında `panel-3.html`'deki gibi gerekçeli muafiyet yazıldı.
  - Görüntüler gözden geçirilirken dört sorun bulundu ve düzeltildi: çerez ayarları penceresinde metnin altındaki boşluk (bant için yazılan esneme kuralı pencereye de uygulanıyordu), "Mağaza bilgilerinden" kartında dar sütunda dört satıra bölünen değerler, ipucunun kutulara "mavi" demesi, zorunlu grubun anahtar yazısının üç satıra bölünmesi. Ayrıca menüde Demolar'ın ikonu eksikti, eklendi.

## Durum

yapılacak
