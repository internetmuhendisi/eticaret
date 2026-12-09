# Görünürlük

Mağazayı arama motorlarında bulunur yapmak ve kimin nereden gelip ne aldığını ölçmek: sayfa başlığı ve açıklaması, yapılandırılmış veri, paylaşım önizlemesi, yönlendirmeler, arama motorlarına açıklık, Search Console ve Bing, satış ölçümü, siparişin kanalı ve kanal raporu. Bölüm: Görünürlük (yirmi üçüncü bölüm), kartlar 0469–0478, 0379, 0481.

Bu dosya tariftir, kod yazılmadan önce yazıldı (kart 0469). Taslak `planlar/tasarim-yonu/gorunurluk.html`'dedir. Kararları karar 0266'dadır.

## Neden

Temel paketin Görünürlük satırının bir kısmı var (kart 0372, 0370, 0135, 0330), bir kısmı yok. Kodda bugün ölçülenler (2026-12-09, yalnız okunarak):

- **Başlık ve açıklama.** Yalnız kalıptan üretilir (`cekirdek/moduller/gorunurluk/sayfa-bilgisi.ts`).
  - Başlık "{kayıt adı} | {mağaza}" biçimindedir.
  - Açıklama kaydın kendi açıklamasından gelir: kategori, marka ve etiketin açıklaması, ürünün kısa açıklaması, blog yazısının özeti, sabit sayfanın açıklaması. Boşsa türün kalıbından üretilir.
  - Ana sayfanın açıklaması sabit bir cümledir ("{mağaza} çevrimiçi mağazası.").
  - Panelde arama motoru için ayrı alan yok. Tek istisna sabit sayfanın açıklamasıdır.
- **Yapılandırılmış veri ve paylaşım önizlemesi.** Hiçbir sayfada `ld+json`, Open Graph ya da Twitter etiketi yok.
- **Yönlendirme.**
  - Adı değişen kaydın eski adresi kalıcı olarak (308) yenisine gider.
  - Silinen, taslağa ya da arşive alınan ürünün adresi bulunamadı (404) verir.
  - Elle yönlendirme yok.
- **Kapalı site.**
  - `aramaMotorlarinaAcik` kapalıyken (varsayılan) `noindex` başlığını ve kapalı robots.txt'yi yalnız ön kapı verir. Uygulamanın kendi sayfalarında `noindex` yok.
  - Deneme adresi her zaman kapalıdır.
- **Ölçüm.**
  - Google Analytics ve Meta pikseli yalnız izinle yüklenir. Yalnız sayfa görüntülemesini sayarlar, satış olayı yok.
  - Ödeme sayfası vitrinin çerçevesinin dışındadır, orada ölçüm yoktur (karar 0219).
  - Sipariş alındı sayfası çerçevenin içindedir. Siparişi erişim çereziyle bulur.
- **Siparişin kaynağı.**
  - `siparisler.kaynak` yalnız satış kanalını tutar: vitrin, panel ya da Trendyol.
  - `utm_` parametreleri, reklam tıklama kimliği ve gelinen site hiçbir yerde okunmaz.
