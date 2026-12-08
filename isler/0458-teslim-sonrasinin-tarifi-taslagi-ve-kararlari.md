# 0458 · Teslim sonrasının tarifi, taslağı ve kararları

## Amaç

Yirmi ikinci bölüm siteyi mağaza sahibine teslim etmeyi tamamlar. Teslim, mağaza sahibine kendi yönetim panelini vermektir. Site bizim sunucumuzda kalır, yayını ve güncellemeleri biz yaparız (karar 0014). Toprak Atölye ilk kez elle teslim edildi (kart 0375), ama teslimden sonraki hayat yazılı değil: mağaza sahibinin ilk girişi ve karşılanması, neyi göremeyeceği, bizim panele girişimizin ona görünmesi, güncellemeden sonra "neler yeni", kendi alan adına geçiş, ayrılan mağazaya verisinin verilmesi ve mağazanın kapatılması.

Bu kart kod yazılmadan önce tarifi, taslağı ve ürün kararlarını çıkarır. Kart 0439, 0420 ve 0397 de aynı yoldan gitti.

Bölüm: Teslim (yirmi ikinci bölüm). Bölümün ilk işi.

## Olmazsa olmazlar

- **Okunacaklar.**
  - Kararlar: 0004 (altyapı adının yeri), 0014 (ayrılan mağazaya devir), 0042 ve 0044 (yönetici girişi, iki aşamalı giriş), 0179 (ekibe davet), 0202 (asıl adres ve kendi alan adı), 0212 (yeni site kurma, mağaza sahibinin daveti), 0236 ve 0246 (güncelleme, mağaza sahibine haber), 0243 (sürüm notunun okunur bilgisi), 0253 (olay anında mağaza sahibine haber).
  - `planlar/komutlar.md`: teslim tarifi (3. bölüm), "Teslim: ilk kez elle" ve "Henüz açık olanlar".
  - Bölümün kartları (0459–0465) ve bölüme alınan açık kartlar (0055, 0306).
