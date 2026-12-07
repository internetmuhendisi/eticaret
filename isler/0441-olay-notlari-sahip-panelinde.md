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
- [ ] Gerçek bir bekçi uyarısı (deneme sitesinde) olay açtı, not yazılıp kapandı (bir kez ölçüldü). Açılma ölçüldü (2026-12-07); kapanış kullanıcının panelden kapatmasını bekliyor.
- [ ] Taslakla karşılaştırma yapıldı.
- [ ] Kontrol tablosu ve belgeler güncellendi.

## Ölçümler

- 2026-12-07, yerelde: olay servisinin 12 testi, kayıt testleri ve bekçinin olay testi yeşil. On bir kural ayrı ayrı bozuldu, her biri kırmızıya düştü (açık olaya bağlanma, olay kilidi, görülen sürüm, kapanmış olay, kapat adımı, e-posta ve telefon kalıbı, haber adımının ilki, olay başına haber sayısı, bekçide olay). Haber sayısı ilk denemede yeşil kaldı, habersiz açık olayla güçlendirildi.
- Sahip panelinin tarayıcı testleri 16/16 yeşil; Olaylar testi liste, pencere, olay, hatalı kapanış ve kapanmış olayı iki renkte ve üç genişlikte tarar. Giriş sayfasının kodu 319 KB (sınır 320 KB): sınıra çok yakın, metinlerin bölünmesi kart 0413.
- Taslakla karşılaştırma bilgisayar ve telefonda görüntüyle bir kez yapıldı. Bilerek farklı: "Mağaza sahibine haber" düğmesi ve kapanış haberi bölümü kart 0442'de; kapsamdaki "Son yayın" ve "Veri kaybı" satırları kayıtta yok; kapanış notunun hata metni her alanda ortak ("Bu alanı yazın.").
- 2026-12-07, sunucuda: sahip paneli 0.100.0 ile yayında (yayın 14, hat 47847289320 yeşil). Örnek Mağaza'nın site kutusu 17:12:51 UTC'de bilerek durduruldu; bekçinin ikinci kırmızı turunda (17:21:15) "Site açık" ve "Kutular" uyarıları açıldı, e-postaları gönderildi ve her biri bir olay açtı (`olay_uyarilari`'nda bağlı). Kutu 17:21'de yeniden başlatıldı; uyarılar 17:26:15'te "düzeldi" ile kapandı, kapanış e-postaları gitti, olaylar açık kaldı. Bulunanlar: tek kesintiden iki olay (kart 0451), bekçinin olayında başlangıç anı boş (kart 0452).
- Bekleyen: iki olayın panelden kapanış notuyla kapanması (kullanıcı, panele girince; not: bilerek yapılmış deneme, müşteri etkisi yok, açılan kartlar 0451 ve 0452). Kapanınca veritabanında ölçülür.

## Durum

çalışılıyor
