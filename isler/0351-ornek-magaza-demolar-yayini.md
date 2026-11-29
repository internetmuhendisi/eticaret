# 0351 · Örnek Mağaza Demolar ekranıyla yayında

## Amaç

Her özellik önce Örnek Mağaza'da denenir (karar 0007). Seramik mağazası kurulmadan önce Örnek Mağaza yeni çekirdek sürümüne geçer: içeriği demo1 paketinden gelir, mağaza sahibi Demolar ekranından demo2'yi içe aktarır ve demo1'e geri döner. "Canlı" bugünkü deneme adresidir (karar 0101).

Bölüm: Yeni mağaza. Önce 0345–0349 ve 0359 bitmiş olmalı.

## Olmazsa olmazlar

- Yayından önce kullanıcıya sorulur: bu bölümde önerilen site ayarlarının Örnek Mağaza değerleri, Örnek Mağaza'da Demolar ekranının açık olup olmadığı.
- Örnek Mağaza demo sitedir: gerçek ödeme almaz, arama motorlarına kapalı kalır.
- Kimlik yeni çekirdek sürümüne çıkar (kart 0040, karar 0205: yayındaki 0.81.0 başka bir çekirdeği gösterdiği için en az 0.82.0; yayın komutu 0.81.0 ile durur, 2026-11-28 sunucunun kayıtlarıyla ölçüldü), sürüm notu yazılır, sitenin testleri çalışır; yeşil hattan geçmiş kayıtla yayınlanır. Canlı veritabanında Örnek Mağaza'nın içeriğinin demo1 kaynağıyla işaretlenmesi (kurulu içeriğin pakete bağlanması) ayrıca ele alınır ve ölçülür (kart 0276'nın dersi: başlangıç verisi yalnız ilk kurulumda yazılır).
- Yayından önce canlı veritabanının yedeği alınır.
- Kart 0359'un ölçümü buraya kaldı (kullanıcı kararı, 2026-11-29): yayından önce, bu kartın yeşil hattıyla `pnpm yayin-denemesi` çalıştırılır; "Demolar ekranı yayına giden bütün paketleri görüyor" satırı yeşil, sunucudaki paket boyutu karta yazılır. Hattın yerel ortam denemesinde iki sitenin Demolar satırı yeşil.
- Yayından sonra sağlık kontrolü, sunucu denetimi ve deneme adresinde tarayıcıyla gezinti, telefon ve bilgisayarda: Demolar ekranı, demo2'nin örnek verilerle içe aktarılması, vitrinde VOLTIS ürünleri "(örnek)" ekiyle ve demo2'nin düzeni, mağaza adı, logo, ödeme ve kargo ayarlarının değişmemesi, demo1'e geri dönüş ve vitrinin eski hâli.
- Sunucunun belleği ve işlemcisi paylaşılıyor: aynı anda yalnız bir ağır test ya da tarayıcı.

## Sınırlar

- Gerçek alan adına geçilmez.

## Bitti sayılır

- Gezintinin her adımı çalışıyor (kartta).
- Sağlık ve sunucu denetimi yeşil, yayın denemesi ve panel denemesi yeşil.

## Notlar

- Kullanıcı kararları (2026-11-29): Örnek Mağaza'da Demolar ekranı açık, bütün demolar sunulur (ayarın varsayılanı, ayarlar dosyasına bir şey yazılmaz); başlangıç demosuyla kurulan sitede o demo "Bu mağazada kurulu" görünür. Öteki ayarlar: arama motorlarına açıklık kapalı (asıl adres yok), "Yakında açılıyoruz" yazısı açık kalır.
- Kurulu işaret veritabanına yazılmaz, servisin kuralıdır (`durumOku`'nun `kurulu`'su): son tamamlanan içe aktarmanın demosu, hiç yoksa sitenin başlangıç demosu. Geri dönüş yalnız gerçek içe aktarmada sunulur. Canlı veritabanına ayrı bir işaret yazmak gerekmez; kural bozulunca servis testi kırmızı.
- 0350'nin kodu (çekirdeği de değiştiriyor: değişiklik 0075, sunucudaki yönetici aracı) 0.82.0'a girmek için önce ana dala alındı (877c8a36); aynı numara başka çekirdeği göstermesin (karar 0205).
- Canlı içerik demo1 ile aynı (2026-11-29, sunucuda sitenin kendi kullanıcısıyla, yalnız okuyarak): ürün 21, kategori 5, menü 3, sabit sayfa 3, blog yazısı 3, kupon 4; adres adları ve kodlar birebir aynı. Başlangıç içeriği yalnız boş veritabanına kurulduğu için 0.82.0 açılışında hiçbir şey yazılmaz.
- Hat 46238493616 (51bf68c7, 0359, 0350 ve 0351 birlikte) yeşil, 53 dk. Yerel ortam denemesinde iki sitenin Demolar satırı yeşil (kutuda demo1, demo2); Örnek Mağaza 0.82.0 kimliğiyle açıldı ("ölçülmedi" yok).
- Yayından önce (2026-11-29, kullanıcı onayıyla): `pnpm yayin-denemesi` 17/17 yeşil; "Demolar ekranı yayına giden bütün paketleri görüyor" (giden demo1, demo2; sunucuda 41 MB). Canlı veritabanının yedeği `20261129T084147Z-elle` (dosyaların kopyası zaten depodaydı).
- Yayın: `pnpm yayinla siteler/ornek-magaza deneme`, yayın 18, sürüm 0.82.0, kayıt 51bf68c7; kilitler ve hızlı denetim geçti, kutu sağlıklı. Sonra `pnpm sunucu-denetle` yeşil (79 ölçüm), `pnpm panel-denemesi` 15/15.
- Gezinti (canlı deneme adresi, geçici tam yetkili yöneticiyle, tek seferlik kayıt dışı betik; telefon 390 ve bilgisayar 1280): Demolar ekranında demo1 "Bu mağazada kurulu", yalnız demo2'de "İçe aktar"; pencerede örnek veriler açık; içe aktarma sitenin arka plan kutusunda tamamlandı, 12 örnek ürün; vitrin demo2'nin düzeni ve Keskin Çizgi, kategori sayfasında ürünler "(örnek)" ekiyle; ana sayfanın başlığı (mağaza adı) ve logo aynı, yana kayma ve konsol hatası yok; mağaza ayarlarının özeti (ad, logo, ödeme, kargo dahil bütün mağaza ayarları) içe aktarmadan ve geri dönüşten sonra aynı; "Önceki hâline dön" onayla, satır geri alındı, örnek ürünler kalktı, vitrin Canlı Çarşı ve demo1'in hâlinde, demo1 yeniden "kurulu" (kartın adıyla ölçüldü; ilk sayım betiğin süzgeci yüzünden kaldı, ekran görüntüsünde rozet yerindeydi); panelde kod hatası yok; geçici yönetici kapatıldı.

## Durum

yapılacak
