# 0478 · Örnek Mağaza'da ziyaret ve satış ölçümü gerçek hesapla

## Amaç

Olaylar (0474), kanal kaydı (0475) ve kanal raporu (0476) testlerde ölçülür. Gerçek bir Google Analytics hesabında olayların doğru geldiği ve satın almanın bir kez sayıldığı ayrıca görülmelidir. Bölümün son işi.

Bölüm: Görünürlük (yirmi üçüncü bölüm). Önce 0474, 0475, 0476 ve 0477 bitmiş olmalı.

## Olmazsa olmazlar

- Kullanıcı Google Analytics hesabı ve mülkü açar. Ölçüm kimliği Örnek Mağaza'nın panelinden girilir (gizli bilgi değildir, karar 0219). Çerez politikası ölçüm bölümünü taşır.
- Örnek Mağaza bölümün çekirdeğiyle güncellenir (`pnpm site-guncelle`, kart 0403'ün yolu, onayla).
- Gerçek tarayıcıda, izin vererek: ürün görme, sepete ekleme, ödeme, havaleyle sipariş, sipariş sayfasının yenilenmesi. Google Analytics'in hata ayıklama görünümünde her olay bir kez, satın alma tek. İzin vermeden aynı yolda hiçbir istek yok.
- `utm_` parametreli bir bağlantıyla gelinen sipariş panelde doğru kanalda ve kanal raporunda.
- Toprak Atölye'de ölçüm kimliği yoksa olay gitmediği, varsa kararın kuralıyla gittiği yalnız okunarak ölçülür.

## Sınırlar

- Toprak Atölye'ye yayın ve ayar değişikliği yapılmaz; güncellemesi kendi sırasında (kart 0404).
- Reklam hesabı açılmaz.

## Bitti sayılır

- [ ] Gerçek hesapta olaylar görüldü, satın alma bir kez.
- [ ] İzinsiz ziyaretçide istek gitmediği gerçek sitede görüldü.
- [ ] Kanallı sipariş panelin raporunda doğru.
- [ ] Tarihçe ve tarif güncellendi.

## Durum

yapılacak
