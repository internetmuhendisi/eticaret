# 0266 · Görünürlük: arama motoru, demo adresi, satış ölçümü ve siparişin kanalı

## Tarih

2026-12-09

## Karar

Yirmi üçüncü bölümün ürün kararları (kart 0469). Tarif `planlar/gorunurluk.md`'de, taslak `planlar/tasarim-yonu/gorunurluk.html`'dedir.

- **Başlık ve açıklama.** Arama başlığı ve arama açıklaması panelden düzenlenir. Düzenlenen kayıtlar: ürün, kategori, marka, etiket, blog yazısı, sabit sayfa ve ana sayfa (Mağaza bilgileri). Boş bırakılırsa bugünkü kalıptan üretilir. 60 ve 160 harf uyarıdır, kaydı durduran sınır 120 ve 320 harftir.
- **Kaldırılan ürünün adresi.** Silinen ya da arşive alınan ürünün adresi "Bu ürün artık satılmıyor" sayfasını açar ve "artık yok" (410) kodunu taşır. Sayfada kategorisinin bağlantısı ve dört ürünü vardır. Hiç yayınlanmamış ürün bulunamadı (404) verir.
- **Demo sitelerin adresi.** Demolar `demo<n>.eticaretmagazasi.com` alt adreslerindedir; `<n>` demo paketinin numarasıdır. Örnek Mağaza demo1 paketiyle kurulur, adresi `demo1.eticaretmagazasi.com`'dur. Deneme adresi ona yönlenir (karar 0202).
- **Örnek Mağaza arama motorlarında.**
  - Sitenin her sayfasının en üstünde "Bu bir örnek mağazadır. Ürünler satılmaz, siparişler gerçek değildir." şeridi bulunur. Şerit site ayarıdır: demo sitede varsayılanı açık, gerçek mağazada yoktur.
  - Fiyat, stok ve puan arama motoruna gider.
  - Mağazanın adı zaten "Örnek" der, başlığa ek konmaz.
