# demo2 · Elektronik mağazası (VOLTIS)

Sektöre özel ikinci demo (kart 0349). Paketin biçimi karar 0203 ve 0209'da. Önerilen tema Keskin Çizgi; dil Türkçe, para birimi TRY, saat dilimi İstanbul, bütün ürünler %20 vergi sınıfında.

- Marka uydurmadır: VOLTIS. Ürün ve model adları da uydurmadır (bilinen ürün serilerine benzeyen adlar bağımsız kontrolün bulgusuyla değişti: hoparlör Tempo S, kulak içi kulaklık Lumo TWS); hiçbir gerçek markanın adı, logosu, ürünü ya da fotoğrafı kullanılmaz.
- Durumların her biri boş veritabanına kurulumla ve sabit zamanla `cekirdek/moduller/demo/testler/demo2.test.ts`'te ölçülür (katalog, menüler, sayfalar, blog, kuponlar, düzen); tablolar testle aynı kalır (yalnız disiplin).
- Paketin boyutu 5,0 MB (38 görsel 4,96 MB; demo1 37 MB). Çekirdeğin görüntüsüne girmez (`sunucu/cekirdek/Dockerfile.dockerignore`), yayınla sitenin klasörüne gider (karar 0203; canlıda hangi paketlerin görüneceği kart 0359).

## Katalog

Dört kategori: Ses, Şarj ve Güç, Bilgisayar Aksesuarları, Akıllı Yaşam. Kategoriler düzdür; alt kategori (Bilgisayar Aksesuarları altında "Klavye ve mouse", "Kamera ve bağlantı") kart 0356 ile gelir (kullanıcı kararı, 2026-11-29). Tek marka VOLTIS, etiketler kablosuz, hızlı şarj ve yeni (yeni gelenlerden View 1080p ile Hub'da).

| Durum | Ürün | Nasıl |
|---|---|---|
| Renk seçeneği, birleşimin kendi görseli | Tempo S Bluetooth Hoparlör (Gri, Mavi; ikisi 1.499,90), Orbit Akıllı Saat (Siyah 3.499,90, Gümüş 3.699,90) | Her renk kendi görselini seçer |
| İki görsel | Aura 700 Kafa Üstü Kulaklık | Kulaklık ve katlanmış hâli kılıfıyla |
| Tükenmiş birleşim | Orbit Gümüş | Stok 0; Siyah satılır |
| Tükenmiş ürün | Akıllı Priz | Stok 0 |
| Düşük stok | Tempo S Mavi (sitenin eşiği 5), View 1080p Web Kamerası (ürünün eşiği 10) | 2 ve 8 adet; 8 sitenin eşiğinin üstündedir, düşük stok yalnız ürünün eşiğinden gelir |
| Tarihli indirim (fırsat) | Lumo TWS 1.299,90 → 999,90 ve 65W GaN 799,90 → 649,90 (31 Mart 2027 23:59'a kadar), Glide Mouse 549,90 → 449,90 (28 Şubat 2027 23:59'a kadar) | 1 Aralık 2026 00:00'da başlar. Fırsatlarda yalnız katalog o andan önce kurulduysa görünür (eski fiyat kuralı); kurulum anına göre tarih kart 0357 |
| Süresiz indirim | Volt 10000 Powerbank | 899,90 → 749,90, bitişi yok |
| İlgili ürünler | Trio Şarj Standı (saat, TWS, adaptör), Lumo TWS, Aura 700, 65W GaN, K75, Glide | Elle seçilmiş, sırasıyla |
| Yorumlar | Lumo TWS, Aura 700, Tempo S, Volt 10000 | Üçü ana sayfada işaretli |
| Yeni gelenler | View 1080p, Hub 7'si 1 Arada, Glide, K75 | Kataloğun son dört ürünü, son eklenen önce; hepsi satılabilir |

Özellikler dört türde, elektroniğe özgü bilgiyle: Bağlantı (liste, filtrede), Garanti süresi (sayı, ay; bütün ürünlerde 24, "Bütün ürünlerde 2 yıl garanti" yazısıyla aynı), Suya dayanıklı (evet-hayır), Kutu içeriği (metin). Yeni çekirdek alanı yoktur.

## Ana sayfa, menüler, içerik

- Ana sayfa: kayan afiş (üç slayt), güven şeridi (kargo, 2 yıl garanti, iade), üçlü kampanya afişleri, kategori kutuları, yan afişli yeni gelenler, fırsatlar, sekmeli vitrin (dört kategori), "görsel solda" iki kampanya afişi, müşteri yorumları, geniş afiş, blog, bülten. Marka logoları yoktur (tek marka; kullanıcı kararı).
- Üst kısım duyuru şeridi garanti sayfasına bağlanır; ana menüde dört kategori, Bilgisayar Aksesuarları altında K75 ve Glide, "Garanti" sayfası. Alt bilgide Alışveriş, Kurumsal, Sözleşmeler (ticari ileti izni dışındaki altı yasal metin, kart 0063).
- Sayfalar: Hakkımızda (mağaza adı yer tutucuyla), Garanti ve servis (yayında), Sıkça sorulan sorular (taslak).
- Blog: Rehber ve Masa düzeni kategorileri, üç yazı (12, 18 ve 24 Kasım 2026).
- Kuponlar: HOSGELDIN10 (%10, kişi başı bir), SES200 (Ses kategorisinde 200 TL, 1.500 TL üstü, indirimdeki ürüne geçmez), KARGOBEDAVA (300 TL üstü). HOSGELDIN10 500 TL üstündedir.

## Görseller ve kaynakları

- Ürün görselleri (`gorseller/` altında akıllı priz, akıllı saat ve gümüşü, hoparlör ve mavisi, TWS, mouse, kafa üstü kulaklık ve katlı hâli, klavye, powerbank, 65W adaptör, şarj standı, USB-C çoklayıcı, web kamerası; 15 JPEG, 1856 × 2304, gömülü bilgisiz): altyapı sahibinin yapay zekâyla ürettiği görseller, kullanım hakkı altyapı sahibindedir (kullanıcının beyanı, 2026-11-29). Paketin üretim notu projeye alınmadı.
- Afiş, kategori ve blog görselleri (`afis-*`, `kategori-*`, `blog-*`) ürün görsellerinden türetildi: ürün markanın renklerindeki (grafit, açık gri, elektrik mavisi) düz zemine yuvarlak köşeli kart olarak yerleştirildi, yazı yoktur (kullanıcı kararı). Ölçüler demo1'in aynı adlı görselleriyle aynıdır. Kayan afişin üç slaytının telefon görseli (`*-telefon.jpg`, 1536 × 1152) ürünü ortada tutar: masaüstü görseli telefonda ortadan kırpılınca sağdaki kart kesiliyordu (görüntüyle bulundu).
- Gezinti görselleri (`gezinti-*`) demonun kendi vitrininin 1280 × 800 ekran görüntüleridir: yansız adlı ("Mağazanız"), logosuz geçici sitede, Keskin Çizgi ile. Paketin içeriği değişince yeniden alınır (yalnız disiplin, karar 0209).