- **Örnek Mağaza.**
  - Türü demodur, yalnız deneme adresi var.
  - Başlangıç kataloğu "demodan aktarılmış örnek" diye işaretli değildir (karar 0204'ün işareti yalnız Demolar ekranının içe aktarmasındadır). Site açılırsa ürünleri site haritasına girer.
  - `aramaMotorunaAcikMi` site türüne bakmaz.
- **Alan adı aracı** (`pnpm alan-adi`) yalnız A ve AAAA kaydı yazar.

## Kim

- **Altyapı sahibi:** Arama motoru hesaplarını açar, Google Analytics hesabını açar, sitelerin arama motorlarına açılmasını onaylar.
- **Claude:** Kodu yazar ve doğrulama kaydını alan adı aracıyla ekler. Site haritasının gönderilmesine ve hesap ayarlarına altyapı sahibinin ekranından yol gösterir.
- **Mağaza sahibi:** Kendi panelinde başlık, açıklama ve yönlendirme girer, kanal raporunu görür. Ölçüm kimliğini girer (karar 0219). Arama motorlarına açıklık onun ayarı değildir.

## 1. Sayfa başlığı ve açıklaması (kart 0470)

- **Hangi kayıtlarda.** Karar 0266:
  - ürün, kategori, marka, etiket, blog yazısı, sabit sayfa;
  - ana sayfa, Mağaza bilgileri ekranında.
  Her birinde iki isteğe bağlı alan olur: arama başlığı ve arama açıklaması. Ürün ekranının sonunda "Arama motoru" bölümünde dururlar, öteki ekranların formunda aynı bölüm vardır.
- **Boşken.** Bugünkü kalıp aynen çalışır. Kural tek yerde kalır (`sayfa-bilgisi.ts`). Vitrin, site haritası, yapılandırılmış veri ve paylaşım önizlemesi aynı sonucu okur.
- **Sınır.**
  - 60 harf (başlık) ve 160 harf (açıklama) uyarıdır. Arama motoru uzun yazıyı kendisi kısaltır, kayıt durmaz.
  - Kaydı durduran sınır 120 ve 320 harftir.
  - Sayaç harf sayar. Sayfa başlığına mağaza adı eklenir, sayaç bunu da sayar.
- **Önizleme.** Ekranda arama sonucunda nasıl görüneceği çizilir: sitenin adı, adres, başlık, açıklama. Ürünün fiyatı, puanı ve stoğu ürünün kendisinden gelir.
- **Site kapalıyken.** Bölüm yine düzenlenir, üstünde "mağazanız arama motorlarına kapalı" yazar.
- **Kayıt.** Değişiklik kaydına girer. Kayda uygun olmayan metin (gizli bilgiye benzeyen, denetim karakterli) alanın hatasıdır.

## 2. Yapılandırılmış veri ve paylaşım önizlemesi (kart 0379, 0471)

- **Ürün sayfası** kart 0379'un listesindeki gibidir:
  - `Product`, `Offer` ya da `AggregateOffer`, stok durumu;
  - `AggregateRating` (yalnız yayındaki yorum varken);
  - `BreadcrumbList`;
  - sitenin `Organization` bilgisi.
  Değerler çekirdeğin tek işlevlerinden gelir: fiyat `gosterilecekFiyatlar`, stok `stokDurumlari`, puan `puanOzetleri`.
- **Kategori, marka ve etiket:** yalnız `BreadcrumbList`. Ürün listesi işaretlenmez, arama motoru listeyi ürün sayfalarından bilir.
- **Paylaşım önizlemesi:** Open Graph etiketleri (başlık, açıklama, görsel, adres, tür).
  - Görsel kaydın ana görselidir, yoksa logo. Arama motorlarına açık görsel uçlarından verilir.
  - Kapalı sitede de çalışır: `noindex` dizine girmeyi durdurur, bağlantının WhatsApp'ta önizlemesini durdurmaz. Toprak Atölye'nin bağlantıları da önizlemeli paylaşılır.
- **Örnek Mağaza'da** fiyatın ve stoğun gidip gitmediği 4. bölümün kararıdır.

## 3. Yönlendirmeler (kart 0472)

- **Ekran.** Panel › Vitrin › Yönlendirmeler. Bir liste ve ekleme penceresi var.
  - **Elle eklenen:** eski yol ve gideceği yer (bir kayıt ya da sitenin bir yolu). Düzenlenir, silinir.
  - **Ad değişince oluşan:** bugünkü eski adresler. Burada görünür, silinemez. Kural karar 0193'tedir, yaşayan kayıt kazanır.
- **Kurallar.**
  - Kaynak yalnız sitenin kendi yoludur. Panel, kapı, robots.txt, site haritası ve sitenin bugün açılan bir sayfasının adresi kaynak olamaz: "Bu adres Kokulu Mum ürününün bugünkü adresi" diye alanın hatasıdır.
  - Zincir tek adıma indirilir, döngü reddedilir.
  - Yönlendirme kalıcıdır (308, sorgu korunur).
  - Sınır mağaza başına 2.000'dir. Toplu yükleme gerekirse ayrı kart açılır.
- **Kaldırılan ürünün adresi.** "Bu ürün artık satılmıyor" sayfası, "artık yok" kodu (410). Sayfada ürünün kategorisine bağlantı ve o kategorinin dört ürünü olur.
  - Silinen ve arşive alınan ürün bu sayfayı gösterir. Hiç yayınlanmamış (taslak) ürün bulunamadı verir.
  - Ürün yeniden yayına alınırsa sayfası olağan hâline döner.
  - Kategorisi de silinmişse ana sayfanın ürünleri görünür.
  - Arama motoru 410'u 404'ten hızlı dizinden çıkarır. Kategoriye yönlendirmeyi ise "yumuşak bulunamadı" sayar.

## 4. Arama motorlarına açıklık (kart 0473, 0477)

- **Kural tektir** (`aramaMotorunaAcikMi`, karar 0222). Açıklık sitenin `aramaMotorlarinaAcik` ayarıdır. Satıcısız mağaza açılamaz (karar 0227).
- **İkinci katman.** Kapalı sitede uygulama da her sayfaya `noindex` başlığı ekler. Bugün yalnız ön kapı veriyor. Ön kapının ayarı bir gün yanlış kurulsa da site kapalı kalır.
- **Bekçi.** Her sitenin asıl ve deneme adresinde açıklığın site ayarıyla aynı olduğunu her turda ölçer. Kapalı olması gereken site açık görünürse uyarı açar. Kural sunucu denetimiyle ortaktır.
- **Örnek Mağaza.**
  - Asıl adres `demo1.eticaretmagazasi.com` (kullanıcı kararı: demolar `demo<n>` alt adreslerinde, `<n>` demo paketinin numarası; Örnek Mağaza demo1 paketiyle kurulur). Deneme adresi ona yönlenir (karar 0202).
  - Cloudflare'de bu adda iki eski kayıt var (2026-12-09'da yalnız okunarak): A `37.27.145.173` ve AAAA `2a01:4f9:c01d:32c9::1`, 2026-10-21'de "eticaret altyapısı, sunucu/ad-kaydi.sh" açıklamasıyla açılmış. Aynı sunucuyu gösteren bir de `tema-deneme.eticaretmagazasi.com` var (2026-10-24). Sunucu `sunucu/sunucular.json`'da yok, adres HTTPS'te açılmıyor, betik depoda hiç olmamış (deponun ilk kaydı 2026-10-25). Dördü de kullanıcının isteğiyle 2026-12-09'da silindi (öteki 10 kayıt değişmedi); kart 0477 `demo1`'i alan adı aracıyla bizim sunucuya açar. Sahipsiz kaydın denetimi kart 0480'dedir.
  - Her sayfanın en üstünde "Bu bir örnek mağazadır. Ürünler satılmaz, siparişler gerçek değildir." şeridi; fiyat, stok ve puan arama motoruna gider (yapılandırılmış veri olduğu gibi ölçülür).
  - Şerit bir site ayarıdır (`ornekMagazaSeridi`). Demo sitede varsayılanı açık, gerçek mağazada şema reddeder. Örnek Mağaza'da açık. Şerit ödeme sayfasında da görünür. Demo site sipariş alır (karar 0223), arama sonucundan gelen biri gerçek sanmamalı.
  - Mağazanın adı zaten "Örnek" der, sayfa başlığına ayrıca ek konmaz.
  - Örnek Mağaza'nın kendi ürünleri onun kataloğudur, arama motorunda görünür. Demolar ekranında "Örnek verileri de aktar" ile başka bir siteye kopyalanan örnek ürünler kapalı kalır (karar 0222'nin `aramaMotoruUrunKosulu`'su aynen geçerli).
