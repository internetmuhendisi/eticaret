# 0479 · Satış olaylarının Meta'ya da gitmesi

## Amaç

Meta pikseli bugün yalnız sayfa görüntülemesini sayar (karar 0219). Kart 0474 satış olaylarını yalnız Google Analytics'e gönderir (karar 0266). Instagram ya da Facebook reklamı veren bir mağaza, reklamının getirdiği satışı Meta'da göremez.

Bölüm dışı. Bir mağaza Meta reklamı vermeye başlayınca yapılır. Önce 0474 bitmiş olmalı.

## Olmazsa olmazlar

- 0474'ün olayları ve tek kaynağı Meta'nın standart olaylarıyla gider: `ViewContent`, `AddToCart`, `InitiateCheckout`, `Purchase`. İçerik aynı işlevlerden gelir, kişisel veri gitmez.
- Satın alma 0474'ün işaretiyle bir kez gider. Meta'nın olay kimliği sipariş numarasıdır.
- Yalnız pazarlama grubuna izin veren ziyaretçide gider (karar 0219'un kapısı). İzin yoksa hiçbir istek gitmez; tarayıcı testi ağ isteklerini sayar.
- Çerez politikasının metni gerekiyorsa yeni sürümle güncellenir.

## Sınırlar

- Sunucudan Meta'ya olay gönderme (Conversions API) yapılmaz.
- Reklam hesabı açılmaz.

## Bitti sayılır

- [ ] Olaylar ve tek satın alma testte, izin kapısı kaldırılınca kırmızı.
- [ ] Gerçek bir Meta pikseliyle olay denetleyicisinde bir kez görüldü.
- [ ] Kontrol tablosu güncellendi.

## Durum

yapılacak
