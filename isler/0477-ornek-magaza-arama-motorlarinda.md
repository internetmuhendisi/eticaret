# 0477 · Örnek Mağaza arama motorlarında

## Amaç

Örnek Mağaza'nın yalnız deneme adresi var. Ön kapı deneme adresini her zaman arama motorlarına kapatır ve orada ölçüm aracı yüklenmez (karar 0219, 0222). Örnek Mağaza'yı arama motorlarına açmak için önce asıl adres gerekir. Sonra alan adı Google Search Console'da ve Bing'de doğrulanır, site haritası gönderilir. Toprak Atölye kapalı kalır.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469, 0470, 0379 ve 0473 bitmiş olmalı: arama motoruna ilk gönderilen sayfalar başlıklı ve yapılandırılmış verili olsun.

## Olmazsa olmazlar

- Asıl adres `demo1.eticaretmagazasi.com` (karar 0266: demolar `demo<n>` alt adreslerinde), kart 0344'ün yoluyla açılır: Cloudflare kaydı, ön kapı, sertifika, deneme adresinin yönlenmesi. Her biri önce ne değişeceğini söyler, onayla yazılır.
- Cloudflare'de bu adda iki eski kayıt var (A `37.27.145.173`, AAAA `2a01:4f9:c01d:32c9::1`, 2026-10-21, açıklaması "eticaret altyapısı, sunucu/ad-kaydi.sh"), aynı sunucuyu gösteren `tema-deneme.eticaretmagazasi.com` de (2026-10-24). İşe başlarken yeniden okunur; eski kayıtların kaldırılması kullanıcıya ayrıca sorulur, `tema-deneme` dahil.
- "Bu bir örnek mağazadır" şeridi: site ayarı `ornekMagazaSeridi` (demo sitede varsayılan açık, gerçek mağazada şema reddeder), vitrinin ve ödeme sayfasının en üstünde; testli, iki renkte ve üç genişlikte taranmış.
- `aramaMotorlarinaAcik` ayarı Örnek Mağaza'da onaylı ayrı adımla açılır. Örnek Mağaza'nın kendi ürünleri onun kataloğudur, site haritasına ve dizine girer; fiyat, stok ve puan gider. "Örnek verileri de aktar" ile başka siteye kopyalanan örnekler kapalı kalır (karar 0222, 0266).
- Search Console'da alan adı mülkünü (`eticaretmagazasi.com`) ve Bing'i kullanıcı kendi iş Google hesabıyla açar; hesabın adresi dosyalara yazılmaz. Claude sırası gelince alan adını, doğrulama yöntemini (kökte TXT) ve gereken değerleri söyler. TXT kaydını Claude alan adı aracıyla ekler: araç bugün yalnız A ve AAAA yazar, aracın kuralıyla (yalnız kendi açıklamalı kaydı, önce plan, onay) genişletilir ve testlenir. Bing Search Console'dan içe aktarılır. Site haritası `https://demo1.eticaretmagazasi.com/sitemap.xml` adres mülkünden gönderilir.
- Ölçüm: sunucu denetimi asıl adresi ölçer (robots.txt, site haritası, sertifika). Search Console'da harita okundu, ilk sayfalar tarandı. Toprak Atölye'nin bütün adreslerinde kapalılık 0473'ün bekçisiyle yeşil.
- Tarihçe ve `planlar/gorunurluk.md`'ye yapılanlar ve hesapların yeri yazılır, anahtar ya da şifre yazılmaz.

## Sınırlar

- Toprak Atölye'nin ayarına, adresine ve alan adı kayıtlarına dokunulmaz.
- Örnek Mağaza'ya yayın, o günün gece güncellemesi bitmeden ve kullanıcının onayı olmadan yapılmaz.

## Bitti sayılır

- [ ] Örnek Mağaza asıl adreste açık, sunucu denetimi yeşil.
- [ ] Search Console ve Bing'de alan adı doğrulandı, site haritası gönderildi ve okundu.
- [ ] Toprak Atölye'nin kapalı olduğu bekçide ve elle ölçüldü.

## Durum

yapılacak
