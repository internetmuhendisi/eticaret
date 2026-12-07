# 0441 · Olay notları sahip panelinde

## Amaç

Bir olay olduğunda yapılanlar bugün hiçbir yerde kayıtlı değil: bekçi uyarısı açılıp kapanıyor, ama ne yapıldığı, ne kadar sürdüğü ve bir daha olmaması için ne açıldığı kayboluyor. Olay anı tarifine (kart 0439) göre her olay sahip panelinde bir kayıt olmalı, kapanınca kısa bir olay notu yazılmalı.

Bölüm: Olay anı ve felaket provası (yirmi birinci bölüm). Önce 0439 bitmiş olmalı (alanlar, adımlar ve taslak oradan gelir).

## Olmazsa olmazlar

- Sahip panelinin veritabanında olay tablosu: tür, önem, etkilenen siteler, açılma ve kapanma anı, bağlı bekçi uyarıları ve hata izleme sorunları, adımların işaretleri, mağaza sahibine verilen haberler, kapanış notu, açılan kartlar.
- Bekçi uyarısı açılınca olay kendiliğinden açılır ya da var olan açık olaya bağlanır (aynı site ve tür). Elle de olay açılır.
- Olay ekranı taslağa göre: liste, açık olay (tarifin adımları kontrol listesi olarak), kapanış notu formu, kapanmış olay. Kapanış notu zorunlu alanlarıyla yazılmadan olay kapanmaz.
- Olay notu kişisel veri taşımaz: müşteri adı, e-postası, sipariş içeriği yazılmaz; serbest metin alanının uyarısı ve denetimi.
- Gerçek veritabanıyla testler: uyarıdan olay açılması, bağlanması, aynı anda iki uyarıda tek olay, kapanış kuralları. Tarayıcıda ekranın iki renkte ve üç genişlikte taraması, klavyeyle kapanış.
- Uç belgesi, kontrol tablosu, yardım içeriği güncellenir.

## Sınırlar

- Mağaza sahibine haberin kendisi (siteye giden yol) bu kartta değil (0442); burada yalnız verilen haberin kaydı.
- Bekçinin uyarı kuralı değişmez.

## Bitti sayılır

- [ ] Tablo, uçlar ve ekran var; testleri yeşil, başlıca kuralları bozularak kırmızı.
- [ ] Gerçek bir bekçi uyarısı (deneme sitesinde) olay açtı, not yazılıp kapandı (bir kez ölçüldü).
- [ ] Taslakla karşılaştırma yapıldı.
- [ ] Kontrol tablosu ve belgeler güncellendi.

## Durum

yapılacak
