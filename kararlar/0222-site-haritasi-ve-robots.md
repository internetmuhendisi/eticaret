# 0222 · Site haritası, robots.txt ve kanonik adresler

## Tarih

2026-11-30

## Karar

Kart 0372'de asıl adresi arama motorlarına açık bir sitenin arama motorlarına ne verdiği yazıldı:

- **Tek kural** (`cekirdek/moduller/gorunurluk/arama-motoru.ts`):
  - Sitenin açık sayılması için `aramaMotorlarinaAcik` ayarı (karar 0202) açık olmalı ve site tema demosu olmamalı (`aramaMotorunaAcikMi`).
  - robots.txt'nin iki metni vardır:
    - **Kapalı metin** bütün siteyi kapatır. Sunucudaki ön kapının kapalı adreste verdiği metinle (`arama-kapali`) aynıdır, test denetler.
    - **Açık metin** site haritasını sitenin adresiyle gösterir. Panel, kapı, geliştirme, giriş ve kayıt, hesap, favoriler, sepet, ödeme, sipariş ve arama yollarını kapatır. Kapının altındaki üç görsel ucunu (ürün görseli, vitrin görseli, logo) `Allow` ile açık bırakır. Yollar vitrinin ve panelin adres kayıtlarından okunur, görsel yolları `cekirdek/kayitlar/gorsel-yollari.ts`'tedir.
- **Uygulama:** robots.txt'yi ve site haritasını kapının herkese açık iki ucu verir (`cekirdek/kapi/herkese-acik/arama-motoru.ts`; `robots`, `site-haritasi`), dosya yanıtı olarak. Arama motorlarının bildiği adresler (`/robots.txt`, `/sitemap.xml`, `/site-haritasi/<parça>.xml`) Next.js'in yönlendirmesiyle bu uçlara gelir (`next.config.ts`, dosyalardan önce: vitrinin her adresi yakalayan sayfası onları almaz). Kapının dışında adres dosyası yazılmaz (rol erişim testinin kuralı). Yönlendirme sorgu eklemez: uç parçanın adını isteğin özgün yolundan okur (ölçüldü). Ayar açıkken ön kapı isteği uygulamaya geçirir. Ayar kapalıyken ve deneme adresinde ön kapı kendisi cevap verir. Ön kapının olmadığı yerde (yerel ortam, kontrol hattı) uygulama aynı kapalı metni verir.
- **Site haritası** (`cekirdek/moduller/gorunurluk/site-haritasi.ts`): Yalnız site açıkken verilir, değilse bulunamadıdır. Yapısı:
  - `/sitemap.xml` bir dizindir; türlerin parçalarına bağlanır: `/site-haritasi/<tür>-<sıra>.xml`.
  - Türler: sayfalar (ana sayfa, blog açıksa blog listesi, yayındaki sabit sayfalar), kategoriler, markalar, etiketler, ürünler ve blog.
  - Her tür kendi vitrin koşulunu kullanır. Ürün `aramaMotoruUrunKosulu`'dur: listede görünen ve demodan aktarılmış örnek olmayan ürün. Ürün sayfası öteki ürünlere `noindex` yazarken aynı koşulu kullanır. Blog yazısı yalnız blog açıkken ve `blogYazisiVitrinde` ile girer, sabit sayfa `sabitSayfaVitrinde` ile. Kategori, marka ve etiket silinmemişse girer.
  - Demodan aktarılmış örnek kayıt (karar 0204) hiçbir türde girmez: başka demoya geçilince kaldırılır, dizinde bulunamayan sayfa bırakırdı.
  - Yasal metinler bilerek girmez: arama değerleri yoktur, kayıt ve ödeme formlarından bağlantıyla açılırlar.
  - Adresler sitenin adresiyle (`siteAdresi`) yazılır. Son değişiklik anı kaydın `guncellenme_zamani`'dır. Ürününki ürünün, birimlerinin, fiyatlarının ve galerisinin en yenisidir: fiyat ve galeri kendi satırlarına yazılır. Stok miktarı sayılmaz, her siparişte değişir.
  - Bir parça en çok 50.000 adres taşır (`siteHaritasiSinirlari`). Büyük tür kendiliğinden bölünür, dizinde olmayan parça bulunamadıdır. Yanıt bir saat önbelleğe alınabilir.
- **Kanonik adresler:**
  - Vitrin çerçevesi sitenin adresini `metadataBase` olarak verir, kanonikler mutlak yazılır.
  - Kategori, marka, etiket, ürün, blog yazısı ve sabit sayfa kaydın bugünkü adresini kanonik verir (`kayitSayfaBilgisi`). Filtresiz liste sayfası sayfa numarasıyla kanoniktir (`?sayfa=2`); filtreli ve sıralı liste `noindex` kalır.
  - Ana sayfanın kanoniği köktür.
