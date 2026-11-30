# 0223 · Satışa açılış ayarı ve satıştaki mağazanın ortamı

## Tarih

2026-11-30

## Karar

Kart 0373'te karar 0204'ün beklediği "mağaza satışta mı" ayarı kuruldu ve Toprak Atölye'nin ortamı seçildi.

- **Ayar** (`satisaAcilis`, altyapı sahibinin): Üç değer alır:
  - kapalı (varsayılan);
  - belirli bir anda açılacak (`zamanli`, saat dilimli an);
  - açık.

  Değer yayınla değişir. Zamanlı açılış istek anında okunur: o anda kendiliğinden açılır, iş gerekmez.
- **Tek kural** (`cekirdek/ayar-semasi/satis.ts`):
  - `satistaMi` yalnız gerçek mağazada doğru olabilir.
  - `siparisAlinirMi` demo sitede her zaman, gerçek mağazada yalnız satıştayken doğrudur.
  - Örnek Mağaza ve Tema Galerisi demo sitedir: bugünkü gibi sipariş alır, hiçbir zaman satışta sayılmaz.
- **Satışta değilken vitrin (kullanıcı kararı: gezilebilir, sipariş yok):**
  - Vitrin bütünüyle gezilir.
  - Ürün sayfasında adet ve "Sepete ekle" yerine "Yakında satışta" ve açıklaması yazar, favori kalır. Ürün kartında sepet düğmesi yoktur.
  - Sepetin "Ödemeye geç"i kapalıdır, nedenini söyler. Sepet penceresinde ve sepetin hatasında ödeme bağlantısı yoktur. Ödeme sayfası form yerine aynı açıklamayı gösterir.
  - "Stoğa gelince haber ver" formu yoktur. Stok gelince müşteriye "stokta" e-postası giderdi ama müşteri ürünü alamazdı (bağımsız kontrolün bulgusu). Formun gizlenmesi kullanıcının "sipariş yok" kararından çıkarıldı.
  - Bilgi vitrine sepet ayarlarıyla gelir (`SepetAyarlari.siparisAlinir`, çerçeve ve ödeme çerçevesi verir).
- **Sunucu:** Ödeme servisi panel dışındaki her oturumu reddeder: vitrin siparişi ve kartla ödeme, `is-kurali`, `satista-degil`. Panelden elle sipariş girilir: mağaza sahibi açılıştan önce de sipariş girebilir.
- **Kullananlar:**
  - Demolar ekranının satıştaki mağaza kuralı (bugüne kadar sabit "hayır") bu ayardan okunur.
  - Sunucu denetimi satıştaki gerçek mağazada gönderen e-posta adresini ister; açılışın öteki maddeleri açılış kontrolündedir (kart 0374).
- **Ortam (teknik karar):** Toprak Atölye satışa açılırken deneme ortamında kalır. Canlı ortam, gerçek para geçen ilk mağazayla kurulur.

## Neden

- **Gezilebilir vitrin (kullanıcı kararı):** Mağaza sahibi ve altyapı sahibi siteyi açılıştan önce gerçek hâliyle görür, ziyaretçi ürünleri tanır. Sunucu tarafındaki ret, vitrinin görünüşünden bağımsız güvencedir: eski bir sepetten ya da doğrudan uca gelen istek de sipariş açamaz.
- **Demo sitelerin dışarıda kalması:** Karar 0204'ün koşulu "hiçbir mağaza satışta sayılmaz" demo siteler için sürer. Örnek Mağaza her özelliğin denendiği sitedir, tarayıcı testleri onunla sipariş verir.
- **Varsayılanın kapalı olması:** Yeni gerçek mağaza, açılış adımları (kart 0375'teki tarif) bitmeden sipariş alamaz. Unutulan açılış sipariş kaybettirmez, yanlışlıkla erken açılış ise yasal ve işletme sorunları doğururdu.
- **Ortam:**
  - Sunucuda tek ortam (deneme) var, yayın komutu ortamı sabit alır. Canlı ortam aynı sunucuda ayrı bir veritabanı kutusu, ayrı yedek yolu ve ayrı hata izleme projesi demektir. Ek sunucu maliyeti yoktur; taşıma sırasında site kısa süre kesilir ve geri alınabilir bir taşıma adımı yazılması gerekir.
  - Toprak Atölye örnek mağazadır, gerçek para geçmez (kullanıcı kararı, 2026-11-30). Taşımanın getirdiği ayrım bu mağazada bir şey korumaz.
  - Karar 0202 asıl adresin bugünkü ortamın kutusuna gittiğini yazar; bu karar onu sürdürür.

## Düşünülen diğer yollar

- **Satışta değilken yalnız bekleme sayfası:** Kullanıcı seçmedi. Ziyaretçi ürünleri göremez, mağaza sahibi vitrini deneyemezdi.
- **Kısıtsız vitrin:** Kullanıcı seçmedi. Ayar yalnız Demolar'ı ve denetimi etkilerdi; açılış öncesi sipariş alınırdı.
- **Satış ayarını mağaza sahibinin ayarı yapmak:** Seçilmedi. Açılış altyapı sahibinin teslim tarifinin adımıdır (yasal metinler, gönderici, hesaplar), mağaza sahibi kendi başına açamaz.
- **Toprak Atölye'yi canlı ortama taşımak:** Seçilmedi (yukarıdaki neden). Gerçek para geçecek ilk mağazada taşıma adımı tarife (`komutlar/kurulus-tarifi.mts`) girer.

## Sonuçları

- **Toprak Atölye:** Gerçek mağazadır, ayarı yazılı değil, yani kapalı. 0.83.0'dan sonraki ilk yayınında vitrin "Yakında satışta" gösterir. Açılış kart 0375'te ayrı onaylı adımdır.
- **Test siteleri:** Testlerin gerçek türdeki örnek siteleri (`gecerli`, `vergi-dolu`) satışta yazıldı. Sipariş testleri açık mağazayı ölçer, demo içe aktarma testi kendi sitesini kapalı kurar.
- **Bilinen sınırlar (bağımsız kontrolün bulguları):**
  - Mağaza kartla ödeme sürerken kapatılırsa müşteri ödeme sayfasına döndüğünde sonucun kutusu yerine "Yakında satışta"yı görür. Ödemenin kendisi kuruluşla tamamlanır ya da iade edilir.
  - Belirli bir anda açılan mağazada o anı geçen açık sekme, sayfa yenilenene kadar "Yakında satışta" gösterebilir: bilgi vitrinin çerçevesinde hesaplanır, sayfa içi geçişte çerçeve yeniden çizilmez. Sunucu siparişi kabul eder, sapma güvenli yöndedir.
  - Satışa açılmadan önce bırakılmış stok talepleri açılıştan sonra da gider.
- **Ölçülenler:**
  - Vitrinin çerçevesinin bilgiyi vermesi (`(vitrin)/layout.tsx`, `odeme/cerceve.tsx`) ve sepet penceresindeki bağlantı testte yok, yalnız disiplindir. Parçaların davranışı jsdom'da, ödeme sayfası sunucuda çizilerek ölçülür.
  - Sunucu denetiminin yeni ölçümü yalnız satıştaki gerçek mağazada çalışır; ilk açılışta görülür.
