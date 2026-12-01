# 0234 · Dış satış kanalının siparişi ve Trendyol siparişlerinin çekilmesi

## Tarih

2026-12-02

## Karar

Trendyol'da verilen sipariş çekirdeğin siparişi olarak kurulur (kart 0389, karar 0228'in uygulaması). Kayıt ayrı bir eklenti tablosunda tutulmaz: siparişler listesinde, ayrıntıda, raporlarda ve panoda sitenin siparişiyle birlikte durur. Kullanıcı iki şeyi onayladı: çekirdeğe genel bir "dış satış kanalı" yolu eklenir ve "Stok yetmedi" kartının iki düğmesi kart 0390'a kalır.

- **Çekirdeğin kanal siparişi** (`cekirdek/moduller/siparis/kanal.ts`, `kanalSiparisi(site).kur` ve `iptalEt`). Çekirdek kanalı tanımaz, yalnız kayıttaki kodu bilir (`siparisKanallari`: `trendyol` → `trendyol-baglantisi`).
  - Siparişin yeni alanları: `kaynak` (vitrin, panel ya da kanalın kodu), `kanal_numarasi` (kanal başına tekil), `stok_yetmedi`. Var olan panel siparişlerinin kaynağı geçmişlerinden "panel" yazılır.
  - Kanalın siparişinin ödeme oturumu, müşteri hesabı, e-postası ve onayları yoktur. Ödeme yöntemi "kanal"dır (`kanalOdemeYontemleri`), ödeme anı kanalın sipariş anıdır, sipariş "hazırlanıyor" kurulur. Veritabanının denetimi bu üçünü birlikte ister.
  - Tutarlar kanalın gönderdiği gibidir (vergi dahil). Vergi sitenin tablosuyla teslimat bölgesinden ayrılır (`hesapla`, vergi dahil giriş). Bölge bulunamazsa vergisiz yazılır, hata kaydedilir. Kargo "ücretsiz", tutarı 0'dır: kargo kanalındır.
  - Stok sitenin siparişiyle aynı yoldan düşer (`stokDus`). Kilit, "yeterliyse düş" ve süresi dolmamış ödeme ayırmalarının düşülmüş sayılması aynıdır. Yetmezse sipariş yine kurulur, stok düşmez, `stok_yetmedi` işaretlenir, geçmişe "stok-yetmedi" yazılır. Sipariş "Bakılması gereken"e düşer, yeni sipariş bildirimi bunu söyler. Ne yapılacağı mağaza sahibinindir (karar 0228). Trendyol'a stoğun 0 gitmesi 0388'in eşitlemesindendir.
  - Aynı kanal numarası bir kez kurulur: kanal ve numarayla işlem kilidi ve tekil indeks. İkinci çağrı var olanı döner.
  - Kanalda iptal iptalin tek akışından geçer (`kanaldaIptalEt`, `iade.ts`). İade satırının kaynağı "kanal", nedeni "kanalda-iptal", yöntemi "kanal"dır (para kanalda döner, tutar 0 ise "yok"). Yalnız siparişin düşürdüğü stok geri konur: stoğu yetmemiş siparişin iptali stoğa bir şey koymaz.
  - Panelin durum işlemleri, iadesi, adres düzeltmesi, faturası ve müşteriye notu kanalın siparişinde yoktur (servisler de reddeder; iç not yazılır). Hazırlama, fatura ve kargo kart 0390'dadır.
- **Bağlantı noktası.** Sipariş ayrıntısının eklenti bölümü `cekirdek/eklentiler/siparis-ayrintisi-bolumleri.tsx`'tir: sağ sütunun başında, eklenti açıkken ve izin varken. Trendyol kartı sipariş ve paket numarasını, Trendyol'daki durumu ve kargoyu gösterir.
- **Trendyol'dan çekme** (`cekirdek/eklentiler/trendyol-baglantisi/siparisler.ts`). Zamanlı iş her 5 dakikada paketleri çeker.
  - Pencere son başarılı çekmenin sonundan 60 dakika önce başlar; kurulamayan paket varsa onun anından başlar. İlk çekme 24 saat, hiçbir çekme 14 günden geri bakmaz. Günde bir kez geniş tarama bütün 14 günü okur: Trendyol aralığı sipariş anına göre süzüyorsa da eski siparişin iptali kaçmaz.
  - Her paket kendi işleminde işlenir. Awaiting paketi işlenmez. Cancelled ve UnSupplied siparişi iptal eder; hiç kurulmamışsa kurulmaz. Paketin kurulmuş olup olmadığı çekirdeğin siparişinden okunur, eklentinin satırından değil (satır siparişten sonra yazılır, yazılamamış olabilir); iptal her zaman çekirdeğe sorulur.
  - Paketin satırı (`trendyol_siparisleri`) Trendyol'un numaralarını, son durumunu ve paketin anını tutar.
  - Barkod birime üç kaynaktan çevrilir: Trendyol'a gönderilen stok ve fiyat satırı, gönderilen ürünün kalemleri, birimin bugünkü barkodu. Silinmemiş birim önce seçilir. Bulunamayan barkod, başka para birimi ya da beklenmeyen hata (geçersiz adet, veritabanı hatası) paketi kurmaz; hatası yazılır, her çekmede yeniden denenir, Durum sekmesi sayar.
  - Trendyol kapalıyken iş hata verir ve 9 denemeyle bekler. Sitenin siparişi etkilenmez.
