# 0272 · Satın almanın tek gidişi: işaret sayfa çizilirken alınır

## Tarih

2026-12-10

## Karar

Satış olayları (kart 0474) sayfadan bir kuyruğa yazılır; Google Analytics'e yalnız ziyaretçi ölçüme izin verip araç yüklendiğinde, aracın kodundan gider (`olcum-araclari.ts`). Satın alma sipariş alındı sayfasında bir kez gider: sayfa sunucuda çizilirken, ziyaretçi o an ölçüme izin vermişse siparişin işaretini (`olcum_bildirim_zamani`) koşullu tek güncellemeyle alır (`satinAlmaOlcumunuAl`); işareti alan çizim olayı taşır, ötekiler taşımaz.

Karar 0266 "tarayıcı olayı gönderince kapıya bildirir, kapı işareti bir kez yazar" diyordu. Bu kayıt onun yerine geçmez, yalnız işaretin alındığı anı değiştirir: işaret tarayıcının bildirimiyle değil, sunucunun izinli çizimiyle alınır. Kararın asıl kuralı (sunucudaki siparişe bağlı tek gidiş, izinsiz istek yok, izin verip yenileyince bir kez) aynıdır.

## Neden

- Sipariş alındı sayfasının erişim çerezi yalnız sayfanın yolundadır (`/siparis-alindi`): kapıya bildirim için çerezi ikinci yola yazmak ya da yeni herkese açık uç açmak ödeme adımının çerezine dokunurdu.
- Sunucu izni çizimde bilir (zorunlu tercih çerezi ve çerez politikasının sürümü, çerçeveyle aynı okuma `ziyaretcininSecimi`). Koşullu güncelleme satırı kilitler: aynı anda açılan iki sekmeden biri alır, yenileme, geri tuşu ve kartla ödemeden ikinci dönüş almaz.
- Kod yolu kısalır: tarayıcıda yalnız kuyruğa yazmak vardır, gönderen kod yalnız izin varken iner.

## Düşünülen diğer yollar

- **Tarayıcı gönderince kapıya bildirir (karar 0266'nın yazdığı):** çerezin yolu ve yeni uç; tarayıcı göndermeden önce sorarsa iki sekme yarışını yine sunucu çözer. Aynı sonuç, daha çok yüzey.
- **Tarayıcının deposunda "gönderildi" işareti:** başka tarayıcı ve sekme, depo silinmesi tekrarlar; kart bunu açıkça istemiyor.

## Sonuçları

- İzin verilmiş ama aracın betiği engellenmiş (reklam engelleyici) ziyaretçide işaret yine alınır, satın alma ölçülmez; tekrar da olmaz.
- İzni o sayfada veren ziyaretçinin satın alması o sayfada gitmez; yenileyince bir kez gider (karar 0266'nın kabul ettiği).
- Siparişler tablosuna boş bir alan eklenir (değişiklik 0095, geri alınabilir).
