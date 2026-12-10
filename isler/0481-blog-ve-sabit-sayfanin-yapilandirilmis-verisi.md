# 0481 · Blog yazısının ve sabit sayfanın yapılandırılmış verisi

## Amaç

Kart 0379 ürün sayfasına, kategori, marka ve etiket sayfasına ve ana sayfaya yapılandırılmış veri yazdı. Blog yazısı, sabit sayfa ve yasal sayfa görünür bir sayfa yolu gösterir ama arama motoruna yapılandırılmış olarak vermez; blog yazısı ayrıca makale bilgisini (başlık, yazar yerine mağaza, yayın ve değişme tarihi, kapak) vermez. Kullanıcı kararıyla (2026-12-09) ayrı kart olarak açıldı.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0379 bitmiş olmalı: kural ve yazma yolu oradadır (karar 0268).

## Olmazsa olmazlar

- Blog yazısında `BlogPosting` (ya da `Article`): başlık, açıklama, kapak (vitrin görseli ucundan, mutlak adresle), yayın ve değişme tarihi, yayıncı olarak mağaza. Yalnız vitrinde görünen yazıda (`blogYazisiVitrinde`, blog açıkken).
- Blog yazısı, sabit sayfa, yasal sayfa ve blog listesinde sayfa yolu (`BreadcrumbList`), görünen adımlarla aynı.
- Kural `cekirdek/moduller/gorunurluk/yapilandirilmis-veri.ts`'e eklenir, betiğe yalnız `YapilandirilmisVeri` ile yazılır; değer yeniden hesaplanmaz.
- Testler elle hesaplanmış örneklerle, gerçek veritabanıyla ve tarayıcıda gerçek HTML'de; biçim Google'ın şemasıyla (`google-semalari.ts`).

## Sınırlar

- Ürünün yapılandırılmış verisi kart 0379'dadır.

## Bitti sayılır

- [ ] Blog yazısının ve sayfa yolunun nesneleri testte, Google'ın biçiminden geçer, her kural bozulunca kırmızı.
- [ ] Kontrol tablosu ve vitrin kuralı güncellendi.

## Durum

yapılacak