- **Kişisel veri.** Teslimatın adı, soyadı ve adresi siparişe yazılır. İl ve ilçe adları kodlarına çevrilir; bulunamayan ad adresin yazısına eklenir.
  - Telefon, e-posta ve kimlik numarası hiç okunmaz.
  - Müşteriye sitenin e-postası gitmez (karar 0228).
  - Siparişin kişisel veri temizliği kanalın siparişine de uygulanır.
  - Eklentinin satırı kişisel veri taşımaz.
- **Raporlar.** Kanalın siparişi sitenin siparişi gibi sayılır: satış ödeme anında (kanalın sipariş anı), tutar kanalın tutarıdır. Kanalda iptal, iptalin günündeki iade satırıyla düşülür. Raporun kaynağa göre ayrılması ileride istenirse kaynak alanından yapılır.
- **Gerçek hesapla ölçülecek varsayımlar:**
  - Paket tarih aralığının, paketin son değişme anına göre süzülmesi (orderByField=PackageLastModifiedDate).
  - Satırdaki `price` alanının birimin indirimli satış fiyatı olması.
  - `orderDate`'in anı.
  - `currencyCode`'un varlığı.

## Neden

- Sitenin siparişiyle aynı kayıt: stok, iptal, bildirim, kişisel veri temizliği, raporlar ve panel bir kez yazılmış kurallarıyla kanalın siparişine de geçer. Ayrı bir kayıt bunların hepsini ikinci kez yazmayı isterdi.
- Çekirdekte genel yol: başka bir pazaryeri ikinci bir eklentiyle aynı yolu kullanır, çekirdek değişmez (değişmez kural 1).
- Stok yetmeyince siparişi reddetmek Trendyol'daki siparişi görünmez kılardı. Kurmak ve işaretlemek mağaza sahibine karar bırakır (taslağın önerisi, karar 0228).

## Düşünülen diğer yollar

- **Ayrı eklenti tablosu, Trendyol sekmesinde ayrı liste:** taslağın ikinci seçeneği. Raporlar, pano ve kişisel veri temizliği için ikinci kurallar gerekirdi. Seçilmedi.
- **Trendyol'un bildirimiyle (webhook) siparişi doğrudan kurmak:** bildirim imzalı değildir, en az bir kez gelir. Siparişin kendisi her zaman Trendyol'dan çekilerek okunur (karar 0228). Bildirimin yalnız çekmeyi hemen tetiklemesi kart 0394'e kaldı: sunucuda yeni bir gizli anahtar ve Trendyol'a bildirim adresinin kaydı ister. Bugün çekme her 5 dakikadadır.
- **Stok yetmeyince Trendyol'a kendiliğinden "tedarik edilemedi" bildirmek:** taslağın ikinci seçeneği. Trendyol satıcının puanına sayabilir; kullanıcı mağaza sahibinin kararını seçti.

## Sonuçları

- Siparişin `oturum_kimligi` ve `eposta` alanları artık boş olabilir. E-posta, takip, havale bildirimi ve sipariş alındı sayfası bunu gözetir.
- Kanalın siparişinde panel yalnız gösterir; hazırlama, fatura ve kargo kart 0390 gelene kadar Trendyol'un panelinden yapılır.
- Stok yetmeyen siparişin "Bakılması gereken"den çıkması bugün yalnız iptalle olur; kart 0390'ın düğmeleri öteki yolu getirir.
- Barkodu sitede bulunamayan paket sipariş olmaz, yalnız sayılır. Mağaza sahibi barkodu düzeltince bir sonraki çekmede kurulur.
- Webhook yok: sipariş panele en geç yaklaşık 5 dakikada düşer.
- Kanalın siparişi kart 0390'a kadar "hazırlanıyor"da kalır: listenin "Hazırlanıyor" sekmesinde ve panonun "hazırlanacak" kutusunda sayılır. Hazırlaması Trendyol'un panelinden yapılır; Trendyol'daki durumun siparişe yansıması kart 0390'dadır.
- Kurulamayan paket kaldıkça olağan çekme penceresi onun anından başlar (en çok 14 gün): her çekme o aralığı yeniden okur.