- **Sunucu denetimi:** Ayar açık asıl adreste robots.txt'nin site haritasını gösterdiğini ve site haritasının açıldığını ölçer (`asilAdresiOlc`).
- **Yerel ortam denemesi:** Ayar kapalı ve açık iki sitede robots.txt'yi ve site haritasını gerçek kutuda ölçer.

## Neden

- Kuralın tek yerde durması: ön kapının metni ve uygulamanınki ayrı yazılsa zamanla ayrışırdı. Ön kapının ayarı statik Caddy dosyasıdır; metnin aynılığı testle korunur.
- **Dizin ve parçalar:** Büyük mağazada tek dosya 50.000 adres sınırını aşar. Küçük mağazada da aynı yapı kullanılır: tek yol, iki dal yok.
- **Ürünün koşulu:** Ürün sayfasının `noindex` kararı ile site haritası ayrışırsa arama motoru `noindex` sayfayı haritada görür; bu bir hata olarak raporlanır. Tükenmiş ürün dizinde kalır: sayfası açılır (karar 0069).
- **Kapının görselleri:** Kapının tamamı kapatılsaydı arama motoru ürün görsellerini göremezdi; sayfayı ve görsel aramasını etkilerdi.
- **Mutlak kanonik:** Göreli kanonik deneme adresinde deneme adresini gösterirdi. Mutlak kanonik her zaman asıl adresi gösterir.

## Düşünülen diğer yollar

- **Kapının dışında adres dosyası (`app/robots.txt/route.ts`):** İlk hâli böyleydi, rol erişim testi yakaladı: her uç kapıdan (izin, istek sınırı, zarf) geçer. Kuralı gevşetmek yerine uç kapıya alındı.
- **Next.js'in `sitemap.ts` ve `robots.ts` dosyaları:** Seçilmedi. Dizinin ve parçaların adresini ve bulunamadı kararını kendimiz vermek istedik. Next.js'in parça üretimi dizin dosyasını kendisi yazmıyor.
- **Ayar açıkken de robots.txt'yi ön kapıda üretmek:** Seçilmedi. Site haritasının adresi ve yollar uygulamanın kayıtlarındadır. Ön kapı yalnız kapalı hâli bilir, o da testle aynı tutulur.
- **Kategori, marka ve etiketi yalnız ürünü varken listelemek:** Seçilmedi. Boş kategorinin sayfası da açılır ve dizine girer; koşulu sayfanın kendisiyle aynı tutmak için.

## Sonuçları

- **Yapılandırılmış veri:** Ürün sayfasında yok (ölçüldü: hiçbir sayfada `ld+json` yok). Ayrı kart açıldı (kart 0379).
- **Bilinen sınırlar (bağımsız kontrolün bulguları):**
  - Son sayfanın ötesindeki sayfa numarası (`?sayfa=999`) kendisini kanonik gösterir. Liste numarayı son sayfaya çeker, ama metadata çekmek için listenin sorgusunu ikinci kez çalıştırmak gerekirdi. Bu adrese yalnız elle yazılarak gelinir.
  - Ayar açık ama asıl adresi olmayan sitede harita deneme adresini yazar. Ön kapı deneme adresini her zaman kapattığı için zararsızdır. Asıl adres zorunlu tutulmadı: yerel ortam denemesinin ayarı açık sitesinin adresi ortamdan gelir.
- **Yeni adresler:** Bir vitrin adresi eklenince arama motoruna kapatılacaksa `taranmayanYollar`'a eklenir. Bu yalnız disiplindir. Test, kapatılan yolların açık sayfaların başı olmadığını denetler.
- **Ölçülenler:**
  - Gerçek Next.js geliştirme sunucusunda yerelde ölçüldü: ayar kapalı ve açık robots.txt, dizin, parça, olmayan ve tanınmayan parçanın 404'ü (yönlendirmeyle), ana sayfa, kategori, ikinci sayfa, sıralı liste ve ürün sayfasının kanoniği. Yönlendirmenin sorgu eklemediği de orada bulundu (her parça dizini veriyordu).
  - Yerel ortam denemesi ve sunucu denetiminin yeni ölçümleri yerelde çalıştırılmadı. Yerel ortam denemesi ortak kutuları kapatır; ilk sonucu hatta görülür. Sunucu denetiminin açık dalı, ilk açık sitede görülür.
- **Toprak Atölye:** Ayar 0375'te ayrı onaylı adımla açılır. Arama motoru hesaplarını (Google Search Console, Bing Webmaster) kullanıcı açar. Alan adı doğrulamasının TXT kaydını Claude alan adı aracıyla ekler, site haritası oradan gönderilir.
