# 0469 · Görünürlüğün tarifi, taslağı ve kararları

## Amaç

Yirmi üçüncü bölüm mağazayı görünür yapar: arama motorları onu bulur, biz de kimin nereden gelip ne aldığını ölçeriz. Parçaların bir kısmı var: site haritası ve robots.txt (karar 0222), ölçüm kodu alanı ve çerez bandı (karar 0219), eski adresin yönlenmesi (kart 0135, 0330). Eksik olanlar: düzenlenebilir başlık ve açıklama, yapılandırılmış veri, elle yönlendirme, satın alma ölçümü ve siparişin kanalı. Örnek Mağaza'nın asıl adresi de yok.

Bu kart kod yazılmadan önce tarifi, taslağı ve ürün kararlarını çıkarır. Kart 0458, 0439, 0420 ve 0397 de aynı yoldan gitti.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Bölümün ilk işi.

## Olmazsa olmazlar

- **Okunacaklar.**
  - Kararlar: 0069 (tükenen ürün), 0202 (asıl adres, `aramaMotorlarinaAcik`), 0204 (demodan aktarılmış örnek), 0219 (ölçüm kodu ve çerez bandı), 0222 (site haritası, robots.txt, kanonik), 0223 (satışa açılış), 0227 (satıcısız mağaza), 0234 (dış kanalın siparişi, `kaynak` alanı), 0195 ve 0196 (raporların kuralı).
  - `temel-paket.md`'nin Görünürlük satırı, `cekirdek/moduller/gorunurluk/`, `cekirdek/vitrin/olcum-araclari.ts`.
  - Bölümün kartları (0470–0478) ve bölüme alınan açık kart (0379).
- **Tarif** (`planlar/gorunurluk.md`):
  - **Başlık ve açıklama.** Hangi kayıtta düzenlenir, boşken şablonun kuralı, uzunluk sınırları, arama sonucunun önizlemesi.
  - **Yapılandırılmış veri ve paylaşım önizlemesi.** Hangi sayfada hangi tür, değerlerin kaynağı.
  - **Yönlendirmeler.** Bugün otomatik olan (eski adres) ile elle eklenecek olan; silinen kaydın adresi; zincir ve döngü.
  - **Arama motorlarına açıklık.** Açık ve kapalı sitenin her yolda ne verdiği, kimin açtığı, kapalı sitenin kapalı kaldığının nasıl ölçüldüğü.
  - **Search Console ve Bing.** Hesapları kimin açtığı, doğrulama kaydı, site haritasının gönderilmesi.
  - **Satış ölçümü.** Google Analytics'e giden olaylar (ürünü görme, sepete ekleme, ödemeye geçme, satın alma), satın almanın bir kez gönderilmesi (yenileme, kartla ödeme dönüşü, geri tuşu), iznin kapısı. Karar 0219'a göre ödeme adımı ölçümün dışında. Satın almanın hangi sayfadan gönderileceği.
  - **Siparişin kanalı.** Kanalların listesi (arama, reklam, pazaryeri, e-posta, sosyal, doğrudan, öteki), neyden anlaşıldığı (`utm_` parametreleri, reklam tıklama kimliği, gelinen site, var olan `kaynak` alanı), ilk mi son mu gelişin sayıldığı, nerede ve ne kadar süre tutulduğu, çerez izniyle ilişkisi.
  - **Kanal raporu.** Panelde hangi sayılar, hangi dönem kuralıyla (karar 0195).
- **Taslak.** `planlar/tasarim-yonu/` altında ayrı bir dosyada; var olan taslaklar değişmez. Telefon ve bilgisayar genişliğinde, açık ve koyu temada: ürün ekranındaki arama motoru bölümü (önizlemeyle), yönlendirmeler ekranı, kanal raporu.
- **Ürün kararları.** Seçenek olarak gösterilir, kullanıcıya sorulur:
  - Başlık ve açıklamayı hangi kayıtlarda düzenlenebilir yapalım (ürün, kategori, marka, etiket, blog, sabit sayfa, ana sayfa)?
  - Silinen ya da arşive alınan ürünün adresi ne yapsın: bulunamadı, "artık yok" (410), kategorisine yönlenme?
  - Örnek Mağaza'nın asıl adresi ne olsun (örneğin `ornek.eticaretmagazasi.com`)? Örnek ürünleri olan bir demo mağazanın arama motorlarında görünmesi isteniyor mu, görünecekse mağaza adı ve "örnek mağaza" uyarısı nasıl görünsün?
  - Search Console ve Bing hesaplarını kim açacak, hangi e-postayla?
  - Satın alma ölçümü yalnız Google Analytics'e mi gider, Meta pikseline de gitsin mi?
  - Kanal için ilk geliş mi, son geliş mi sayılsın? Ziyaretçi çereze izin vermezse kanal yine kaydedilsin mi? Bu bir hukuk sorusu da olabilir (`planlar/yasal-sorular.md`).
  - Kanal raporu Raporlar'da ayrı bir sekme mi olsun, satış raporunun içinde mi?
- Siteden siteye değişebilecek davranışlar site ayarı olarak önerilir, her biri için Örnek Mağaza'da ve Toprak Atölye'de önerilen değer yazılır.

## Sınırlar

- Kod yazılmaz.
- Toprak Atölye arama motorlarına kapalı kalır (satıcısız mağaza, karar 0227). Verisine, adresine ve müşterilerine dokunulmaz, ölçümler yalnız okur.
- Reklam hesabı açılmaz. Ücret doğuran hiçbir şey yapılmaz.

## Bitti sayılır

- [x] Tarif `planlar/gorunurluk.md`'de yazılı, kullanıcı onayladı (2026-12-09).
- [x] Taslak çizildi, kullanıcı onayladı (2026-12-09). Taslak `planlar/tasarim-yonu/gorunurluk.html`: altı ekran (ürünün arama motoru bölümü, arama sonucu, yönlendirmeler, kaldırılan ürün, kanal raporu, siparişin kanalı), on beş hâl, dört seçim. Biome temiz. Her ekran × hâl × seçim iki tema ve iki genişlikte (390, 1280), 108 ölçümde sayfa hatası, yüklenmeyen görsel, yana kayma, axe ihlali ve 24 px'ten küçük basılan öğe yok. İlk ölçüm kanal tablosunun klavyeyle kaydırılamadığını buldu (`scrollable-region-focusable`), düzeldi. Görüntüler beş sorun gösterdi, hepsi düzeldi: panelde eski mağaza adı, telefonda sığmayan kanal tablosu (kart listesi oldu), koyu temada görünmeyen düğme, tek alan hatasında fazla özet (karar 0159), 60 harfin hata gibi gösterilmesi (uyarı oldu).
- [x] Kararlar kullanıcıya soruldu, karar kaydına yazıldı (karar 0266, 2026-12-09). Meta için kart 0479 açıldı.
- [x] Bölümün kartları tarifle tutarlı (0470, 0472, 0474, 0475, 0477 kararlara göre düzeltildi).

## Kurallar

- Sunucunun belleği ve işlemcisi başka projelerle paylaşılır: aynı anda tek ağır test ya da tarayıcı.

## Durum

çalışılıyor
