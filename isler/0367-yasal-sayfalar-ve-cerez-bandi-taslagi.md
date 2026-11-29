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

## Durum

yapılacak
