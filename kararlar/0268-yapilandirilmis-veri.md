# 0268 · Ürün sayfasının yapılandırılmış verisi

## Tarih

2026-12-09

## Karar

Vitrin arama motoruna ürünün fiyatını, stok durumunu ve puanını schema.org nesneleriyle (`application/ld+json`) verir (kart 0379):

- Ürün sayfası `Product` yazar. Seçeneksiz tek birimli üründe teklif `Offer`'dır: birimin fiyatı, stok durumu, stok kodu ve barkodu (yalnız GTIN). Varyantlı üründe `AggregateOffer`'dır: sayfanın genel fiyat aralığı ve satılabilir birleşim sayısı. İndirim süreliyse fiyatın geçerli olduğu son gün de yazılır: fiyatın kendi indirim bitişinden (`gosterilecekFiyatlar`), eski fiyatı gösterilemediği için sayfada geri sayımı olmayan indirimde de; fiyat o gün gerçekten değişir. Puan (`AggregateRating`) yalnız yayındaki yorum varken yazılır.
- Değerler sayfanın gösterdiğidir: fiyat gösterim biçiminde (vergi dahil ya da hariç, sitenin ayarı), stok durumu ve puan sayfanın verisinden. Kural `cekirdek/moduller/gorunurluk/yapilandirilmis-veri.ts`'te, ürün sayfasının eşlemesi `cekirdek/vitrin/urun-sayfasi/yapilandirilmis-veri.ts`'tedir; değer yeniden hesaplanmaz.
- Ürün nesnesi yalnız arama motorunun dizine aldığı üründe yazılır (`aramaMotoruUrunKosulu`, karar 0222): gizli ürünün ve başka siteye demodan aktarılmış örnek ürünün sayfasında yoktur. Örnek Mağaza'nın kendi kataloğu içe aktarma değildir, nesneyi taşır (kullanıcı kararı, 2026-12-09).
- Satışa açılmamış mağazada (karar 0223) fiyat ve stok yazılmaz: sipariş alınmayan ürün için fiyat iddia edilmez. Koşul `siparisAlinirMi`'dır: demo site (Örnek Mağaza, tema demosu) sipariş aldığı için teklif yazar. Bugün demo siteler arama motorlarına kapalıdır; bir demo açılırsa satılmayan ürüne fiyat iddiası gider, o zaman bu koşul yeniden düşünülür. Teklif de puan da yoksa (fiyatsız ve yorumsuz ürün) ürün nesnesi yazılmaz: arama motoru onu zengin sonuçta göstermez.
- Sayfa yolu (`BreadcrumbList`) görünen sayfa yoluyla aynı adımlardan, ürün sayfasında ve `KayitSayfasi` kullanan kategori, marka ve etiket sayfalarında yazılır. Blog yazısı, sabit sayfa ve yasal sayfa görünür sayfa yolu gösterir ama yapılandırılmış sayfa yolu yazmaz (sonraki iş). Mağaza (`Organization`) ana sayfada ve ürün sayfasında, mağaza ayarlarından (ad, logo, telefon, e-posta, adres, sosyal hesaplar).
- Bütün adresler sitenin asıl adresiyle mutlaktır; adres bilinmiyorsa (yerel deneme) hiçbir nesne yazılmaz. Nesne betiğe yalnız `jsonLdMetni` ile yazılır: "<", ">", "&" ve satır ayırıcılar kaçırılır, betik kapanamaz.
- Arama motoruna kapalı sitede de yazılır (karar 0266 ile aynı gerekçe): sayfanın `noindex`'i dizini durdurur, site açılınca veri hazırdır.

## Neden

Temel paket ürünün arama sonuçlarındaki bilgilerini ister; arama motoru fiyatı, stoğu ve puanı yalnız sayfadaki yapılandırılmış veriden gösterir. Değerlerin sayfanın kendisinden gelmesi arama sonucundaki fiyatın sayfadakiyle ayrışmasını önler: arama motoru ayrışan fiyatı yanıltıcı sayar.

## Düşünülen diğer yollar

- Varyantlı ürünü `ProductGroup` ve her birleşim için ayrı `Product` olarak yazmak (Google'ın mağaza listesi biçimi): birleşimler aynı adreste seçimle açılır, kendi kanonik adresleri yoktur; kart `AggregateOffer` istedi. Mağaza listesi kartı ayrı iş.
- Satışa açılmamış mağazada stok durumunu "ön sipariş" ya da "tükendi" yazmak: ikisi de doğru değildir; fiyat yazılmaz.
- Mağazanın nesnesini her vitrin sayfasında yazmak: arama motoru onu ana sayfada bekler; ürün sayfasında teklifin satıcısıyla birlikte durur, başka sayfaya gerek yok.
- Ürün türü için Next.js'in sayfa bilgisini kullanmak: yapılandırılmış veri sayfa bilgisinde yoktur, sayfanın gövdesine betik olarak yazılır.

## Sonuçları

- Ürün sayfası dizinde olup olmadığını sayfa bilgisiyle aynı sorgudan, istek başına bir kez okur; mağaza nesnesi için mağaza ayarları ve logo istek başına bir kez okunur (vitrin bağlamının okumasıyla paylaşılmaz, iki küçük sorgu). Ana sayfada bu okuma öteki okumalarla aynı anda yapılır. Ürün sayfası ve ana sayfa birkaç küçük sorgu ve 1–2 KB HTML ekler.
- Fiyat sayfadaki gibi vergi dahil ya da hariçtir; vergi hariç gösteren mağazada arama sonucu da vergi hariç fiyatı gösterir.
- Mağazanın adresi ve iletişim bilgisi arama motoruna yapılandırılmış olarak gider; bunlar zaten vitrinin alt kısmında ve yasal metinlerde açıktır.
- Google'ın kendi zengin sonuç denetimi testte yoktur: biçim testte Google'ın belgelerinden ve uygulamanın kendi seçimlerinden (zorunlu açıklama, puanın 1–5 sınırı) yazılmış şemayla denetlenir; Google'ın uyarı verebileceği her durum (sıfır fiyat, geçmiş tarihli son gün) testte yoktur. Gerçek denetim yayından sonra Örnek Mağaza'nın bir ürün sayfasıyla bir kez elle yapılır (kullanıcı kararı, 2026-12-09).