- **Toprak Atölye kapalı kalır.** Ayarına dokunulmaz, bekçi "kapalı ve kapalı olmalı" diye ölçer.

## 5. Search Console ve Bing (kart 0477)

1. Altyapı sahibi Google Search Console'da **alan adı mülkü** açar: `eticaretmagazasi.com`.
   - Doğrulama alan adının kökünde bir TXT kaydıdır. Mülk bütün alt adresleri kapsar.
   - Mağaza sahibine sonradan yalnız kendi sitesini göstermek için sitenin adresiyle ayrı bir mülk açılır. Alan adı mülkünün sahibi onu ayrıca doğrulamadan açar.
2. Claude TXT kaydını alan adı aracıyla ekler.
   - Araç bugün yalnız A ve AAAA yazar, TXT için genişler. Kural aynı kalır: önce ne değişeceğini söyler, onayla yazar, yalnız kendi açıklamalı kaydına dokunur, aynı adda başka kayıt varsa durur.
   - Doğrulama kaydı silinmez. Silinirse mülk doğrulamasını kaybeder. Kaydın açıklaması bunu söyler.
3. Örnek Mağaza'nın adres mülkünde site haritası gönderilir: `https://demo1.eticaretmagazasi.com/sitemap.xml`.
4. **Bing.** Bing Webmaster'da "Search Console'dan içe aktar". İçe aktarma Google'daki doğrulamayı ve site haritasını alır, ayrı TXT kaydı gerekmez. Olmazsa Bing'in kendi TXT kaydı aynı yoldan eklenir.
5. **Ölçüm.**
   - Search Console'da harita "başarılı" ve ilk sayfalar tarandı.
   - Sunucu denetimi asıl adresi ölçer: robots.txt, harita, sertifika.
   - Toprak Atölye'nin adresleri bekçide kapalı.
