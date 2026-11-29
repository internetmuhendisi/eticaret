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

## Durum

yapılacak
