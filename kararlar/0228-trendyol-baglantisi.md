# 0228 · Trendyol bağlantısının ürün kararları

## Tarih

2026-12-01

## Karar

Trendyol bağlantısı (eklenti `trendyol-baglantisi`, bölüm 18) ve hatalı işler ekranı (kart 0059) taslaktaki gibi yapılır (`planlar/tasarim-yonu/trendyol.html`, kart 0384). Kullanıcı önerilerin hepsini onayladı:

- **Siparişler:** Trendyol siparişleri sitenin siparişleriyle aynı listede durur. Satırda "Trendyol" işareti olur, "Kaynak" süzgeciyle ayrılır (site, panel, Trendyol). Numara sitenin sırasından verilir; Trendyol'un sipariş ve paket numarası ayrıntıda görünür ve aranabilir.
- **Fiyat:** Trendyol fiyatı sitedeki satış ve indirimli fiyata eklenen yüzde farktır. Fark site ayarıdır, 0 sitedeki fiyattır. Ürün başına ayrı Trendyol fiyatı yoktur.
- **Müşteri e-postaları:** Trendyol siparişinin müşterisine sitenin e-postaları gitmez, müşteriye Trendyol bildirir. Yöneticiye yeni sipariş bildirimi gider.
- **Stoğu yetmeyen Trendyol siparişi:** Sipariş panele yine düşer, stok eksiye inmez. Sipariş "Bakılması gereken" sekmesine girer ve yöneticiye bildirilir. Kararı mağaza sahibi verir: ya Trendyol'a "tedarik edilemedi" bildirir ya da stoğu düzeltip siparişi hazırlar. Kendiliğinden bildirim yapılmaz.
- **Kategori:** Trendyol kategorisi mağaza kategorisi başına seçilir. Ürün ekranında bir ürüne ayrı Trendyol kategorisi seçilebilir. Yalnız en alt kategori seçilebilir (Trendyol'un kuralı).
- **Özellik eşleştirme:** Varyant özellikleri (renk, beden) ürünün seçenekleriyle eşleşir, ötekiler mağazanın özelliğiyle ya da sabit değerle eşleşir. Eksik zorunlu eşleştirmeyle de kaydedilebilir; o kategorinin ürünleri "Gönderilemez" olur ve nedeni yazılır.
- **Menü:** Trendyol, menüde Satış grubunda yer alır. Durum, kategori eşleştirme, marka eşleştirme ve ayarlar aynı sayfada sekmelerdir. Ürün listesinde Trendyol sütunu, süzgeci ve toplu "Trendyol'a gönder" olur.
- **Hatalı işler:** Hatalı işleri yalnız mağaza sahibi görür (yeni izin, tam yetkili rolde). Ekran Ayarlar grubundadır. Hatalı işler 30 gün saklanır. İşin içeriği (müşterinin e-postası gibi) ekranda gösterilmez. Yeniden deneme ve silme değişiklik kaydına girer.
- **Anahtarlar:** Satıcı numarası, API anahtarı ve gizli anahtar panelde girilmez. Dışarıdan gelen gizli bilgi olarak sunucuya konur (karar 0142'nin yolu). Gerçek hesap yokken bağlantı resmî belgelere göre yazılır ve yerel sahte Trendyol'la denenir (kart 0385).

Site ayarları ve Örnek Mağaza değerleri `planlar/site-ayarlari.md`'de: gösterilmeyecek son ürün sayısı (1), sipariş alma sıklığı (5 dakika), yeni ürünlerin kendiliğinden gönderilmesi (kapalı), Trendyol fiyat farkı (%0), markası olmayan ürünlerin Trendyol markası (boş).

## Neden

- **Siparişler tek listede:** Mağaza sahibi tek kuyruktan hazırlar ve kargolar. Ayrı liste, raporların ve panonun iki kaynaktan toplanmasını gerektirirdi.
- **Yüzde fark:** Komisyon yüzünden Trendyol'da farklı fiyat istenir. Tek oran, her üründe ayrı bir fiyatı güncel tutmaktan kolaydır. Fiyatın kaynağı yine sitedir.
- **E-posta gitmez:** Trendyol müşteriye kendisi bildirir. İkinci e-posta karışıklık yaratır ve Trendyol'un verdiği adresi pazarlamaya açar.
- **Stok yetmeyen sipariş:** Kendiliğinden "tedarik edilemedi" bildirimi Trendyol'da satıcı puanını düşürebilir. Mağaza sahibinin elinde ürün olabilir. Stok iki kanalda tek yerde tutulsa da Trendyol stoğu ancak kendisine bildirilince öğrenir. Bu yüzden aynı anda iki kanaldan gelen siparişte son ürünün iki kez satılma riski sıfırlanamaz. Gösterilmeyecek son ürün sayısı bu riski azaltır.
- **Kategori başına, ürüne özel:** Örnek Mağaza'nın kategorileri geniş (Giyim), Trendyol'unkiler dar (Tişört). Yalnız kategori başına seçim, mağazayı Trendyol için kategori açmaya zorlardı.
- **Hatalı işleri yalnız mağaza sahibi görür:** İşler farklı konulardandır. Yeniden denemek ve silmek mağazanın bütününü etkiler.

## Düşünülen diğer yollar

- **Trendyol siparişleri Trendyol sayfasında ayrı liste:** Seçilmedi, nedenleri yukarıda.
- **Sitedeki fiyatın aynısı ya da ürün başına ayrı Trendyol fiyatı:** Fark ayarı 0 iken ilki zaten sağlanır. İkincisi her üründe ikinci bir fiyat bakımı ister.
- **Trendyol siparişine sitenin e-postaları:** Seçilmedi.
- **Stok yetmeyince kendiliğinden "tedarik edilemedi":** Seçilmedi, satıcı puanı riski yüzünden.
- **Yalnız kategori başına Trendyol kategorisi:** Seçilmedi.
- **Yeni "Satış kanalları" menü grubu:** Tek kanal varken gereksiz. Hepsiburada ve N11 gelince yeniden düşünülür.
- **Hatalı işleri işin konusunu görebilen herkesin görmesi, 90 gün saklama:** Seçilmedi.

## Sonuçları

- **Raporlar ve pano:** Siparişler tek listede olduğu için raporlar ve pano Trendyol siparişlerini de sayar. Kaynağa göre ayrım ileride rapor süzgeci ister.
- **Komisyon:** Trendyol'un komisyonu ve hakedişi panelde yoktur. Tutarlar Trendyol'un gönderdiği gibidir.
- **Fiyat farkı:** Tek orandır. Ürüne göre farklı komisyon oranı olan mağaza bunu karşılayamaz.
- **Kendi kategorisi:** Ürüne özel Trendyol kategorisi ürün ekranında bir alan daha demektir.
- **Belgelerden çıkan ve kartları etkileyen bilgiler** (developers.trendyol.com, 2026-12-01):
  - Sipariş bildirimi (webhook) imzalı değildir, kullanıcı adı ve şifre ya da anahtarla doğrulanır; çekme taraması asıl yoldur (kart 0389).
  - Stok ve fiyat isteği sonradan işlenir ve sonucu ayrıca sorulur. Aynı istek 15 dakika içinde tekrarlanamaz. Bir istekte en çok 1000 kalem, kalem başına en çok 20.000 stok gider (kart 0388).
  - Siparişle müşterinin kimlik numarası ve e-postası da gelir; saklanacak bilgi daraltılır (kart 0389).
  - Deneme ortamı ayrı hesap bilgileri ister ve sunucunun IP adresinin Trendyol çağrı merkezinden izin listesine eklenmesini gerektirir. Gerçek ortamda bu izin gerekmez (kart 0391).
  - Her istek `<Satıcı ID> - SelfIntegration` biçiminde bir User-Agent ister; uç başına 10 saniyede en çok 50 istek gider (kart 0385).