- Hesapları altyapı sahibi kendi iş Google hesabıyla açar. Hesabın adresi, bilgisi ve şifresi hiçbir dosyaya yazılmaz. Sırası gelince Claude alan adını, doğrulama yöntemini ve gereken değerleri söyler.

## 6. Satış ölçümü (kart 0474, 0478)

- **Olaylar.** Google Analytics'in e-ticaret adlarıyla:
  - `view_item`: ürün sayfası, seçili birleşimle;
  - `add_to_cart`: sepete ekleme, ürün kartı ve ürün sayfası;
  - `view_cart`: sepet sayfası;
  - `begin_checkout`: sepetteki "Ödemeye geç". Ödeme sayfası çerçevenin dışındadır, olay oradan gitmeden önce gönderilir.
  - `purchase`: sipariş alındı sayfası.
- **İçerik.** Ürünün kimliği (stok kodu yoksa ürünün kimliği), adı, birleşimi, adedi, fiyatı ve para birimi çekirdeğin işlevlerinden gelir. Satın almada işlem kimliği sipariş numarasıdır; toplam, vergi, kargo ve kupon siparişin saklanan değerlerindendir. Kişisel veri (ad, e-posta, telefon, adres) gitmez.
- **Satın alma bir kez gider.**
  - Kural sunucudaki siparişe bağlıdır. Sayfa olayı yalnız siparişte "ölçüme gönderildi" işareti yoksa verir.
  - Tarayıcı olayı gönderince kapının küçük bir ucuna bildirir, uç işareti bir kez yazar.
  - Yenileme, geri tuşu, ikinci sekme ve kartla ödemenin dönüşü ikinci olay göndermez.
  - İzin yoksa olay verilmez, işaret de yazılmaz: sonradan izin verip aynı sayfayı yenileyen tek bir satın alma gönderebilir.
  - Google Analytics de aynı işlem kimliğini tekrar saymaz. Bu ikinci katmandır, kurala güvenilmez.
