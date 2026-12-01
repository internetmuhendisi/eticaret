# 0389 · Trendyol siparişlerinin panele düşmesi

## Amaç

Trendyol'da verilen sipariş mağazanın panelinde görünür ve sitenin stoğunu düşürür. Aynı anda biri sitede, biri Trendyol'da iki sipariş gelirse son ürün iki kez satılmaz. Böyle bir durum olursa panelde açıkça görünür.

Bölüm: Dış dünyaya bağlanmak. Önce 0388 bitmiş olmalı.

## Olmazsa olmazlar

- **Çekme.** Trendyol'un sipariş paketleri zamanlı işle, belirli aralıkla çekilir. Trendyol'un bildirim (webhook) desteği belgede varsa, imzalı ve doğrulanmış bildirim çekmeyi hızlandırır; tek başına güvenilmez.
- **Tek kez.** Aynı paket iki kez gelse de, aynı anda iki işte işlense de bir kez işlenir. Paket numarasıyla tekil indeks ve kilit, sıra kurularak test edilir.
- **Stok.** Sipariş stoğu çekirdeğin `stokDus`'uyla, sitenin siparişiyle aynı kilit ve kurallarla düşürür. Stok yetmezse:
  - Sipariş yine panele düşer ama "stok yetmedi" işaretiyle.
  - Yönetici bildirim alır.
  - Trendyol'a stoğu 0 gider.
  - Ne yapılacağı (Trendyol'da iptal) mağaza sahibine bırakılır ya da 0384'ün kararıyla yapılır.
- **Yarış.** Sitede ödeme sürerken Trendyol'dan gelen sipariş başka oturumların süresi dolmamış ayırmalarını saygıyla görür (karar 0141).
- **Kayıt.** Trendyol siparişi çekirdeğin siparişi olarak mı, ayrı kayıt olarak mı tutulur? Bu planda kararlaştırılır.
  - Siparişin kaynağı (site, panel, Trendyol) kayda girer ve listede süzülür.
  - Tutarlar Trendyol'un gönderdiği değerlerle saklanır. Raporlarda kaynağın nasıl sayılacağı planda yazılır.
- **Kişisel veri.** Trendyol'un verdiği müşteri bilgisi yalnız gerektiği kadar saklanır ve sipariş verisinin saklama süresine uyar. Aydınlatma metnine etkisi `planlar/yasal-sorular.md`'ye yazılır.
- **İptal.** Trendyol'da iptal edilen sipariş panelde iptal olur ve yalnız o siparişin düşürdüğü stok geri gelir (iş kuralları).
- **E-posta.** Trendyol siparişinin müşterisine sitenin e-postalarının gidip gitmeyeceği 0384'ün kararıyla. Yöneticiye yeni sipariş bildirimi gider.
- **Ekran.** Sipariş listesinde kaynak işareti ve süzgeci, ayrıntıda Trendyol paket numarası ve durumu, taslağa göre (0384), klavyeyle. Ekran görüntüsü taslakla yan yana konur, farklar düzeltilir.
- **Mağaza durmasın.** Trendyol kapalıyken çekme iş olarak bekler, sitenin siparişi etkilenmez.

## Sınırlar

- Trendyol siparişinin hazırlanması, faturası ve kargosu 0390'dadır.
- Trendyol müşterisi sitede hesap sahibi yapılmaz.

## Bitti sayılır

- Gerçek veritabanı ve sahte Trendyol ile test edildi:
  - siparişin panele düşüp stoğu düşürmesi;
  - aynı paketin iki kez ve aynı anda iki işte bir kez işlenmesi (sıra kurularak);
  - son ürüne aynı anda gelen site ve Trendyol siparişinde stoğun eksiye inmemesi ve "stok yetmedi" işareti (sıra kurularak);
  - süresi dolmamış ayırmaya saygı;
  - Trendyol'da iptal ve stoğun dönmesi;
  - yönetici bildirimi;
  - kişisel veri temizliği;
  - Trendyol kapalıyken işin beklemesi;
  - kapalı eklenti;
  - iki site.
- Her yeni denetim bilerek bozulunca kırmızıya düşüyor.
- Tarayıcıda klavyeyle Trendyol siparişini süzme ve ayrıntısı, iki renkte ve üç genişlikte tarama.
- Taslakla karşılaştırma yapıldı.
- Bağımsız kontrol yapıldı.

## Durum

yapılacak
