# 0394 · Trendyol'un sipariş bildirimi (webhook)

## Amaç

Trendyol'da verilen sipariş panele beş dakikalık çekmeyi beklemeden düşsün. Trendyol'un sipariş bildirimi yalnız çekmeyi hemen tetikler; siparişin kendisi yine Trendyol'dan çekilerek okunur (karar 0228, 0234).

Kart 0389'dan ayrıldı: bildirimin doğrulaması sunucuda yeni bir gizli anahtar ve Trendyol'a bildirim adresinin kaydını ister.

Bölüm: yok. Kullanıcı kararıyla (2026-12-02) gerçek Trendyol hesabı açılana kadar "Dış dünyaya bağlanmak" bölümünün dışındadır; kart 0391'in "önce bölümün öteki kartları" şartına girmez.

## Olmazsa olmazlar

- Herkese açık uç: Trendyol'un kullanıcı adı ve şifresi ya da `x-api-key` ile doğrulanır. Anahtar dışarıdan gelen gizli bilgidir (`disaridanGizliBilgi`). Doğrulanmayan istek hiçbir şey yapmaz.
- Uç yalnız çekme işini kuyruğa koyar (aynı dakikada bir kez). Gövdeye güvenilmez, gövde okunmaz ya da yalnız sınırla okunur.
- Bildirim en az bir kez gelir, hata alırsa beş dakikada bir yeniden gelir: aynı bildirim iki iş doğurmaz.
- Trendyol'a bildirim adresinin kaydı (createWebhook) arka plan işiyle; adres sitenin asıl adresidir.
- Eklenti kapalıyken uç bulunamadı verir.

## Sınırlar

- Siparişin kurulması ve iptali kart 0389'un yolundan değişmez.

## Bitti sayılır

- Gerçek istekle doğru ve yanlış anahtar, kapalı eklenti, aynı bildirimin iki kez gelmesi test edildi.
- Uç belgesi ve rol erişim testi güncellendi.
- Gerçek Trendyol hesabıyla ölçülecekler karar kaydına yazıldı.

## Durum

yapılacak
