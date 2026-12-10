# 0475 · Siparişin geldiği kanal kaydedilir

## Amaç

Siparişin `kaynak` alanı bugün yalnız vitrin, panel ya da dış kanalın kodunu (Trendyol) tutar (karar 0234). Vitrinden gelen siparişin aramadan mı, reklamdan mı, e-postadan mı geldiği bilinmiyor. Kanal raporu (0476) bu kayda dayanır.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 bitmiş olmalı: kanallar, ilk ya da son geliş, saklama süresi ve çerez izniyle ilişkisi kararlardan gelir.

## Olmazsa olmazlar

- Kanalların kaydı (arama, reklam, pazaryeri, e-posta, sosyal, doğrudan, öteki) ve kuralı tek yerde. `utm_` parametreleri, reklam tıklama kimliği ve gelinen siteden kanal ve ayrıntı (kaynak, kampanya) çıkarılır. Pazaryeri siparişi var olan `kaynak` alanından gelir.
- Gelişin bilgisi kararın seçtiği yerde ve sürede tutulur, ödeme oturumuna ve siparişe yazılır. Bilinmeyen ya da bozuk değer "öteki"ne düşer, uzun değer kesilir, kayda uygun olmayan metin yazılmaz.
- Sitenin kendi e-postalarındaki bağlantılar (sipariş e-postaları, şifre sıfırlama) siparişi "e-posta" kanalından saymaz, kararın kuralıyla.
- Siparişin ayrıntısında panelde kanal görünür.
- Gerçek veritabanıyla testler: her kanal, ilk ya da son geliş, süresi dolan kayıt, panelden girilen sipariş, kartla ödemenin dönüşü, iki site. Kişisel veri saklanmadığı ölçülür.

## Sınırlar

- Ölçüm aracına (Google Analytics) bir şey gönderilmez; kart 0474'tedir.
- Geçmiş siparişlerin kanalı tahmin edilmez, "bilinmiyor" kalır.

## Bitti sayılır

- [ ] Kanal kuralı testte, her kanal bozulunca kırmızı.
- [ ] Sipariş ve ödeme oturumuna yazılıyor, panel ayrıntısında görünüyor.
- [ ] Çerez politikası ve yasal metinler gerekiyorsa güncellendi; kontrol tablosu güncellendi.

## Durum

yapılacak
