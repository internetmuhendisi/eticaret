# 0349 · Elektronik mağazası demosu (demo2, VOLTIS)

## Amaç

Sektöre özel ikinci demo: bir elektronik mağazası. Marka uydurmadır: VOLTIS. Demonun bütün içeriği ve görselleri kart 0345'in paketindedir; Demolar ekranında (kart 0348) ve "Yeni site kur"da (kart 0350) seçilebilir.

Bölüm: Yeni mağaza. Önce 0345 bitmiş olmalı ve kullanıcı görsel paketini vermiş olmalı (kullanıcı kararı, 2026-11-28: görselleri paket olarak kullanıcı verir, bu karta gelince).

## Olmazsa olmazlar

- İşe başlamadan kullanıcıdan görsel paketi istenir ve sorulur: kategori ağacı ve ürün sayısı, önerilen tema, ana sayfanın bölümleri. Gerçek bir markayı, ürünü, logoyu ya da fotoğrafı taklit eden içerik kullanılmaz; ürün adları VOLTIS ve uydurma model adlarıdır, başka hiçbir gerçek marka geçmez.
- Katalog demo1'in gösterdiği yapıları da gösterir: seçenekli ürün (renk, depolama gibi), özellikler (dört tür), indirim ve fırsat, düşük stok ve tükenmiş birleşim, ilgili ürünler, yorumlar, blog, sayfalar, menüler, kampanya ve kuponlar. Elektronik ürüne özgü bilgiler (garanti süresi, teknik özellik tablosu) var olan özellik yapısıyla verilir; yeni çekirdek alanı gerekiyorsa ayrı kart açılır.
- Görsel paketi açılmadan önce içeriği listelenir: her dosyanın türü, boyutu ve nerede kullanılacağı; uygun olmayan dosya kullanıcıya söylenir (kart 0115'in kuralı). Görsellerin kaynağı ve kullanım hakkı belgeye yazılır.
- Paket doğrulamadan geçer; boş veritabanına kurulunca her durumu (Örnek Mağaza'nın `KURALLAR.md` tablolarındaki gibi) sabit zamanla test eden demo testleri.
- Vitrinin her sayfa türü bu demoyla, önerilen temada, telefon ve bilgisayar genişliğinde, açık ve koyu temada açılır; ekran görüntüsü temanın taslağıyla yan yana konur, farklar düzeltilir. Hız ölçümünün kod sınırı ve ana içerik hedefi aşılmaz (görsel boyutları).
- Paket boyutu ölçülür ve yazılır (demo1'in görselleri 36 MB); çekirdek görüntüsüne giriyorsa görüntü boyutuna etkisi.

## Sınırlar

- Elektronik için yeni bir tema çizilmez; var olan hazır temalardan biri kullanılır.
- Çekirdeğe sektöre özel kod girmez (kural 1).

## Bitti sayılır

- Kullanıcı içerik ve görsel kaynağını onayladı; kaynaklar belgede.
- `demo2` doğrulamadan ve demo testlerinden geçiyor.
- Vitrin karşılaştırması yapıldı, farklar kartta; hız ölçümü yeşil.

## Notlar

- Görsel paketi (2026-11-29, kullanıcının yapay zekâyla ürettiği, kullanım hakkı kendisinde): 15 JPEG, hepsi 1856 × 2304, sRGB, gömülü bilgisiz, toplam 3,1 MB; 12 ürünün görseli, iki renk seçeneği (saat gümüş, hoparlör mavi) ve kafa üstü kulaklığın katlı hâli. Hepsi ürün galerisinde kullanıldı; uygun olmayan dosya yoktu. Paketin üretim notu (`NOT.md`) projeye alınmadı.
- Taslakla karşılaştırma (Keskin Çizgi, `planlar/tasarim-yonu/secenekler.html` C yönü; 1280 ve 390 px, açık ve koyu): demonun içeriğinden gelen tek fark "Yeni gelenler"in ilk kartının tükenmiş ürün olmasıydı, katalog sırasıyla düzeldi. Kalan farklar demoya değil çekirdeğe ya da tarihe bağlıdır: fırsatlar bölümü boş (indirim 1 Aralık'ta başlar, eski fiyat kuralı, kart 0357), bülten çizilmez (işlevi eklentide, demo1'de de aynı), alt kısımda sosyal hesap ve ödeme işaretleri yok (mağazanın ayarı, pakette değil).
- Hız ölçümü (demo2, geçici temiz veritabanı): 17 sayfanın 16'sı yeşil; ürün sayfası ana içerik 5764 ms (sınır 2500). Sebep ve ölçümler kart 0358'de; kullanıcı kararıyla (2026-11-29) 0349 o kartı beklemez, "hız ölçümü yeşil" maddesi 0358 ile sağlanır.
- Bulunan işler: 0356 (paketlerde alt kategori), 0357 (kurulum anına göre tarihler), 0358 (ürün sayfasında görsel boyutu), 0359 (canlıda Demolar ekranının paketleri).

## Durum

yapılacak
