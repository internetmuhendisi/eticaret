# 0473 · Arama motorlarına kapalı site kapalı kalır

## Amaç

Arama motorlarına açıklık bir site ayarıdır (`aramaMotorlarinaAcik`, karar 0202, 0222). Satıcısız mağaza açılamaz (karar 0227). Kuralların birim testleri var, sunucu denetimi asıl adreste robots.txt'yi ölçüyor. Ama kapalı bir sitenin her yolda (vitrin sayfaları, görseller, site haritası, deneme ve asıl adres, `www`) kapalı kaldığı uçtan uca ve sürekli ölçülmüyor. Bu bölümde Örnek Mağaza açılırken Toprak Atölye kapalı kalmalı.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 bitmiş olmalı.

## Olmazsa olmazlar

- Kapalı sitenin her sayfa türü `noindex` taşır (başlık ya da etiket), robots.txt bütün siteyi kapatır, site haritası bulunamadıdır. Açık sitede tersi; filtreli, arama, hesap, sepet ve ödeme sayfaları her zaman kapalı. Ölçüm tek bir listeden, gerçek uygulamada.
- Bekçiye kontrol: her sitenin asıl adresinde ve deneme adresinde açıklık site ayarıyla aynı mı. Kapalı site açık görünürse uyarı açılır. Kural sunucu denetimiyle ortak.
- Ayarın açılması onaylı ayrı bir adımdır, bugünkü gibi. Açılış kontrolünün arama maddesi (kart 0374, 0381) aynı kuralı kullanır.
- Testler bozuk örnekleriyle, bekçinin kuralı kurallar testinde.

## Sınırlar

- Ayar hiçbir sitede değiştirilmez. Örnek Mağaza'nın açılması kart 0477'dedir.

## Bitti sayılır

- [ ] Uçtan uca ölçüm testte, `noindex` bir sayfa türünden kaldırılınca kırmızı.
- [ ] Bekçinin kontrolü kurallar testinde, bozulunca kırmızı; sunucuda Toprak Atölye "kapalı ve kapalı olmalı" diye yeşil.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
