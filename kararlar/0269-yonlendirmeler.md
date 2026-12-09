# 0269 · Elle yönlendirmeler ve kaldırılan ürünün adresi

## Tarih

2026-12-09

## Karar

Kart 0472, karar 0266'nın ürün kararlarının uygulaması.

- **Eşleşme (kullanıcı kararı):** yalnız yol. Harf büyüklüğü ve sondaki "/" fark etmez, yüzde kodları çözülür, Unicode birleşik biçime getirilir (`yolAnahtari`, `cekirdek/moduller/gorunurluk/yonlendirme-yolu.ts`). Ziyaretçinin sorgusu yeni adrese taşınır; kaynak sorgu taşıyamaz.
- **Kim değiştirir (kullanıcı kararı):** mağaza sahibi ve içerik editörü (`yonlendirme.degistir`); görevli görür (`yonlendirme.gor`).
- **Hedef:** bir kayıt (tür ve kimlikle: kaydın adı değişse de bugünkü adresine) ya da sitenin bir yolu (sorgulu olabilir). Kaydın sayfasının sorgusuz yolu verilirse kayda çevrilir. Panel, kapı, geliştirme ve Next.js'in dosyaları hedef olamaz; dış site hedef olamaz.
- **Kaynak olamayanlar:** ana sayfa, sitenin kendi sayfalarının kökleri (`ayrilmisYolKokleri`; testi uygulamanın adres klasörleriyle karşılaştırır), blogun listesi, bugün açılan kaydın adresi (hata kaydın adıyla), ad değişince yönlenen eski adres, başka elle yönlendirmenin kaynağı.
- **Zincir ve döngü:** zincir tek adıma indirilir: hedef başka bir yönlendirmenin kaynağıysa onun hedefi yazılır, hedefin sorgusu eklenerek; yeni kaynağa giden yönlendirmeler yeni hedefe çevrilir, kendi sorgularıyla (değişiklik kaydına yan etki olarak girer). Kaynağın kendisine dönen hedef `dongu` ile reddedilir. Hedef çözülürken vitrinin sırası uygulanır: hedefin yolu bugün açılan bir kaydın ya da yönlenen eski adresin yoluysa kayıt kazanır, o yolu kaynak alan (etkisiz) elle yönlendirme zincire girmez. Kısalmış yönlendirme sonradan değişen ara yönlendirmeyi izlemez (A → B varken C → A, C → B yazılır; A'nın hedefi D olsa da C B'ye gider).
- **Yolun biçimi:** "." ve ".." adımları (kodlanmışı da) ve ters eğik çizgi kaynakta ve hedefte reddedilir: tarayıcı yolu kısaltır, "/a/../yonetim" panele gider.
- **Sıra:** bugün açılan kayıt, ad değişince oluşan eski adres (karar 0103, 0193), elle yönlendirme, kaldırılan ürün (410), bulunamadı. Kaynak sonradan açılan bir kaydın adresi ya da bir kaydın yönlenen eski adresi olursa kayıt kazanır; panel satırı "yönlendirme çalışmıyor" der. Ara katman da sayfa da adres adını küçük harfle eşleştirir.
- **Ara katman:** yönlendirme ve 410 ara katmandadır (`cekirdek/uygulama/proxy.ts`). Elle yönlendirme tablosu süreçte tutulur (`yonlendirme-onbellegi.ts`): servis yazınca boşalır, başka süreç yazdıysa en geç bir dakikada yeniden okunur. Veritabanına yalnız tablo okunurken, eşleşen adreste kaydı sorarken ve ürün sayfasında kaldırılan ürünü sorarken gidilir. Sitenin kendi sayfa köklerinde ve POST'ta hiç sorulmaz. Veritabanına ulaşılamazsa istek olduğu gibi geçer.
- **Kaldırılan ürün:** silinmiş ya da arşivdeki, sayfası bir kez açılmış (`urunler.ilk_yayin_zamani` geçmişte), demodan aktarılmış örnek olmayan ürün. Adresin ürünü adı bugün taşıyan silinmemiş ürün, yoksa adı en son bırakan (eski adresler). Ara katman aynı adrese 410 ile ürünün kimliğini taşıyan başlıkla geçer (dışarıdan gelen başlık silinir); sayfa başlığı yine kendisi doğrular. Öneriler kategorisinden dört ürün; kategorisi yoksa ya da görünen ürünü yoksa en yeni ürünler (kart "ana sayfanın ürünleri" diyordu; ana sayfanın düzeni mağazaya göre değişir, en yeniler her sitede vardır).
- **İlk yayın anı:** `ilk_yayin_zamani` yalnız tetikleyiciyle yazılır: yayında ya da gizli olunca o an, zamanlanmışta yayın zamanı; gelecekteki an yayın zamanından önce durum değişirse silinir. Geçmişteki an bir daha değişmez: alanı boşaltan ya da değiştiren güncellemede tetikleyici eski değeri korur. Var olan ürünlerde eklendiği an (zamanlanmışta yayın zamanı) sayılır; bugün arşivde olan, hiç yayınlanmamış eski ürün de yayınlanmış sayılır ve 410 alır (geçmişi bilinmez).
- **Sınır:** mağaza başına 2.000 (karar 0266), tek işlem kilidiyle.
- **Panel:** Vitrin › Yönlendirmeler, liste motoruyla; elle eklenen ve ad değişince oluşanlar tek listede, en yeni önce, arama adreste. Hedef seçimi kaydın türü ve kayıt aramasıyla ya da "Sitede bir adres" ile (taslaktaki tek birleşik alan yerine: kayıt araması türün ucunu kendisi seçer, karışık arama ucu yoktur).

## Neden

- Yol eşleşmesi kullanıcı kararıdır: eski sitelerin adresleri harf büyüklüğünde tutarsızdır, sorgu izleme parametreleri taşır.
- Ara katman, sayfalar arasında tek yer: yönlendirme sayfa çizilmeden yapılır; 410 kodu ancak ara katmanın yeniden yazmasıyla verilir (sayfa yalnız 404 verebilir, arama sınırının 429'uyla aynı yol).
- Tabloyu süreçte tutmak her vitrin isteğinde sorgu atmamak içindir; tablo küçüktür (2.000 satır).
- İlk yayın anı olmadan "hiç yayınlanmamış ürün 404" (karar 0266) ayırt edilemez.

## Düşünülen diğer yollar

- **Yönlendirmeyi yakalayıcı sayfada (`[...adres]`) yapmak:** yalnız bilinmeyen kökleri yakalardı; `/urun/<eski>` gibi kayıt yolları kendi sayfasına gider. Reddedildi.
- **Her istekte veritabanına sormak:** her vitrin sayfasına bir sorgu ekler. Reddedildi.
- **Kaldırılan ürünü kategoriye yönlendirmek:** karar 0266'da reddedildi (yumuşak bulunamadı).
- **Kaldırılan ürünün ilk yayınını değişiklik kaydından bulmak:** kayıt silinebilir ve demo yazımları kayda girmez. Reddedildi.

## Sonuçları

- Ürün sayfası isteği bir küçük sorgu daha atar (kaldırılan ürün; iki indeksli arama).
- Ara katman artık vitrin isteklerinde veritabanına gidebilir; veritabanı yokken istek geçer, hata kaydedilir.
- Başka süreçte yazılan yönlendirme en geç bir dakika sonra görünür.
- Bir kaydın adresini yönlendirmek için kaydın adresini değiştirmek gerekir; kaydın canlı adresi elle yönlendirilemez.
- Excel ile toplu yükleme yoktur (gerekirse ayrı kart).