- **Tarif** (`planlar/komutlar.md`'nin teslim bölümü genişler ya da `planlar/teslim-sonrasi.md`):
  - **İlk giriş.** Davetin süresi dolduysa nasıl yenilendiği (kurulumdaki davet yenileme, karar 0212), şifre, iki aşamalı giriş, panelin ilk girişteki karşılaması.
  - **Sınırlar.** Mağaza sahibinin göremeyeceği her şeyin listesi (sahip paneli, öteki siteler, yayın, sunucu ve altyapının ayarları, site klasöründeki ayarlar) ve her birinin nerede ölçüleceği (ekran, uç, kapı).
  - **Destek erişimi.** Bugün altyapı sahibi mağaza paneline kurulumun ilk yöneticisi (`ilk-yonetici`, şifresi bu bilgisayarda) ya da sunucu aracının açtığı geçici yöneticiyle girer; ikisi de mağaza sahibinin gözünde sıradan bir hesap. Yeni yol: girişin nasıl açıldığı, mağaza sahibine nerede göründüğü, kaydı, mağaza sahibinin kapatması ve kapalıyken olay anında ne yapılacağı.
  - **Güncellemeden sonra.** Mağaza sahibinin gördüğü "neler yeni" notu: nerede, hangi dille, ne kadar süre görünür.
  - **Kendi alan adına geçiş.** Mağaza sahibinin ve bizim adımlarımız sırasıyla (alan adının satın alınması, kayıtlar, asıl adresin değişmesi, eski adresin yönlenmesi, arama motorları, e-posta göndericisi, yasal metinlerdeki adres), kesinti ve geri dönüş.
  - **Ayrılan mağaza.** Verinin paketi (içinde ne var, hangi biçimde, kime ve nasıl verilir), mağazanın kapatılması (vitrin, panel, yedekler, sahip paneli, hata izleme, alan adı), yasal saklama süreleri, karar 0014'ün devir yoluyla ilişkisi.
- **Taslak.** `planlar/tasarim-yonu/` altında ayrı bir dosyada; var olan taslaklar değişmez. Telefon ve bilgisayar genişliğinde, açık ve koyu temada: ilk girişin karşılaması, destek erişimi ekranı (açık, kapalı, kayıt listesi), "neler yeni" notu, ayrılmak isteyen mağazanın görebileceği yer (varsa). Mağaza sahibine giden e-postalar (destek girişi, veri paketi hazır, mağaza kapandı) da çizilir.
- **Ürün kararları.** Seçenek olarak gösterilir, kullanıcıya sorulur:
  - Destek erişimi teslimde açık mı başlar? Mağaza sahibi kapatınca olay anında biz ne yaparız (ondan izin isteriz, yalnız sunucudan bakarız)? Her destek girişinde mağaza sahibine e-posta gider mi?
  - Destek girişinde bizim hesabımızın mağazada neyi yapabileceği (her şey mi, yalnız görme mi).
  - İlk girişin karşılaması: kaç adım, atlanabilir mi, sonradan yeniden açılabilir mi.
  - "Neler yeni" yalnız panel bildirimi mi kalır (karar 0236), yoksa ayrıca bir sayfası olur mu.
  - Alan adını kim satın alır ve kimin adına kayıtlı olur (karar 0202'de açık).
  - Ayrılan mağaza: veri paketi mi, bütün sitenin devri mi (karar 0014), ikisi birlikte mi? Paket kendi kendine mi hazırlanır (panelden istek), yoksa altyapı sahibi mi hazırlar? Kapattıktan sonra veri ne kadar saklanır?
- **Toprak Atölye'de bulunan (2026-12-08, yalnız okunarak):** Mağaza sahibinin hesabı 2026-12-01'de davetle açıldı ve iki aşamalı giriş kurulu. Kurulumun ilk yöneticisi açık kalmıştı (tam yetkili, iki aşamalı girişi yok, hiç giriş yapılmamış); kullanıcı kararıyla aynı gün sitenin kapatma yoluyla kapatıldı. Tarif kurulumun bundan sonra böyle bir hesap bırakmamasını yazar (kart 0461).

## Sınırlar

- Kod yazılmaz.
- Satıştaki mağazanın (Toprak Atölye) verisine, adresine ve müşterilerine dokunulmaz; ölçümler yalnız okur.
- Alan adı satın alınmaz, ücret doğuran hiçbir şey yapılmaz.

## Bitti sayılır

- [x] Tarif `planlar/` altında yazılı, kullanıcı onayladı (`planlar/teslim-sonrasi.md`, 2026-12-08).
- [x] Taslak çizildi, kullanıcı onayladı (2026-12-08; dört seçimde önerilen ilk seçenekler: destek erişimi Ayarlar'da ayrı sayfa, destek içerideyken şerit, Yenilikler menüde, kapanış sayfasında yalnız mesaj). Taslak `planlar/tasarim-yonu/teslim.html` (2026-12-08): altı ekran (pano, destek erişimi, ekip, yenilikler, e-postalar, kapanış sayfası), on beş hâl, dört seçim; Biome temiz; her ekran × hâl × seçim iki tema ve iki genişlikte (390, 1280) 480 ölçümde sayfa hatası, yana kayma, axe ihlali ve 40 px'ten küçük düğme yok (ilk ölçümde koyu temada iki bağlantının kontrastı düzeldi); görüntülere bakıldı, karşılamanın kapat düğmesi telefonda köşeye alındı.
- [x] Kararlar kullanıcıya soruldu, karar kaydına yazıldı (karar 0261; 0014'ün devir maddesine "yerine geçti" notu, 2026-12-08).
- [x] Bölümün kartları tarifle tutarlı (sıra ve bitti listeleri tarifin tablosuyla karşılaştırıldı; 0464'teki devir ifadesi düzeltildi).

## Durum

çalışılıyor