- **İzin.** Olaylar yalnız ölçüm grubuna izin varken gider. Bugünkü kapı aynen geçerlidir: tema demosunda, deneme adresinde ve izinsiz ziyaretçide hiçbir istek gitmez. Google'ın izin modu (consent mode) kullanılmaz: izin yoksa araç hiç yüklenmez (karar 0219).
- **Meta pikseli.** Satış olayları şimdilik yalnız Google Analytics'e gider. Meta'ya gönderme (pazarlama izniyle) kart 0479'dadır.
- **Panel sipariş girişi** ve Trendyol siparişi ölçüme gitmez. Ziyaretçinin tarayıcısında olmazlar.

## 7. Siparişin kanalı (kart 0475)

- **Kanallar.** Arama, reklam, pazaryeri, e-posta, sosyal, doğrudan, öteki. Kayıt tek yerde (`cekirdek/kayitlar/`) durur.
- **Neyden anlaşılır, sırasıyla:**
  1. Pazaryeri: siparişin bugünkü `kaynak` alanı (Trendyol).
  2. Reklam tıklama kimliği (`gclid`, `gbraid`, `wbraid`, `fbclid`, `msclkid`): reklam.
  3. `utm_medium`: `cpc`, `ppc`, `paid` gibi değerler reklam; `email` e-posta; `social` sosyal. Liste kayıttadır.
  4. Gelinen site (`Referer`): arama motorları listesi arama, sosyal ağlar listesi sosyal, başka site öteki.
  5. Hiçbiri yoksa doğrudan.
- **Hangi geliş sayılır.** Siparişten önceki son geliş; doğrudan gelişler öncekini silmez. 30 gün içinde reklamdan gelip sonra adresi yazarak dönen müşterinin siparişi reklama sayılır. Bu, Google Analytics'in varsayılanıyla aynı yaklaşımdır.
- **Ne saklanır.** Kanal, kaynak (`utm_source` ya da gelinen sitenin yalnız alan adı), araç, kampanya, gelişin anı ve gelinen sayfanın yalnız yolu. Sorgunun tamamı ve gelinen adresin tamamı saklanmaz, kişisel veri taşıyabilirler.
  - Değerler kayda uygunluk denetiminden geçer, uzun olan kesilir, bilinmeyen "öteki"ne düşer.
  - Ödeme oturumuna ve siparişe yazılır. Siparişin kişisel verisi silinince kanalı kalır, kişisel değildir.
- **Çerez izni.**
  - Geliş bilgisi tarayıcıda yalnız ölçüm grubuna izin varken saklanır (birinci taraf çerez, 30 gün).
  - İzin yoksa siparişin kanalı "bilinmiyor" olur. Raporda "kanalı bilinmeyen" diye ayrı sayılır.
  - Hukuki yanını mağaza sahibi hukukçusuyla netleştirir.
- **Sitenin kendi e-postaları.** Sipariş e-postaları ve şifre sıfırlama gibi işlem e-postalarına `utm_` eklenmez. "E-posta" kanalı mağaza sahibinin kendi kampanya bağlantılarından (`utm_medium=email`) gelir.
- **Panel.** Sipariş ayrıntısının yan sütununda "Geldiği yer" kartı: kanal, kaynak, kampanya, geliş anı, geldiği sayfa. İzin yoksa "Bilinmiyor" ve nedeni. Geçmiş siparişler "bilinmiyor" kalır, tahmin edilmez.

## 8. Kanal raporu (kart 0476)

- **Yer.** Raporlar'da ayrı "Kanallar" sekmesi.
- **Sayılar.** Kanal kanal sipariş sayısı, ciro, cironun payı ve iade. Satış ve iadenin günü satış raporunun kuralıyla sayılır (`cekirdek/moduller/rapor/kural.ts`, karar 0195): ödeme günü ve tamamlanan iade.
- **Ek bilgi.**
  - Dört kutu: en çok satış getiren kanal, reklamdan gelen ciro, pazaryerinden gelen sipariş, kanalı bilinmeyen sipariş.
  - Reklam, e-posta ve sosyal satırı açılınca kaynak ve kampanya görünür.
