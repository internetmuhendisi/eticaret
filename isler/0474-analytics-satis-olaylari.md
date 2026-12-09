# 0474 · Google Analytics'e ziyaret, sepet ve satın alma olayları

## Amaç

Ölçüm kodu alanı ve çerez bandı var (karar 0219): izin verilince Google Analytics yüklenir ve yalnız sayfa görüntülemesini sayar. Ürünü görme, sepete ekleme, ödemeye geçme ve satın alma gitmiyor. Mağaza sahibi hangi ürünün sepete eklendiğini ve kaç ziyaretin satışa döndüğünü göremiyor.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0469 bitmiş olmalı: olayların listesi, satın almanın sayfası ve Meta'ya gidip gitmeyeceği kararlardan gelir.

## Olmazsa olmazlar

- Olaylar Google Analytics'in e-ticaret adlarıyla: `view_item`, `add_to_cart`, `view_cart`, `begin_checkout` (sepetteki "Ödemeye geç"), `purchase` (sipariş alındı sayfası). Yalnız Google Analytics'e gider; Meta kart 0479'dadır (karar 0266). Ürünün kimliği, adı, birleşimi, adedi ve fiyatı çekirdeğin işlevlerinden gelir, yeniden hesaplanmaz. Kişisel veri gitmez.
- Satın alma bir kez gönderilir. Sipariş numarası işlem kimliği olur. Yenileme, geri tuşu, başka sekme ve kartla ödemeden dönüş ikinci olay göndermez. Kural sunucudaki siparişe bağlıdır, tarayıcının hafızasına değil.
- Olaylar yalnız ölçüm grubuna izin varken gider. İzin yoksa ya da geri alınmışsa hiçbir istek gitmez. Tema demosunda ve deneme adresinde yüklenmez (karar 0219).
- Ödeme adımı ölçümün dışındadır (karar 0219): `begin_checkout` ödeme sayfasına geçmeden sepette, `purchase` sipariş alındı sayfasında gönderilir. Satın alma sunucudaki siparişin işaretiyle bir kez gider: sayfa olayı yalnız işaret yoksa verir, tarayıcı gönderince kapıya bildirir, kapı işareti bir kez yazar (karar 0266).
- Kod tek yerde (`olcum-araclari.ts` ve olayların kaydı). Hız ölçümü yeşil kalır, olay kodu bandsız sayfaya gitmez.
- Testler: olayların içeriği, tek satın alma (yenileme, ikinci sekme, dönüş), izinsiz istek gitmemesi. Tarayıcı testi ağ isteklerini sayar, izin kapısı kaldırılınca kırmızı.

## Sınırlar

- Sunucudan Google'a olay gönderme (Measurement Protocol) ve reklam dönüşümü yapılmaz.
- Gerçek Google Analytics hesabıyla ölçüm kart 0478'de.

## Bitti sayılır

- [ ] Olaylar ve içerikleri testte; tek satın alma kuralı bozulunca kırmızı.
- [ ] İzinsiz ve izni geri alınmış ziyaretçide hiçbir olay isteği gitmediği tarayıcı testinde.
- [ ] Hız ölçümü yeşil; kontrol tablosu ve çerez politikasının metni gerekiyorsa güncellendi.

## Durum

yapılacak
