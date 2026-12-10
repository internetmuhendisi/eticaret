# 0475 · Siparişin geldiği kanal kaydedilir

## Amaç

Siparişin `kaynak` alanı bugün yalnız vitrin, panel ya da dış kanalın kodunu (Trendyol) tutar (karar 0234). Vitrinden gelen siparişin aramadan mı, reklamdan mı, e-postadan mı geldiği bilinmiyor. Kanal raporu (0476) bu kayda dayanır.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 bitmiş olmalı. Kararlar (karar 0266): siparişten önceki son geliş sayılır, doğrudan geliş öncekini silmez, 30 gün geçerli; ziyaretçi ölçüm çerezlerine izin vermezse kanal kaydedilmez, "bilinmiyor" olur. Hukuki yanını mağaza sahibi hukukçusuyla netleştirir.

## Olmazsa olmazlar

- Kanalların kaydı (arama, reklam, pazaryeri, e-posta, sosyal, doğrudan, öteki) ve kuralı tek yerde. `utm_` parametreleri, reklam tıklama kimliği ve gelinen siteden kanal ve ayrıntı (kaynak, kampanya) çıkarılır. Pazaryeri siparişi var olan `kaynak` alanından gelir.
- Gelişin bilgisi yalnız ölçüm grubuna izin varken birinci taraf çerezde 30 gün tutulur, ödeme oturumuna ve siparişe yazılır. Çerez politikasının ve zorunlu çerez kaydının ölçüm bölümü bu çerezi anar. Bilinmeyen ya da bozuk değer "öteki"ne düşer, uzun değer kesilir, kayda uygun olmayan metin yazılmaz.
- Sitenin işlem e-postalarındaki bağlantılar (sipariş, şifre sıfırlama) `utm_` taşımaz; "e-posta" kanalı mağaza sahibinin kendi kampanya bağlantılarından (`utm_medium=email`) gelir (karar 0266).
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
