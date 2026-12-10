# 0379 · Ürün sayfasının yapılandırılmış verisi

## Amaç

Temel paket "ürünün arama sonuçlarındaki bilgileri"ni ister. Arama motoru fiyatı, stok durumunu, puanı ve görseli sonuçta ancak sayfadaki yapılandırılmış veriden (`application/ld+json`, schema.org `Product`) gösterir. Kart 0372'de ölçüldü (2026-11-30): vitrinin hiçbir sayfasında yapılandırılmış veri yok.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 ve 0470 bitmiş olmalı: başlık ve açıklama 0470'in kuralından gelir. Paylaşım önizlemesi kart 0471'de.

## Olmazsa olmazlar

- Ürün sayfasında `Product`: ad, açıklama, görseller (asıl adresle), marka, stok kodu ya da barkod, `Offer` ya da varyantlı üründe fiyat aralığı (`AggregateOffer`), para birimi, stok durumu, puan (`AggregateRating`, yalnız yayındaki yorumlar varsa).
- Fiyat, stok ve puan çekirdeğin tek işlevlerinden: `gosterilecekFiyatlar`, `stokDurumlari`, `puanOzetleri`. Sayfada yeniden hesaplanmaz.
- Sayfa yolu için `BreadcrumbList`, sitenin kendisi için `Organization` (mağaza adı, logo, iletişim).
- Kişisel veri ve iç bilgi girmez; değerler kaçırılır (betik içinde `</script>` kapanamaz).
- Testler gerçek veritabanıyla: indirimli, tükenmiş, fiyatsız ve varyantlı ürün; yorumsuz ürün puan taşımaz.

## Sınırlar

- Paylaşım önizlemesi (Open Graph) kart 0471'dedir.

## Bitti sayılır

- [x] Google'ın zengin sonuç denetiminden geçecek biçim testte (alanlar ve türleri). (Google'ın belgelerinden yazılmış şema `cekirdek/moduller/gorunurluk/testler/google-semalari.ts`; kural, gerçek veritabanı ve tarayıcıdaki gerçek HTML ondan geçer. Google'ın kendi denetimi testte yok: kullanıcı kararıyla, 2026-12-09, yayından sonra Örnek Mağaza'nın bir ürün sayfası 0471'in ölçümüyle birlikte bir kez elle denenir.)
- [x] Kurallar testte, bozuk örnekler kırmızı. (On sekiz denetim bilerek bozuldu, her biri kırmızıya düştü; liste kontrol tablosunda.)

## Durum

yapılacak