- **Kendi katalog ile kopyalanan örnek ayrımı.**
  - Örnek Mağaza'nın kendi ürünleri onun kataloğudur. Site açıkken arama motorunda görünürler.
  - Demolar ekranında "Örnek verileri de aktar" ile başka bir siteye kopyalanan örnek ürünler arama motoruna kapalı kalır (karar 0222'nin kuralı aynen geçerlidir).
- **Hesaplar.**
  - Google Search Console, Bing Webmaster ve Google Analytics hesaplarını altyapı sahibi kendi iş Google hesabıyla açar. Hesabın adresi depoya yazılmaz.
  - Search Console'da alan adı mülkü açılır, doğrulama alan adının kökünde bir TXT kaydıdır. Bing, Search Console'dan içe aktarılır.
  - Sırası gelince Claude alan adını, doğrulama yöntemini ve gereken değerleri söyler.
- **Satış ölçümü.** Satış olayları şimdilik yalnız Google Analytics'e gider: ürünü görme, sepete ekleme, sepet, ödemeye geçme, satın alma. Meta için ayrı kart açılır (kart 0479). Satın alma bir kez gider ve yalnız ölçüm izniyle gider.
- **Siparişin kanalı.**
  - Siparişten önceki son geliş sayılır, 30 gün geçerlidir. Adresi yazarak gelmek önceki kanalı silmez.
  - Ziyaretçi ölçüm çerezlerine izin vermezse kanalı kaydedilmez, "bilinmiyor" olur. Raporda ayrı sayılır.
  - Bunun hukuki yanını mağaza sahibi hukukçusuyla netleştirir.
- **Kanal raporu.** Raporlar'da ayrı "Kanallar" sekmesidir.

Teknik kararlar:

- **Kapalı sitede ikinci katman.** Uygulama da her sayfaya `noindex` başlığı ekler; bugün bu başlığı yalnız ön kapı veriyor. Bekçi her adreste açıklığın site ayarıyla aynı olduğunu ölçer.
- **Satın almanın tek kez gitmesi** sunucudaki siparişin işaretine bağlıdır. Tarayıcı olayı gönderince kapıya bildirir, kapı işareti bir kez yazar.
- **Paylaşım önizlemesi** kapalı sitede de çalışır.
- **Yönlendirme sınırı** mağaza başına 2.000'dir.
- **Alan adı aracı** TXT kaydını yazacak biçimde genişler. Kuralı aynıdır: önce plan, sonra onay; yalnız kendi açıklamalı kaydına dokunur.
- **İşlem e-postaları** (sipariş, şifre sıfırlama) `utm_` taşımaz.

## Neden

- **Düzenlenen kayıtlar.** Bütün kayıtlarda aynı bölümün olması mağaza sahibinin tek bir şey öğrenmesi demektir. Kural zaten tek yerde, bütün türlerde aynı (`sayfa-bilgisi.ts`).
- **Kaldırılan ürünün sayfası.** Ürünü arayıp gelen ziyaretçiye ne olduğu söylenir ve yakın ürünler gösterilir. 410'u arama motoru 404'ten hızlı dizinden çıkarır. Kategoriye yönlendirmeyi ise Google çoğunlukla "yumuşak bulunamadı" sayar.
- **Şerit ve fiyat.** Örnek Mağaza sipariş alır (karar 0223). Arama sonucundan gelen biri gerçek mağaza sanmamalı. Fiyatın gitmesi, ürünün arama motorundaki görünüşünün gerçek mağazadan önce denenmesini sağlar.
- **Kendi katalog ve kopyalanan örnek.** Örnek Mağaza'nın ürünleri onun kendi içeriğidir, görünür olması amaçlanır. Başka siteye kopyalanan örnekler o sitenin içeriği değildir. Başka demoya geçilince kalkarlar ve dizinde bulunamayan sayfa bırakırlar (karar 0222).
- **Son geliş.** Google Analytics'in varsayılanıyla aynıdır; panelin kanal raporu ile Google Analytics birbirini tutar. Adresi yazarak dönen müşteri reklamın getirdiği müşteridir.
- **İzinsiz ziyaretçide kanal olmaması.** Geliş bilgisini sonraki ziyarete taşımak ziyaretçinin tarayıcısında ölçüm amaçlı bilgi tutmak demektir. İzin yoksa tutulmaz.
- **Meta'nın ayrı kart olması.** Bugün hiçbir mağaza Meta reklamı vermiyor. Bölüm Google Analytics'le ölçülür.

## Düşünülen diğer yollar

- **Başlık ve açıklama yalnız katalogda ya da yalnız ürün ve kategoride.** Seçilmedi. Blog ve sayfalar dışarıda kalırdı, mağaza sahibi iki ayrı kural öğrenirdi.
- **Kaldırılan ürün kategorisine yönlensin ya da bugünkü gibi bulunamadı kalsın.** Seçilmedi. Gerekçe yukarıda.
- **Örnek Mağaza'nın adresi `ornek.` ya da `ornek-magaza.`.** Seçilmedi. Demoların adresi kararlaştırılmış biçimdedir (`demo<n>`).
- **Şeritle fiyatsız ya da şeritsiz.** Seçilmedi. Fiyatsızda fiyatlı görünüş denenemezdi; şeritsizde sitenin örnek olduğu yalnız adından anlaşılırdı.
- **İlk geliş ya da doğrudan dahil son geliş.** Seçilmedi. İlk geliş son kampanyayı görmez. Doğrudan dahil son geliş, reklamın getirdiği dönen müşteriyi "doğrudan" sayardı.
- **İzinsiz ziyaretçide aynı ziyaretin kaydı.** Seçilmedi. Kanallar daha eksiksiz görünürdü, ama izinsiz bilgi tutulurdu.
- **Satış olaylarının Meta'ya da gitmesi.** Şimdilik seçilmedi (kart 0479).
- **Kanal tablosunun satış raporunun içinde durması.** Seçilmedi. Özet kutularına yer kalmazdı.

## Sonuçları

- **Eski Cloudflare kayıtları.** `demo1.eticaretmagazasi.com` adında iki eski kayıt var (2026-12-09'da yalnız okunarak ölçüldü):
  - A `37.27.145.173` ve AAAA `2a01:4f9:c01d:32c9::1`, 2026-10-21'de "eticaret altyapısı, sunucu/ad-kaydi.sh" açıklamasıyla açılmış.
  - Aynı sunucuyu gösteren bir de `tema-deneme.eticaretmagazasi.com` kaydı var (2026-10-24).
  - Sunucu `sunucu/sunucular.json`'da yok, adres HTTPS'te açılmıyor, betik depoda hiç olmamış.
  - Alan adı aracı açıklaması kendisininki olmayan kayda dokunmaz. Kart 0477 bu kayıtları onayla kaldırıp bizimkini yazar; `tema-deneme` için de kullanıcıya sorar.
- **Kanalı bilinmeyen siparişler.** Çerez izni vermeyen ziyaretçinin siparişi raporda "kanalı bilinmeyen" görünür. Kanal raporu bütün satışın kaynağını göstermez.
- **Satın almanın tek gidişi.** İzin vermeden siparişi bitirip sonra izin veren ziyaretçinin satın alması, aynı sayfayı yenilerse bir kez gider.
- **Yeni site ayarı.** Örnek mağaza şeridi (`ornekMagazaSeridi`) yeni bir site ayarıdır. Demo sitede açık başlar.
- **Toprak Atölye.** Arama motorlarına kapalı kalır. Paylaşım önizlemesi orada da çalışır.