- **Ortak yol.** Dönem seçimi, önceki dönemle karşılaştırma ve CSV öteki raporlarla aynıdır. Telefonda tablo yerine kart listesi olur.
- Ziyaret sayısı ve dönüşüm oranı Google Analytics'te kalır. Panel ziyaret saymaz.

## Kararlar

Karar 0266'dadır (2026-12-09, kullanıcının onayıyla):

| Karar | Seçilen |
|---|---|
| Başlık ve açıklama hangi kayıtlarda düzenlenir | Ürün, kategori, marka, etiket, blog, sabit sayfa, ana sayfa |
| Kaldırılan ürünün adresi | "Artık satılmıyor" sayfası, 410 |
| Demoların ve Örnek Mağaza'nın adresi | `demo<n>.eticaretmagazasi.com`; Örnek Mağaza `demo1.eticaretmagazasi.com` |
| Örnek Mağaza arama motorunda | Şerit; fiyat ve stok gider |
| Kendi katalog ve kopyalanan örnek | Örnek Mağaza'nın kendi ürünleri görünür; başka siteye kopyalanan örnekler kapalı |
| Search Console, Bing ve Google Analytics hesapları | Altyapı sahibinin iş Google hesabı; Bing Google'dan içe aktarır |
| Satış olayları | Yalnız Google Analytics; Meta kart 0479 |
| Kanalda hangi geliş sayılır | Son geliş; doğrudan öncekini silmez; 30 gün |
| İzinsiz ziyaretçinin kanalı | Kaydedilmez, "bilinmiyor"; hukuki yanını mağaza sahibi hukukçusuyla netleştirir |
| Kanal raporunun yeri | Ayrı sekme |

Teknik kararlar da karar 0266'dadır:
- Uygulamanın kapalı sitede `noindex` vermesi.
- Satın almanın sunucudaki işaretle bir kez gitmesi.
- Paylaşım önizlemesinin kapalı sitede de çalışması.
- Yönlendirme sınırı.
- Alan adı aracının TXT'ye genişlemesi.
- İşlem e-postalarına `utm_` eklenmemesi.

## Bölümün kartları

| Sıra | Kart | İş |
|---|---|---|
| 1 | 0469 | Bu tarif, taslak ve kararlar |
| 2 | 0470 | Sayfa başlığı ve açıklaması |
| 3 | 0471 | Paylaşım önizlemesi |
| 4 | 0379 | Yapılandırılmış veri |
| 5 | 0472 | Yönlendirmeler ve kaldırılan ürünün sayfası |
| 6 | 0481 | Blog yazısının ve sabit sayfanın yapılandırılmış verisi |
| 7 | 0473 | Kapalı site kapalı kalır (uygulamanın `noindex`'i, bekçi) |
| 8 | 0474 | Google Analytics'e satış olayları |
| 9 | 0475 | Siparişin kanalı |
| 10 | 0476 | Kanal raporu |
| 11 | 0477 | Örnek Mağaza arama motorlarında (adres, şerit, Search Console, Bing) |
| 12 | 0478 | Örnek Mağaza'da gerçek hesapla ölçüm |

Bölüm dışı: kart 0479 (satış olaylarının Meta'ya da gitmesi), bir mağaza Meta reklamı verdiğinde.

## Kurallar

- Toprak Atölye arama motorlarına kapalı kalır. Verisine, adresine ve müşterilerine dokunulmaz, ölçümler yalnız okur.
- Sunucunun belleği ve işlemcisi başka projelerle paylaşılır: aynı anda tek ağır test ya da tarayıcı.
- Reklam hesabı açılmaz. Ücret doğuran hiçbir şey yapılmaz.
- Alan adı kaydı ve sitenin arama motorlarına açılması ayrı onaylı adımlardır.
